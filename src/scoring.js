// Peek scoring and peek timing, kept apart from the 3D scene so they can be tested.

const BASE_POINTS = 100, FAST_BONUS_UNTIL_MS = 900, FAST_BONUS_DIVISOR = 3
const HEADSHOT_MULT = 1.5, COMBO_STEP = 0.1, COMBO_MAX = 3
const PEEK_SLIDE_MS = 130, SLIDE_PER_METRE_MS = 9   // far enemies take longer to cross their gap
const FAR_FROM_M = 8, FAR_HOLD_PER_M = 0.04         // and stay out longer, so a far peek is as fair as a close one

// Points for one kill: faster reactions score more, headshots half as much again, a streak up to triple.
export function pointsFor(reactionMs, headshot, combo) {
  const speed = BASE_POINTS + Math.max(0, FAST_BONUS_UNTIL_MS - reactionMs) / FAST_BONUS_DIVISOR
  return Math.round(speed * (headshot ? HEADSHOT_MULT : 1) * Math.min(COMBO_MAX, 1 + combo * COMBO_STEP))
}

// How long an enemy takes to swing out, and how much longer it holds, at a distance in metres.
export function peekTiming(distanceM) {
  return { slide: PEEK_SLIDE_MS + distanceM * SLIDE_PER_METRE_MS, holdScale: 1 + Math.max(0, distanceM - FAR_FROM_M) * FAR_HOLD_PER_M }
}

// Mean, best time, and population standard deviation for reaction times in milliseconds.
export function reactionStats(reactions) {
  if (!reactions || !reactions.length) return { avg: 0, best: 0, spread: 0 }
  const n = reactions.length
  const mean = reactions.reduce((a, b) => a + b, 0) / n
  const variance = reactions.reduce((acc, x) => acc + (x - mean) ** 2, 0) / n
  return {
    avg: Math.round(mean),
    best: Math.min(...reactions),
    spread: Math.round(Math.sqrt(variance)),
  }
}

// Placement of a run against earlier runs: 1-based rank, English ordinal, and share out-reacted.
export function todayPlacement(score, avg, day = []) {
  const rank = 1 + day.filter((x) => x.score > score).length
  const mod100 = rank % 100, mod10 = rank % 10
  const suffix = mod100 >= 11 && mod100 <= 13 ? 'TH' : mod10 === 1 ? 'ST' : mod10 === 2 ? 'ND' : mod10 === 3 ? 'RD' : 'TH'
  const ordinal = `${rank}${suffix}`
  const fasterPct = day.length >= 5 && avg ? Math.round((100 * day.filter((x) => x.avg > avg).length) / day.length) : null
  return { rank, ordinal, fasterPct }
}
