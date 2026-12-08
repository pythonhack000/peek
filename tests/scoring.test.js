import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pointsFor, peekTiming, reactionStats, todayPlacement } from '../src/scoring.js'

test('a faster kill scores more than a slower one', () => {
  assert.ok(pointsFor(200, false, 0) > pointsFor(600, false, 0))
})

test('reactions slower than 900 ms still score the base points', () => {
  assert.equal(pointsFor(1500, false, 0), 100)
})

test('a headshot scores half as much again', () => {
  assert.equal(pointsFor(1500, true, 0), 150)
})

test('a streak multiplies points but never more than three times', () => {
  assert.equal(pointsFor(1500, false, 5), 150)
  assert.equal(pointsFor(1500, false, 100), 300)
})

test('far enemies swing out slower and hold longer than close ones', () => {
  const close = peekTiming(4), far = peekTiming(20)
  assert.ok(far.slide > close.slide)
  assert.equal(close.holdScale, 1)
  assert.ok(far.holdScale > 1)
})

test('reactionStats returns zeros for an empty array', () => {
  assert.deepEqual(reactionStats([]), { avg: 0, best: 0, spread: 0 })
})

test('reactionStats computes statistics for a single reaction', () => {
  assert.deepEqual(reactionStats([250]), { avg: 250, best: 250, spread: 0 })
})

test('reactionStats computes average, best, and spread for several reactions', () => {
  assert.deepEqual(reactionStats([180, 220, 260]), { avg: 220, best: 180, spread: 33 })
})

test('todayPlacement calculates rank based on higher scores', () => {
  const day = [{ score: 500, avg: 300 }, { score: 300, avg: 250 }, { score: 300, avg: 280 }, { score: 100, avg: 350 }]
  assert.equal(todayPlacement(600, 200, day).rank, 1)
  assert.equal(todayPlacement(500, 200, day).rank, 1)
  assert.equal(todayPlacement(400, 200, day).rank, 2)
  assert.equal(todayPlacement(300, 200, day).rank, 2)
  assert.equal(todayPlacement(200, 200, day).rank, 4)
  assert.equal(todayPlacement(50, 200, day).rank, 5)
})

test('todayPlacement formats rank as capital English ordinals for all cases', () => {
  const targetRanks = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111]
  const expected = ['1ST', '2ND', '3RD', '4TH', '11TH', '12TH', '13TH', '21ST', '22ND', '23RD', '101ST', '111TH']
  for (let i = 0; i < targetRanks.length; i++) {
    const r = targetRanks[i]
    const day = Array.from({ length: r - 1 }, () => ({ score: 1000, avg: 300 }))
    const res = todayPlacement(500, 250, day)
    assert.equal(res.rank, r)
    assert.equal(res.ordinal, expected[i])
  }
})

test('todayPlacement returns null fasterPct when day has fewer than 5 runs or avg is 0', () => {
  assert.equal(todayPlacement(500, 250, []).fasterPct, null)
  const fourRuns = Array.from({ length: 4 }, () => ({ score: 400, avg: 300 }))
  assert.equal(todayPlacement(500, 250, fourRuns).fasterPct, null)
  const fiveRuns = Array.from({ length: 5 }, () => ({ score: 400, avg: 300 }))
  assert.equal(todayPlacement(500, 0, fiveRuns).fasterPct, null)
})

test('todayPlacement calculates rounded fasterPct for 5 or more runs with non-zero avg', () => {
  const day5 = [
    { score: 100, avg: 200 },
    { score: 100, avg: 250 },
    { score: 100, avg: 300 },
    { score: 100, avg: 350 },
    { score: 100, avg: 400 },
  ]
  assert.equal(todayPlacement(100, 150, day5).fasterPct, 100)
  assert.equal(todayPlacement(100, 275, day5).fasterPct, 60)
  assert.equal(todayPlacement(100, 325, day5).fasterPct, 40)
  assert.equal(todayPlacement(100, 450, day5).fasterPct, 0)

  const day6 = [
    { score: 100, avg: 200 },
    { score: 100, avg: 200 },
    { score: 100, avg: 200 },
    { score: 100, avg: 200 },
    { score: 100, avg: 200 },
    { score: 100, avg: 300 },
  ]
  assert.equal(todayPlacement(100, 250, day6).fasterPct, 17)
})
