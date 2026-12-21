'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');
const cliPath = require.resolve('../../代码/项目代码/VSCode/src/codex');
const { executable, argsFor, run, classify } = require(cliPath);
const { localProxy } = require('../../代码/项目代码/VSCode/src/network');

// 使用本次测试的 Node 模拟命令，不依赖 Codex 安装、账号或网络。
const fake = (js, input = '', signal, timeout = 5000) =>
  run(process.execPath, ['-e', js], input, signal, timeout);
const snapshot = (host, port, enabled = 1) =>
  ['<dictionary> {', '  HTTPSEnable : ' + enabled, '  HTTPSProxy : ' + host,
    '  HTTPSPort : ' + port, '}'].join('\n');

test('显式 CLI 仅接受可执行文件的绝对路径，失败时不回落到其他程序', () => {
  assert.equal(executable(process.execPath), process.execPath);
  for (const candidate of ['./codex', __dirname, path.join(__dirname, '不存在的 CLI')]) {
    assert.throws(() => executable(candidate, process.execPath), { kind: 'missing' });
  }
});

test('参数限制只读、临时会话与工具，拒绝把模型名解释成额外选项', () => {
  const args = argsFor('model-1.2_test');
  assert.deepEqual(args.slice(0, 5), ['--ask-for-approval', 'never', 'exec', '--sandbox', 'read-only']);
  assert.deepEqual(args.slice(-3), ['--model', 'model-1.2_test', '-']);
  for (const arg of ['--ephemeral', '--ignore-user-config', '--skip-git-repo-check',
    'web_search="disabled"', 'project_doc_max_bytes=0', 'agents.enabled=false']) {
    assert.ok(args.includes(arg), arg);
  }
  for (const tool of ['shell_tool', 'unified_exec', 'hooks', 'apps', 'plugins']) {
    assert.equal(args[args.indexOf(tool) - 1], '--disable');
  }
  assert.ok(!argsFor().includes('--model'));
  for (const model of ['--trust', 'x -c', 'a;echo', 'a\nb', 'a'.repeat(101)]) {
    assert.throws(() => argsFor(model), { kind: 'failed' });
  }
});

test('真实子进程收到原样 stdin 和独立参数，运行目录为空且退出后被回收', async () => {
  const input = 'let value = "问号？？"\n$(echo x) ; $HOME | * 👋\n';
  const literal = '包含 空格 "$PATH" ; \\ | *';
  const source = `
    const fs = require('node:fs');
    const forbidden = ['OPENAI_API_KEY', 'CODEX_API_KEY', 'OPENAI_BASE_URL', 'NODE_OPTIONS', 'CODEX_THREAD_ID'];
    console.error('模拟诊断，不能混进答案');
    console.log(JSON.stringify({
      data: fs.readFileSync(0, 'utf8'),
      args: process.argv.slice(1),
      cwd: process.cwd(),
      files: fs.readdirSync('.'),
      removed: forbidden.every(k => !(k in process.env)),
      proxy: process.env.HTTPS_PROXY === 'http://127.0.0.1:32100'
    }));
  `;
  const result = await run(process.execPath, ['-e', source, literal], input, undefined, 5000, 'http://127.0.0.1:32100');
  const reply = JSON.parse(result);
  assert.equal(reply.data, input);
  assert.deepEqual(reply.args, [literal]);
  assert.deepEqual(reply.files, []);
  assert.equal(reply.removed, true);
  assert.equal(reply.proxy, true);
  assert.match(path.basename(reply.cwd), /^jobs-inline-/);
  assert.equal(fs.existsSync(reply.cwd), false);
});

test('代理只接受已启用的本机 HTTPS 地址和有效端口', () => {
  for (const host of ['localhost', '127.0.0.1', '::1']) {
    const expected = host === '::1' ? '[::1]' : host;
    assert.equal(localProxy({}, snapshot(host, 8080)), 'http://' + expected + ':8080');
  }
  for (const data of ['', snapshot('localhost', 8080, 0), snapshot('example.org', 443),
    snapshot('localhost.example.org', 8080), snapshot('localhost', 0),
    snapshot('localhost', 65536), snapshot('localhost', '8080.1'), snapshot('::1', 'abc')]) {
    assert.equal(localProxy({}, data), '');
  }
});

test('代理环境区分未设置与显式空值，不覆盖现有配置或绕过列表', () => {
  const output = snapshot('127.0.0.1', 8080);
  for (const key of ['HTTP_PROXY', 'https_proxy', 'ALL_PROXY', 'No_Proxy']) {
    for (const value of ['', 'http://localhost:1234']) {
      const env = Object.freeze({ [key]: value });
      assert.equal(localProxy(env, output), '');
    }
  }
});

test('请求在启动前或运行中取消都以 cancel 结束，超时另行分类', async () => {
  const delay = 'setTimeout(() => {}, 3000)';
  const controller = new AbortController();
  const pending = fake(delay, '', controller.signal);
  const timer = setTimeout(() => controller.abort(), 80);
  try {
    await assert.rejects(pending, { kind: 'cancel' });
    await assert.rejects(fake('process.exit(0)', '', controller.signal), { kind: 'cancel' });
  } finally {
    clearTimeout(timer);
  }
  await assert.rejects(fake(delay, '', undefined, 80), { kind: 'timeout' });
});

test('超量输出、命令缺失与子进程失败均返回受控错误，不回显原始诊断', async () => {
  await assert.rejects(fake('process.stdout.write("x".repeat(20000))'), { kind: 'bad' });
  await assert.rejects(run(path.join(__dirname, '无此可执行文件'), [], ''), { kind: 'missing' });
  for (const [message, kind] of [
    ['401 Unauthorized', 'login'], ['unknown feature', 'old'], ['network failure', 'failed'],
  ]) {
    const code = 'console.error(' + JSON.stringify(message) + '); process.exitCode = 1';
    await assert.rejects(fake(code), { kind, message: kind });
  }
  assert.equal(classify('Not logged in'), 'login');
  assert.equal(classify('unexpected argument'), 'old');
  assert.equal(classify(''), 'failed');
});

test('连接检查只探测帮助和登录，旧版缺少隔离参数时立即停止', async t => {
  const spawn = childProcess.spawn;
  const calls = [];
  let help = '--ignore-user-config --ephemeral';
  t.mock.method(childProcess, 'spawn', (file, args, options) => {
    calls.push(args);
    assert.equal(file, process.execPath);
    assert.equal(options.shell, false);
    const reply = args[0] === 'exec' ? help : 'Logged in';
    return spawn(process.execPath, ['-e', 'console.log(' + JSON.stringify(reply) + ')'], options);
  });
  // codex.js 在加载时解构 spawn，单独加载以免替身影响其他用例。
  const saved = require.cache[cliPath];
  delete require.cache[cliPath];
  try {
    const { check } = require(cliPath);
    await check(process.execPath);
    assert.deepEqual(calls, [['exec', '--help'], ['login', 'status']]);
    calls.length = 0;
    help = '--ephemeral';
    await assert.rejects(check(process.execPath), { kind: 'old' });
    assert.deepEqual(calls, [['exec', '--help']]);
  } finally {
    require.cache[cliPath] = saved;
  }
});
