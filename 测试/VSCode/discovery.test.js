'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../../代码/项目代码/VSCode/src/codex'), 'utf8');

// 在内存中模拟 Windows 路径、架构和 npm 目录，不依赖测试机上的 CLI。
function discover(files, env, arch = 'x64', platform = 'win32') {
  const win = platform === 'win32';
  const fixture = { exports: {} };
  const modules = {
    'node:path': win ? path.win32 : path.posix,
    'node:os': { homedir: () => win ? 'C:\\Users\\Tester' : '/home/test' },
    'node:fs': {
      constants: fs.constants,
      existsSync: dir => files.some(file => file.startsWith(dir + '\\')),
      accessSync(file) { if (!files.includes(file)) throw new Error('missing'); },
      statSync: () => ({ isFile: () => true })
    },
    'node:child_process': { spawn: () => assert.fail('路径检查不应启动进程') }
  };
  vm.runInNewContext(source, { module: fixture, require: key => modules[key], process: { platform, arch, env } });
  return fixture.exports.executable;
}

const appData = 'C:\\Users\\中文 名!\\AppData\\Roaming';
const npm = appData + '\\npm';
const scope = npm + '\\node_modules\\@openai';
const ext = 'C:\\VS Code\\extensions\\openai.chatgpt';
const x64 = '\\vendor\\x86_64-pc-windows-msvc\\bin\\codex.exe';
const arm64 = '\\vendor\\aarch64-pc-windows-msvc\\bin\\codex.exe';

test('WindowsOS 在 PATH 外定位 APPDATA 下的 npm 平台包，忽略 cmd 包装器', () => {
  const cli = scope + '\\codex\\node_modules\\@openai\\codex-win32-x64' + x64;
  const find = discover([npm + '\\codex.cmd', cli], { APPDATA: appData });
  assert.equal(find(), cli);
  assert.throws(() => find(npm + '\\codex.cmd'), { kind: 'missing' });
});

test('WindowsOS 识别带引号的 Path 及扁平 npm 布局，只选对应架构', () => {
  const other = scope + '\\codex-win32-x64' + x64;
  const native = scope + '\\codex-win32-arm64' + arm64;
  const env = { Path: 'relative;"' + npm + '";' };
  assert.equal(discover([other, native], env, 'arm64')(), native);
  assert.throws(() => discover([other], env, 'arm64')(), { kind: 'missing' });
});

test('WindowsOS 支持旧版 vendor、独立可执行文件和 WinGet 路径，显式值优先', () => {
  const legacy = scope + '\\codex' + x64.replace('\\bin\\', '\\codex\\');
  const cli = 'D:\\Tools\\codex.exe';
  const link = 'D:\\Local\\Microsoft\\WinGet\\Links\\codex.exe';
  assert.equal(discover([legacy], { NPM_CONFIG_PREFIX: npm })(), legacy);
  assert.equal(discover([cli, legacy], { PATH: 'D:\\Tools', APPDATA: appData })(), cli);
  const find = discover([cli, link], { LOCALAPPDATA: 'D:\\Local' });
  assert.equal(find(), link);
  assert.equal(find(cli), cli);
  assert.throws(() => find('\\relative\\codex.exe'), { kind: 'missing' });
});

test('WindowsOS 和 MacOS 使用官方扩展对应系统与架构的内置 CLI', () => {
  for (const [arch, cpu] of [['x64', 'x86_64'], ['arm64', 'aarch64']]) {
    const win = ext + '\\bin\\windows-' + cpu + '\\codex.exe';
    const mac = '/extensions/openai.chatgpt/bin/macos-' + cpu + '/codex';
    assert.equal(discover([win], {}, arch)('', ext), win);
    assert.equal(discover([mac], {}, arch, 'darwin')('', '/extensions/openai.chatgpt'), mac);
  }
});

test('MacOS 从 Finder 启动时可找常用 Homebrew / npm 入口，保留已有 PATH 优先级', () => {
  const dirs = ['/opt/homebrew/bin', '/usr/local/bin', '/home/test/.npm-global/bin',
    '/home/test/.local/bin', '/home/test/.volta/bin', '/custom/npm/bin', '/nvm/bin'];
  const env = { PATH: '/usr/bin:/bin', npm_config_prefix: '/custom/npm', NVM_BIN: '/nvm/bin' };
  for (const dir of dirs) {
    const cli = dir + '/codex';
    assert.equal(discover([cli], env, 'arm64', 'darwin')(), cli);
  }
  const custom = '/chosen/bin/codex';
  assert.equal(discover([custom, '/usr/local/bin/codex'], { PATH: '/chosen/bin' }, 'x64', 'darwin')(), custom);
});
