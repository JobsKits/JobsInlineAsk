'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLine, cleanAnswer, isSensitive } = require('../../代码/项目代码/VSCode/src/core');

test('中文、英文和混合问号，标记起点采用 VS Code 的 UTF-16 偏移', () => {
  const code = 'let name = user?.name ?? "👨‍👧"';
  for (const [marker, mode] of [
    ['??', 'short'], ['？？', 'short'], ['?？', 'short'],
    ['???', 'detail'], ['？？？', 'detail'], ['Why', 'why'], ['BUG', 'bug'],
  ]) {
    const before = '  ' + code + '  //\t';
    assert.deepEqual(parseLine(before + marker + '  ', 'swift'), {
      start: before.length, mode, code, prefix: '//', marker,
    });
  }
});

test('行尾或独立注释按单个符号提问，保留原始大小写、点号和问号', () => {
  const code = "Text(trOr(TrKeys.initializationFailed, 'Startup failed')),";
  for (const before of [code + ' //', code + ' // ', '  //']) {
    for (const symbol of ['trOr', 'TrKeys.initializationFailed', '_name2', '$route.value3', 'why']) {
      for (const mark of ['?', '？']) {
        const marker = symbol + mark;
        assert.deepEqual(parseLine(before + marker + ' ', 'dart'), {
          start: before.length, mode: 'symbol', code: before.startsWith(code) ? code : '',
          prefix: '//', marker, symbol,
        });
      }
    }
  }
});

test('按文件语言匹配注释符，不推断未知语言', () => {
  for (const id of ['objective-c', 'objective-cpp', 'dart', 'typescript', 'typescriptreact',
    'javascript', 'javascriptreact', 'java', 'kotlin', 'go', 'rust', 'cpp', 'c', 'csharp']) {
    assert.equal(parseLine('use(); //??', id).mode, 'short');
    assert.equal(parseLine('use(); # ??', id), null);
  }
  for (const id of ['shellscript', 'python', 'ruby', 'yaml']) {
    assert.equal(parseLine('  # why ', id).code, '');
    assert.equal(parseLine('a = b // ??', id), null);
  }
  for (const id of ['sql', 'mysql', 'pgsql', 'postgresql', 'lua']) {
    assert.equal(parseLine('select x -- x？', id).symbol, 'x');
  }
  assert.equal(parseLine('select x --??', 'mysql'), null);
  assert.equal(parseLine('echo $#??', 'shellscript'), null);
  assert.equal(parseLine('echo \\#??', 'shellscript'), null);
  assert.equal(parseLine('//??', 'plaintext'), null);
  assert.equal(parseLine('//??', 'markdown'), null);
  assert.equal(parseLine('//??'), null);
});

test('排除旧注释、非法符号、额外文字、字符串与行内块注释', () => {
  for (const line of [
    'value ?? fallback', 'value // ?', 'value // ????', 'value // ??? 更多信息',
    'value //trOr????', 'value //2trOr?', 'value //TrKeys..item?', 'value //trOr()?',
    'value //trOr ？？？？', 'value //你好吗？', 'value // why now?', 'value //explain // ??',
    'value /// ??', 'value /* // ??', 'value // ??\n', 'value //\n??', 'value // ? ? ? ?',
    'const str = "url // ??', "const str = 'unfinished //why", 'const str = \x60//trOr？',
  ]) assert.equal(parseLine(line, 'javascript'), null, line);
  assert.equal(parseLine('const url = "https://domain/a"; /* // ?? */ // why', 'javascript').mode, 'why');
  assert.equal(parseLine('let a = "\\"// ??"; // ???', 'swift').mode, 'detail');
  assert.equal(parseLine('s = "# ??" # s?', 'python').symbol, 's');
  assert.equal(parseLine("SELECT 'it''s --' -- bug", 'sql').mode, 'bug');
});

test('回复仅保留一行正文，清理重复注释符、控制与双向文本字符', () => {
  assert.equal(cleanAnswer('  // 名字为空时\r\n \t使用默认值。\n', '//'), '名字为空时 使用默认值。');
  assert.equal(cleanAnswer(' # // 返回\u202e\u0000名称\u2028或空值。 ', '#'), '返回 名称 或空值。');
  assert.equal(cleanAnswer('-- 统计结果。', '--'), '统计结果。');
  assert.equal(cleanAnswer(' // 读取 \x60value\x60。', '//'), '读取 \x60value\x60。');
});

test('拒绝无内容、代码围栏、续行、Unicode 转义和密钥', () => {
  for (const raw of [
    undefined, null, {}, ' ', ' //  ', '？', '~~~js\nbad\n~~~',
    '\x60\x60\x60\nprint(1)\n\x60\x60\x60', '不能换行\\ \n', '不能换行??/', '不要\\uu000a跳出',
    'password="EXAMPLE"', '结束 PHP ?>', '结束注释 */',
  ]) assert.throws(() => cleanAnswer(raw, '//'));
});

test('识别常见凭据、口令字段和连接串，允许普通代码', () => {
  for (const line of [
    '-----BEGIN OPENSSH PRIVATE KEY-----', '-----BEGIN PRIVATE KEY-----',
    'sk-proj-' + 'a'.repeat(32), 'ghp_' + 'b'.repeat(28),
    'AKIA' + '1'.repeat(16), 'Authorization: Bearer helloworld',
    'mysql://user:example@localhost:8080/schema', 'eyJabcdefgh.abcdefgh.abcdefgh',
    'let password = "EXAMPLE"', '{"client_secret":"EXAMPLE"}', 'API_KEY=example',
    'authToken := "example"', 'const openAiApiKey = "EXAMPLE";', 'export GITHUB_TOKEN=value',
  ]) assert.equal(isSensitive(line), true, line);
  for (const line of [
    'let name = user?.name ?? "游客"', 'let isValid = check(password);',
    "Text(trOr(TrKeys.initializationFailed, 'Startup failed')),", 'https://example.org/docs',
  ]) assert.equal(isSensitive(line), false, line);
});

test('截图中的 Dart 标记、问号间空格与符号二问或三问保留实际替换长度', () => {
  for (const marker of ['??', '？？', '? ?', '？ ？', '？\t?', '？　？']) {
    const line = '  const App({super.key});//' + marker;
    const q = parseLine(line, 'dart');
    assert.equal(q.mode, 'short');
    assert.equal(line.slice(q.start), marker);
  }
  for (const marker of ['AdaptiveTheme??', 'AdaptiveTheme？', 'AdaptiveTheme？？？', 'AdaptiveTheme ? ？']) {
    const line = '    return AdaptiveTheme(// ' + marker;
    const q = parseLine(line, 'dart');
    assert.equal(q.symbol, 'AdaptiveTheme');
    assert.equal(line.slice(q.start), marker);
  }
});
