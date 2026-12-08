// Peek: hold the angle, soldiers peek from cover, click them before they shoot you.
// Three maps, three modes, health, visible bullets and a first-person rifle.
import { pointsFor, peekTiming, reactionStats, todayPlacement } from './scoring.js'
import { arcadeHome, goArcade } from './arcade.js'
import { demoStep } from './demo.js'
import * as THREE from 'three'
import qrcode from 'qrcode-generator'
import { makeStage, loadRobot, makeAgent, animate, COL, AGENT_HEIGHT } from './stage.js'
import { unlock, setMood, sfx } from './audio.js'
import { encodeCard } from './store.js'
import { cloudWipe, shake, countUp } from './fx.js'
import { MAPS, MODES } from './peek-maps.js'

const COUNTDOWN_MS = 3000
const END_MS = 25000
const HOLD_START_MS = 1100, HOLD_END_MS = 420       // how long an enemy stays out before firing
const GAP_START_MS = 900, GAP_END_MS = 260          // quiet time between peeks
const SURVIVAL_RAMP_MS = 60000                      // survival reaches top speed after a minute
const DOUBLE_FROM = 0.45                            // share of the session after which two can peek at once
const ONETAP_HOLD = 1.35                            // one tap gives a little longer to line up the head
const DAMAGE_MIN = 18, DAMAGE_MAX = 34
const DEATH_PENALTY = 300, RESPAWN_MS = 2000
const PLAYER_BULLET_S = 0.06, ENEMY_BULLET_S = 0.16
const DEMO_MS = 20000, DEMO_MOUSE_SLOP_PX = 6
const IDLE_DEMO_MS = (() => { const p = new URLSearchParams(location.search).get('demo'); return p !== null ? Number(p) : 20000 })()
const CARD_URL = 'https://pythonhack000.github.io/peek/'
const DAY_KEY = () => { const d = new Date(); return `peek.day.${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
const PRO_KEY = 'peek.pro'

const $ = (id) => document.getElementById(id)
const show = (id, on) => $(id).classList.toggle('hidden', !on)
const lerp = (a, b, k) => a + (b - a) * k
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f } catch { return f } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (err) { console.error('Could not save', k, err) } }
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('peek') : null

export async function startPeek(robotBase64) {
  const stage = makeStage(document.body)
  await loadRobot(robotBase64)
  const { scene, camera } = stage
  camera.fov = 56; camera.updateProjectionMatrix()
  scene.add(camera)
  const world = new THREE.Group(); scene.add(world)
  const gun = makeViewGun(); camera.add(gun)

  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2()
  let phase = 'attract', phaseAt = performance.now(), last = 0, lastInputAt = performance.now()
  let enemies = [], bullets = [], nextPeekAt = 0, run = null, pro = read(PRO_KEY, null), arming = false
  let mapKey = 'range', modeKey = 'classic', recoil = 0
  let savedModeKey = 'classic', savedMapKey = 'range'
  let botState = { aim: [0, 0.05], seenAt: null, lastShotAt: -Infinity }
  const cross = $('cross')

  function loadMap(key) { world.clear(); mapKey = key; MAPS[key].build(world) }
  loadMap(mapKey)

  // ---------- menu ----------
  function renderMenu() {
    $('modes').innerHTML = Object.entries(MODES).map(([k, m], i) => `<button class="opt ${k === modeKey ? 'on' : ''}" data-mode="${k}"><b>${i + 1}</b><span class="n">${m.name}</span><span class="d">${m.note}</span></button>`).join('')
    $('maps').innerHTML = Object.entries(MAPS).map(([k, m], i) => `<button class="opt ${k === mapKey ? 'on' : ''}" data-map="${k}"><b>${'QWE'[i]}</b><span class="n">${m.name}</span><span class="d">${m.note}</span></button>`).join('')
    $('pProLine').innerHTML = pro ? `BEAT THE PRO: <b>${pro.name}</b> · ${pro.avg} MS AVERAGE · ${MODES[pro.mode]?.name ?? ''} ${MAPS[pro.map]?.name ?? ''}` : 'NO PRO TIME YET. OPERATOR: CTRL+SHIFT+P'
  }
  document.addEventListener('click', (e) => {
    lastInputAt = performance.now()
    const b = e.target.closest('.opt'); if (!b || phase !== 'attract') return
    if (b.dataset.mode) modeKey = b.dataset.mode
    if (b.dataset.map) loadMap(b.dataset.map)
    sfx.vote(true); renderMenu()
  })
  $('go').addEventListener('click', (e) => { lastInputAt = performance.now(); e.stopPropagation(); unlock(); if (phase === 'attract') { phase = 'wiping'; cloudWipe(countdown) } })

  // Chrome sends a mousemove without any movement when the page under a still cursor changes,
  // so the demo ends only when the mouse has really moved
  let lastMouseX = null, lastMouseY = null
  addEventListener('mousemove', (e) => {
    const moved = lastMouseX !== null && Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY) > DEMO_MOUSE_SLOP_PX
    lastMouseX = e.clientX; lastMouseY = e.clientY
    if (!moved) return
    lastInputAt = performance.now()
    if (phase === 'demo') { endDemo(); return }
    cross.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
  })
  addEventListener('mousedown', (e) => {
    lastInputAt = performance.now()
    unlock()
    if (phase === 'demo') { endDemo(); return }
    if (e.target.closest('#menuBtn')) return
    if (phase === 'play' && !run.down) shoot()
  })
  // back to the menu from anywhere; a run left early is not saved
  function toMenu() {
    if (phase === 'attract' || phase === 'wiping') return
    if (phase === 'demo') { endDemo(); return }
    phase = 'wiping'; clearEnemies(); show('pDown', false); show('pCount', false); cloudWipe(attract)
  }
  $('menuBtn').addEventListener('click', (e) => { e.stopPropagation(); toMenu() })
  addEventListener('keydown', (e) => {
    lastInputAt = performance.now()
    unlock()
    if (phase === 'demo') { endDemo(); return }
    const k = e.key.toLowerCase()
    if (k === 'escape') { toMenu(); return }
    if (k === 'tab' && phase === 'attract') { e.preventDefault(); goArcade(); return }
    if (e.ctrlKey && e.shiftKey && k === 'p') { e.preventDefault(); arming = !arming; $('armed').classList.toggle('hidden', !arming); return }
    if (phase === 'attract') {
      const mi = ['1', '2', '3'].indexOf(k); if (mi >= 0) { modeKey = Object.keys(MODES)[mi]; renderMenu() }
      const pi = ['q', 'w', 'e'].indexOf(k); if (pi >= 0) { loadMap(Object.keys(MAPS)[pi]); renderMenu() }
      if (k === 'enter' || k === ' ') { phase = 'wiping'; cloudWipe(countdown) }
      return
    }
    if (phase === 'end') {
      if (/^[a-z]$/.test(k) && run.name.length < 3) run.name += k.toUpperCase()
      if (k === 'backspace') run.name = run.name.slice(0, -1)
      $('slots').textContent = (run.name + '___').slice(0, 3).split('').join(' ')
      if (k === 'enter') save()
    }
  })

  function attract() {
    phase = 'attract'; phaseAt = performance.now(); lastInputAt = performance.now(); clearEnemies(); document.body.classList.remove('playing'); show('menuBtn', false); show('arcadeHint', Boolean(arcadeHome()))
    show('pAttract', true); show('pHud', false); show('pEnd', false); show('pDemo', false); renderMenu(); setMood('calm')
  }
  function startDemo(now) {
    savedModeKey = modeKey
    savedMapKey = mapKey
    modeKey = 'classic'
    const keys = Object.keys(MAPS)
    const demoMap = keys[(Math.random() * keys.length) | 0]
    loadMap(demoMap)
    phase = 'demo'; phaseAt = now; nextPeekAt = now + 700
    botState = { aim: [0, 0.05], seenAt: null, lastShotAt: -Infinity }
    mouse.set(0, 0.05)
    run = { score: 0, kills: 0, heads: 0, shots: 0, hits: 0, deaths: 0, combo: 0, best: 0, reactions: [], name: 'BOT', pro: false, hp: 100, down: false, mode: 'classic', map: demoMap }
    document.body.classList.add('playing')
    show('pAttract', false); show('pHud', true); show('pDemo', true); show('menuBtn', false); show('pCount', false); show('pDown', false); show('pEnd', false)
    $('pMode').textContent = `${MODES.classic.name} · ${MAPS[demoMap].name}`
    setMood('drive')
  }
  function endDemo() {
    if (phase !== 'demo') return
    show('pDemo', false)
    modeKey = savedModeKey
    loadMap(savedMapKey)
    lastInputAt = performance.now()
    attract()
  }
  function countdown() {
    document.body.classList.add('playing')
    phase = 'count'; phaseAt = performance.now(); show('pAttract', false); show('pHud', true); show('pCount', true); show('menuBtn', true)
    run = { score: 0, kills: 0, heads: 0, shots: 0, hits: 0, deaths: 0, combo: 0, best: 0, reactions: [], name: '', pro: arming, hp: 100, down: false, mode: modeKey, map: mapKey }
    arming = false; $('armed').classList.add('hidden')
    $('pMode').textContent = `${MODES[modeKey].name} · ${MAPS[mapKey].name}`
    sfx.whoosh(); setMood('drive')
  }
  function begin(now) { phase = 'play'; phaseAt = now; nextPeekAt = now + 700; show('pCount', false) }

  // ---------- enemies ----------
  function clearEnemies() { for (const e of enemies) scene.remove(e.agent); enemies = []; for (const b of bullets) scene.remove(b.mesh); bullets = [] }
  function spawn(now, k) {
    const covers = MAPS[mapKey].covers
    const free = covers.filter((c) => !enemies.some((e) => e.cover === c && e.state !== 'dead' && e.state !== 'gone'))
    const c = free[(Math.random() * free.length) | 0]; if (!c) return
    const agent = makeAgent(COL.enemy, false, null)
    agent.scale.setScalar(1 / 1.65)                // undo the overview size used by the clutch replay
    const hideX = c.hide ?? c.x - c.dir * 0.9
    agent.position.set(hideX, 0, c.z); agent.rotation.y = Math.atan2(camera.position.x - c.x, camera.position.z - c.z)
    agent.children.forEach((ch) => { if (ch.type === 'Group' && ch.children.some((m) => m.geometry?.type === 'CircleGeometry')) ch.visible = false })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * 1.65, 0.42 * 1.65, AGENT_HEIGHT * 1.65 * 0.72, 10), new THREE.MeshBasicMaterial({ visible: false }))
    body.position.y = AGENT_HEIGHT * 1.65 * 0.38; body.userData.part = 'body'
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3 * 1.65, 12, 10), new THREE.MeshBasicMaterial({ visible: false }))
    head.position.y = AGENT_HEIGHT * 1.65 * 0.86; head.userData.part = 'head'
    agent.add(body, head); scene.add(agent)
    const hold = lerp(HOLD_START_MS, HOLD_END_MS, k) * (0.85 + Math.random() * 0.3) * (modeKey === 'onetap' ? ONETAP_HOLD : 1)
    const { slide, holdScale } = peekTiming(Math.hypot(c.x - camera.position.x, c.z - camera.position.z))
    enemies.push({ agent, cover: c, state: 'peek', at: now, slide, hold: hold * holdScale, out: c.x + c.dir * (0.9 + Math.random() * 0.6), from: hideX, hit: [body, head] })
  }
  // true when nothing on the map stands between the player's eye and this enemy's head
  const sightRay = new THREE.Raycaster(), headPos = new THREE.Vector3()
  function headInSight(e) {
    e.agent.updateMatrixWorld(true); e.hit[1].getWorldPosition(headPos)
    const dir = headPos.clone().sub(camera.position), dist = dir.length()
    sightRay.set(camera.position, dir.normalize()); sightRay.far = dist
    return !sightRay.intersectObjects(world.children, true).some((h) => h.object.isMesh && Math.abs(h.object.rotation.x + Math.PI / 2) > 0.01)
  }
  function muzzleWorld() { const p = new THREE.Vector3(0.44, -0.37, -1.5); return camera.localToWorld(p) }
  function bullet(from, to, color, seconds, onLand) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.4), new THREE.MeshBasicMaterial({ color }))
    mesh.position.copy(from); mesh.lookAt(to); scene.add(mesh)
    bullets.push({ mesh, from: from.clone(), to: to.clone(), t: 0, seconds, onLand })
  }
  function shoot() {
    run.shots++; sfx.shot(); recoil = 1
    ray.setFromCamera(mouse, camera)
    const live = enemies.filter((e) => e.state === 'peek' || e.state === 'out')
    // walls and crates stop bullets: a hitbox behind cover does not count
    const cover = ray.intersectObjects(world.children, true).find((h) => h.object.isMesh && Math.abs(h.object.rotation.x + Math.PI / 2) > 0.01)
    const all = ray.intersectObjects(live.flatMap((e) => e.hit), false)
    const hits = all.filter((h) => !cover || h.distance < cover.distance)
    const aim = hits.length ? hits[0].point : cover ? cover.point : ray.ray.at(40, new THREE.Vector3())
    bullet(muzzleWorld(), aim, 0xffd23f, PLAYER_BULLET_S)
    if (!hits.length) { run.combo = 0; pop(all.length ? 'COVER' : 'MISS', 'miss'); return }
    const target = live.find((e) => e.hit.includes(hits[0].object)), head = hits[0].object.userData.part === 'head'
    if (modeKey === 'onetap' && !head) { run.combo = 0; pop('HEADSHOTS ONLY', 'miss'); return }
    const now = performance.now(), reaction = Math.round(now - (target.visibleAt ?? target.at))
    run.hits++; run.kills++; run.combo++; run.best = Math.max(run.best, run.combo); run.reactions.push(reaction); if (head) run.heads++
    const gain = pointsFor(reaction, head, run.combo)
    run.score += gain
    target.state = 'dead'; target.at = now; animate(target.agent, 'Death'); sfx.kill(); shake(head ? 0.9 : 0.5)
    pop(`${head ? 'HEADSHOT  ' : ''}${reaction} MS  +${gain}`, head ? 'head' : 'hit')
  }
  function hurt(now) {
    const dmg = Math.round(lerp(DAMAGE_MIN, DAMAGE_MAX, Math.random()))
    run.hp = Math.max(0, run.hp - dmg); run.combo = 0
    const f = $('hurt'); f.className = 'hurt'; void f.offsetWidth; f.className = 'hurt show'
    shake(1.6); pop(`-${dmg} HP`, 'miss')
    if (run.hp > 0) return
    run.deaths++
    if (phase === 'demo') return endDemo()
    if (modeKey === 'survival') return finish(now)
    run.down = true; run.score = Math.max(0, run.score - DEATH_PENALTY); show('pDown', true)
    setTimeout(() => { if (run && phase === 'play') { run.down = false; run.hp = 100; show('pDown', false) } }, RESPAWN_MS)
  }
  function pop(text, cls) { const el = $('pop'); el.textContent = text; el.className = 'pop ' + cls; void el.offsetWidth; el.className = 'pop show ' + cls }

  function finish(now) {
    phase = 'end'; phaseAt = now; clearEnemies(); show('pHud', false); show('pDown', false)
    const stats = reactionStats(run.reactions)
    const avg = stats.avg
    const acc = run.shots ? Math.round((100 * run.hits) / run.shots) : 0
    run.avg = avg; run.acc = acc
    const day = read(DAY_KEY(), []).filter((x) => (x.mode ?? 'classic') === modeKey)
    const { ordinal, fasterPct } = todayPlacement(run.score, avg, day)
    $('eTitle').textContent = `${MODES[modeKey].name} · ${MAPS[mapKey].name}`
    $('eScore').dataset.v = 0; countUp($('eScore'), run.score, 1400)
    $('eStats').innerHTML = `<div><b>${avg || '-'}</b><span>MS AVERAGE</span></div><div><b>${stats.best || '-'}</b><span>BEST</span></div><div><b>${run.reactions.length ? `±${stats.spread}` : '-'}</b><span>SPREAD</span></div><div><b>${acc}%</b><span>ACCURACY</span></div><div><b>${run.heads}</b><span>HEADSHOTS</span></div><div><b>${run.kills}</b><span>KILLS</span></div><div><b>${run.deaths}</b><span>DEATHS</span></div>`
    $('eRank').textContent = `${ordinal} TODAY IN ${MODES[modeKey].name}${fasterPct !== null ? `   ·   FASTER THAN ${fasterPct}% OF TODAY'S PLAYERS` : ''}`
    $('ePro').innerHTML = run.pro ? 'THIS IS THE PRO RUN' : pro ? (avg && avg < pro.avg ? `YOU OUT-REACTED <b>${pro.name}</b> BY ${pro.avg - avg} MS` : `<b>${pro.name}</b> IS ${avg ? avg - pro.avg : '-'} MS FASTER`) : ''
    $('slots').textContent = '_ _ _'
    const qr = qrcode(0, 'M'); qr.addData(`${CARD_URL}?card=${encodeCard({ s: run.score, a: avg, c: acc, h: run.heads, k: run.kills, m: MODES[modeKey].name, d: new Date().toISOString().slice(0, 10) })}`); qr.make()
    $('pQr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })
    show('pEnd', true); setMood('calm'); sfx.win(); document.body.classList.remove('playing')
  }
  function save() {
    const entry = { name: run.name || '???', score: run.score, avg: run.avg, acc: run.acc, heads: run.heads, mode: run.mode, map: run.map, at: Date.now() }
    const day = read(DAY_KEY(), []); day.push(entry); write(DAY_KEY(), day)
    if (run.pro) { pro = entry; write(PRO_KEY, pro) }
    channel?.postMessage({ type: 'score', entry })
    attract()
  }

  // ---------- frame ----------
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now
    const mode = MODES[modeKey]
    if (phase === 'attract' && IDLE_DEMO_MS > 0 && !arming && now - lastInputAt >= IDLE_DEMO_MS) {
      startDemo(now)
    }
    if (phase === 'count') {
      const left = Math.ceil((COUNTDOWN_MS - (now - phaseAt)) / 1000)
      if ($('pCount').textContent !== String(left)) { $('pCount').textContent = left > 0 ? left : 'GO'; if (left > 0) sfx.tick() }
      if (now - phaseAt > COUNTDOWN_MS) begin(now)
    }
    if (phase === 'play') {
      const elapsed = now - phaseAt
      const k = mode.time === Infinity ? Math.min(1, elapsed / SURVIVAL_RAMP_MS) : Math.min(1, elapsed / mode.time)
      const live = enemies.filter((e) => e.state !== 'dead' && e.state !== 'gone')
      if (!run.down && now >= nextPeekAt && live.length < (k > DOUBLE_FROM && Math.random() < 0.4 ? 2 : 1)) { spawn(now, k); nextPeekAt = now + lerp(GAP_START_MS, GAP_END_MS, k) * (0.7 + Math.random() * 0.6) }
      $('pTime').textContent = mode.time === Infinity ? `${Math.floor(elapsed / 1000)}s` : Math.max(0, Math.ceil((mode.time - elapsed) / 1000))
      $('pTimeBar').style.width = mode.time === Infinity ? '100%' : `${100 * (1 - k)}%`
      $('pScore').textContent = run.score.toLocaleString('en-US')
      $('pHp').style.width = `${run.hp}%`; $('pHpN').textContent = run.hp
      $('pCombo').textContent = run.combo > 1 ? `x${run.combo} STREAK` : ''
      if (elapsed >= mode.time) finish(now)
    }
    if (phase === 'demo') {
      const elapsed = now - phaseAt
      if (elapsed >= DEMO_MS) { endDemo(); return }
      const k = Math.min(1, elapsed / DEMO_MS)
      const live = enemies.filter((e) => e.state !== 'dead' && e.state !== 'gone')
      if (!run.down && now >= nextPeekAt && live.length < (k > DOUBLE_FROM && Math.random() < 0.4 ? 2 : 1)) { spawn(now, k); nextPeekAt = now + lerp(GAP_START_MS, GAP_END_MS, k) * (0.7 + Math.random() * 0.6) }
      $('pTime').textContent = Math.max(0, Math.ceil((DEMO_MS - elapsed) / 1000))
      $('pTimeBar').style.width = `${100 * (1 - k)}%`
      $('pScore').textContent = run.score.toLocaleString('en-US')
      $('pHp').style.width = `${run.hp}%`; $('pHpN').textContent = run.hp
      $('pCombo').textContent = run.combo > 1 ? `x${run.combo} STREAK` : ''
      const targets = enemies.filter((e) => (e.state === 'out' || e.state === 'peek') && e.visibleAt !== undefined && headInSight(e)).map((e) => {
        const v = new THREE.Vector3(); e.hit[1].getWorldPosition(v); v.project(camera)
        return [v.x, v.y]
      }).sort((a, b) => Math.hypot(a[0] - botState.aim[0], a[1] - botState.aim[1]) - Math.hypot(b[0] - botState.aim[0], b[1] - botState.aim[1]))
      const res = demoStep(botState, targets, now, dt)
      botState = res.state
      const [ax, ay] = botState.aim
      mouse.set(ax, ay)
      const cx = ((ax + 1) / 2) * innerWidth, cy = ((1 - ay) / 2) * innerHeight
      cross.style.transform = `translate(${cx}px, ${cy}px)`
      if (res.fire) shoot()
    }
    for (const e of enemies) {
      const u = e.agent.userData; u.mixer.update(dt); u.flash.intensity *= 0.8
      const age = now - e.at
      if (e.state === 'peek') {
        const f = Math.min(1, age / e.slide); e.agent.position.x = lerp(e.from, e.out, 1 - Math.pow(1 - f, 3)); animate(e.agent, 'Run')
        if (e.visibleAt === undefined && headInSight(e)) e.visibleAt = now   // reaction time starts when the head is really in view
        if (f >= 1) { e.state = 'out'; e.at = now; animate(e.agent, 'Aim') }
      } else if (e.state === 'out' && e.visibleAt === undefined) {
        if (headInSight(e)) { e.visibleAt = now; e.at = now } else if (age > e.hold) { e.state = 'back'; e.at = now }   // never came into view: retreat without firing
      } else if (e.state === 'out' && e.visibleAt !== undefined && age > e.hold && (phase === 'play' || phase === 'demo') && !run.down) {
        // the enemy fires: a bullet flies at the player and lands a moment later
        u.flash.intensity = 40; sfx.shot()
        const from = e.agent.localToWorld(new THREE.Vector3(0.1, AGENT_HEIGHT * 1.65 * 0.62, 0.9))
        const to = camera.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, -0.15, 0))
        bullet(from, to, 0xff4655, ENEMY_BULLET_S, () => { if ((phase === 'play' || phase === 'demo') && run && !run.down) hurt(performance.now()) })
        e.state = 'back'; e.at = now
      } else if (e.state === 'back') {
        const f = Math.min(1, age / (e.slide * 2)); e.agent.position.x = lerp(e.out, e.from, f); if (f >= 1) { e.state = 'gone'; scene.remove(e.agent) }
      } else if (e.state === 'dead' && age > 1400) { e.state = 'gone'; scene.remove(e.agent) }
    }
    enemies = enemies.filter((e) => e.state !== 'gone')
    bullets = bullets.filter((b) => {
      b.t += dt / b.seconds
      if (b.t >= 1) { scene.remove(b.mesh); b.onLand?.(); return false }
      b.mesh.position.lerpVectors(b.from, b.to, b.t); return true
    })
    recoil *= Math.pow(0.002, dt)
    gun.position.set(0.46, -0.42 - recoil * 0.03, -1.05 + recoil * 0.09); gun.rotation.set(recoil * 0.18, 0.06, 0)
    gun.visible = phase === 'play' || phase === 'count' || phase === 'demo'
    if (phase === 'attract' || phase === 'end') { const a = now / 6000; camera.position.set(Math.sin(a) * 1.5, 1.7, 4); camera.lookAt(0, 1.4, -20) }
    else { camera.position.set(0, 1.6, 4); camera.lookAt(0, 1.3, -20) }
    if (phase === 'end' && now - phaseAt > END_MS) save()
    stage.key.position.set(-8, 20, 6); stage.key.target.position.set(0, 0, -15)
    stage.render(); requestAnimationFrame(frame)
  }

  // screen positions of enemies that can be shot, for automated play tests
  window.__peekPhase = () => phase
  window.__peekTargets = () => enemies.filter((e) => (e.state === 'out' || e.state === 'peek') && e.visibleAt !== undefined && headInSight(e)).map((e) => {
    const v = new THREE.Vector3(); e.hit[1].getWorldPosition(v); v.project(camera)
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]
  })
  // test hook: pushes live enemies back behind their cover, freezes them there and returns their head positions
  window.__peekHide = () => enemies.filter((e) => e.state === 'out').map((e) => {
    e.agent.position.x = e.from; e.hold = 1e9; e.agent.updateMatrixWorld(true)
    const v = new THREE.Vector3(); e.hit[1].getWorldPosition(v); v.project(camera)
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]
  })
  attract(); requestAnimationFrame(frame)
}

// A blocky rifle held at the bottom right, in the game's palette.
function makeViewGun() {
  const g = new THREE.Group()
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }), blue = new THREE.MeshStandardMaterial({ color: COL.pro, roughness: 0.5 })
  const part = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b) }
  part(0.09, 0.11, 0.7, 0, 0, 0, dark); part(0.05, 0.05, 0.35, 0, 0.02, -0.5, dark); part(0.06, 0.16, 0.08, 0, -0.12, 0.08, dark)
  part(0.095, 0.03, 0.4, 0, 0.07, -0.05, blue); part(0.07, 0.06, 0.18, 0, -0.02, 0.36, blue)
  g.scale.setScalar(0.75)
  return g
}
