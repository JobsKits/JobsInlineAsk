import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import logic from '../../项目代码/VSCode/src/question.js'

const here = name => new URL(name, import.meta.url)
const read = name => readFile(here(name), 'utf8')
const { version } = JSON.parse(await read('../../项目代码/VSCode/package.json'))
const { dependencies } = JSON.parse(await read('package.json'))
const { values: { pages, installers } } = parseArgs({
  options: { pages: { type: 'string' }, installers: { type: 'string' } }
})
const archive = 'JobsInlineAsk-installers.zip'
const output = here('../')
if (pages !== undefined || installers !== undefined) {
  assert(pages && installers, '发布官网必须同时指定 --pages 和 --installers')
  // 只向新目录写入四个公开文件，避免发布本地旧包、源码或依赖。
  await mkdir(pages)
  await copyFile(here('../Style.css'), resolve(pages, 'Style.css'))
  await copyFile(installers, resolve(pages, archive))
}
const destination = name => pages ? pathToFileURL(resolve(pages, name)) : new URL(name, output)
const zip = destination(archive)
const digest = buffer => createHash('sha256').update(buffer).digest('hex')
const member = name => execFileSync('unzip', ['-p', fileURLToPath(zip), '*/' + name])
const manual = member('JobsInlineAsk.vsix')
for (const file of ['MacOS/Install.command', 'WindowsOS/Install.ps1']) {
  const body = member(file).toString()
  const release = JSON.parse(body.match(/release_json='([^']+)'/)[1])
  const embedded = Buffer.from(body.match(/encoded='([^']+)'/)[1], 'base64')
  assert.equal(release.id, 'JobsKits.jobs-inline-ask')
  assert.equal(release.version, version)
  assert.equal(release.sha256, digest(embedded))
  assert.deepEqual(embedded, manual)
}
const sha256 = digest(await readFile(zip))
const charts = Array.from((await read('../../README.md')).matchAll(/^```mermaid\r?\n([\s\S]*?)^```/gm), m => m[1])
assert.equal(charts.length, 3, '请核对根 README 的两张安装图与问答流程图')

// 图表在构建时生成，访客双击首页也能离线查看。
const browser = await chromium.launch({ channel: 'chrome', headless: true })
let figures
try {
  const page = await browser.newPage()
  await page.addScriptTag({ path: fileURLToPath(here('node_modules/mermaid/dist/mermaid.min.js')) })
  figures = await page.evaluate(async sources => {
    mermaid.initialize({
      startOnLoad: false, theme: 'base', deterministicIds: true, deterministicIDSeed: 'jobs-ask',
      themeVariables: { primaryColor: '#eff3ff', primaryBorderColor: '#7b94ec', primaryTextColor: '#111f42', lineColor: '#56698e', edgeLabelBackground: '#fff', fontFamily: 'sans-serif' },
      flowchart: { htmlLabels: false, useMaxWidth: false, diagramPadding: 20, padding: 8, rankSpacing: 24, nodeSpacing: 28 }
    })
    const results = []
    for (const [i, source] of sources.entries()) {
      const { svg } = await mermaid.render('graph' + i, source)
      const template = document.createElement('template')
      template.innerHTML = svg
      const root = template.content.querySelector('svg')
      root.removeAttribute('height')
      root.removeAttribute('width')
      root.toggleAttribute('hidden', i !== 0)
      results.push(root.outerHTML)
    }
    return results.join('\n')
  }, [charts[2].replace('flowchart LR', 'flowchart TD'), charts[0], charts[1]])
} finally {
  await browser.close()
}
const page = (await read('Page.html')).replaceAll('{{version}}', version)
  .replace('{{sha256}}', sha256).replace('{{three}}', dependencies.three)
const line = page.match(/<div class="current"><span>(.+?) <span id="comment">/)[1].replace(/<\/?[ibe]>/g, '')
const examples = {}
for (const [key, marker, answer] of [
  ['line', '??', '去掉姓名首尾的空白，没有可用姓名时显示“访客”。'],
  ['symbol', 'trim?', 'trim() 返回去掉首尾空白的字符串，不改变原字符串。'],
  ['detail', '???', '先尝试读取姓名，再去掉首尾空白。如果用户或姓名为空，或姓名只含空白，就用“访客”。']
]) {
  const text = line + ' // ' + marker
  const q = logic.question({ languageId: 'javascript', lineAt: () => ({ text }) }, 0, 2)
  examples[key] = { marker: q.prefix + ' ' + q.marker, answer: q.prefix + ' ' + logic.format(q, answer).trim() }
}
const result = await build({
  absWorkingDir: fileURLToPath(here('./')), entryPoints: ['App.js'], bundle: true,
  format: 'iife', minify: true, legalComments: 'inline', target: 'es2020', write: false,
  define: { EXAMPLES: JSON.stringify(examples) },
  banner: { js: '/* Three.js\n' + await read('node_modules/three/LICENSE') + '*/' }
})
await writeFile(destination('index.html'), page.replace('{{figures}}', () => figures))
await writeFile(destination('App.js'), result.outputFiles[0].contents)
console.log('Jobs Inline Ask', version, 'ZIP SHA-256', sha256)
