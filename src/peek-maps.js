// Peek maps: each builds its geometry and lists the covers enemies peek from.
// A cover's `hide` is where the enemy waits out of sight (default: just behind the cover edge).
// A cover is { x, z, dir }: the enemy hides at x - dir * 0.9 and steps out towards dir.
import * as THREE from 'three'
import { COL } from './stage.js'

const tex = (draw, repeatX, repeatY) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY)
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t
}
const tiles = (a, b) => (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.fillStyle = b; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 250) }
const mat = (color, map) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: 0.8 })

function box(g, w, h, d, x, y, z, material, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z)
  m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m
}
function coverBlock(g, c, material, h = 2.4) {
  const cx = c.x - c.dir * 0.9
  box(g, 1.6, h, 1.1, cx, h / 2, c.z, material)
  box(g, 0.08, h, 1.14, cx + c.dir * 0.8, h / 2, c.z, new THREE.MeshStandardMaterial({ color: COL.pro, roughness: 0.5 }), false)
}
function sign(g, x, z, rot, len) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const t = c.getContext('2d')
  t.fillStyle = '#ffffff'; t.fillRect(0, 0, 2048, 256); t.font = '900 130px "Rubik", sans-serif'; t.textBaseline = 'middle'
  let px = 60; for (const [s, col] of [['CLOUD9', '#00aeef'], ['×', '#2a2a2a'], ['JETBRAINS', '#2a2a2a'], ['PEEK', '#ffd23f']]) { t.fillStyle = col; t.fillText(s, px, 132); px += t.measureText(s).width + 60 }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, len / 8), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 }))
  p.position.set(x, 2.2, z); p.rotation.y = rot; g.add(p)
}

export const MAPS = {
  range: {
    name: 'RANGE', note: 'A long lane. Cover on both sides, close and far.',
    covers: [
      { x: -1.6, z: -5, dir: 1 }, { x: 1.8, z: -6.5, dir: -1 }, { x: -2.6, z: -8.5, dir: 1 }, { x: 2.4, z: -10, dir: -1 },
      { x: -1.4, z: -12, dir: 1 }, { x: 2.0, z: -13.5, dir: -1 }, { x: -2.8, z: -15.5, dir: 1 }, { x: 2.8, z: -17, dir: -1 }],
    build(g) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 40), mat(0xffffff, tex(tiles('#f2f6f9', '#e3ecf2'), 12, 40)))
      floor.rotation.x = -Math.PI / 2; floor.position.z = -16; floor.receiveShadow = true; g.add(floor)
      const wall = mat(COL.wall), band = new THREE.MeshStandardMaterial({ color: COL.band, roughness: 0.5 })
      for (const sx of [-6, 6]) { box(g, 0.4, 4, 40, sx, 2, -16, wall); box(g, 0.45, 0.08, 40, sx, 0.6, -16, band, false); box(g, 0.45, 0.06, 40, sx, 3.4, -16, band, false); sign(g, sx * 0.963, -12, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 18) }
      box(g, 12, 4, 0.4, 0, 2, -36, wall)
      for (const c of this.covers) coverBlock(g, c, wall)
    },
  },
  rooftop: {
    name: 'ROOFTOP', note: 'Wide open roof under the sky. Crates near and far, peeks come from every side.',
    covers: [
      { x: -4.5, z: -6, dir: 1 }, { x: 4.2, z: -7, dir: -1 }, { x: -1.2, z: -9, dir: -1 }, { x: 1.4, z: -10.5, dir: 1 },
      { x: -6.5, z: -12, dir: 1 }, { x: 6.2, z: -13, dir: -1 }, { x: -2.5, z: -16, dir: 1 }, { x: 3.0, z: -18, dir: -1 }, { x: 0, z: -22, dir: 1 }],
    build(g) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), mat(0xffffff, tex(tiles('#e7edf2', '#dbe4ea'), 12, 17)))
      floor.rotation.x = -Math.PI / 2; floor.position.z = -12; floor.receiveShadow = true; g.add(floor)
      const crate = mat(0xffd23f), white = mat(COL.wall), blue = new THREE.MeshStandardMaterial({ color: COL.band, roughness: 0.5 })
      for (const sx of [-12, 12]) box(g, 0.3, 1.1, 34, sx, 0.55, -12, white)
      box(g, 24, 1.1, 0.3, 0, 0.55, -29, white)
      for (const [x, z] of [[-9, -24], [9, -25], [-10, -4], [10, -5]]) { box(g, 2.2, 3.4, 2.2, x, 1.7, z, white); box(g, 2.3, 0.2, 2.3, x, 3.3, z, blue, false) }
      for (const c of this.covers) coverBlock(g, c, crate, 2.2)
      box(g, 0.3, 6, 0.3, 0, 3, -28, white); sign(g, 0, -28.9, 0, 14)
    },
  },
  alley: {
    name: 'ALLEY', note: 'A narrow street. Enemies peek out of doorways on both walls.',
    covers: [
      { x: -2.3, z: -4.5, dir: 1, hide: -3.75 }, { x: 2.3, z: -6, dir: -1, hide: 3.75 }, { x: -2.3, z: -8, dir: 1, hide: -3.75 }, { x: 2.3, z: -9.5, dir: -1, hide: 3.75 },
      { x: -2.3, z: -11.5, dir: 1, hide: -3.75 }, { x: 2.3, z: -13, dir: -1, hide: 3.75 }, { x: -2.3, z: -15, dir: 1, hide: -3.75 }, { x: 2.3, z: -17, dir: -1, hide: 3.75 }],
    build(g) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 36), mat(0xffffff, tex(tiles('#dfe6ec', '#d2dbe2'), 7, 36)))
      floor.rotation.x = -Math.PI / 2; floor.position.z = -15; floor.receiveShadow = true; g.add(floor)
      const wall = mat(COL.wall), trim = new THREE.MeshStandardMaterial({ color: COL.band, roughness: 0.5 }), dark = mat(0x2a2a2a)
      for (const sx of [-1, 1]) {
        // wall segments with door openings where the covers are
        const doors = this.covers.filter((c) => Math.sign(c.x) === sx).map((c) => c.z)
        let z = 3
        for (const d of [...doors].sort((a, b) => b - a)) { const len = z - (d + 0.9); if (len > 0.1) box(g, 0.4, 5, len, sx * 3.4, 2.5, z - len / 2, wall); box(g, 0.42, 0.12, 1.8, sx * 3.2, 2.6, d, trim, false); box(g, 0.1, 2.6, 1.8, sx * 3.9, 1.3, d, dark, false); z = d - 0.9 }
        box(g, 0.4, 5, z + 33, sx * 3.4, 2.5, (z - 33) / 2, wall)
        box(g, 0.44, 0.1, 36, sx * 3.4, 4.7, -15, trim, false)
      }
      box(g, 7, 5, 0.4, 0, 2.5, -33, wall); sign(g, 0, -32.7, 0, 6)
    },
  },
}

export const MODES = {
  classic: { name: 'CLASSIC', note: '45 seconds. Every kill counts. Dying costs 300 points and two seconds.', time: 45000 },
  onetap: { name: 'ONE TAP', note: '45 seconds. Only headshots kill. Body shots do nothing.', time: 45000 },
  survival: { name: 'SURVIVAL', note: 'No timer. 100 HP, no healing. Peeks get faster until you fall.', time: Infinity },
}
