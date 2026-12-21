'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const base = '../../代码/项目代码/VSCode/';
const manifest = require(base + 'package.json');
const entry = require.resolve(base + 'src/extension');
const fromEntry = createRequire(entry);

function fixture(options = {}) {
  const raw = options.raw || "Text(trOr(TrKeys.initializationFailed, 'Startup failed')), //trOr？";
  const commands = {}, data = {}, events = {}, choices = [], dialogs = [], calls = [], flags = {};
  const at = { line: 0, character: raw.length, isEqual(p) { return this === p; } };
  const doc = {
    version: 1, languageId: 'dart', uri: { scheme: 'file' }, text: raw,
    lineAt() { return { text: this.text }; }
  };
  const editor = {
    document: doc, selection: { isEmpty: true, active: at }, selections: [at],
    setDecorations(type, list) { this.preview = list[0]?.renderOptions.after.contentText; },
    async edit(change) {
      change({ replace(range, s) {
        doc.text = doc.text.slice(0, range.start) + s + doc.text.slice(range.end);
        doc.version++;
      } });
      return true;
    }
  };
  class Stub {
    constructor(row, start, last, end) { this.start = start; this.end = end; }
    show() {}
    hide() {}
    appendText(s) { return s; }
    info() {}
    warn() {}
  }
  const env = { language: 'zh-cn' };
  const vs = {
    env, extensions: { getExtension() {} }, Disposable: Stub, Range: Stub, MarkdownString: Stub, ThemeColor: Stub,
    StatusBarAlignment: {}, DecorationRangeBehavior: {},
    window: {
      activeTextEditor: editor,
      createTextEditorDecorationType: () => new Stub(), createOutputChannel: () => new Stub(),
      createStatusBarItem: () => new Stub(), onDidChangeActiveTextEditor: fn => { events.editor = fn; },
      onDidChangeTextEditorSelection: fn => { events.move = fn; },
      showInformationMessage: async (text, opts, ...items) => {
        dialogs.push({text, items});
        return items[choices.shift()];
      }, showWarningMessage: s => { events.error = s; }
    },
    workspace: {
      isTrusted: true, getWorkspaceFolder: () => ({}),
      onDidChangeTextDocument: fn => { events.edit = fn; },
      onDidChangeConfiguration: () => {},
      getConfiguration: () => ({ get: k => ({ auto: true, contextLines: 2 })[k] })
    },
    commands: {
      registerCommand: (name, fn) => { commands[name.split('.')[1]] = fn; },
      executeCommand: async (_, key, value) => { flags[key.split('.')[1]] = value; }
    }
  };
  const fake = {
    ...fromEntry('./codex'), executable: () => 'mock',
    async run(...args) { calls.push(args); if (options.run) return options.run(...args); return 'trOr 根据当前语言取译文。'; }
  };
  const overrides = { vscode: vs, './codex': fake, './network': { systemProxy: async () => 'http://localhost:1234' },
    './definition': { definition: async () => 'String trOr(key) => translate(key);' } };
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(entry, 'utf8'), {
    module: mod, require: k => overrides[k] || fromEntry(k), AbortController, process, setTimeout, clearTimeout
  });
  mod.exports.activate({
    subscriptions: [], workspaceState: { get: k => data[k], update: async (k,v) => { data[k] = v; } }
  });
  return { raw, doc, editor, commands, data, dialogs, choices, calls, flags, vs, events };
}

test('首次拒绝发送与取消代理选择均不调用模型，也不保存授权', async () => {
  const f = fixture();
  await f.commands.ask();
  assert.equal(f.dialogs.length,1);
  f.choices.push(0);
  await f.commands.ask();
  assert.equal(f.dialogs.length,3);
  assert.equal(f.calls.length,0);
  assert.deepEqual(f.data,{});
  assert.equal(f.doc.text,f.raw);
});

