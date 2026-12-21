'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { question, prompt, format } = require('../../代码/项目代码/VSCode/src/question');
const { definition, inside, snippet } = require('../../代码/项目代码/VSCode/src/definition');

const call = "Text(trOr(TrKeys.initializationFailed, 'Startup failed')),";
const declaration = 'String trOr(String key, String fallback) => table[key] ?? fallback;';

function file(fsPath) {
  return { scheme: 'file', fsPath, toString: () => pathToFileURL(fsPath).href };
}

function document(lines, uri) {
  return {
    languageId: 'dart', uri, lineCount: lines.length,
    lineAt(index) {
      assert.ok(index >= 0 && index < lines.length, '越界读行 ' + index);
      return { text: lines[index] };
    },
  };
}

function dataOf(input) {
  return JSON.parse(input.split('\n').at(-1));
}

test('Dart 行尾 //trOr？结合定义输出说明，只替换标记并补一个空格', () => {
  const line = '  ' + call + ' //trOr？  ';
  const q = question(document([line]), 0, 2);
  assert.equal(q.column, line.indexOf('trOr'));
  assert.deepEqual(dataOf(prompt(q, declaration)), {
    language: 'dart', before: [], code: call, symbol: 'trOr', definition: declaration,
  });
  const reply = format(q, '// 按键读取译文，找不到时返回备用文本。', declaration);
  const accepted = line.slice(0, q.start) + reply + line.slice(q.start + q.marker.length);
  assert.equal(accepted, '  ' + call + ' // trOr 按键读取译文，找不到时返回备用文本。  ');
});

test('未取得定义时按推测作答，保留已有空格，不重写已有的保留措辞或符号', () => {
  const q = question(document([call + ' // trOr?']), 0, 0);
  const input = prompt(q);
  assert.match(input, /推测/);
  assert.deepEqual(dataOf(input), { language: 'dart', before: [], code: call, symbol: 'trOr' });
  const reply = format(q, '读取本地化文本。', '');
  assert.match(reply, /^推测/);
  assert.ok(reply.includes('trOr'));
  const cautious = 'trOr 可能用于读取译文。';
  assert.equal(format(q, cautious, ''), cautious);
});

test('独立提问引用紧邻上一行，跳转位置与实际写入行分离', () => {
  const prev = '\t' + call;
  const doc = document(['excluded', 'included', prev, '  //trOr？', 'not sent']);
  const q = question(doc, 3, 1);
  assert.equal(q.line, 3);
  assert.equal(q.row, 2);
  assert.equal(q.start, 4);
  assert.equal(q.column, prev.indexOf('trOr'));
  assert.deepEqual(dataOf(prompt(q)), {
    language: 'dart', code: call, before: ['included'], symbol: 'trOr',
  });
  assert.equal(question(document([call, '// ？？']), 1, 2).code, call);
  for (const lines of [['//trOr？'], [call, '  ', '// ??'], ['// ?'], [call]]) {
    assert.throws(() => question(document(lines), lines.length - 1, 2), { kind: 'unsupported' });
  }
});

test('点号名称定位到末段，跳过嵌在更长标识符中的同名片段', () => {
  const name = 'TrKeys.initializationFailed';
  const text = '  use("🌻", $' + name + ', ' + name + 'XYZ, ' + name + '); // ' + name + '?';
  const q = question(document([text]), 0, 0);
  assert.equal(q.column, text.indexOf('initializationFailed);'));
  assert.equal(q.symbol, name);
  assert.equal(question(document(['mytrOr(); //trOr？']), 0, 0).column, -1);
});

test('上下文按最近行和 1600 字预算截取，目标行含标记最多 2400 字', () => {
  const target = 'x'.repeat(2394) + ' // ??';
  const lines = ['old', 'y'.repeat(1598), 'ab', target, 'excluded'];
  const doc = document(lines);
  assert.deepEqual(question(doc, 3, 0).before, []);
  assert.deepEqual(question(doc, 3, 1).before, ['ab']);
  assert.deepEqual(question(doc, 3, 8).before, lines.slice(1, 3));
  assert.deepEqual(question(document(['a', 'x'.repeat(1601), target]), 2, 2).before, []);
  assert.throws(() => question(document(['x' + target]), 0, 0), { kind: 'long' });
  assert.throws(() => question(document(['x'.repeat(2401), '// ??']), 1, 0), { kind: 'long' });
});

test('拦截代码、所选上文和定义中的敏感内容，不读取未请求的上下文', () => {
  const sensitive = 'const apiKey = "EXAMPLE";';
  const target = call + ' //trOr？';
  assert.throws(() => question(document([sensitive + ' // ??']), 0, 0), { kind: 'sensitive' });
  assert.throws(() => question(document([sensitive, target]), 1, 1), { kind: 'sensitive' });
  const q = question(document([sensitive, target, sensitive]), 1, 0);
  assert.ok(!prompt(q).includes('EXAMPLE'));
  assert.throws(() => prompt(q, sensitive), { kind: 'sensitive' });
});

test('接受 420 字中文，拒绝超长、非中文、危险或含敏感信息的回复', () => {
  const q = question(document([call + ' // ??']), 0, 0);
  assert.equal(format(q, '正'.repeat(420)), '正'.repeat(420));
  for (const answer of ['长'.repeat(421), 'English only.', '危险\\', '凭据 apiKey="EXAMPLE"', '']) {
    assert.throws(() => format(q, answer), { kind: 'bad' });
  }
});

