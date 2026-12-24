// The night sky behind the page: stars that now and then twinkle, and, in the
// Christmas theme, gently falling snow. Built so that nothing is redrawn while it
// moves (a full-screen canvas redrawn every frame was heavy, notably in Firefox):
// - the stars are drawn once on a canvas, again only when the window is resized;
// - a twinkle is a small glint element placed on a star and animated with the Web
//   Animations API (opacity and transform, which the compositor runs by itself);
// - snow is three layers of flakes drawn once into seamless tiles, each layer slid
//   down by one tile forever by a CSS transform animation, with a slow sway.
// No script runs per frame. With motion off, the stars are drawn and nothing moves.

interface Star {
  x: number
  y: number
  r: number
  alpha: number
}

const STAR_DENSITY = 1 / 3500 // stars per square pixel
const MAX_STARS = 400
const TWINKLES_PER_SECOND = 0.8

/**
 * Far, middle and near flakes: bigger and faster nearer. Tiles are as wide as most
 * screens, so the pattern doesn't repeat across the page, and of different heights,
 * so the layers never line up. `density` is flakes per square pixel; together
 * about the old 1 per 9,000.
 */
const TILE_WIDTH = 1600
const SNOW_LAYERS = [
  { tile: 560, density: 1 / 22000, rMin: 0.8, rMax: 1.5, alpha: 0.42, speed: 15, sway: 8, swaySeconds: 7 },
  { tile: 720, density: 1 / 30000, rMin: 1.3, rMax: 2.3, alpha: 0.6, speed: 24, sway: 12, swaySeconds: 9 },
  { tile: 880, density: 1 / 42000, rMin: 2.0, rMax: 3.4, alpha: 0.8, speed: 36, sway: 16, swaySeconds: 11 },
] as const

export class Sky {
  private readonly starCanvas = document.createElement('canvas')
  private readonly snowLayer = document.createElement('div')
  private readonly twinkleLayer = document.createElement('div')
  private stars: Star[] = []
  private width = 0
  private height = 0
  private snow = false
  private motion = false
  private snowBuilt = false
  private twinkleTimer: ReturnType<typeof setTimeout> | undefined
  private resizeTimer: ReturnType<typeof setTimeout> | undefined

  constructor(container: HTMLElement) {
    this.starCanvas.className = 'sky-stars'
    this.twinkleLayer.className = 'sky-twinkles'
    this.snowLayer.className = 'sky-snow'
    this.snowLayer.hidden = true
    container.append(this.starCanvas, this.twinkleLayer, this.snowLayer)
    window.addEventListener('resize', () => {
      clearTimeout(this.resizeTimer)
      this.resizeTimer = setTimeout(() => this.drawStars(), 150)
    })
    document.addEventListener('visibilitychange', () => this.update())
    this.drawStars()
  }

  /** Snow (Christmas theme) and motion (animations allowed) on or off. */
  set(options: { snow: boolean; motion: boolean }): void {
    if (options.snow === this.snow && options.motion === this.motion) return
    this.snow = options.snow
    this.motion = options.motion
    this.update()
  }

  /** Shows the snow and runs the twinkles to match the settings and page visibility. */
  private update(): void {
    // Snow only falls; with motion off there is none. A hidden layer doesn't animate.
    const snow = this.snow && this.motion
    if (snow && !this.snowBuilt) this.buildSnow()
    this.snowLayer.hidden = !snow
    clearTimeout(this.twinkleTimer)
    this.twinkleTimer = undefined
    if (this.motion && !document.hidden) this.scheduleTwinkle()
  }

