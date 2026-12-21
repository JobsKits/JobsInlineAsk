// 只在一次性副本中运行项目命令，拒绝从链接、旧安装包或运行目录补文件。
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export const repo = fileURLToPath(new URL('../../', import.meta.url))

export function read(base, name) {
  const path = checked(base, name)
  return readFileSync(path)
}

function checked(base, name) {
  let path = base
  for (const part of name.split('/')) {
    assert.ok(part && !['.', '..'].includes(part) && !part.includes('\\'), '非法相对路径')
    path = join(path, part)
    assert.ok(!lstatSync(path).isSymbolicLink(), '拒绝软链接 ' + name)
  }
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && stat.size > 0, '文件无效 ' + name)
  return path
}

export function copy(from, to, name, target = name) {
  const dest = join(to, target)
  mkdirSync(dirname(dest), {recursive: true})
  copyFileSync(checked(from, name), dest)
}

export function exact(base, names) {
  const actual = readdirSync(base, {recursive: true})
    .filter(name => !lstatSync(join(base, name)).isDirectory())
    .map(name => name.replaceAll('\\', '/'))
  assert.deepEqual(actual.sort(), [...names].sort())
  for (const name of names) checked(base, name)
}

export function command(cwd, exe, args, capture = false) {
  const opts = {cwd, encoding: 'utf8', timeout: 600000, maxBuffer: 8 << 20,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit']}
  if (exe === 'npm' && process.platform === 'win32') {
    return execFileSync('cmd.exe', ['/d', '/c', 'npm', ...args], opts)
  }
  return execFileSync(exe, args, opts)
}

export function test(cwd, tests, count) {
  const tap = command(cwd, process.execPath, ['--test', '--test-reporter=tap', ...tests], true)
  const passed = Number(tap.match(/^# pass (\d+)\s*$/m)?.[1])
  assert.equal(passed, count, '实际通过的用例数量有变，请核对清单')
  assert.match(tap, /^# skipped 0\s*$/m)
  console.log('通过', passed, '项测试')
}

export async function run(build) {
  const [, , target, ...extra] = process.argv
  assert.equal(extra.length, 0, '仅接收一个新建输出目录')
  const root = mkdtempSync(join(tmpdir(), 'JobsInlineAsk-'))
  try {
    const result = join(root, 'result')
    mkdirSync(result)
    await build(root, result)
    if (process.platform === 'win32') return
    const expected = JSON.parse(read(repo, '.github/Distribution/assets.json'))
    exact(result, expected)
    if (target) {
      const output = resolve(target)
      mkdirSync(output, {mode: 0o700})
      for (const name of expected) copy(result, output, name)
    }
    console.log('验收通过', expected)
  } finally {
    rmSync(root, {recursive: true, force: true})
  }
}
