'use strict';

const vs = require('vscode');
const cli = require('./codex');
const { parseLine } = require('./core');
const { definition } = require('./definition');
const { question, prompt, format } = require('./question');
const { systemProxy } = require('./network');
const { t } = require('./i18n');

const id = 'jobsInlineAsk';
const msg = key => t(vs.env.language, key);
const config = () => vs.workspace.getConfiguration(id);
const setting = key => config().get(key);
const contextFlag = (name, value) => vs.commands.executeCommand('setContext', id + '.' + name, value);
const errorMessage = e => vs.window.showWarningMessage(msg(e?.kind || 'failed'));
const eligible = editor => editor && vs.workspace.isTrusted && !vs.env.remoteName
  && ['file', 'untitled'].includes(editor.document.uri.scheme) && editor.selections.length === 1
  && editor.selection.isEmpty;

function executable() {
  const root = vs.extensions.getExtension('openai.chatgpt')?.extensionPath;
  return cli.executable(setting('cliPath'), root);
}

function activate(ctx) {
  const keep = (...items) => ctx.subscriptions.push(...items);
  const register = (name, fn) => keep(vs.commands.registerCommand(id + '.' + name, fn));
  const status = vs.window.createStatusBarItem(vs.StatusBarAlignment.Right, 105);
  const output = vs.window.createOutputChannel('Jobs Inline Ask', { log: true });
  const preview = vs.window.createTextEditorDecorationType({
    after: { color: new vs.ThemeColor('editorGhostText.foreground'), fontStyle: 'italic', margin: '0 0 0 0.6em' },
    rangeBehavior: vs.DecorationRangeBehavior.ClosedClosed
  });
  const feedback = vs.window.createTextEditorDecorationType({
    after: {
      color: new vs.ThemeColor('editorInfo.foreground'),
      margin: '0 0 0 0.8em'
    },
    rangeBehavior: vs.DecorationRangeBehavior.ClosedClosed
  });
  status.name = 'Jobs Inline Ask';
  const state = ctx.workspaceState;
  let current, timer, dialog = false;

  function clear() {
    clearTimeout(timer);
    if (!current) return;
    const job = current;
    current = undefined;
    clearTimeout(job.tick);
    job.controller.abort();
    job.editor.setDecorations(preview, []);
    job.editor.setDecorations(feedback, []);
    status.hide();
    void contextFlag('preview', false);
    void contextFlag('active', false);
  }

  function hint(job, text) {
    job.editor.setDecorations(feedback, [{
      range: job.range, hoverMessage: new vs.MarkdownString().appendText(text),
      renderOptions: { after: { contentText: text } }
    }]);
  }

  function progress(job, started) {
    if (!valid(job) || job.answer || job.failed) return;
    const elapsed = Math.floor((Date.now() - started) / 1000);
    const text = msg('requesting').replace('{0}', String(elapsed));
    hint(job, text);
    status.text = '$(loading~spin) ' + text;
    job.tick = setTimeout(() => progress(job, started), 1000);
  }

  function valid(job) {
    const e = job.editor;
    return current === job && e === vs.window.activeTextEditor && eligible(e)
      && e.document.version === job.version && e.selection.active.isEqual(job.at)
      && e.document.lineAt(job.q.line).text === job.q.text;
  }

  async function choose(key, options) {
    dialog = true;
    try {
      return await vs.window.showInformationMessage(msg(key), { modal: true }, ...options.map(msg));
    } finally { dialog = false; }
  }

  async function authorize(job) {
    const inFolder = !!vs.workspace.getWorkspaceFolder(job.editor.document.uri);
    let persistent = inFolder && state.get('allowed', false);
    if (!persistent) {
      const choice = await choose('consent', inFolder ? ['allow', 'once'] : ['once']);
      if (!valid(job) || !choice) throw cli.fail('cancel');
      persistent = inFolder && choice === msg('allow');
    }
    const local = await systemProxy();
    if (!valid(job)) throw cli.fail('cancel');
    let use = persistent ? state.get('systemProxy') : undefined;
    if (local && use === undefined) {
      const picked = await choose('proxy', ['useProxy', 'inherit']);
      if (!picked || !valid(job)) throw cli.fail('cancel');
      use = picked === msg('useProxy');
    }
    if (persistent) {
      await state.update('systemProxy', use);
      await state.update('allowed', true);
    }
    return use ? local : '';
  }

  async function ask(editor, manual) {
    if (dialog) return;
    clear();
    if (!eligible(editor)) {
      if (manual) void errorMessage(cli.fail('blocked'));
      return;
    }
    const doc = editor.document;
    const at = editor.selection.active;
    let job;
    try {
      const q = question(doc, at.line, setting('contextLines'));
      if (!manual && at.character < q.start + q.marker.length) return;
      const range = new vs.Range(q.line, q.start, q.line, q.start + q.marker.length);
      job = { editor, at, q, range, version: doc.version, controller: new AbortController() };
      current = job;
      const file = executable();
      if (!state.get('allowed', false)) hint(job, msg('waiting'));
      const proxy = await authorize(job);
      if (!valid(job)) return;
      const signal = job.controller.signal;
      void contextFlag('active', true);
      progress(job, Date.now());
      status.command = id + '.cancel';
      status.tooltip = msg('cancel');
      status.show();
      const source = q.symbol ? await definition(vs, doc, q, signal) : '';
      if (!valid(job)) return;
      const input = prompt(q, source);
      const args = cli.argsFor(setting('model'));
      const log = String(Date.now());
      output.info(log + (proxy ? ' cli: HTTPS_PROXY unset -> system loopback, child only' : ' cli: inherited network'));
      let raw;
      try {
        raw = await cli.run(file, args, input, signal, 90000, proxy);
        output.info(log + ' cli: ok');
      } catch (err) {
        output.warn(log + ' cli: ' + (err.kind || 'failed'));
        throw err;
      } finally { output.info(log + ' cli: ended, parent environment unchanged'); }
      if (!valid(job)) return;
      clearTimeout(job.tick);
      const answer = format(q, raw, source);
      const tip = new vs.MarkdownString().appendText(answer.trim() + '\n\n' + msg('accept'));
      editor.setDecorations(feedback, []);
      editor.setDecorations(preview, [{
        range, hoverMessage: tip, renderOptions: { after: { contentText: '→ ' + answer.trim() + '  ⇥ Tab' } }
      }]);
      job.answer = answer;
      output.info(log + ' preview: ready');
      status.text = '$(check) ' + msg('accept');
      status.tooltip = tip;
      status.command = id + '.accept';
      await contextFlag('preview', true);
    } catch (err) {
      if (err.kind === 'cancel' || (job && job !== current)) return;
      if (job && valid(job)) {
        clearTimeout(job.tick);
        job.failed = true;
        const text = msg(err.kind || 'failed') + '  ' + msg('retry');
        output.warn('preview: ' + (err.kind || 'failed'));
        hint(job, text);
        status.hide();
        void contextFlag('active', true);
      }
      void errorMessage(err);
    } finally {
      if (job && current === job && !job.answer && !job.failed) clear();
    }
  }

  async function accept() {
    const job = current;
    if (!job?.answer) return false;
    if (!valid(job)) { clear(); return false; }
    const { q, editor, answer } = job;
    clear();
    const range = new vs.Range(q.line, q.start, q.line, q.start + q.marker.length);
    const ok = await editor.edit(edit => edit.replace(range, answer), { undoStopBefore: true, undoStopAfter: true });
    if (!ok) void errorMessage(cli.fail('conflict'));
    return ok;
  }

  function changed(event) {
    const editor = vs.window.activeTextEditor;
    if (!editor || editor.document !== event.document || !event.contentChanges.length) return;
    clear();
    if (dialog || event.reason || event.contentChanges.length !== 1 || !setting('auto')) return;
    const change = event.contentChanges[0];
    if (!change.text || /[\r\n]/.test(change.text) || !change.range.isSingleLine) return;
    const row = change.range.start.line;
    const text = event.document.lineAt(row).text;
    if (text.length > 2400 || !parseLine(text, event.document.languageId)) return;
    if (change.range.start.character + change.text.length < text.trimEnd().length) return;
    const version = editor.document.version;
    timer = setTimeout(() => {
      if (editor === vs.window.activeTextEditor && editor.document.version === version
        && editor.selection.active.line === row && editor.selection.active.character >= text.trimEnd().length) {
        void ask(editor, false);
      }
    }, 600);
  }

  register('ask', () => ask(vs.window.activeTextEditor, true));
  register('accept', accept);
  register('cancel', clear);
  register('check', async () => {
    try {
      await cli.check(executable());
      void vs.window.showInformationMessage(msg('ready'));
    } catch (err) { void errorMessage(err); }
  });
  register('revoke', async () => {
    clear();
    await state.update('allowed', undefined);
    await state.update('systemProxy', undefined);
    void vs.window.showInformationMessage(msg('revoked'));
  });
  for (const enabled of [true, false]) {
    register(enabled ? 'resume' : 'pause', async () => {
      clear();
      await config().update('auto', enabled, vs.ConfigurationTarget.Global);
      void vs.window.showInformationMessage(msg(enabled ? 'enabled' : 'disabled'));
    });
  }
  keep(vs.workspace.onDidChangeTextDocument(changed),
    vs.window.onDidChangeActiveTextEditor(clear),
    vs.window.onDidChangeTextEditorSelection(e => {
      if (current?.editor === e.textEditor && !valid(current)) clear();
    }),
    vs.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration(id)) clear(); }),
    new vs.Disposable(clear), status, preview, feedback, output);
}

module.exports = { activate };
