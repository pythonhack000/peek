// Peek: the game, the second-screen board (?board) and the phone card (?card=...).
import { startPeek } from './peek.js'
import { decodeCard } from './store.js'
import { setMusic } from './audio.js'
import { leadersByMode } from './board.js'
import { MODES } from './peek-maps.js'

const q = new URLSearchParams(location.search)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f } catch { return f } }

function board() {
  document.body.className = 'board-mode'
  const draw = () => {
    const d = new Date(), day = read(`peek.day.${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, []), pro = read('peek.pro', null)
    const top = [...day].sort((a, b) => b.score - a.score).slice(0, 10)
    const fastest = [...day].filter((x) => x.avg).sort((a, b) => a.avg - b.avg)[0]
    const last = day[day.length - 1]
    const leaders = leadersByMode(day)
    document.getElementById('board').innerHTML = `
      <header><div class="brand">CLOUD9<em>×</em>JETBRAINS</div><div class="title">PEEK</div><div class="date">${d.toDateString().toUpperCase()}</div></header>
      <section class="pro-panel">${pro ? `<div class="k">BEAT THE PRO</div><div class="name">${esc(pro.name)}</div><div class="v">${pro.avg} <small>MS</small></div><div class="s">${pro.score.toLocaleString('en-US')} POINTS</div>` : '<div class="k">NO PRO TIME YET</div>'}
        ${fastest ? `<div class="k" style="margin-top:3vh">FASTEST HANDS TODAY</div><div class="v">${esc(fastest.name)} · ${fastest.avg} <small>MS</small></div>` : ''}
        ${last ? `<div class="k" style="margin-top:3vh">LAST PLAYER</div><div class="v">${esc(last.name)} · ${last.score.toLocaleString('en-US')}</div>` : ''}</section>
      <section class="top"><div class="k">TODAY'S TOP 10</div>${top.length ? top.map((x, i) => `
        <div class="row ${i === 0 ? 'lead' : ''}"><span class="r">${i + 1}</span><span class="p">${esc(x.name)}  ${x.score.toLocaleString('en-US')}</span><span class="c">${x.avg || '-'} MS</span><span class="b">${x.acc}% ACCURACY · ${x.heads} HEADSHOTS</span></div>`).join('') : '<div class="empty">BE THE FIRST TODAY</div>'}</section>
      <div class="stats leaders">${Object.entries(leaders).map(([k, x]) => `
        <div><div class="k">${MODES[k]?.name || k.toUpperCase()}</div><div class="v">${x ? `${esc(x.name)}<br>${x.score.toLocaleString('en-US')}` : '-'}</div></div>`).join('')}</div>`
  }
  draw()
  if ('BroadcastChannel' in window) new BroadcastChannel('peek').addEventListener('message', draw)
  setInterval(draw, 30000)
}

function card(code) {
  document.body.className = 'card-mode'
  const c = decodeCard(code), el = document.getElementById('card')
  el.innerHTML = c ? `<div class="brand">CLOUD9<em>×</em>JETBRAINS</div><div class="title">PEEK</div>
    <div class="k">MY REACTION</div><div class="v">${c.a} <small>MS</small></div>
    <div class="s">${Number(c.s).toLocaleString('en-US')} POINTS · ${c.c}% ACCURACY · ${c.h} HEADSHOTS · ${c.k} KILLS</div>
    <div class="foot">THE CLOUD9 × JETBRAINS BOOTH · ${esc(c.d || '')}</div>` : '<div class="k">THIS CARD LINK IS BROKEN</div>'
}

if (q.has('board')) board()
else if (q.has('card')) card(q.get('card'))
else { setMusic(JSON.parse(document.getElementById('music').textContent)); startPeek(document.getElementById('robot').textContent).catch((err) => {
  console.error(err)
  document.body.insertAdjacentHTML('beforeend', '<div class="fatal">THE GAME COULD NOT START. RELOAD THE PAGE.</div>')
}) }
