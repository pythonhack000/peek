// End-to-end runs of the built game in Chromium: every map and mode, dying on purpose, Esc to the menu,
// the board, and a wall test that shoots enemies hidden behind cover (every such shot must be stopped).
// Usage: npm run build && npm run test:e2e   (screenshots go to tests/e2e/out/)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const FILE = pathToFileURL(resolve(root, 'dist/index.html')).href
const OUT = resolve(root, 'tests/e2e/out')
const RUN_LIMIT_MS = 150000, WALL_SHOTS = 10
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
const page = await ctx.newPage()
const errors = [], log = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const snap = (p, name) => p.screenshot({ path: resolve(OUT, `${name}.png`) })
const visible = (id) => page.evaluate((i) => !document.getElementById(i).classList.contains('hidden'), id)
const text = (id) => page.evaluate((i) => document.getElementById(i).textContent, id)
const popWord = async () => (await text('pop')).split(' ')[0]

// style(seconds) -> 'aim' shoots visible heads, 'idle' lets the enemies shoot, 'body' aims at the chest
async function play(mapKey, modeKey, style, label) {
  await page.keyboard.press(mapKey); await page.keyboard.press(modeKey); await page.keyboard.press('Enter')
  await page.waitForTimeout(3600)
  const t0 = Date.now(); let shots = 0, died = false, headOnly = false
  while (Date.now() - t0 < RUN_LIMIT_MS && !(await visible('pEnd'))) {
    if (await visible('pDown')) died = true
    const how = style((Date.now() - t0) / 1000), targets = await page.evaluate(() => window.__peekTargets())
    if (targets.length && how !== 'idle') {
      const [x, y] = targets[0]
      await page.mouse.move(x, y + (how === 'body' ? 45 : 3), { steps: 3 }); await page.mouse.down(); await page.mouse.up()
      if (how === 'body' && (await text('pop')).includes('HEADSHOTS ONLY')) headOnly = true
      if (shots++ === 4) await snap(page, `${label}_play`)
    }
    await page.waitForTimeout(80 + Math.random() * 150)
  }
  if (!(await visible('pEnd'))) throw new Error(`${label}: the run never ended (phase ${await page.evaluate(() => window.__peekPhase())}, time ${await text('pTime')}, down ${await visible('pDown')})`)
  await snap(page, `${label}_end`)
  log.push(`${label}: ${await text('eScore')} | ${(await page.evaluate(() => document.getElementById('eStats').innerText)).replace(/\n/g, ' ')} | died=${died} headOnly=${headOnly}`)
  for (const k of 'BOT') await page.keyboard.press(k)
  await page.keyboard.press('Enter'); await page.waitForTimeout(2500)
  return { died, headOnly }
}

async function wallTest(mapKey) {
  await page.keyboard.press(mapKey); await page.keyboard.press('1'); await page.keyboard.press('Enter'); await page.waitForTimeout(3800)
  const seen = {}; const t0 = Date.now(); let shots = 0
  while (Date.now() - t0 < 30000 && shots < WALL_SHOTS) {
    const spots = await page.evaluate(() => window.__peekHide())
    if (spots.length) {
      await page.mouse.move(...spots[0]); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(60)
      const w = await popWord(); seen[w] = (seen[w] || 0) + 1; shots++
    }
    await page.waitForTimeout(120)
  }
  await page.keyboard.press('Escape'); await page.waitForTimeout(2200)
  if (!(await visible('pAttract'))) throw new Error('Esc did not return to the menu')
  log.push(`wall test ${mapKey}: ${JSON.stringify(seen)}`)
  if (shots < WALL_SHOTS || seen.COVER !== shots) throw new Error(`map ${mapKey}: a shot at an enemy behind cover was not stopped`)
}

try {
  await page.goto(`${FILE}?demo=1500`)
  await page.waitForFunction(() => !document.getElementById('pDemo').classList.contains('hidden'), null, { timeout: 10000 })
  await page.waitForTimeout(6000)
  const demoScore = parseInt((await text('pScore')).replace(/,/g, ''), 10)
  if (demoScore <= 0) throw new Error('demo bot fired no scoring shots within 6 seconds')
  await page.keyboard.press('Space')
  await page.waitForTimeout(500)
  if (!(await visible('pAttract'))) throw new Error('menu was not visible after pressing a key during demo')
  if (await visible('pDemo')) throw new Error('pDemo was not hidden after returning to menu')

  await page.goto(`${FILE}?demo=0`); await page.waitForTimeout(3000); await snap(page, '00_menu')
  const classic = await play('q', '1', (s) => (s > 12 && s < 22 ? 'idle' : 'aim'), 'range_classic')
  if (!classic.died) throw new Error('standing still never got the player killed')
  const onetap = await play('w', '2', (s) => (s < 10 ? 'body' : 'aim'), 'rooftop_onetap')
  if (!onetap.headOnly) throw new Error('a body shot in One Tap did not say HEADSHOTS ONLY')
  await play('e', '3', (s) => (s < 15 ? 'aim' : 'idle'), 'alley_survival')
  for (const m of ['q', 'w', 'e']) await wallTest(m)
  const board = await ctx.newPage(); await board.goto(`${FILE}?board`); await board.waitForTimeout(1200); await snap(board, 'board')
  if (!(await board.evaluate(() => document.body.innerText.includes('BOT')))) throw new Error('the board does not show the saved runs')
} catch (err) {
  errors.push(`flow: ${err.message}`)
}
await browser.close()
console.log(log.join('\n'))
if (errors.length) { console.error('FAILED\n' + errors.join('\n')); process.exit(1) }
console.log('e2e passed')
