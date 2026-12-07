// Builds Peek into dist/index.html: one self-contained file (code, font, model and music inlined),
// so it runs offline from a USB stick. Usage: node tools/build.mjs
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const at = (p) => resolve(root, p)
const FONT_WEIGHTS = [500, 700, 800, 900]
const MUSIC = { drive: 'assets/music/electro-tinyworlds.ogg' }

function fail(message) { console.error(`build failed: ${message}`); process.exit(1) }

const b64 = (p) => readFileSync(at(p)).toString('base64')
const fontFaces = FONT_WEIGHTS.map((w) => `@font-face{font-family:'Rubik';font-weight:${w};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/rubik/files/rubik-latin-${w}-normal.woff2`)}) format('woff2')}`).join('')
const music = JSON.stringify(Object.fromEntries(Object.entries(MUSIC).map(([k, p]) => [k, b64(p)])))

const out = await build({ entryPoints: [at('src/index.js')], bundle: true, minify: true, format: 'iife', write: false, logLevel: 'warning' })
const bundle = out.outputFiles[0].text
if (bundle.toLowerCase().includes('</script')) fail('bundle contains a closing script tag')

// split/join keeps "$" sequences in the inlined data literal
const fill = (html, key, value) => { if (!html.includes(key)) fail(`template has no ${key}`); return html.split(key).join(value) }
let html = readFileSync(at('index.html'), 'utf8')
html = fill(html, '<!--FONTS-->', `<style>${fontFaces}</style>`)
html = fill(html, '__ROBOT__', b64('assets/soldier.glb'))
html = fill(html, '__MUSIC__', music)
html = fill(html, '__BUNDLE__', bundle)

mkdirSync(at('dist'), { recursive: true })
writeFileSync(at('dist/index.html'), html)
console.log(`dist/index.html ${Math.round(html.length / 1024)} KB`)
