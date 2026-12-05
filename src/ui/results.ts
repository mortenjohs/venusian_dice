// The end-of-game popup: who won, the final ranking, and a line chart of each
// player's score round by round, with the target as a dotted line.

import type { GameManager } from '../game/gameManager'
import { $ } from './render'
import type { Seat } from './settings'

/**
 * Series colours, by seat (a colour follows the player, never their rank).
 * The first three stay apart for every kind of colour vision on the dark panel;
 * from the fourth on, lines are also dashed. Every line also has its own marker
 * shape and its name at its end, so colour is never the only cue.
 */
const SERIES = [
  { color: '#338ced', dash: '', marker: 'circle' },
  { color: '#e76624', dash: '', marker: 'square' },
  { color: '#00a888', dash: '', marker: 'triangle' },
  { color: '#d28e05', dash: '7 4', marker: 'diamond' },
  { color: '#e24d8b', dash: '2 4', marker: 'down' },
  { color: '#9887ef', dash: '9 3 2 3', marker: 'cross' },
] as const

type Marker = (typeof SERIES)[number]['marker']

const SVG = 'http://www.w3.org/2000/svg'

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  if (text !== undefined) node.textContent = text
  return node
}

function markerShape(marker: Marker, x: number, y: number, color: string): SVGElement {
  const r = 4.5
  // A ring in the panel colour keeps overlapping markers apart.
  const style = { fill: color, stroke: 'var(--panel)', 'stroke-width': 2, 'paint-order': 'stroke' }
  switch (marker) {
    case 'circle':
      return svg('circle', { cx: x, cy: y, r, ...style })
    case 'square':
      return svg('rect', { x: x - r + 0.5, y: y - r + 0.5, width: 2 * r - 1, height: 2 * r - 1, rx: 1.5, ...style })
    case 'triangle':
      return svg('path', { d: `M${x},${y - r - 1}L${x + r + 0.5},${y + r - 0.5}L${x - r - 0.5},${y + r - 0.5}Z`, ...style })
    case 'down':
      return svg('path', { d: `M${x},${y + r + 1}L${x + r + 0.5},${y - r + 0.5}L${x - r - 0.5},${y - r + 0.5}Z`, ...style })
    case 'diamond':
      return svg('path', { d: `M${x},${y - r - 1}L${x + r + 1},${y}L${x},${y + r + 1}L${x - r - 1},${y}Z`, ...style })
    case 'cross': {
      const a = r * 0.45
      const b = r + 0.5
      const d = `M${x - a},${y - b}h${2 * a}v${b - a}h${b - a}v${2 * a}h${a - b}v${b - a}h${-2 * a}v${a - b}h${a - b}v${-2 * a}h${b - a}Z`
      return svg('path', { d, ...style })
    }
  }
}

function legendSwatch(i: number): SVGSVGElement {
  const s = SERIES[i % SERIES.length]!
  const icon = svg('svg', { width: 26, height: 12, viewBox: '0 0 26 12', 'aria-hidden': 'true' })
  icon.append(svg('line', { x1: 1, y1: 6, x2: 25, y2: 6, stroke: s.color, 'stroke-width': 2, 'stroke-dasharray': s.dash }), markerShape(s.marker, 13, 6, s.color))
  return icon
}

/** Pushes label positions apart so no two are closer than `gap`, staying within [min, max]. */
function spread(ys: number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < order.length; k++) order[k]!.y = Math.max(order[k]!.y, order[k - 1]!.y + gap)
  const overflow = order.length ? order[order.length - 1]!.y - max : 0
  if (overflow > 0) for (const o of order) o.y -= overflow
  for (let k = order.length - 2; k >= 0; k--) order[k]!.y = Math.min(order[k]!.y, order[k + 1]!.y - gap)
  if (order.length && order[0]!.y < min) {
    const shift = min - order[0]!.y
    for (const o of order) o.y += shift
  }
  const out = [...ys]
  for (const o of order) out[o.i] = o.y
  return out
}

function niceStep(max: number): number {
  return max <= 30 ? 5 : max <= 60 ? 10 : 20
}

