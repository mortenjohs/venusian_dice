// The end-of-game popup: who won, the final ranking, and three charts: each
// player's score round by round (target dotted), the Earthlings abducted by
// all players round by round, one line per kind, and a small bar chart per
// player of what they abducted. Then a table of each player's turns: rolls
// and dice left per turn, best turn and tanks rolled.

import { LIVESTOCK, type Livestock } from '../game/dice'
import type { GameManager, PlayerStats } from '../game/gameManager'
import { t } from './i18n'
import { $ } from './render'
import type { Seat } from './settings'
import type { Theme } from './theme'

type Marker = 'circle' | 'square' | 'triangle' | 'diamond' | 'down' | 'cross'

interface SeriesStyle {
  color: string
  dash: string
  marker: Marker
}

/**
 * Player colours, by seat (a colour follows the player, never their rank).
 * The first three stay apart for every kind of colour vision on the dark panel;
 * from the fourth on, lines are also dashed. Every line also has its own marker
 * shape and its name at its end, so colour is never the only cue.
 */
const PLAYER_STYLES: readonly SeriesStyle[] = [
  { color: '#338ced', dash: '', marker: 'circle' },
  { color: '#e76624', dash: '', marker: 'square' },
  { color: '#00a888', dash: '', marker: 'triangle' },
  { color: '#d28e05', dash: '7 4', marker: 'diamond' },
  { color: '#e24d8b', dash: '2 4', marker: 'down' },
  { color: '#9887ef', dash: '9 3 2 3', marker: 'cross' },
]

/**
 * Earthling colours, after the standard dice (white cow, blue human, yellow
 * chicken); the three stay apart for every kind of colour vision. Their die
 * pictures label the lines and bars too.
 */
const LIVESTOCK_STYLES: Readonly<Record<Livestock, SeriesStyle>> = {
  cow: { color: '#aab3c8', dash: '', marker: 'square' },
  human: { color: '#338ced', dash: '', marker: 'circle' },
  chicken: { color: '#d28e05', dash: '', marker: 'triangle' },
}

const SVG = 'http://www.w3.org/2000/svg'

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  if (text !== undefined) node.textContent = text
  return node
}

function html<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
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

function swatch(style: SeriesStyle): SVGSVGElement {
  const icon = svg('svg', { width: 26, height: 12, viewBox: '0 0 26 12', 'aria-hidden': 'true' })
  icon.append(
    svg('line', { x1: 1, y1: 6, x2: 25, y2: 6, stroke: style.color, 'stroke-width': 2, 'stroke-dasharray': style.dash }),
    markerShape(style.marker, 13, 6, style.color),
  )
  return icon
}

