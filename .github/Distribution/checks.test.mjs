import assert from 'node:assert/strict'
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {copy, exact, read, repo} from './checks.mjs'

test('校验资产清单与本产品的下载项', () => {
  assert.deepEqual(JSON.parse(read(repo, '.github/Distribution/assets.json')), ["JobsInlineAsk-installers.zip"])
})

test('只分发明列的普通文件，拦截缺失、额外文件、空文件、链接和越界路径', t => {
  const root = mkdtempSync(join(tmpdir(), 'checks-'))
  t.after(() => rmSync(root, {recursive: true, force: true}))
  writeFileSync(join(root, 'public'), 'fixture')
  exact(root, ['public'])
  assert.throws(() => exact(root, ['public', 'missing']))
  writeFileSync(join(root, 'unexpected'), '')
  assert.throws(() => exact(root, ['public']))
  assert.throws(() => read(root, 'unexpected'))
  assert.throws(() => read(root, '../public'))
  mkdirSync(join(root, 'out'))
  symlinkSync(join(root, 'public'), join(root, 'shortcut'))
  assert.throws(() => copy(root, join(root, 'out'), 'shortcut'))
})
