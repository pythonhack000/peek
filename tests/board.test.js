import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leadersByMode } from '../src/board.js'

test('returns null for all modes when there are no runs', () => {
  assert.deepEqual(leadersByMode([]), { classic: null, onetap: null, survival: null })
  assert.deepEqual(leadersByMode(), { classic: null, onetap: null, survival: null })
  assert.deepEqual(leadersByMode(null), { classic: null, onetap: null, survival: null })
})

test('assigns runs without a mode to classic', () => {
  const r1 = { name: 'ACE', score: 1200, avg: 210 }
  const r2 = { name: 'BOB', score: 1500, avg: 195 }
  const leaders = leadersByMode([r1, r2])
  assert.equal(leaders.classic, r2)
  assert.equal(leaders.onetap, null)
  assert.equal(leaders.survival, null)
})

test('picks the highest scoring run for each mode', () => {
  const c1 = { name: 'A', score: 1000, avg: 250, mode: 'classic' }
  const c2 = { name: 'B', score: 1800, avg: 220, mode: 'classic' }
  const o1 = { name: 'C', score: 2200, avg: 180, mode: 'onetap' }
  const o2 = { name: 'D', score: 1500, avg: 190, mode: 'onetap' }
  const s1 = { name: 'E', score: 3000, avg: 210, mode: 'survival' }
  const s2 = { name: 'F', score: 2800, avg: 200, mode: 'survival' }

  const leaders = leadersByMode([c1, o1, s1, c2, o2, s2])
  assert.equal(leaders.classic, c2)
  assert.equal(leaders.onetap, o1)
  assert.equal(leaders.survival, s1)
})

test('correctly handles zero scores and does not mutate the input', () => {
  const zeroRun = { name: 'NEW', score: 0, avg: 0, mode: 'onetap' }
  const input = [zeroRun]
  const copy = [...input]
  const leaders = leadersByMode(input)
  assert.equal(leaders.onetap, zeroRun)
  assert.deepEqual(input, copy)
})
