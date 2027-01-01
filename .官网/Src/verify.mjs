import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const url = process.argv[2] ? pathToFileURL(process.argv[2]).href : new URL('../index.html', import.meta.url).href
const errors = []
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const digest = buffer => createHash('sha256').update(buffer).digest('hex')
const pageFor = async (width, height, hasTouch = false) => {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch, reducedMotion: 'reduce', colorScheme: 'light' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => {
    // Chrome 将导航交给下载管理器时会中止文档请求。文件内容另与页面上的摘要比对。
    if (request.url() === new URL('./JobsInlineAsk-installers.zip', url).href &&
        request.resourceType() === 'document' && request.failure()?.errorText === 'net::ERR_ABORTED') return
    errors.push(request.url())
  })
  page.on('request', request => {
    if (/^https?:/.test(request.url())) errors.push(request.url())
  })
  return page
}
async function verifyNavigation(page) {
  const {sections, links, invalidLinks} = await page.evaluate(() => {
    const sections = [...document.querySelectorAll('main > section:not(.hero)')].map(section => ({
      id: section.id,
      title: section.querySelector('h2')?.textContent.trim() || section.getAttribute('aria-label')
    }))
    const links = [...document.querySelectorAll('header nav a[href^="#"]:not([href="#top"])')].map(a => ({
      id: a.hash.slice(1),
      title: a.innerText.trim(),
      visible: a.getClientRects().length > 0,
      targets: document.querySelectorAll(a.hash).length
    }))
    const invalidLinks = [...document.links].filter(link => {
      if (link.hasAttribute('download')) return false
      if (!/^https?:$/.test(link.protocol) || link.origin === location.origin) return false
      return link.target !== '_blank' || !link.relList.contains('noopener') || link.relList.contains('opener')
    }).map(link => link.href)
    return {sections, links, invalidLinks}
  })
  assert.deepEqual(invalidLinks, [], '外链应在新标签页打开并隔离来源窗口')
  assert(sections.length && sections.every(({id, title}) => id && title))
  assert.deepEqual(links, sections.map(section => ({...section, visible: true, targets: 1})))
}
const fits = async page => {
  await verifyNavigation(page)
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth))
  assert(await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].every(a => document.getElementById(a.hash.slice(1)))))
}
async function clickKey(page, x, y, touch = false) {
  const keys = page.locator('#keys')
  await keys.scrollIntoViewIfNeeded()
  const rect = await keys.boundingBox()
  const position = { x: rect.width * x, y: rect.height * y }
  if (touch) await keys.tap({ position })
  else await keys.click({ position })
}