function dieIcon(src: string, alt = ''): HTMLImageElement {
  return Object.assign(html('img', 'die-icon'), { src, alt, draggable: false })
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

/** A round number of steps for an axis up to `max`, about five of them. */
function niceStep(max: number): number {
  for (const step of [1, 2, 5, 10, 20, 25, 50, 100]) if (max / step <= 6) return step
  return 200
}

/** Chart width in the viewBox: about the size it is shown, so its text stays readable on a phone. */
const chartWidth = () => Math.round(Math.min(576, Math.max(280, window.innerWidth - 72)))

interface Line {
  name: string
  /** The value at the start (round 0) and after every round. */
  values: number[]
  style: SeriesStyle
  /** A die picture shown with the name, in the legend and the hover box. */
  icon?: string
}

/** A line chart: rounds across, a total up; optionally a dotted line at a target. */
function lineChart(lines: readonly Line[], options: { title: string; height: number; target?: number }): HTMLElement {
  const W = chartWidth()
  const H = W < 420 ? options.height - 30 : options.height
  const m = { left: 34, right: 84, top: 12, bottom: 34 }
  const rounds = Math.max(...lines.map((l) => l.values.length - 1), 1)
  const target = options.target !== undefined && Number.isFinite(options.target) ? options.target : null
  const top = Math.max(...lines.flatMap((l) => l.values), target ?? 0, 1)
  const step = niceStep(top)
  const yMax = Math.ceil(top / step) * step
  const x = (r: number) => m.left + (r / rounds) * (W - m.left - m.right)
  const y = (v: number) => H - m.bottom - (v / yMax) * (H - m.top - m.bottom)

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'line-chart', role: 'img' })
  chart.append(svg('title', {}, `${options.title}. ${lines.map((l) => `${l.name}: ${l.values.at(-1)}`).join(', ')}.`))

  // Grid and axes, kept quiet.
  const grid = svg('g', { class: 'grid' })
  for (let v = 0; v <= yMax; v += step) {
    grid.append(svg('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v), class: v === 0 ? 'baseline' : '' }))
    grid.append(svg('text', { x: m.left - 8, y: y(v), class: 'tick y' }, String(v)))
  }
  const every = Math.ceil(rounds / (W < 420 ? 6 : 12))
  for (let r = 0; r <= rounds; r += every) grid.append(svg('text', { x: x(r), y: H - m.bottom + 16, class: 'tick x' }, String(r)))
  grid.append(svg('text', { x: (m.left + W - m.right) / 2, y: H - 2, class: 'axis-title' }, t.roundAxis))
  chart.append(grid)

  if (target !== null) {
    chart.append(
      svg('line', { x1: m.left, x2: W - m.right, y1: y(target), y2: y(target), class: 'target' }),
      svg('text', { x: m.left + 4, y: y(target) - 6, class: 'target-label' }, t.target(target)),
    )
  }

  // Lines, then markers on top, then the names at the line ends.
  for (const { values, style } of lines) {
    const d = values.map((v, r) => `${r === 0 ? 'M' : 'L'}${x(r).toFixed(1)},${y(v).toFixed(1)}`).join('')
    chart.append(
      svg('path', { d, fill: 'none', stroke: style.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': style.dash }),
    )
  }
  for (const { values, style } of lines) {
    const g = svg('g')
    values.forEach((v, r) => r > 0 && g.append(markerShape(style.marker, x(r), y(v), style.color)))
    chart.append(g)
  }
  const labelYs = spread(
    lines.map((l) => y(l.values.at(-1)!)),
    14,
    m.top + 4,
    H - m.bottom,
  )
  lines.forEach((l, i) => chart.append(svg('text', { x: x(l.values.length - 1) + 9, y: labelYs[i]!, class: 'end-label' }, `${l.name} ${l.values.at(-1)}`)))

  // Hover: a crosshair and the values of the round under the pointer, highest first.
  const cross = svg('line', { y1: m.top, y2: H - m.bottom, class: 'crosshair', visibility: 'hidden' })
  chart.append(cross)
  const tip = html('div', 'chart-tip')
  tip.hidden = true
  const band = (W - m.left - m.right) / rounds
  for (let r = 0; r <= rounds; r++) {
    const hit = svg('rect', { x: x(r) - band / 2, y: 0, width: band, height: H, class: 'hit' })
    hit.addEventListener('pointerenter', () => {
      cross.setAttribute('x1', String(x(r)))
      cross.setAttribute('x2', String(x(r)))
      cross.setAttribute('visibility', 'visible')
      const rows = lines
        .map((l) => ({ l, v: l.values[Math.min(r, l.values.length - 1)]! }))
        .sort((a, b) => b.v - a.v)
        .map(({ l, v }) => {
          const row = html('div')
          row.append(swatch(l.style), html('span', '', l.name), html('strong', '', String(v)))
          return row
        })
      tip.replaceChildren(html('div', 'tip-head', r === 0 ? t.start : t.afterRound(r)), ...rows)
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

  const legend = html('ul', 'chart-legend')
  legend.append(
    ...lines.map((l) => {
      const li = html('li')
      li.append(swatch(l.style))
      if (l.icon) li.append(dieIcon(l.icon))
      li.append(l.name)
      return li
    }),
  )
  const plot = html('div', 'plot')
  plot.append(chart, tip)
  return figure(options.title, legend, plot)
}

function figure(title: string, ...content: Node[]): HTMLElement {
  const fig = html('figure', 'chart')
  fig.append(html('figcaption', '', title), ...content)
  return fig
}

/**
 * A small bar chart per player, side by side: how many of each kind of
 * Earthling they abducted. All share one scale, so the bars compare across players.
 */
function abductionBars(byPlayer: readonly Record<Livestock, number>[], names: readonly string[], theme: Theme): HTMLElement {
  const top = Math.max(1, ...byPlayer.flatMap((counts) => LIVESTOCK.map((kind) => counts[kind])))
  const W = 96
  const H = 92
  const m = { top: 16, bottom: 4, side: 6 }
  const gap = 2
  const barW = (W - 2 * m.side - gap * (LIVESTOCK.length - 1)) / LIVESTOCK.length
  const plotH = H - m.top - m.bottom
  const baseline = H - m.bottom

  const row = html('div', 'small-multiples')
  byPlayer.forEach((counts, i) => {
    const total = LIVESTOCK.reduce((sum, kind) => sum + counts[kind], 0)
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bar-chart', role: 'img' })
    chart.append(
      svg('title', {}, `${names[i]}: ${LIVESTOCK.map((kind) => t.count(theme.faces, kind, counts[kind])).join(', ')}.`),
      svg('line', { x1: m.side - 2, x2: W - m.side + 2, y1: baseline + 0.5, y2: baseline + 0.5, class: 'baseline' }),
    )
    LIVESTOCK.forEach((kind, k) => {
      const v = counts[kind]
      const x = m.side + k * (barW + gap)
      const h = (v / top) * plotH
      if (h > 0) {
        // Rounded at the top only; the bar stands on the baseline.
        const r = Math.min(4, h, barW / 2)
        const d = `M${x},${baseline}V${baseline - h + r}Q${x},${baseline - h} ${x + r},${baseline - h}H${x + barW - r}Q${x + barW},${baseline - h} ${x + barW},${baseline - h + r}V${baseline}Z`
        const bar = svg('path', { d, fill: LIVESTOCK_STYLES[kind].color })
        bar.append(svg('title', {}, `${names[i]}: ${t.count(theme.faces, kind, v)}`))
        chart.append(bar)
      }
      chart.append(svg('text', { x: x + barW / 2, y: baseline - h - 4, class: 'bar-value' }, String(v)))
    })
    const cell = html('div', 'small-chart')
    cell.append(html('div', 'small-title', names[i]), chart, html('div', 'small-total', t.inAll(total)))
    row.append(cell)
  })
  // One legend for all the charts: the bars come in this order in each.
  const legend = html('ul', 'chart-legend bar-legend')
  legend.append(
    ...LIVESTOCK.map((kind) => {
      const li = html('li')
      const key = html('span', 'bar-key')
      key.style.background = LIVESTOCK_STYLES[kind].color
      li.append(key, theme.faces[kind].many)
      return li
    }),
  )
  return figure(t.abductedByPlayer, row, legend)
}

/** Each player's turns in numbers; the best single turn stands out. */
function statsTable(stats: readonly PlayerStats[], names: readonly string[], theme: Theme): HTMLElement {
  const decimal = new Intl.NumberFormat(t.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const columns: { head: string; value: (s: PlayerStats) => number | null; text: (v: number) => string; highlight?: boolean }[] = [
    { head: t.statsRolls, value: (s) => s.rollsPerTurn, text: (v) => decimal.format(v) },
    { head: t.statsDiceLeft, value: (s) => s.diceLeftPerTurn, text: (v) => decimal.format(v) },
    { head: t.statsBestTurn, value: (s) => s.bestTurn, text: String, highlight: true },
    { head: t.statsTanks(theme.faces), value: (s) => s.tanks, text: String },
  ]
  const table = html('table', 'stats')
  const head = html('tr')
  head.append(Object.assign(html('th', '', t.statsPlayer), { scope: 'col' }), ...columns.map((c) => Object.assign(html('th', '', c.head), { scope: 'col' })))
  table.append(html('thead'), html('tbody'))
  table.tHead!.append(head)
  const rows = stats.map((s, i) => {
    const tr = html('tr')
    const name = Object.assign(html('th', '', names[i]), { scope: 'row' })
    const key = html('span', 'player-key')
    key.style.background = PLAYER_STYLES[i % PLAYER_STYLES.length]!.color
    name.prepend(key)
    tr.append(name)
    return tr
  })
  for (const column of columns) {
    const values = stats.map(column.value)
    const known = values.filter((v): v is number => v !== null)
    const best = column.highlight && known.length > 1 ? Math.max(...known) : null
    values.forEach((v, i) => {
      const td = html('td', v !== null && v === best ? 'best' : '', v === null ? '–' : column.text(v))
      rows[i]!.append(td)
    })
  }
  table.tBodies[0]!.append(...rows)
  const scroll = html('div', 'stats-scroll')
  scroll.append(table)
  return figure(t.statsTitle, scroll)
}

/** Fills in the results dialog for a finished game. */
export function renderResults(gm: GameManager, seats: readonly Seat[], theme: Theme): void {
  const winners = gm.winners
  const best = winners[0]?.score ?? 0
  const names = seats.map((s) => s.name)
  const rounds = gm.round - 1
  $('results-title').textContent =
    winners.length === 1 ? t.resultsWins(names[gm.allPlayers.indexOf(winners[0]!)]!) : t.resultsShareWin(winners.map((w) => names[gm.allPlayers.indexOf(w)]!))
  $('results-sub').textContent = t.resultsSub(best, rounds)

  const ranking = gm.allPlayers
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.score - a.p.score)
    .map(({ p, i }) => {
      const li = html('li', p.score === best ? 'winner' : '')
      li.append(html('span', '', names[i]), html('strong', '', String(p.score)))
      return li
    })
  $('results-ranking').replaceChildren(...ranking)

  const charts = $('results-charts')
  const scores = gm.scoreHistory
  const abductions = gm.abductionHistory
  const byPlayer = gm.abductionsByPlayer
  const stats = gm.statsByPlayer
  charts.hidden = !scores || !abductions || !byPlayer || !stats
  if (!scores || !abductions || !byPlayer || !stats) return
  charts.replaceChildren(
    lineChart(
      scores.map((values, i) => ({ name: names[i]!, values, style: PLAYER_STYLES[i % PLAYER_STYLES.length]! })),
      { title: t.scoreByRound, height: 240, target: gm.targetScore },
    ),
    lineChart(
      LIVESTOCK.map((kind) => ({ name: theme.faces[kind].many, values: abductions[kind], style: LIVESTOCK_STYLES[kind], icon: theme.image[kind] })),
      { title: t.abductedByAll, height: 200 },
    ),
    abductionBars(byPlayer, names, theme),
    statsTable(stats, names, theme),
  )
}