/** The score chart: rounds across, total score up, a dotted line at the target. */
export function scoreChart(history: number[][], names: readonly string[], target: number): HTMLElement {
  // Drawn at about the size it is shown, so its text stays readable on a phone.
  const W = Math.round(Math.min(576, Math.max(280, window.innerWidth - 72)))
  const H = W < 420 ? 220 : 250
  const m = { left: 34, right: 78, top: 12, bottom: 34 }
  const rounds = Math.max(...history.map((h) => h.length - 1), 1)
  const best = Math.max(...history.flat(), 0)
  const step = niceStep(Math.max(best, target))
  const yMax = Math.ceil(Math.max(best, Number.isFinite(target) ? target : 0, step) / step) * step
  const x = (r: number) => m.left + (r / rounds) * (W - m.left - m.right)
  const y = (v: number) => H - m.bottom - (v / yMax) * (H - m.top - m.bottom)

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'score-chart', role: 'img' })
  chart.append(svg('title', {}, `Scores by round. ${names.map((n, i) => `${n}: ${history[i]!.at(-1)}`).join(', ')}.`))

  // Grid and axes, kept quiet.
  const grid = svg('g', { class: 'grid' })
  for (let v = 0; v <= yMax; v += step) {
    grid.append(svg('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v), class: v === 0 ? 'baseline' : '' }))
    grid.append(svg('text', { x: m.left - 8, y: y(v), class: 'tick y' }, String(v)))
  }
  const every = rounds <= 12 ? 1 : Math.ceil(rounds / 12)
  for (let r = 0; r <= rounds; r += every) grid.append(svg('text', { x: x(r), y: H - m.bottom + 16, class: 'tick x' }, String(r)))
  grid.append(svg('text', { x: (m.left + W - m.right) / 2, y: H - 2, class: 'axis-title' }, 'Round'))
  chart.append(grid)

  if (Number.isFinite(target) && target <= yMax) {
    chart.append(
      svg('line', { x1: m.left, x2: W - m.right, y1: y(target), y2: y(target), class: 'target' }),
      svg('text', { x: m.left + 4, y: y(target) - 6, class: 'target-label' }, `Target ${target}`),
    )
  }

  // Lines, then markers on top, then the names at the line ends.
  history.forEach((h, i) => {
    const s = SERIES[i % SERIES.length]!
    const d = h.map((v, r) => `${r === 0 ? 'M' : 'L'}${x(r).toFixed(1)},${y(v).toFixed(1)}`).join('')
    chart.append(svg('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.dash }))
  })
  history.forEach((h, i) => {
    const s = SERIES[i % SERIES.length]!
    const g = svg('g')
    h.forEach((v, r) => {
      if (r > 0) g.append(markerShape(s.marker, x(r), y(v), s.color))
    })
    chart.append(g)
  })
  const labelYs = spread(
    history.map((h) => y(h.at(-1)!)),
    14,
    m.top + 4,
    H - m.bottom,
  )
  history.forEach((h, i) => {
    chart.append(svg('text', { x: x(h.length - 1) + 9, y: labelYs[i]!, class: 'end-label' }, `${names[i]} ${h.at(-1)}`))
  })

  // Hover: a crosshair and the scores of the round under the pointer.
  const cross = svg('line', { y1: m.top, y2: H - m.bottom, class: 'crosshair', visibility: 'hidden' })
  chart.append(cross)
  const tip = document.createElement('div')
  tip.className = 'chart-tip'
  tip.hidden = true
  const band = (W - m.left - m.right) / rounds
  for (let r = 0; r <= rounds; r++) {
    const hit = svg('rect', { x: x(r) - band / 2, y: 0, width: band, height: H, class: 'hit' })
    hit.addEventListener('pointerenter', () => {
      cross.setAttribute('x1', String(x(r)))
      cross.setAttribute('x2', String(x(r)))
      cross.setAttribute('visibility', 'visible')
      const rows = history
        .map((h, i) => ({ i, v: h[Math.min(r, h.length - 1)]! }))
        .sort((a, b) => b.v - a.v)
        .map(({ i, v }) => {
          const row = document.createElement('div')
          const name = document.createElement('span')
          name.textContent = names[i]!
          const value = document.createElement('strong')
          value.textContent = String(v)
          row.append(legendSwatch(i), name, value)
          return row
        })
      const head = document.createElement('div')
      head.className = 'tip-head'
      head.textContent = r === 0 ? 'Start' : `After round ${r}`
      tip.replaceChildren(head, ...rows)
      tip.hidden = false
      tip.style.left = `${(x(r) / W) * 100}%`
      tip.classList.toggle('flip', x(r) > W / 2)
    })
    chart.append(hit)
  }
  chart.addEventListener('pointerleave', () => {
    cross.setAttribute('visibility', 'hidden')
    tip.hidden = true
  })

  const legend = document.createElement('ul')
  legend.className = 'chart-legend'
  legend.append(
    ...names.map((n, i) => {
      const li = document.createElement('li')
      li.append(legendSwatch(i), n)
      return li
    }),
  )

  const figure = document.createElement('figure')
  figure.className = 'chart'
  const plot = document.createElement('div')
  plot.className = 'plot'
  plot.append(chart, tip)
  figure.append(legend, plot)
  return figure
}

/** The same numbers as a table: one row per player, one column per round. */
function scoreTable(history: number[][], names: readonly string[]): HTMLTableElement {
  const rounds = Math.max(...history.map((h) => h.length - 1))
  const table = document.createElement('table')
  const head = table.createTHead().insertRow()
  head.append(Object.assign(document.createElement('th'), { textContent: 'Player' }))
  for (let r = 1; r <= rounds; r++) head.append(Object.assign(document.createElement('th'), { textContent: String(r), scope: 'col' }))
  const body = table.createTBody()
  history.forEach((h, i) => {
    const row = body.insertRow()
    row.append(Object.assign(document.createElement('th'), { textContent: names[i]!, scope: 'row' }))
    for (let r = 1; r <= rounds; r++) row.insertCell().textContent = h[r] === undefined ? '' : String(h[r])
  })
  return table
}

/** Fills in the results dialog for a finished game. */
export function renderResults(gm: GameManager, seats: readonly Seat[]): void {
  const winners = gm.winners
  const best = winners[0]?.score ?? 0
  const names = seats.map((s) => s.name)
  $('results-title').textContent =
    winners.length === 1 ? `${winners[0]!.name} wins!` : `${winners.map((w) => w.name).join(' & ')} share the win!`
  $('results-sub').textContent = `With ${best} points, after ${gm.round - 1} round${gm.round - 1 === 1 ? '' : 's'}.`

  const ranking = gm.allPlayers
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.score - a.p.score)
    .map(({ p, i }) => {
      const li = document.createElement('li')
      if (p.score === best) li.className = 'winner'
      const name = document.createElement('span')
      name.textContent = names[i]!
      const score = document.createElement('strong')
      score.textContent = String(p.score)
      li.append(name, score)
      return li
    })
  $('results-ranking').replaceChildren(...ranking)

  const history = gm.scoreHistory
  const chart = $('results-chart')
  const details = $('results-details')
  chart.hidden = details.hidden = history === null
  if (history) {
    chart.replaceChildren(scoreChart(history, names, gm.targetScore))
    $('results-table').replaceWith(Object.assign(scoreTable(history, names), { id: 'results-table' }))
  }
}