test('仅一次、按工作区、重置授权与已接受内容的范围', async () => {
  const f = fixture();
  f.choices.push(1,1);
  await f.commands.ask();
  assert.equal(f.calls[0][5],'');
  assert.equal(f.data.allowed,undefined);
  assert.match(f.editor.preview,/trOr/);
  assert.equal(f.doc.text,f.raw);
  await f.commands.cancel();
  assert.equal(f.editor.preview,undefined);
  f.choices.push(0,0);
  await f.commands.ask();
  assert.equal(f.calls[1][5],'http://localhost:1234');
  assert.equal(f.data.allowed,true);
  await f.commands.cancel();
  await f.commands.ask();
  assert.equal(f.dialogs.length,4);
  assert.equal(f.flags.preview,true);
  assert.equal(await f.commands.accept(),true);
  assert.equal(f.doc.text,f.raw.replace('//trOr？','// trOr 根据当前语言取译文。'));
  assert.equal(f.flags.preview,false);
  await f.commands.revoke();
  assert.equal(f.data.allowed,undefined);
  assert.equal(f.data.systemProxy,undefined);
});

test('文档版本改变、移动光标、非信任工作区、远程环境不写入', async () => {
  const f=fixture();
  f.choices.push(0,1);
  await f.commands.ask();
  f.doc.version++;
  assert.equal(await f.commands.accept(),false);
  await f.commands.ask();
  f.editor.selection.active = { isEqual: () => false };
  f.events.move({ textEditor:f.editor });
  assert.equal(f.flags.preview,false);
  f.vs.workspace.isTrusted=false;
  await f.commands.ask();
  f.vs.workspace.isTrusted=true;
  f.vs.env.remoteName='remote';
  await f.commands.ask();
  assert.equal(f.calls.length,2);
  assert.equal(f.doc.text,f.raw);
});

test('快捷键只在相应状态和编辑器焦点内启用，工作区不能指定可执行文件', () => {
  const keys = manifest.contributes.keybindings;
  assert.equal(keys.length,2);
  for (const [key, action, state] of [['tab','accept','preview'], ['escape','cancel','active']]) {
    const item=keys.find(k=>k.key===key);
    assert.equal(item.command,'jobsInlineAsk.'+action);
    assert.ok(item.when.includes('jobsInlineAsk.'+state));
    assert.ok(item.when.includes('editorTextFocus'));
  }
  assert.equal(manifest.contributes.configuration.properties['jobsInlineAsk.cliPath'].scope,'machine');
});

test('输入截图中的 // AdaptiveTheme?? 后，原行计时，结果到达时清除计时并且仅替换标记', async () => {
  const raw = '    return AdaptiveTheme(// AdaptiveTheme??';
  let resolve;
  const answer = new Promise(r => { resolve = r; });
  const f = fixture({ raw, run: () => answer });
  f.choices.push(0, 1);
  const change = { range: { start: { line: 0, character: raw.length - 1 }, isSingleLine: true }, text: '?' };
  f.events.edit({ document: f.doc, contentChanges: [change] });
  await new Promise(r => setTimeout(r, 750));
  assert.match(f.editor.preview, /请求中.*0.*Esc/);
  assert.equal(f.doc.text, raw);
  await new Promise(r => setTimeout(r, 1030));
  assert.match(f.editor.preview, /请求中.*1.*Esc/);
  resolve('AdaptiveTheme 管理应用的主题。');
  await new Promise(r => setImmediate(r));
  assert.match(f.editor.preview, /^→ .*管理应用的主题。.*Tab/);
  assert.equal(f.calls.length, 1);
  assert.equal(await f.commands.accept(), true);
  assert.equal(f.doc.text, '    return AdaptiveTheme(// AdaptiveTheme 管理应用的主题。');
});

test('失败原因显示在问号旁，取消后不留提示，不会误用 Tab 写入', async () => {
  const f = fixture({ raw: '  const App({super.key});//？ ？', run: async () => { throw { kind: 'timeout' }; } });
  f.choices.push(0, 1);
  await f.commands.ask();
  assert.match(f.editor.preview, /超时.*解释当前行/);
  assert.equal(await f.commands.accept(), false);
  f.commands.cancel();
  assert.equal(f.editor.preview, undefined);
  assert.equal(f.doc.text, f.raw);
});

test('取消正在计时的请求，即使模型延迟返回也不再显示或写入', async () => {
  let resolve;
  const answer = new Promise(r => { resolve = r; });
  const f = fixture({ run: () => answer });
  f.choices.push(0, 1);
  const done = f.commands.ask();
  await new Promise(r => setImmediate(r));
  assert.match(f.editor.preview, /请求中/);
  f.commands.cancel();
  resolve('迟到的响应。');
  await done;
  assert.equal(f.editor.preview, undefined);
  assert.equal(f.flags.preview, false);
  assert.equal(f.doc.text, f.raw);
});
