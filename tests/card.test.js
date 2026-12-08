import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeCard, decodeCard } from '../src/store.js'

const oldEncode = (card) => btoa(unescape(encodeURIComponent(JSON.stringify(card)))).replace(/=+$/, '')

test('a reaction card survives the round trip through the QR link', () => {
  const card = { s: 10576, a: 382, c: 83, h: 48, k: 48, m: 'CLASSIC', d: '2026-12-07' }
  assert.deepEqual(decodeCard(encodeCard(card)), card)
})

test('encodeCard matches the legacy formula for an ASCII card', () => {
  const card = { s: 10576, a: 382, c: 83, h: 48, k: 48, m: 'CLASSIC', d: '2026-12-07', name: 'Player1' }
  assert.equal(encodeCard(card), oldEncode(card))
})

test('encodeCard matches the legacy formula for a card with a non-ASCII name', () => {
  const card = { s: 12000, a: 250, c: 90, h: 50, k: 50, m: 'CLASSIC', d: '2026-12-07', name: 'Jöhn Døe 🎮 日本語 🚀' }
  assert.equal(encodeCard(card), oldEncode(card))
})

test('a card with a non-ASCII name survives the round trip through the QR link', () => {
  const card = { s: 12000, a: 250, c: 90, h: 50, k: 50, m: 'CLASSIC', d: '2026-12-07', name: 'Jöhn Døe 🎮 日本語 🚀' }
  assert.deepEqual(decodeCard(encodeCard(card)), card)
})

test('a broken card link decodes to nothing instead of throwing', () => {
  assert.equal(decodeCard('%%%'), null)
})
