import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// 键盘正面朝向局部 +Z。每一圈控制键帽的拔模角和边缘圆角。
function cap(width, depth) {
  const points = []
  const indices = []
  const rings = [
    [0, .045, .12], [.018, .012, .14], [.052, 0, .15],
    [.35, .06, .16], [.41, .076, .17], [.45, .103, .156],
    [.475, .145, .135], [.482, .19, .125], [.482, .24, .1]
  ]
  const steps = 12
  const count = 4 * steps
  for (const [row, [z, inset, radius]] of rings.entries()) {
    for (let j = 0; j < count; j++) {
      const corner = Math.floor(j / steps)
      const theta = (corner + j % steps / (steps - 1)) * Math.PI / 2
      const x = (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - inset - radius)
      const y = (corner < 2 ? 1 : -1) * (depth / 2 - inset - radius)
      points.push(x + radius * Math.cos(theta), y + radius * Math.sin(theta), z)
      if (!row) continue
      const a = row * count + j
      const b = row * count + (j + 1) % count
      indices.push(a - count, b - count, a, b - count, b, a)
    }
  }
  const start = (rings.length - 1) * count
  for (let i = 1; i < count - 1; i++) indices.push(start, start + i, start + i + 1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function surface(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * 230)
  canvas.height = Math.round(h * 230)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / w, canvas.height / h)
  paint(ctx, w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
}

function buildPad() {
  const pad = new THREE.Group()
  const keys = []
  function box(w, h, d, r, color, z) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r),
      new THREE.MeshStandardMaterial({ color, roughness: .56 }))
    mesh.position.z = z
    pad.add(mesh)
    return mesh
  }
  const shadow = surface(7, 5.5, (ctx, w, h) => {
    ctx.shadowColor = '#16255191'
    ctx.shadowBlur = 97
    ctx.fillStyle = '#18254593'
    ctx.beginPath()
    ctx.roundRect((w - 4.05) / 2, (h - 2.66) / 2, 4.05, 2.66, .38)
    ctx.fill()
  })
  shadow.position.set(.07, -.09, -.32)
  pad.add(shadow)
  box(4.33, 3.05, .23, .115, '#96a3bb', -.155)
  box(4.38, 3.11, .19, .09, '#45516e', -.07)
  box(4.46, 3.18, .37, .184, '#e2e9f9', .115)
  box(4.07, 2.68, .12, .06, '#303c5b', .262).position.y = .075
  const deck = surface(3.79, .2, (ctx, w, h) => {
    ctx.fillStyle = '#536580'
    ctx.font = '700 .119px monospace'
    ctx.textBaseline = 'middle'
    ctx.fillText('JOBS  /  INLINE ASK', .01, h / 2)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#9caac1', '#91a1bb', '#2a5dff'][i]
      ctx.beginPath()
      ctx.arc(w - .4 + i * .17, .1, .045, 0, 2 * Math.PI)
      ctx.fill()
    }
  })
  deck.position.set(0, -1.39, .303)
  pad.add(deck)

  function key(id, x, y, w, label, color, ink, size) {
    const group = new THREE.Group()
    group.position.set(x, y + .075, id === 'line' ? .51 : .38)
    group.userData = { id, rest: group.position.z }
    const body = new THREE.Mesh(cap(w, 1.237), new THREE.MeshStandardMaterial({ color, roughness: .55 }))
    body.castShadow = true
    body.receiveShadow = true
    body.userData.key = group
    group.add(body)
    const print = surface(w - .2, .95, (ctx, width, height) => {
      ctx.fillStyle = ink
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.font = 'bold ' + size + 'px Arial, sans-serif'
      if (id === 'accept') {
        ctx.textAlign = 'left'
        ctx.fillText(label, .17, height / 2 + .022)
        ctx.strokeStyle = ink
        ctx.lineWidth = .037
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.translate(width - .4, height / 2)
        ctx.beginPath()
        ctx.moveTo(-.22, 0); ctx.lineTo(.11, 0)
        ctx.moveTo(.01, -.105); ctx.lineTo(.115, 0); ctx.lineTo(.01, .105)
        ctx.moveTo(.2, -.13); ctx.lineTo(.2, .13)
        ctx.stroke()
      } else {
        ctx.fillText(label, width / 2, height / 2 + .025, width - .1)
      }
    })
    print.position.z = .484
    group.add(print)
    pad.add(group)
    keys.push(body)
  }
  const ink = '#1e3057'
  key('symbol', -1.304, .651, 1.238, '//', '#f4f7ff', ink, .49)
  key('line', 0, .651, 1.238, '??', '#284ff4', 'white', .51)
  key('detail', 1.304, .651, 1.238, '???', '#b5c8ff', '#213f94', .4)
  key('cancel', -1.304, -.651, 1.238, 'Esc', '#bbcafa', ink, .31)
  key('accept', .652, -.651, 2.542, 'Tab', '#f7f9ff', ink, .34)
  return { pad, keys }
}

