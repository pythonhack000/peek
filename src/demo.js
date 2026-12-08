// Bot driver for the attract demo: eases toward rest, reacts to visible heads, flicks and shoots.
export const DEMO_REACT_MS = 300
export const DEMO_FLICK_PER_S = 5
export const DEMO_FIRE_RADIUS = 0.03
export const DEMO_SHOT_GAP_MS = 250

const REST_AIM = [0, 0.05]

function moveToward(from, to, maxStep) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const dist = Math.hypot(dx, dy)
  if (dist <= maxStep || dist === 0) {
    return [to[0], to[1]]
  }
  return [from[0] + (dx / dist) * maxStep, from[1] + (dy / dist) * maxStep]
}

export function demoStep(state, targets, now, dt) {
  const lastShotAt = state.lastShotAt ?? -Infinity

  if (!targets || targets.length === 0) {
    const aim = moveToward(state.aim, REST_AIM, DEMO_FLICK_PER_S * dt)
    return {
      state: { aim, seenAt: null, lastShotAt },
      fire: false,
    }
  }

  const seenAt = state.seenAt === null || state.seenAt === undefined ? now : state.seenAt

  if (now - seenAt < DEMO_REACT_MS) {
    return {
      state: { aim: [state.aim[0], state.aim[1]], seenAt, lastShotAt },
      fire: false,
    }
  }

  const target = targets[0]
  const aim = moveToward(state.aim, target, DEMO_FLICK_PER_S * dt)
  const dist = Math.hypot(target[0] - aim[0], target[1] - aim[1])
  const canFire = dist <= DEMO_FIRE_RADIUS && now - lastShotAt >= DEMO_SHOT_GAP_MS

  return {
    state: {
      aim,
      seenAt,
      lastShotAt: canFire ? now : lastShotAt,
    },
    fire: canFire,
  }
}
