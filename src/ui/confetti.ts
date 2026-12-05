// A burst of confetti over everything, for the winner. Drawn on a canvas shown
// as a popover, so it sits above the modal results dialog. Only called when
// motion is allowed.

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  angle: number
  spin: number
  flip: number
  flipSpeed: number
  color: string
  round: boolean
}

const GRAVITY = 900 // px/s²
const DRAG = 1.6 // per second
const DURATION = 4200 // ms until the last pieces are gone

let running = 0

export function confetti(canvas: HTMLCanvasElement, colors: readonly string[]): void {
  cancelAnimationFrame(running)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (!canvas.matches(':popover-open')) canvas.showPopover()

  // Two cannons, from the lower corners, aimed up and inwards.
  const count = Math.min(220, Math.round((width * height) / 5000) + 80)
  const pieces: Piece[] = Array.from({ length: count }, (_, k) => {
    const left = k % 2 === 0
    const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7
    const speed = (0.75 + Math.random() * 0.5) * Math.sqrt(height) * 46
    return {
      x: left ? -10 : width + 10,
      y: height * (0.75 + Math.random() * 0.2),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 12,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 6 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      round: Math.random() < 0.2,
    }
  })

  const start = performance.now()
  let last = start
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    ctx.clearRect(0, 0, width, height)
    const fade = Math.min(1, Math.max(0, (DURATION - (now - start)) / 800))
    for (const p of pieces) {
      p.vx -= p.vx * DRAG * dt
      p.vy += (GRAVITY - p.vy * DRAG) * dt
      p.x += p.vx * dt + Math.sin(p.flip) * 0.4
      p.y += p.vy * dt
      p.angle += p.spin * dt
      p.flip += p.flipSpeed * dt
      if (p.y > height + 20) continue
      ctx.save()
      ctx.globalAlpha = fade
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.scale(1, Math.cos(p.flip)) // turning over as it falls
      ctx.fillStyle = p.color
      if (p.round) {
        ctx.beginPath()
        ctx.arc(0, 0, p.h / 1.5, 0, Math.PI * 2)
        ctx.fill()
      } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }
    if (now - start < DURATION) running = requestAnimationFrame(tick)
    else stopConfetti(canvas)
  }
  running = requestAnimationFrame(tick)
}

export function stopConfetti(canvas: HTMLCanvasElement): void {
  cancelAnimationFrame(running)
  running = 0
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
  if (canvas.matches(':popover-open')) canvas.hidePopover()
}
