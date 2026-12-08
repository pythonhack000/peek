// The 3D stage: renderer, the arena built from walkable cells, and the robot agents.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

// Cloud9 studio look: light concrete, white walls, Cloud9 blue trim; the pro in Cloud9 blue, enemies in red.
export const COL = { pro: 0x00aeef, mate: 0x2a2a2a, enemy: 0xff4655, spike: 0xffd23f, wall: 0xffffff, band: 0x00aeef, floor: 0xf2f6f9 }
export const PIXEL = 0.5   // the 3D view is drawn at about a third of the screen resolution and scaled up in crisp pixels
export const AGENT_HEIGHT = 1.7

export function makeStage(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
  renderer.setPixelRatio(PIXEL)
  renderer.setClearColor(0x000000, 0)
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  host.prepend(renderer.domElement)
  const labels = new CSS2DRenderer(); labels.setSize(innerWidth, innerHeight); labels.domElement.className = 'labels'; host.prepend(labels.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x7fd6f7, 160, 320)
  startSky()
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 500)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4d0, 1.6))
  const key = new THREE.DirectionalLight(0xffffff, 2.2)
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 })
  scene.add(key, key.target)

  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new OutputPass())
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); labels.setSize(innerWidth, innerHeight)
  })
  const render = () => { composer.render(); labels.render(scene, camera) }
  return { THREE, renderer, scene, camera, key, render }
}

let robot = null
export function loadRobot(base64) {
  const bytes = Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0))
  return new Promise((ok, fail) => new GLTFLoader().parse(bytes.buffer, '', (g) => {
    const box = new THREE.Box3().setFromObject(g.scene); g.fit = AGENT_HEIGHT / (box.max.y - box.min.y); robot = g; ok(g)
  }, fail))
}

// A soldier from the Quaternius Toon Shooter kit (CC0) with the rifle in hand, tinted to its team.
const CLIPS = { Idle: 'Idle', Run: 'Run_Gun', Aim: 'Idle_Shoot', Hit: 'HitReact', Death: 'Death' }
export function makeAgent(color, isPro, label) {
  const root = new THREE.Group(), body = cloneSkinned(robot.scene)
  body.scale.setScalar(robot.fit * (isPro ? 1.9 : 1.65))   // drawn larger than life so they read from the overview camera
  body.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true; o.material = o.material.clone()
    if (o.material.name === 'Character_Main') o.material.color.set(color)
    if (o.material.name === 'Pants') o.material.color.set(new THREE.Color(color).multiplyScalar(0.45))
  })
  root.add(body)
  const flash = new THREE.PointLight(0xffd27a, 0, 5); flash.position.set(0.1, AGENT_HEIGHT * 0.62, 0.9); root.add(flash)
  // a team disc under the player and a cone showing where they look, readable from the overview camera
  const r = isPro ? 2.2 : 1.7
  const ring = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }))
  const edge = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.18, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false }))
  const cone = new THREE.Mesh(new THREE.CircleGeometry(isPro ? 11 : 9, 20, Math.PI / 2 - 0.4, 0.8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }))
  for (const m of [disc, edge, cone]) { m.rotation.x = -Math.PI / 2; ring.add(m) }
  disc.position.y = 0.05; edge.position.y = 0.06; cone.position.y = 0.04
  cone.rotation.z = Math.PI          // the cone opens along the player's forward direction
  root.add(ring)
  if (label) {
    const el = document.createElement('div'); el.className = 'tag ' + label.cls; el.textContent = label.text
    const o = new CSS2DObject(el); o.position.set(0, AGENT_HEIGHT * 2.2, 0); o.center.set(0.5, 1.4); root.add(o)
  }
  const mixer = new THREE.AnimationMixer(body)
  const clip = (n) => mixer.clipAction(THREE.AnimationClip.findByName(robot.animations, 'CharacterArmature|' + n))
  const actions = Object.fromEntries(Object.entries(CLIPS).map(([k, n]) => [k, clip(n)]))
  for (const k of ['Death', 'Hit']) { actions[k].setLoop(THREE.LoopOnce); actions[k].clampWhenFinished = true }
  actions.Idle.play()
  cone.visible = false
  root.userData = { mixer, actions, current: 'Idle', flash, ring, cone }
  return root
}
export function animate(agent, name, speed = 1) {
  const u = agent.userData; u.actions[name].timeScale = speed; if (u.current === name) return
  const next = u.actions[name]; next.reset().play(); u.actions[u.current].crossFadeTo(next, 0.2, false); u.current = name
}
export function disposeAgent(stage, agent) {
  agent.traverse((o) => o.isCSS2DObject && o.element.remove())
  stage.scene.remove(agent)
}

// The Cloud9 x JetBrains sky: a low-resolution canvas behind the 3D view with pixel clouds drifting by.
function startSky() {
  const sky = document.getElementById('sky'); if (!sky) return
  const W = 320, H = 180, g = sky.getContext('2d'); sky.width = W; sky.height = H
  const cloud = (x, y, s) => {
    g.fillStyle = '#ffffff'
    for (const [dx, dy, w, h] of [[0, 4, 26, 6], [4, 1, 10, 4], [12, 0, 9, 5], [3, 9, 22, 2]]) g.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), Math.round(w * s), Math.round(h * s))
    g.fillStyle = '#cfeefc'; g.fillRect(Math.round(x + 2 * s), Math.round(y + 9 * s), Math.round(22 * s), Math.round(2 * s))
  }
  const clouds = Array.from({ length: 9 }, (_, i) => ({ x: Math.random() * W, y: 6 + ((i * 37) % 120), s: 0.8 + ((i * 7) % 5) * 0.25, v: 2 + ((i * 3) % 5) }))
  let last = performance.now()
  const draw = (now) => {
    const dt = (now - last) / 1000; last = now
    const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#00aeef'); grad.addColorStop(1, '#6fd3fb'); g.fillStyle = grad; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (let x = 0; x < W; x += 8) for (let y = (x / 8) % 2 ? 4 : 0; y < H; y += 8) if ((x * 7 + y * 13) % 5 === 0) g.fillRect(x, y, 1, 1)
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 10) c.x = -40; cloud(c.x, c.y, c.s) }
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}
