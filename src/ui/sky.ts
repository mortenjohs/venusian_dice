// The night sky behind the page: stars that now and then twinkle, and, in the
// Christmas theme, gently falling snow. Drawn on a fixed canvas behind
// everything. With motion off, the stars are drawn once and nothing moves.

interface Star {
  x: number
  y: number
  r: number
  alpha: number
}

interface Twinkle {
  star: Star
  start: number
  duration: number
}

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  alpha: number
}

const STAR_DENSITY = 1 / 3500 // stars per square pixel
const MAX_STARS = 400
const FLAKE_DENSITY = 1 / 9000
const MAX_FLAKES = 160
const TWINKLES_PER_SECOND = 0.8

export class Sky {
  private readonly ctx: CanvasRenderingContext2D
  private readonly starLayer = document.createElement('canvas')
  private stars: Star[] = []
  private twinkles: Twinkle[] = []
  private flakes: Flake[] = []
  private width = 0
  private height = 0
  private snow = false
  private motion = false
  private frame = 0
  private last = 0

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => this.update())
    this.resize()
  }

  /** Snow (Christmas theme) and motion (animations allowed) on or off. */
  set(options: { snow: boolean; motion: boolean }): void {
    if (options.snow === this.snow && options.motion === this.motion) return
    this.snow = options.snow
    this.motion = options.motion
    // Snow only falls; with motion off there is none.
    this.flakes = this.snow && this.motion ? this.makeFlakes(true) : []
    this.update()
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.width = window.innerWidth
    this.height = window.innerHeight
    for (const c of [this.canvas, this.starLayer]) {
      c.width = Math.round(this.width * dpr)
      c.height = Math.round(this.height * dpr)
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.stars = this.makeStars()
    this.drawStarLayer(dpr)
    if (this.snow && this.motion) this.flakes = this.makeFlakes(true)
    this.twinkles = []
    this.update()
  }

  private makeStars(): Star[] {
    const n = Math.min(MAX_STARS, Math.round(this.width * this.height * STAR_DENSITY))
    return Array.from({ length: n }, () => {
      const big = Math.random() < 0.08
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: big ? 1.1 + Math.random() * 0.6 : 0.4 + Math.random() * 0.6,
        alpha: big ? 0.8 : 0.25 + Math.random() * 0.5,
      }
    })
  }

  private makeFlakes(anywhere: boolean): Flake[] {
    const n = Math.min(MAX_FLAKES, Math.round(this.width * this.height * FLAKE_DENSITY))
    return Array.from({ length: n }, () => this.makeFlake(anywhere))
  }

  private makeFlake(anywhere: boolean): Flake {
    const r = 0.8 + Math.random() ** 2 * 2.6 // mostly small, a few big
    return {
      x: Math.random() * this.width,
      y: anywhere ? Math.random() * this.height : -5,
      r,
      speed: 10 + r * 9 + Math.random() * 8, // px per second; bigger flakes are nearer and fall faster
      drift: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.min(0.55, r / 5),
    }
  }

  private drawStarLayer(dpr: number): void {
    const ctx = this.starLayer.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, this.width, this.height)
    for (const s of this.stars) {
      ctx.globalAlpha = s.alpha
      ctx.fillStyle = '#dfe6ff'
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  /** Starts or stops the animation loop to match the settings and page visibility. */
  private update(): void {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.draw(performance.now())
    if (this.motion && !document.hidden) {
      this.last = performance.now()
      this.frame = requestAnimationFrame((t) => this.tick(t))
    }
  }

  private tick(now: number): void {
    const dt = Math.min(0.1, (now - this.last) / 1000) // seconds; capped after a pause
    this.last = now
    if (Math.random() < TWINKLES_PER_SECOND * dt && this.stars.length) {
      const star = this.stars[Math.floor(Math.random() * this.stars.length)]!
      this.twinkles.push({ star, start: now, duration: 900 + Math.random() * 900 })
    }
    for (const f of this.flakes) {
      f.y += f.speed * dt
      f.phase += dt * 0.8
      if (f.y > this.height + 5) Object.assign(f, this.makeFlake(false))
    }
    this.draw(now)
    this.frame = requestAnimationFrame((t) => this.tick(t))
  }

  private draw(now: number): void {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.drawImage(this.starLayer, 0, 0, this.width, this.height)

    // Twinkles: a star swells and gets a soft four-pointed glint, then fades.
    this.twinkles = this.twinkles.filter((t) => now - t.start < t.duration)
    for (const { star, start, duration } of this.twinkles) {
      const k = Math.sin((Math.PI * (now - start)) / duration) // 0 → 1 → 0
      const len = (3 + star.r * 4) * k
      ctx.globalAlpha = 0.9 * k
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.r * (1 + k), 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 0.8
      ctx.globalAlpha = 0.6 * k
      ctx.beginPath()
      ctx.moveTo(star.x - len, star.y)
      ctx.lineTo(star.x + len, star.y)
      ctx.moveTo(star.x, star.y - len)
      ctx.lineTo(star.x, star.y + len)
      ctx.stroke()
    }

    ctx.fillStyle = '#ffffff'
    for (const f of this.flakes) {
      ctx.globalAlpha = f.alpha
      ctx.beginPath()
      ctx.arc(f.x + Math.sin(f.phase) * f.drift, f.y, f.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}
