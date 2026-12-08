import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  demoStep,
  DEMO_REACT_MS,
  DEMO_FLICK_PER_S,
  DEMO_FIRE_RADIUS,
  DEMO_SHOT_GAP_MS,
} from '../src/demo.js'

test('no targets eases toward the rest point and never fires', () => {
  const state0 = { aim: [1, 1], seenAt: 1000, lastShotAt: 500 }
  const dt = 0.05
  const res = demoStep(state0, [], 2000, dt)

  assert.equal(res.fire, false)
  assert.equal(res.state.seenAt, null)
  assert.equal(res.state.lastShotAt, 500)

  // Distance from [1, 1] to [0, 0.05] should decrease by DEMO_FLICK_PER_S * dt
  const initialDist = Math.hypot(1 - 0, 1 - 0.05)
  const newDist = Math.hypot(res.state.aim[0] - 0, res.state.aim[1] - 0.05)
  assert.ok(newDist < initialDist)
  assert.ok(Math.abs(initialDist - newDist - DEMO_FLICK_PER_S * dt) < 1e-6)

  // Repeated steps reach [0, 0.05]
  let cur = res.state
  for (let i = 0; i < 50; i++) {
    const stepRes = demoStep(cur, [], 2000 + i * 50, 0.05)
    assert.equal(stepRes.fire, false)
    cur = stepRes.state
  }
  assert.deepEqual(cur.aim, [0, 0.05])
})

test('does not move or fire before the reaction delay', () => {
  const initialAim = [0, 0.05]
  const state0 = { aim: initialAim, seenAt: null, lastShotAt: -Infinity }
  const targets = [[0.5, 0.5]]
  const now = 1000

  // First step registers seenAt = now but does not move or fire
  const step1 = demoStep(state0, targets, now, 0.016)
  assert.equal(step1.fire, false)
  assert.equal(step1.state.seenAt, now)
  assert.deepEqual(step1.state.aim, initialAim)

  // Step before reaction delay finishes
  const step2 = demoStep(step1.state, targets, now + DEMO_REACT_MS - 1, 0.016)
  assert.equal(step2.fire, false)
  assert.equal(step2.state.seenAt, now)
  assert.deepEqual(step2.state.aim, initialAim)

  // Once reaction delay is reached, aim moves toward target
  const step3 = demoStep(step2.state, targets, now + DEMO_REACT_MS, 0.016)
  assert.notDeepEqual(step3.state.aim, initialAim)
})

test('moves at most the speed limit per step', () => {
  const state0 = { aim: [0, 0], seenAt: 1000, lastShotAt: -Infinity }
  const target = [1, 1]
  const dt = 0.01
  const res = demoStep(state0, [target], 1000 + DEMO_REACT_MS + 10, dt)

  const distMoved = Math.hypot(res.state.aim[0] - state0.aim[0], res.state.aim[1] - state0.aim[1])
  const maxAllowed = DEMO_FLICK_PER_S * dt
  assert.ok(distMoved <= maxAllowed + 1e-9)
  assert.ok(Math.abs(distMoved - maxAllowed) < 1e-6)
})

test('fires once inside the radius and respects the shot gap', () => {
  const target = [0.1, 0.1]
  const closeAim = [0.1 + DEMO_FIRE_RADIUS * 0.5, 0.1]
  const state0 = { aim: closeAim, seenAt: 1000, lastShotAt: -Infinity }
  const now = 1000 + DEMO_REACT_MS

  // Inside radius, shot gap satisfied -> fires and records lastShotAt
  const step1 = demoStep(state0, [target], now, 0.016)
  assert.equal(step1.fire, true)
  assert.equal(step1.state.lastShotAt, now)

  // Immediate next step -> cannot fire due to shot gap
  const step2 = demoStep(step1.state, [target], now + DEMO_SHOT_GAP_MS - 1, 0.016)
  assert.equal(step2.fire, false)
  assert.equal(step2.state.lastShotAt, now)

  // After shot gap passes -> can fire again
  const step3 = demoStep(step2.state, [target], now + DEMO_SHOT_GAP_MS, 0.016)
  assert.equal(step3.fire, true)
  assert.equal(step3.state.lastShotAt, now + DEMO_SHOT_GAP_MS)
})

test('does not mutate the input state', () => {
  const originalAim = [0.2, 0.3]
  const state0 = Object.freeze({
    aim: Object.freeze([...originalAim]),
    seenAt: 1000,
    lastShotAt: 500,
  })
  const targets = Object.freeze([Object.freeze([0.8, 0.9])])

  const res = demoStep(state0, targets, 1500, 0.05)
  assert.notEqual(res.state, state0)
  assert.notEqual(res.state.aim, state0.aim)
  assert.deepEqual(state0.aim, originalAim)
})
