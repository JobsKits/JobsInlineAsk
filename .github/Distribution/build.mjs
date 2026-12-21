import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chmodSync, mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {command, copy, exact, read, repo, run, test} from './checks.mjs'

const extension = '代码/项目代码/VSCode'
const payload = '部署/公共组件/JobsInlineAsk'
const source = ['codex', 'core', 'definition', 'extension', 'i18n', 'network', 'question']
  .map(file => 'src/' + file + '.js')
const messages = ['', '.bo', '.de', '.es', '.fr', '.ja', '.ko', '.ru', '.zh-cn', '.zh-tw']
  .map(locale => 'package.nls' + locale + '.json')
const tests = ['codex', 'core', 'discovery', 'editor', 'i18n', 'question']
  .map(file => '测试/VSCode/' + file + '.test.js')
const scripts = ['部署/MacOS/Install.command', '部署/【MacOS】双击安装（快捷入口）.command',
  '部署/WindowsOS/Install.ps1', '部署/【WindowsOS】双击安装（快捷入口）.cmd']
const installTests = ['测试/安装/MacOS.test.js', '测试/安装/WindowsOS.Tests.ps1']
const deliverables = [...scripts, payload + '/JobsInlineAsk.vsix', payload + '/release.json',
  '部署/README.md', '部署/MacOS/README.md', '部署/WindowsOS/README.md']

function validatePackage(base, manifest) {
  const {id, version, sha256} = JSON.parse(read(base, payload + '/release.json'))
  assert.equal(id, 'JobsKits.jobs-inline-ask')
  assert.equal(id, manifest.publisher + '.' + manifest.name)
  assert.equal(version, manifest.version)
  const hash = createHash('sha256').update(read(base, payload + '/JobsInlineAsk.vsix')).digest('hex')
  assert.equal(sha256, hash)
}

function verifyVSIX(work) {
  const vsix = payload + '/JobsInlineAsk.vsix'
  const members = command(work, 'unzip', ['-Z1', vsix], true).trim().split('\n')
  const expected = ['extension.vsixmanifest', '[Content_Types].xml', 'extension/readme.md',
    'extension/package.json', ...[...source, ...messages].map(name => 'extension/' + name)]
  assert.deepEqual(members.sort(), expected.sort())
  command(work, 'unzip', ['-tq', vsix])
  for (const name of source) {
    const packaged = command(work, 'unzip', ['-p', vsix, 'extension/' + name], true)
    assert.equal(packaged, read(work, extension + '/' + name).toString())
  }
}

function runInstallerTests(base) {
  if (process.platform === 'darwin') {
    for (const name of scripts.filter(file => file.endsWith('.command'))) {
      command(base, 'zsh', ['-n', name])
    }
    test(base, [installTests[0]], 3)
  }
  const log = command(base, 'pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', installTests[1]], true)
  assert.match(log, /已通过 13 项离线测试/)
  console.log('通过 13 项 PowerShell 隔离安装测试')
}

await run(async (work, result) => {
  assert.ok(['darwin', 'win32'].includes(process.platform), '请用 macOS 打包，Windows 仅跑安装验收')
  for (const name of [...source, ...messages, 'README.md', 'package.json', '.vscodeignore', 'Tools/Release.cjs']) {
    copy(repo, work, extension + '/' + name)
  }
  const app = join(work, extension)
  const manifest = JSON.parse(read(app, 'package.json'))
  for (const name of [...tests, ...installTests, ...scripts, '部署/README.md', '部署/MacOS/README.md', '部署/WindowsOS/README.md']) {
    copy(repo, work, name)
  }
  for (const file of scripts.filter(file => file.endsWith('.command'))) chmodSync(join(work, file), 0o755)
  if (process.platform === 'darwin') test(work, tests, 45)
  const {parseLine} = createRequire(import.meta.url)(join(app, 'src/core.js'))
  for (let index = 0; index < 10000; index++) {
    const sample = 'const name = ' + index + ' // AdaptiveTheme??'
    assert.equal(parseLine(sample, 'javascript')?.symbol, 'AdaptiveTheme')
  }
  console.log('10000 次行尾标记解析通过')
  mkdirSync(join(work, payload), {recursive: true})
  command(app, 'npm', ['run', 'package'])
  validatePackage(work, manifest)
  if (process.platform === 'win32') {
    runInstallerTests(work)
    return
  }

  // 两个平台共享同一份 VSIX。只打包新生成的安装包与双端入口，保留可执行位和中文路径。
  verifyVSIX(work)
  const stage = join(work, 'stage')
  for (const name of deliverables) copy(work, stage, name)
  copy(repo, stage, '.github/Distribution/README.md', 'README.md')
  const archive = join(result, 'JobsInlineAsk-installers.zip')
  command(stage, 'python3', ['-m', 'zipfile', '-c', archive, 'README.md', '部署'])
  command(stage, 'python3', ['-m', 'zipfile', '-t', archive])
  const unpacked = join(work, 'unpacked')
  command(work, 'ditto', ['-x', '-k', archive, unpacked])
  exact(unpacked, [...deliverables, 'README.md'])
  for (const name of deliverables) assert.deepEqual(read(unpacked, name), read(work, name))
  validatePackage(unpacked, manifest)
  for (const name of installTests) copy(work, unpacked, name)
  runInstallerTests(unpacked)
})