export function keyboard(canvas, trigger) {
  const fallback = document.querySelector('.fallback')
  const reset = document.querySelector('#reset')
  const tip = document.querySelector('#stage-tip')
  const stage = canvas.parentElement
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = true
  let lost = false
  let frame = 0
  let renderer
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
    if (!gl) return
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  } catch {
    return
  }
  renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-3.25, 3.25, 2.2, -2.2, .01, 35)
  camera.position.z = 10
  const { pad, keys } = buildPad()
  const sun = new THREE.DirectionalLight(0xfffbf2, 2.05)
  sun.position.set(-3, 6, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = .018
  for (const mesh of pad.children) if (mesh.isMesh && !mesh.material.transparent) mesh.receiveShadow = true
  const rim = new THREE.DirectionalLight(0xcbd9ff, 1.22)
  rim.position.set(3, -2, 1.5)
  scene.add(pad, new THREE.HemisphereLight(0xffffff, 0xc1cffe, 1.41), sun, rim)

  const hit = new THREE.Raycaster()
  const home = () => {
    pad.rotation.set(-.7, -.17, -.32, 'XYZ')
    pad.position.set(.08, -.18, 0)
    pad.scale.setScalar(1)
    draw()
  }
  function draw() {
    if (!frame && visible && !document.hidden && !lost) frame = requestAnimationFrame(render)
  }
  function render(time) {
    frame = 0
    if (lost || !visible || document.hidden) return
    for (const { parent } of keys) {
      const { rest, pressed } = parent.userData
      const t = (time - pressed) / 220
      const moving = !motion.matches && t >= 0 && t < 1
      parent.position.z = rest - (moving ? .125 * Math.sin(t * Math.PI) : 0)
      if (moving) draw()
    }
    renderer.render(scene, camera)
  }
  function resize() {
    renderer.setSize(stage.clientWidth, stage.clientHeight, false)
    draw()
  }
  function showScene() {
    canvas.hidden = false
    fallback.hidden = true
    reset.hidden = false
    tip.textContent = '拖动旋转 · 点按键帽试用'
    resize()
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    lost = true
    canvas.hidden = true
    fallback.hidden = false
    reset.hidden = true
    tip.textContent = '点按键帽试用'
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    showScene()
  })
  new ResizeObserver(resize).observe(stage)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) draw()
  }).observe(stage)
  document.addEventListener('visibilitychange', draw)
  reset.onclick = home
  home()
  showScene()

  let drag = null
  function rotate(x, y) {
    pad.rotation.z += x
    pad.rotation.x = THREE.MathUtils.clamp(pad.rotation.x + y, -1.17, -.15)
    const tilt = Math.abs(Math.sin(pad.rotation.z))
    pad.scale.setScalar(1 - Math.max(0, tilt - .32) * .37 - Math.max(0, .7 + pad.rotation.x) * .16)
    draw()
  }
  function target(event) {
    const r = canvas.getBoundingClientRect()
    const point = new THREE.Vector2((event.clientX - r.left) / r.width * 2 - 1,
      1 - (event.clientY - r.top) / r.height * 2)
    hit.setFromCamera(point, camera)
    return hit.intersectObjects(keys, false)[0]?.object.parent
  }
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    drag = { x: event.clientX, y: event.clientY, moved: false }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    if (!event.isPrimary) return
    if (!drag) {
      canvas.style.cursor = target(event) ? 'pointer' : 'grab'
      return
    }
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    canvas.style.cursor = 'grabbing'
    drag = { x: event.clientX, y: event.clientY, moved: true }
    rotate(dx * .009, dy * .009)
  })
  canvas.addEventListener('pointerup', event => {
    if (!event.isPrimary || !drag) return
    const key = !drag.moved && target(event)
    drag = null
    canvas.style.cursor = key ? 'pointer' : 'grab'
    if (key) {
      key.userData.pressed = performance.now()
      draw()
      trigger(key.userData.id)
    }
  })
  canvas.addEventListener('lostpointercapture', () => { drag = null })
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Home') home()
    else if (event.key === 'ArrowLeft') rotate(-.14, 0)
    else if (event.key === 'ArrowRight') rotate(.14, 0)
    else if (event.key === 'ArrowUp') rotate(0, -.1)
    else if (event.key === 'ArrowDown') rotate(0, .1)
    else return
    event.preventDefault()
  })
}
