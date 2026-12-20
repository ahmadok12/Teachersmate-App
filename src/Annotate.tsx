import { useEffect, useRef } from 'react'
import { useStore, nextId } from './store'
import type { Stroke } from './types'

type LaserPt = { x: number; y: number; t: number }
const LASER_MS = 1200

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number, dpr: number) {
  const pts = s.pts
  if (pts.length < 2) return
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const lw = s.width * dpr * (s.tool === 'highlighter' ? 4 : 1)
  ctx.lineWidth = lw
  if (s.tool === 'highlighter') ctx.globalAlpha = 0.35
  if (s.tool === 'arrow') {
    const x0 = pts[0] * w, y0 = pts[1] * h
    const x1 = pts[pts.length - 2] * w, y1 = pts[pts.length - 1] * h
    const a = Math.atan2(y1 - y0, x1 - x0)
    const hl = Math.max(14 * dpr, lw * 4)
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1 - Math.cos(a) * hl * 0.6, y1 - Math.sin(a) * hl * 0.6)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 - hl * Math.cos(a - 0.45), y1 - hl * Math.sin(a - 0.45))
    ctx.lineTo(x1 - hl * Math.cos(a + 0.45), y1 - hl * Math.sin(a + 0.45))
    ctx.closePath()
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.moveTo(pts[0] * w, pts[1] * h)
    for (let i = 2; i < pts.length - 2; i += 2) {
      const mx = ((pts[i] + pts[i + 2]) / 2) * w
      const my = ((pts[i + 1] + pts[i + 3]) / 2) * h
      ctx.quadraticCurveTo(pts[i] * w, pts[i + 1] * h, mx, my)
    }
    ctx.lineTo(pts[pts.length - 2] * w, pts[pts.length - 1] * h)
    ctx.stroke()
  }
  ctx.restore()
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

export function Annotate({ surface, active }: { surface: string; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cur = useRef<Stroke | null>(null)
  const laser = useRef<LaserPt[]>([])
  const raf = useRef(0)
  const strokes = useStore((s) => s.strokes[surface])

  const redraw = () => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    ctx.clearRect(0, 0, c.width, c.height)
    for (const s of useStore.getState().strokes[surface] || []) drawStroke(ctx, s, c.width, c.height, dpr)
    if (cur.current) drawStroke(ctx, cur.current, c.width, c.height, dpr)
    const now = performance.now()
    laser.current = laser.current.filter((p) => now - p.t < LASER_MS)
    const L = laser.current
    if (L.length) {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (let i = 1; i < L.length; i++) {
        const age = (now - L[i].t) / LASER_MS
        ctx.strokeStyle = `rgba(255,40,40,${(1 - age) * 0.9})`
        ctx.shadowColor = 'rgba(255,0,0,0.9)'
        ctx.shadowBlur = 14 * dpr
        ctx.lineWidth = 6 * dpr * (1 - age * 0.6)
        ctx.beginPath()
        ctx.moveTo(L[i - 1].x * c.width, L[i - 1].y * c.height)
        ctx.lineTo(L[i].x * c.width, L[i].y * c.height)
        ctx.stroke()
      }
      const last = L[L.length - 1]
      ctx.fillStyle = '#ff2b2b'
      ctx.beginPath()
      ctx.arc(last.x * c.width, last.y * c.height, 7 * dpr, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      raf.current = requestAnimationFrame(redraw)
    }
  }

  useEffect(() => {
    const c = canvas.current!
    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1
      c.width = Math.round(c.clientWidth * dpr)
      c.height = Math.round(c.clientHeight * dpr)
      redraw()
    })
    ro.observe(c)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => redraw(), [strokes])

  const norm = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }

  const erase = (x: number, y: number) => {
    const c = canvas.current!
    const W = c.clientWidth, H = c.clientHeight
    const list = useStore.getState().strokes[surface] || []
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i]
      const pts = s.tool === 'arrow' ? [s.pts[0], s.pts[1], s.pts[s.pts.length - 2], s.pts[s.pts.length - 1]] : s.pts
      for (let j = 0; j < pts.length - 2; j += 2) {
        if (segDist(x * W, y * H, pts[j] * W, pts[j + 1] * H, pts[j + 2] * W, pts[j + 3] * H) < 14 + s.width) {
          useStore.getState().removeStroke(surface, s.id)
          return
        }
      }
    }
  }

  const onDown = (e: React.PointerEvent) => {
    const { tool, color, width } = useStore.getState()
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const [x, y] = norm(e)
    if (tool === 'laser') {
      laser.current.push({ x, y, t: performance.now() })
      cancelAnimationFrame(raf.current)
      redraw()
    } else if (tool === 'eraser') erase(x, y)
    else if (tool === 'pen' || tool === 'highlighter' || tool === 'arrow') {
      cur.current = { id: nextId(), tool, color, width, pts: [x, y, x, y] }
      redraw()
    }
  }
  const onMove = (e: React.PointerEvent) => {
    if (!e.buttons && e.pointerType === 'mouse') return
    if (useStore.getState().radialOpen) return
    const tool = useStore.getState().tool
    const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]
    if (tool === 'laser') {
      for (const ev of evs) {
        const [x, y] = norm(ev)
        laser.current.push({ x, y, t: performance.now() })
      }
      cancelAnimationFrame(raf.current)
      redraw()
      return
    }
    if (tool === 'eraser' && e.buttons) {
      const [x, y] = norm(e)
      erase(x, y)
      return
    }
    const s = cur.current
    if (!s) return
    if (s.tool === 'arrow') {
      const [x, y] = norm(e)
      s.pts = [s.pts[0], s.pts[1], x, y]
    } else for (const ev of evs) s.pts.push(...norm(ev))
    redraw()
  }
  const onUp = () => {
    const s = cur.current
    cur.current = null
    // A press held long enough to open the menu is not a drawing.
    if (s && s.pts.length >= 4 && !useStore.getState().radialOpen) useStore.getState().addStroke(surface, s)
    else redraw()
  }

  return (
    <canvas
      ref={canvas}
      className={`ink ${active ? 'on' : ''}`}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    />
  )
}