  private drawStars(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.width = window.innerWidth
    this.height = window.innerHeight
    this.starCanvas.width = Math.round(this.width * dpr)
    this.starCanvas.height = Math.round(this.height * dpr)
    const n = Math.min(MAX_STARS, Math.round(this.width * this.height * STAR_DENSITY))
    this.stars = Array.from({ length: n }, () => {
      const big = Math.random() < 0.08
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: big ? 1.1 + Math.random() * 0.6 : 0.4 + Math.random() * 0.6,
        alpha: big ? 0.8 : 0.25 + Math.random() * 0.5,
      }
    })
    const ctx = this.starCanvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = '#dfe6ff'
    for (const s of this.stars) {
      ctx.globalAlpha = s.alpha
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    this.twinkleLayer.replaceChildren() // twinkles belonged to the old stars
  }

  /** Twinkles come at random, TWINKLES_PER_SECOND on average. */
  private scheduleTwinkle(): void {
    const wait = (-Math.log(1 - Math.random()) / TWINKLES_PER_SECOND) * 1000
    this.twinkleTimer = setTimeout(() => {
      this.twinkle()
      if (this.motion && !document.hidden) this.scheduleTwinkle()
    }, wait)
  }

  /** A star swells and gets a soft four-pointed glint, then fades. */
  private twinkle(): void {
    const star = this.stars[Math.floor(Math.random() * this.stars.length)]
    if (!star) return
    const len = 3 + star.r * 4 // arm length at the peak
    const el = document.createElement('div')
    el.className = 'sky-twinkle'
    el.style.left = `${star.x}px`
    el.style.top = `${star.y}px`
    el.style.setProperty('--len', `${len}px`)
    el.style.setProperty('--dot', `${star.r * 4}px`) // the swollen star: twice its radius, as a diameter
    this.twinkleLayer.append(el)
    const duration = 900 + Math.random() * 900
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2)' },
      ],
      { duration, easing: 'ease-in-out' },
    )
    anim.onfinish = () => el.remove()
  }

  private buildSnow(): void {
    // Keyframes with plain pixel values (no var()), so every browser can hand them to the compositor.
    const keyframes = document.createElement('style')
    keyframes.textContent = SNOW_LAYERS.map(
      (l, i) =>
        `@keyframes sky-fall-${i} { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, ${l.tile}px, 0); } }\n` +
        `@keyframes sky-sway-${i} { from { transform: translate3d(-${l.sway}px, 0, 0); } to { transform: translate3d(${l.sway}px, 0, 0); } }`,
    ).join('\n')
    document.head.append(keyframes)
    SNOW_LAYERS.forEach((layer, i) => {
      const sway = document.createElement('div')
      sway.className = 'sky-snow__sway'
      sway.style.animation = `sky-sway-${i} ${layer.swaySeconds}s ease-in-out ${-Math.random() * layer.swaySeconds}s infinite alternate`
      const fall = document.createElement('div')
      fall.className = 'sky-snow__layer'
      fall.style.top = `-${layer.tile}px`
      fall.style.backgroundImage = `url(${drawSnowTile(layer)})`
      fall.style.backgroundSize = `${TILE_WIDTH}px ${layer.tile}px`
      fall.style.animation = `sky-fall-${i} ${layer.tile / layer.speed}s linear infinite`
      sway.append(fall)
      this.snowLayer.append(sway)
    })
    this.snowBuilt = true
  }
}

/**
 * A tile of flakes as an image URL. Flakes near an edge are drawn again on the far
 * side, so tiles join seamlessly. Drawn at 1× even on sharp screens: soft dots don't
 * need more, and it keeps the tiles small in memory.
 */
function drawSnowTile(layer: (typeof SNOW_LAYERS)[number]): string {
  const w = TILE_WIDTH
  const h = layer.tile
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.fillStyle = '#ffffff'
  const flakes = Math.round(w * h * layer.density)
  for (let i = 0; i < flakes; i++) {
    const x = Math.random() * w
    const y = Math.random() * h
    const r = layer.rMin + Math.random() * (layer.rMax - layer.rMin)
    ctx.globalAlpha = layer.alpha * (0.75 + Math.random() * 0.25)
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        const cx = x + dx
        const cy = y + dy
        if (cx < -r || cx > w + r || cy < -r || cy > h + r) continue
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  return canvas.toDataURL('image/png')
}
