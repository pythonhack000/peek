// Mode leaders for today's board.
export function leadersByMode(day = []) {
  const leaders = { classic: null, onetap: null, survival: null }
  for (const run of day || []) {
    const mode = run.mode || 'classic'
    if (mode in leaders) {
      if (!leaders[mode] || run.score > leaders[mode].score) {
        leaders[mode] = run
      }
    }
  }
  return leaders
}
