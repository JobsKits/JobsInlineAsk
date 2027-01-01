export function initDiagrams() {
  const section = document.querySelector('#diagrams')
  const choice = section.querySelector('#diagram-choice')
  const view = section.querySelector('#diagram-viewport')
  const diagrams = Array.from(view.querySelectorAll(':scope > svg'), svg => ({
    svg, x: 0, y: 0, zoom: 1
  }))
  const pointers = new Map()
  let active

  // 平移量按原图单位保存，窗口变化时仍以同一位置为中心。
  function fitScale() {
    const { width, height } = active.svg.viewBox.baseVal
    return Math.min(view.clientWidth / width, view.clientHeight / height)
  }

  function draw() {
    const scale = fitScale()
    if (!scale) return
    const { svg, zoom } = active
    const { width, height } = svg.viewBox.baseVal
    const limit = (value, size, frame) => {
      const reach = (size * zoom + frame / scale) / 2 - Math.min(64 / scale, size * zoom / 2)
      return Math.max(-reach, Math.min(reach, value))
    }
    active.x = limit(active.x, width, view.clientWidth)
    active.y = limit(active.y, height, view.clientHeight)
    svg.style.transform = `translate(${active.x * scale}px, ${active.y * scale}px) scale(${zoom})`
  }

  // 保持指针或双指中心下方的图形位置，同时允许双指平移。
  function move(ratio, from = { x: 0, y: 0 }, to = from) {
    const scale = fitScale()
    if (!scale) return
    const zoom = Math.max(0.5, Math.min(12, active.zoom * ratio))
    const factor = zoom / active.zoom
    active.x = active.x * factor + (to.x - from.x * factor) / scale
    active.y = active.y * factor + (to.y - from.y * factor) / scale
    active.zoom = zoom
    draw()
  }

  function select() {
    pointers.clear()
    view.classList.remove('dragging')
    active = diagrams[choice.value]
    for (const diagram of diagrams) diagram.svg.toggleAttribute('hidden', diagram !== active)
    draw()
  }

  const actions = {
    in: () => move(1.25),
    out: () => move(0.8),
    fit: () => {
      Object.assign(active, { x: 0, y: 0, zoom: 1 })
      draw()
    }
  }
  for (const button of section.querySelectorAll('[data-zoom]')) {
    button.addEventListener('click', actions[button.dataset.zoom])
  }
  const keys = {
    '+': actions.in, '=': actions.in, '-': actions.out, '0': actions.fit, Home: actions.fit,
    ArrowLeft: () => move(1, undefined, { x: -32, y: 0 }),
    ArrowRight: () => move(1, undefined, { x: 32, y: 0 }),
    ArrowUp: () => move(1, undefined, { x: 0, y: -32 }),
    ArrowDown: () => move(1, undefined, { x: 0, y: 32 })
  }
  view.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || !Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    keys[event.key]()
  })

  function point(event) {
    const rect = view.getBoundingClientRect()
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }
  }
  view.addEventListener('wheel', event => {
    event.preventDefault()
    const unit = [1, 16, view.clientHeight][event.deltaMode]
    move(Math.exp(-event.deltaY * unit * 0.002), point(event))
  }, { passive: false })

  function gesture() {
    const [a, b = a] = pointers.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  view.addEventListener('pointerdown', event => {
    if (event.button > 1 || pointers.size >= 2) return
    event.preventDefault()
    view.focus({ preventScroll: true })
    if (event.isTrusted) view.setPointerCapture(event.pointerId)
    const start = point(event)
    pointers.set(event.pointerId, { ...start, anchor: event.button === 1 ? start : null })
    view.classList.add('dragging')
  })
  view.addEventListener('pointermove', event => {
    const pointer = pointers.get(event.pointerId)
    if (!pointer) return
    const before = gesture()
    Object.assign(pointer, point(event))
    const after = gesture()
    if (pointer.anchor) return move(Math.exp((before.y - after.y) * 0.01), pointer.anchor)
    const ratio = before.distance > 1 && after.distance > 1 ? after.distance / before.distance : 1
    move(ratio, before, after)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    view.addEventListener(type, event => {
      pointers.delete(event.pointerId)
      if (!pointers.size) view.classList.remove('dragging')
    })
  }
  choice.addEventListener('change', select)
  select()
  new ResizeObserver(draw).observe(view)
}
