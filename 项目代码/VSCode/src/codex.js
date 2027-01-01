'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const fail = kind => Object.assign(new Error(kind), { kind });

function absolute(file) {
  return typeof file === 'string' && path.isAbsolute(file)
    && (process.platform !== 'win32' || path.parse(file).root.length > 1);
}

// Windows 上的 npm 入口通常是 codex.cmd。直接定位同一安装目录中的原生程序，不经过命令解释器。
function* windowsNpmFiles(dir, cpu) {
  const scope = path.join(dir, 'node_modules', '@openai');
  if (!fs.existsSync(scope)) return;
  const base = path.join(scope, 'codex');
  const target = 'codex-win32-' + process.arch;
  const packages = [path.join(base, 'node_modules', '@openai', target), path.join(scope, target), base];
  for (const pkg of packages) {
    const vendor = path.join(pkg, 'vendor', cpu + '-pc-windows-msvc');
    yield path.join(vendor, 'bin', 'codex.exe');
    yield path.join(vendor, 'codex', 'codex.exe');
  }
}

function* candidateFiles(extensionRoot) {
  const { env, arch, platform } = process;
  const win = platform === 'win32';
  const cpu = { x64: 'x86_64', arm64: 'aarch64' }[arch];
  const name = win ? 'codex.exe' : 'codex';
  const dirs = (env.PATH || env.Path || '').split(path.delimiter);
  const home = os.homedir();
  const prefix = env.npm_config_prefix || env.NPM_CONFIG_PREFIX;
  if (win) {
    dirs.push(prefix, path.join(home, '.local', 'bin'));
    if (env.APPDATA) dirs.push(path.join(env.APPDATA, 'npm'));
    if (env.LOCALAPPDATA) dirs.push(path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'));
    if (env.ProgramFiles) dirs.push(path.join(env.ProgramFiles, 'nodejs'));
  } else {
    dirs.push('/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.local', 'bin'),
      path.join(home, '.npm-global', 'bin'), env.NVM_BIN, path.join(home, '.volta', 'bin'));
    if (prefix) dirs.push(path.join(prefix, 'bin'));
  }
  for (const entry of new Set(dirs)) {
    const dir = win ? entry?.replace(/^"(.*)"$/, '$1') : entry;
    if (!absolute(dir)) continue;
    yield path.join(dir, name);
    if (win && cpu) yield* windowsNpmFiles(dir, cpu);
  }
  if (cpu && absolute(extensionRoot) && (win || platform === 'darwin')) {
    yield path.join(extensionRoot, 'bin', (win ? 'windows-' : 'macos-') + cpu, name);
  }
}

function executable(setting = '', extensionRoot) {
  const files = setting ? [setting] : candidateFiles(extensionRoot);
  for (const file of files) {
    if (!absolute(file) || (process.platform === 'win32' && !/\.exe$/i.test(file))) continue;
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile()) return file;
    } catch { /* 继续探测其他安装位置 */ }
  }
  throw fail('missing');
}

function argsFor(model = '') {
  const args = ['--ask-for-approval', 'never', 'exec', '--sandbox', 'read-only', '--skip-git-repo-check',
    '--ignore-user-config', '--ephemeral', '--color', 'never'];
  for (const config of ['project_doc_max_bytes=0', 'web_search="disabled"', 'model_reasoning_effort="low"',
    'skills.include_instructions=false', 'skills.bundled.enabled=false', 'agents.enabled=false']) {
    args.push('-c', config);
  }
  for (const feature of ['shell_tool', 'unified_exec', 'apps', 'plugins', 'hooks', 'view_image',
    'image_generation', 'browser_use', 'computer_use', 'memories']) args.push('--disable', feature);
  if (model) {
    if (!/^[a-zA-Z0-9][\w.-]{0,99}$/.test(model)) throw fail('failed');
    args.push('--model', model);
  }
  return [...args, '-'];
}

function classify(stderr) {
  if (/not logged|401 unauthorized|sign.in required|login required|invalid authentication|authentication required|refresh token|missing.*api.key/i.test(stderr)) return 'login';
  if (/unknown feature|unrecognized|unexpected argument|unknown option/i.test(stderr)) return 'old';
  return 'failed';
}

// 只把提示送入标准输入。CLI 负责登录，错误和源码都不写入扩展日志。
async function run(file, args, input, signal, timeout = 90000, proxy = "") {
  if (signal?.aborted) throw fail('cancel');
  const cwd = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'jobs-inline-'));
  try {
    return await new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(fail('cancel'));
      const env = { ...process.env };
      if (proxy) env.HTTPS_PROXY = proxy;
      for (const key of ['CODEX_API_KEY', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'CODEX_THREAD_ID',
        'CODEX_INTERNAL_ORIGINATOR_OVERRIDE', 'CODEX_CI', 'ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS']) delete env[key];
      const pathKey = Object.keys(env).find(key => key.toUpperCase() === 'PATH') || 'PATH';
      const defaults = process.platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin'] : [];
      env[pathKey] = [path.dirname(file), env[pathKey], ...defaults].filter(Boolean).join(path.delimiter);
      const child = spawn(file, args, { cwd, env, shell: false, windowsHide: true, detached: process.platform !== 'win32' });
      let stdout = '', stderr = '', stopped, force;
      function kill(sig) {
        if (!child.pid) return;
        try {
          if (process.platform === 'win32') child.kill(sig);
          else process.kill(-child.pid, sig);
        } catch { /* 进程可能已经退出 */ }
      }
      function stop(reason) {
        if (stopped) return;
        stopped = reason;
        kill('SIGTERM');
        force = setTimeout(() => kill('SIGKILL'), 900);
      }
      const abort = () => stop('cancel');
      const timer = setTimeout(() => stop('timeout'), timeout);
      signal?.addEventListener('abort', abort, { once: true });
      child.stdout.setEncoding('utf8').on('data', s => {
        if (stdout.length < 16384) stdout += s;
        if (stdout.length >= 16384) stop('bad');
      });
      child.stderr.setEncoding('utf8').on('data', s => { stderr = (stderr + s).slice(-8192); });
      child.stdin.on('error', () => {}); // 旧版 CLI 可能在读 stdin 前返回。
      child.once('error', err => { stopped ||= err.code === 'ENOENT' ? 'missing' : 'failed'; });
      child.once('close', code => {
        clearTimeout(timer);
        clearTimeout(force);
        signal?.removeEventListener('abort', abort);
        if (stopped) reject(fail(stopped));
        else if (code !== 0) reject(fail(classify(stderr)));
        else resolve(stdout.trim());
      });
      child.stdin.end(input);
    });
  } finally {
    await fs.promises.rmdir(cwd).catch(() => {});
  }
}

async function check(file, signal) {
  const help = await run(file, ['exec', '--help'], '', signal, 10000);
  if (!help.includes('--ignore-user-config') || !help.includes('--ephemeral')) throw fail('old');
  await run(file, ['login', 'status'], '', signal, 10000);
}

module.exports = { executable, argsFor, run, check, fail, classify };