try {
  const page = await pageFor(1440, 960)
  await page.goto(url)
  const keys = page.locator('#keys')
  await keys.waitFor()
  await fits(page)
  const before = digest(await keys.screenshot())
  await keys.press('ArrowRight')
  assert.notEqual(digest(await keys.screenshot()), before)
  await keys.press('Home')
  const rect = await keys.boundingBox()
  await page.mouse.move(rect.x + 80, rect.y + 100)
  await page.mouse.down()
  await page.mouse.move(rect.x + 163, rect.y + 114, { steps: 4 })
  await page.mouse.up()
  assert.notEqual(digest(await keys.screenshot()), before)
  await page.click('#reset')

  await clickKey(page, .52, .29)
  await page.waitForSelector('#accept')
  await page.keyboard.press('Tab')
  assert.match(await page.textContent('#comment'), /访客/)
  await clickKey(page, .33, .27)
  await page.waitForSelector('#accept')
  assert.match(await page.textContent('#answer'), /trim/)
  await clickKey(page, .25, .49)
  assert.equal(await page.textContent('#comment'), '// trim?')
  assert.equal(await page.textContent('#answer'), '')
  await clickKey(page, .70, .34)
  await page.waitForSelector('#accept')
  await clickKey(page, .56, .52)
  assert.match(await page.textContent('#comment'), /先尝试/)
  await page.click('#try')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  assert.equal(await page.textContent('#answer'), '')
  await page.click('.modes [data-key=line]')
  await page.click('#accept')
  assert.match(await page.textContent('#status'), /已写入/)
  await page.click('[data-platform=win]')
  assert.match(await page.textContent('#filename'), /\.cmd$/)
  assert.match(await page.textContent('#platform-note'), /.发布包/)
  assert.match(await page.textContent('#install'), /只需保留所用系统/)
  await page.click('[data-platform=mac]')
  assert.match(await page.textContent('#filename'), /\.command$/)
  const downloaded = page.waitForEvent('download')
  await page.click('nav a[download]')
  const zip = await downloaded
  assert.equal(zip.suggestedFilename(), 'JobsInlineAsk-installers.zip')
  assert.equal(digest(await readFile(await zip.path())), await page.textContent('details code'))
  console.log('键盘、鼠标、等待中取消、预览与下载通过')

  const view = page.locator('#diagram-viewport')
  const visible = view.locator('svg:not([hidden])')
  const transform = () => visible.evaluate(node => node.style.transform)
  for (const index of ['0', '1', '2']) {
    await page.selectOption('#diagram-choice', index)
    assert.equal(await visible.count(), 1)
    assert(await visible.locator('.node').count() > 4)
    await view.press('+')
    assert.match(await transform(), /scale\(1\.25\)/)
    await view.press('ArrowRight')
    assert.match(await transform(), /translate\(32/)
    await view.press('Home')
    assert.match(await transform(), /scale\(1\)/)
  }
  await view.hover()
  await page.mouse.wheel(0, -150)
  await page.waitForFunction(() => !document.querySelector('#diagram-viewport svg:not([hidden])').style.transform.endsWith('scale(1)'))
  const zoom = await transform()
  const area = await view.boundingBox()
  await page.mouse.down({ button: 'middle' })
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2 - 50, { steps: 4 })
  await page.mouse.up({ button: 'middle' })
  assert.notEqual(await transform(), zoom)
  const after = await transform()
  await page.selectOption('#diagram-choice', '0')
  await page.selectOption('#diagram-choice', '2')
  assert.equal(await transform(), after)
  await page.click('[data-zoom=fit]')
  assert.equal(await page.locator('aside a:visible').count(), 2)
  await page.click('aside [href="#bottom"]')
  assert.equal(await page.locator('aside [href="#bottom"]').isVisible(), false)
  assert(await page.evaluate(() => Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) < 2))
  await page.click('aside [href="#top"]')
  assert.equal(await page.locator('aside [href="#top"]').isVisible(), false)
  assert.equal(await page.evaluate(() => scrollY), 0)
  await page.setViewportSize({ width: 1440, height: 5400 })
  await page.locator('aside').waitFor({ state: 'hidden' })
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await page.locator('aside').waitFor()
    await fits(page)
  }
  await page.emulateMedia({ colorScheme: 'dark' })
  await fits(page)
  await page.evaluate(() => document.querySelector('#keys').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.locator('.fallback').waitFor()
  await page.click('.fallback [data-key=line]')
  await page.click('#accept')
  assert.match(await page.textContent('#comment'), /访客/)
  console.log('流程图、长短页、宽窄屏、深色和 WebGL 上下文丢失回退通过')

  const mobile = await pageFor(390, 844, true)
  await mobile.goto(url)
  await clickKey(mobile, .52, .29, true)
  await mobile.tap('#accept')
  assert.match(await mobile.textContent('#comment'), /访客/)
  const frame = mobile.locator('#diagram-viewport')
  await frame.scrollIntoViewIfNeeded()
  const box = await frame.boundingBox()
  const cdp = await mobile.context().newCDPSession(mobile)
  for (const distance of [27, 54, 0]) {
    const touchPoints = distance ? [-1, 1].map(sign => ({ x: box.x + box.width / 2 + sign * distance, y: box.y + box.height / 2 })) : []
    await cdp.send('Input.dispatchTouchEvent', { type: !distance ? 'touchEnd' : distance === 27 ? 'touchStart' : 'touchMove', touchPoints })
  }
  assert.match(await frame.locator('svg:not([hidden])').evaluate(el => el.style.transform), /scale\(2/)
  await mobile.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  })
  await mobile.reload()
  await mobile.tap('.fallback [data-key=symbol]')
  await mobile.tap('#cancel')
  assert.equal(await mobile.textContent('#comment'), '// trim?')
  assert.deepEqual(errors, [])
  console.log('触控、双指缩放、无 WebGL 回退及离线资源检查通过')
} finally {
  await browser.close()
}
