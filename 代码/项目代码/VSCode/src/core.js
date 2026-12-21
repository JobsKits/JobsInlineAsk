'use strict';

const prefixes = new Map();
for (const [prefix, languages] of [
  ['//', 'swift objective-c objective-cpp dart javascript javascriptreact typescript typescriptreact java kotlin c cpp cuda-cpp csharp go rust scala groovy php jsonc'],
  ['#', 'python shellscript ruby powershell yaml r perl'],
  ['--', 'sql mysql pgsql postgresql lua'],
]) {
  for (const language of languages.split(' ')) prefixes.set(language, prefix);
}

const modes = new Map([['??', 'short'], ['???', 'detail'], ['why', 'why'], ['bug', 'bug']]);
const symbolQuestion = /^([a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*)\s*[?？](?:\s*[?？]){0,2}$/;

// 只接受这一行遇到的第一个行注释，避免把字符串或已有注释中的示例当成提问。
function commentIndex(line, language, prefix) {
  const shell = language === 'shellscript';
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\' && !(shell && quote === "'")) i++;
      else if (ch === quote) quote = '';
      continue;
    }
    if (shell && ch === '\\') {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '\x60') {
      quote = ch;
      continue;
    }
    if (prefix !== '#' && line.startsWith('/*', i)) {
      const end = line.indexOf('*/', i + 2);
      if (end === -1) return -1;
      i = end + 1;
      continue;
    }
    if (!line.startsWith(prefix, i)) continue;
    if (shell && i && !/[\s;|&()]/.test(line[i - 1])) continue;
    if (language === 'mysql' && !/\s/.test(line[i + 2])) continue;
    return i;
  }
  return -1;
}

function parseLine(line, languageId) {
  const language = languageId?.toLowerCase();
  const prefix = prefixes.get(language);
  if (!prefix || !line.includes(prefix) || /[\r\n\u2028\u2029]/.test(line)) return null;
  const index = commentIndex(line, language, prefix);
  if (index < 0) return null;
  const trimmed = line.trimEnd();
  const marker = trimmed.slice(index + prefix.length).trimStart();
  const symbol = symbolQuestion.exec(marker)?.[1];
  // 匹配时容忍半角、全角与问号间距，实际替换仍使用原文中的 UTF-16 长度。
  const normalized = marker.replaceAll('？', '?').replace(/\s+(?=\?)/g, '').toLowerCase();
  const mode = symbol ? 'symbol' : modes.get(normalized);
  if (!mode) return null;

  return {
    start: trimmed.length - marker.length,
    mode,
    code: line.slice(0, index).trim(),
    prefix,
    marker,
    ...(symbol ? { symbol } : {}),
  };
}

const sensitivePatterns = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i,
  /\b(?:sk-(?:proj-|svcacct-)?[\w-]{12,}|gh[pousr]_\w{12,}|github_pat_\w{12,}|AKIA[A-Z0-9]{16}|ASIA[A-Z0-9]{16}|AIza[\w-]{30,}|xox[baprs]-[\w-]{10,})/,
  /\beyJ[\w-]{6,}\.[\w-]{5,}\.[\w-]{5,}/,
  /\b(?:Bearer|Basic)\s+[\w+/=.-]{6,}/i,
  /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^/\s:@]+:[^/\s@]+@/i,
  /(?<![\w-])[\w-]*(?:password|passwd|pwd|secret|secret[_-]?key|token|api[_-]?key|access[_-]?key(?:[_-]?id)?|private[_-]?key|authorization|cookie)['"]?\s*(?::=|[:=])\s*['"\x60]?[^\s'"=:;,\x60]/i,
];

function isSensitive(text) {
  return sensitivePatterns.some(pattern => pattern.test(text));
}

function cleanAnswer(raw, prefix) {
  const invalid = () => new Error('无法安全地将回复写入单行注释');
  if (typeof raw !== 'string' || !['//', '#', '--'].includes(prefix)) throw invalid();
  let answer = raw.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
  if (answer.startsWith(prefix)) answer = answer.slice(prefix.length).trimStart();
  answer = answer.replace(/^(?:\/\/|#|--)\s*/, '').trim();

  // Java 在分词前展开 Unicode 转义，PHP 的结束标记可跳出行注释，C 系语言支持行末续行。
  const unsafe = /\x60{3}|~{3}|\\u+[0-9a-f]{4}|\?>|\*\/|(?:\\|\?\?\/)$/i;
  if (!/\p{L}/u.test(answer) || unsafe.test(answer) || isSensitive(answer)) throw invalid();
  return answer;
}

module.exports = { parseLine, isSensitive, cleanAnswer };
