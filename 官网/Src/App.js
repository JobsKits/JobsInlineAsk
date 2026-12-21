import { initDiagrams } from './Diagrams.js'
import { keyboard } from './Keyboard.js'

const $ = selector => document.querySelector(selector)
const examples = EXAMPLES
const modes = document.querySelectorAll('.modes button')
const status = $('#status')
const ask = $('#ask')
const accept = $('#accept')
const cancel = $('#cancel')
const code = $('#code')
const canvas = $('#keys')
let current = 'line'
let state = 'ready'
let timer

function display(next, message) {
  state = next
  $('#comment').textContent = state === 'accepted' ? examples[current].answer : examples[current].marker
  $('#answer').textContent = state === 'preview' ? '  ' + examples[current].answer.slice(3) : ''
  status.textContent = message
  ask.hidden = state === 'waiting' || state === 'preview'
  ask.textContent = state === 'ready' ? '预览解释' : '再问一次'
  accept.hidden = state !== 'preview'
  cancel.hidden = !ask.hidden
  for (const button of modes) button.setAttribute('aria-pressed', button.dataset.key === current)
  if (!canvas.hidden) {
    $('#stage-tip').textContent = ({
      waiting: '正在生成示例…', preview: '按 Tab 写入 · Esc 取消',
      accepted: '注释已写入示例', cancelled: '已取消，原文保留'
    })[state] || '拖动旋转 · 点按键帽试用'
  }
}

function run(key) {
  const transfer = [ask, accept, cancel].includes(document.activeElement)
  if (examples[key]) {
    clearTimeout(timer)
    current = key
    display('waiting', '请求中 · Esc 取消')
    timer = setTimeout(() => {
      display('preview', '灰字是预览，按 Tab 写入示例或按 Esc 取消。')
    }, 650)
  } else if (key === 'cancel' && !cancel.hidden) {
    clearTimeout(timer)
    display('cancelled', '已取消，原来的提问标记还在。')
  } else if (key === 'accept' && !accept.hidden) {
    display('accepted', '已写入示例，原代码保持不变。')
  } else {
    return false
  }
  if (transfer) (ask.hidden ? code : ask).focus({ preventScroll: true })
  return true
}

function fromKeyboard(key) {
  if (!run(key)) {
    $('#stage-tip').textContent = state === 'waiting' ? '请等预览出现后再按 Tab' : '先按 ?? 提问，再按 Tab 或 Esc'
    return
  }
  const rect = $('.controls').getBoundingClientRect()
  if (rect.bottom > innerHeight) $('#demo').scrollIntoView({ block: 'center' })
  code.focus({ preventScroll: true })
}
for (const button of modes) button.onclick = () => {
  run(button.dataset.key)
  code.focus({ preventScroll: true })
}
for (const button of document.querySelectorAll('.fallback button')) button.onclick = () => fromKeyboard(button.dataset.key)
$('#try').onclick = event => {
  event.preventDefault()
  run(current)
  code.focus({ preventScroll: true })
  $('#demo').scrollIntoView({ block: 'center' })
}
ask.onclick = () => run(current)
accept.onclick = () => run('accept')
cancel.onclick = () => run('cancel')
for (const region of [canvas, $('#demo')]) {
  region.addEventListener('keydown', event => {
    if (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || event.repeat) return
    const key = event.key
    if (key === ' ' && [code, canvas].includes(event.target)) {
      event.preventDefault()
      fromKeyboard(current)
    }
    if (key === 'Tab' && !accept.hidden && [canvas, code].includes(event.target)) {
      event.preventDefault()
      run('accept')
    }
    if (key === 'Escape' && run('cancel')) event.preventDefault()
  })
}
for (const button of document.querySelectorAll('[data-platform]')) {
  button.onclick = () => {
    const mac = button.dataset.platform === 'mac'
    for (const tab of document.querySelectorAll('[data-platform]')) tab.setAttribute('aria-pressed', button === tab)
    $('#filename').textContent = mac ? '【MacOS】双击安装（快捷入口）.command' : '【WindowsOS】双击安装（快捷入口）.cmd'
    $('#platform-note').textContent = mac ? '在终端查看安装结果。已安装同版或更高版本时会保留。' :
      '需要 PowerShell 5.1 或更高版本。若脚本受限，可在扩展面板选择「从 VSIX 安装」，打开部署目录下公共组件中的 JobsInlineAsk.vsix。'
  }
}
const updateJumps = () => { $('aside').hidden = document.documentElement.scrollHeight <= innerHeight + 1 }
new ResizeObserver(updateJumps).observe(document.body)
window.addEventListener('resize', updateJumps)
updateJumps()
initDiagrams()
keyboard(canvas, fromKeyboard)