test('定义片段停在函数边界，限制行数和字符数，排除无关位置', () => {
  const body = ['String trOr() {', '  return value;', '}'];
  const doc = document([...body, 'String unrelated = "private";']);
  assert.equal(snippet(doc, 0, 'trOr'), body.join('\n'));
  assert.equal(snippet(doc, -1, 'trOr'), '');
  assert.equal(snippet(doc, doc.lineCount, 'trOr'), '');
  assert.equal(snippet(doc, 1, 'trOr'), '');
  const long = document([body[0], ...Array(20).fill('  doWork();')]);
  assert.equal(snippet(long, 0, 'trOr').split('\n').length, 12);
  assert.equal(snippet(document([body[0], '  ' + 'x'.repeat(1300)]), 0, 'trOr').length, 1200);
  assert.equal(snippet(document(['trOr' + 'x'.repeat(1200)]), 0, 'trOr'), '');
});

// 仅替代编辑器 API，路径解析、软链接与大小检查使用真实临时文件。
async function fixture(t) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'jobs-ask-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const root = path.join(temp, '项目');
  await fs.mkdir(root);
  const uri = file(path.join(root, 'translation.dart'));
  await fs.writeFile(uri.fsPath, declaration);
  const doc = document(['  ' + call + ' //trOr？'], file(path.join(root, 'main.dart')));
  const q = question(doc, 0, 2);
  const range = { start: { line: 0 } };
  const provider = {
    hits: [{ uri, range }], calls: [], opened: [],
    Position: class {
      constructor(line, character) { this.line = line; this.character = character; }
    },
    commands: {
      async executeCommand(command, source, position) {
        provider.calls.push([command, source.fsPath, position.line, position.character]);
        return provider.hits;
      },
    },
    workspace: {
      getWorkspaceFolder: () => ({ uri: file(root) }),
      async openTextDocument(target) {
        provider.opened.push(target.fsPath);
        return document((await fs.readFile(target.fsPath, 'utf8')).split('\n'), target);
      },
    },
  };
  return { root, uri, doc, q, range, provider, signal: new AbortController().signal };
}

test('单个 Location 与 LocationLink 定义均可用，后者优先选取目标符号行', async t => {
  const { provider, doc, q, signal, uri, range } = await fixture(t);
  assert.equal(await definition(provider, doc, q, signal), declaration);
  assert.deepEqual(provider.calls, [['vscode.executeDefinitionProvider', doc.uri.fsPath, 0, q.column]]);
  const member = '  static const initializationFailed = "failed";';
  await fs.writeFile(uri.fsPath, 'class TrKeys {\n' + member + '\n}');
  const name = 'TrKeys.initializationFailed';
  const other = document([call + ' // ' + name + '?'], doc.uri);
  const target = question(other, 0, 0);
  provider.hits = [{ targetUri: uri, targetSelectionRange: { start: { line: 1 } }, targetRange: range }];
  assert.equal(await definition(provider, other, target, signal), member);
  assert.equal(provider.calls.at(-1)[3], call.indexOf('initializationFailed'));
});

test('缺少目标符号时不查定义，空结果、多结果、自引用或取消均不读取目标文件', async t => {
  const { provider, doc, q, signal, uri, range } = await fixture(t);
  for (const line of [call + ' // ??', call + ' // missing?']) {
    const other = document([line], doc.uri);
    assert.equal(await definition(provider, other, question(other, 0, 0), signal), '');
  }
  assert.deepEqual(provider.calls, []);
  for (const hits of [undefined, [], [{ uri, range }, { uri, range }], [{ uri: doc.uri, range }]]) {
    provider.hits = hits;
    assert.equal(await definition(provider, doc, q, signal), '');
  }
  provider.hits = [{ uri, range }];
  assert.equal(await definition(provider, doc, q, AbortSignal.abort()), '');
  provider.commands.executeCommand = async () => { throw new Error('离线模拟定义服务不可用'); };
  assert.equal(await definition(provider, doc, q, signal), '');
  assert.deepEqual(provider.opened, []);
});

test('拒绝跨工作区、依赖目录和超大文件，在打开文档前中止', async t => {
  const { root, provider, doc, q, signal, uri, range } = await fixture(t);
  const outside = path.join(root + '-other', 'other.dart');
  const generated = path.join(root, 'Pods', 'lib.dart');
  for (const target of [outside, generated]) {
    await fs.mkdir(path.dirname(target));
    await fs.writeFile(target, declaration);
    assert.equal(await inside(root, target), false);
    provider.hits = [{ uri: file(target), range }];
    assert.equal(await definition(provider, doc, q, signal), '');
  }
  await fs.truncate(uri.fsPath, 1500001);
  provider.hits = [{ uri, range }];
  assert.equal(await definition(provider, doc, q, signal), '');
  assert.deepEqual(provider.opened, []);
});

test('工作区内软链接指向外部文件时不读取其内容', async t => {
  const { root, provider, doc, q, signal, range } = await fixture(t);
  const outside = path.join(path.dirname(root), 'other.dart');
  const link = path.join(root, 'link.dart');
  await fs.writeFile(outside, declaration);
  try {
    await fs.symlink(outside, link, 'file');
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('系统无创建软链接权限');
    throw error;
  }
  assert.equal(await inside(root, link), false);
  provider.hits = [{ uri: file(link), range }];
  assert.equal(await definition(provider, doc, q, signal), '');
  assert.deepEqual(provider.opened, []);
});
