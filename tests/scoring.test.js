import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pointsFor, peekTiming } from '../src/scoring.js'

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
