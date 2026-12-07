import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeCard, decodeCard } from '../src/store.js'

test('a reaction card survives the round trip through the QR link', () => {
  const card = { s: 10576, a: 382, c: 83, h: 48, k: 48, m: 'CLASSIC', d: '2026-12-07' }
  assert.deepEqual(decodeCard(encodeCard(card)), card)
})

test('a broken card link decodes to nothing instead of throwing', () => {
  assert.equal(decodeCard('%%%'), null)
})
