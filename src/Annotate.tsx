import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useStore, nextId } from './store'
import { useSettings } from './prefs'
import { scene3d } from './Viewer'
import type { Stroke, WorldInk } from './types'

type LaserPt = { x: number; y: number; t: number }
const LASER_MS = 1200
/** Where a stroke sits on screen right now: normalised x,y pairs, which points face the camera, and a zoom factor for the line width. */
type Proj = { pts: number[]; vis: boolean[] | null; scale: number }

/** Draw a smoothed polyline through normalised x,y pairs. */
function trace(ctx: CanvasRenderingContext2D, pts: number[], w: number, h: number) {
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

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, { pts, vis, scale }: Proj, w: number, h: number, dpr: number) {
  if (pts.length < 2) return
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const lw = s.width * dpr * scale * (s.tool === 'highlighter' ? 4 : 1)
  ctx.lineWidth = lw
  if (s.tool === 'highlighter') ctx.globalAlpha = 0.35
  if (s.tool === 'arrow') {
    const n = pts.length / 2
    if (!vis || vis[0] || vis[n - 1]) {
      const x0 = pts[0] * w, y0 = pts[1] * h
      const x1 = pts[pts.length - 2] * w, y1 = pts[pts.length - 1] * h
      const a = Math.atan2(y1 - y0, x1 - x0)
      const hl = Math.max(14 * dpr * Math.min(scale, 1.5), lw * 4)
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
    }
  } else if (!vis) trace(ctx, pts, w, h)
  else {
    // Skip the parts that have turned to the back of the model.
    let start = -1
    for (let i = 0; i <= vis.length; i++) {
      if (i < vis.length && vis[i]) {
        if (start < 0) start = i
      } else if (start >= 0) {
        trace(ctx, pts.slice(start * 2, i * 2), w, h)
        start = -1
      }
    }
  }
  ctx.restore()
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

// ---- 3D anchoring ----

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const v = new THREE.Vector3()
const nv = new THREE.Vector3()
const toCam = new THREE.Vector3()

/** Things worth drawing on: solid, visible meshes (not lines, labels or see-through glass). */
function solid(o: THREE.Object3D) {
  const m = o as THREE.Mesh & { isLine2?: boolean; isLineSegments2?: boolean }
  if (!m.isMesh || m.isLine2 || m.isLineSegments2) return false
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material | undefined
  if (!mat || !mat.visible || (mat.transparent && mat.opacity < 0.3)) return false
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false
  return true
}

function aim(clientX: number, clientY: number) {
  const st = scene3d.get?.()
  if (!st) return null
  const r = st.gl.domElement.getBoundingClientRect()
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, st.camera)
  return st
}

/** The point on the model under the pointer, with its outward normal. */
function hitModel(): { p: THREE.Vector3; n: THREE.Vector3 } | null {
  const model = scene3d.model
  if (!model) return null
  for (const h of ray.intersectObject(model, true)) {
    if (!solid(h.object)) continue
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : ray.ray.direction.clone().negate()
    if (n.dot(ray.ray.direction) > 0) n.negate() // double-sided faces seen from behind
    return { p: h.point.clone(), n }
  }
  return null
}

/** Project a stuck stroke onto the drawing canvas with the current camera. */
function project(w: WorldInk, ink: DOMRect): Proj | null {
  const st = scene3d.get?.()
  if (!st) return null
  const cam = st.camera
  const r = st.gl.domElement.getBoundingClientRect()
  const pts: number[] = []
  const vis: boolean[] = []
  for (let i = 0; i < w.p.length; i += 3) {
    v.set(w.p[i], w.p[i + 1], w.p[i + 2])
    nv.set(w.n[i], w.n[i + 1], w.n[i + 2])
    let ok = true
    if (nv.lengthSq() > 0) {
      toCam.copy(cam.position).sub(v).normalize()
      ok = nv.dot(toCam) > -0.15
    }
    v.project(cam)
    if (v.z > 1 || v.z < -1) ok = false
    pts.push((r.left + ((v.x + 1) / 2) * r.width - ink.left) / ink.width, (r.top + ((1 - v.y) / 2) * r.height - ink.top) / ink.height)
    vis.push(ok)
  }
  v.set(w.p[0], w.p[1], w.p[2])
  const scale = Math.min(4, Math.max(0.35, w.d / Math.max(cam.position.distanceTo(v), 1e-3)))
  return { pts, vis, scale }
}

type Drawing = { s: Stroke; plane: THREE.Plane | null; lastX: number; lastY: number }

/**
 * The drawing layer. On a model, strokes can stick to the model (they turn, pan and zoom with it)
 * or stay flat on the screen, as set in Settings. The board is always flat.
 */
export function Annotate({ surface, active, model = false }: { surface: string; active: boolean; model?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cur = useRef<Drawing | null>(null)
  const laser = useRef<LaserPt[]>([])
  const raf = useRef(0)
  const proj = useRef(new Map<number, Proj>())
  const strokes = useStore((s) => s.strokes[surface])

  const flat = (s: Stroke): Proj => ({ pts: s.pts, vis: null, scale: 1 })

  const redraw = () => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    ctx.clearRect(0, 0, c.width, c.height)
    const ink = c.getBoundingClientRect()
    proj.current.clear()
    const paint = (s: Stroke) => {
      const p = s.world ? project(s.world, ink) : flat(s)
      if (!p) return
      proj.current.set(s.id, p)
      drawStroke(ctx, s, p, c.width, c.height, dpr)
    }
    for (const s of useStore.getState().strokes[surface] || []) paint(s)
    if (cur.current) paint(cur.current.s)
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

  // Follow the camera: redraw stuck strokes whenever the view changes.
  useEffect(() => {
    if (!model) return
    let last = ''
    const onFrame = () => {
      const has = cur.current?.s.world || (useStore.getState().strokes[surface] || []).some((s) => s.world)
      if (!has) return
      const st = scene3d.get?.()
      const c = canvas.current
      if (!st || !c) return
      const key = `${st.camera.matrixWorld.elements.join()}|${st.camera.projectionMatrix.elements.join()}|${c.width}x${c.height}`
      if (key === last) return
      last = key
      redraw()
    }
    scene3d.frame.add(onFrame)
    return () => void scene3d.frame.delete(onFrame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, surface])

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
      const p = proj.current.get(s.id) ?? flat(s)
      const n = p.pts.length / 2
      const idx = s.tool === 'arrow' ? [0, n - 1] : [...Array(n).keys()]
      for (let j = 0; j < idx.length - 1; j++) {
        const a = idx[j], b = idx[j + 1]
        if (p.vis && s.tool !== 'arrow' && !(p.vis[a] && p.vis[b])) continue
        if (segDist(x * W, y * H, p.pts[a * 2] * W, p.pts[a * 2 + 1] * H, p.pts[b * 2] * W, p.pts[b * 2 + 1] * H) < 14 + s.width * p.scale) {
          useStore.getState().removeStroke(surface, s.id)
          return
        }
      }
    }
  }

  /** Add the pointer position to a stuck stroke: on the model where it is hit, otherwise on the stroke's drawing plane. */
  const addWorld = (d: Drawing, e: { clientX: number; clientY: number }, replaceEnd = false) => {
    const w = d.s.world!
    if (!replaceEnd && w.p.length && Math.hypot(e.clientX - d.lastX, e.clientY - d.lastY) < 1.5) return
    if (!aim(e.clientX, e.clientY)) return
    const h = hitModel()
    let p: THREE.Vector3 | null = h?.p ?? null
    if (!p && d.plane) p = ray.ray.intersectPlane(d.plane, new THREE.Vector3())
    if (!p) return
    const n = h?.n ?? nv.set(0, 0, 0)
    if (replaceEnd) {
      w.p.splice(-3, 3, p.x, p.y, p.z)
      w.n.splice(-3, 3, n.x, n.y, n.z)
    } else {
      w.p.push(p.x, p.y, p.z)
      w.n.push(n.x, n.y, n.z)
    }
    d.lastX = e.clientX
    d.lastY = e.clientY
  }

  const startWorld = (s: Stroke, e: { clientX: number; clientY: number }): Drawing | null => {
    const st = aim(e.clientX, e.clientY)
    if (!st) return null
    const cam = st.camera
    const h = hitModel()
    // Where the stroke leaves the model it lies on a plane facing the camera,
    // through the first point on the model, or through the centre of the view.
    const target = (st.controls as unknown as { target?: THREE.Vector3 } | null)?.target
    const anchor = h?.p ?? target?.clone() ?? new THREE.Vector3()
    const facing = cam.getWorldDirection(new THREE.Vector3()).negate()
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(facing, anchor)
    const d: Drawing = { s: { ...s, pts: [], world: { p: [], n: [], d: cam.position.distanceTo(anchor) } }, plane, lastX: e.clientX, lastY: e.clientY }
    addWorld(d, e, false)
    const w = d.s.world!
    if (!w.p.length) return null
    // Start with two copies so a tap leaves a dot (and an arrow has an end to move).
    w.p.push(...w.p.slice(0, 3))
    w.n.push(...w.n.slice(0, 3))
    // The stroke's thickness follows the zoom from the first point it touched.
    v.set(w.p[0], w.p[1], w.p[2])
    w.d = cam.position.distanceTo(v)
    return d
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
      const s: Stroke = { id: nextId(), tool, color, width, pts: [x, y, x, y] }
      const stuck = model && useSettings.getState().stick ? startWorld(s, e) : null
      cur.current = stuck ?? { s, plane: null, lastX: e.clientX, lastY: e.clientY }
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
    const d = cur.current
    if (!d) return
    const s = d.s
    if (s.world) {
      if (s.tool === 'arrow') addWorld(d, e, true)
      else for (const ev of evs) addWorld(d, ev)
    } else if (s.tool === 'arrow') {
      const [x, y] = norm(e)
      s.pts = [s.pts[0], s.pts[1], x, y]
    } else for (const ev of evs) s.pts.push(...norm(ev))
    redraw()
  }
  const onUp = () => {
    const d = cur.current
    cur.current = null
    // A press held long enough to open the menu is not a drawing.
    if (d && !useStore.getState().radialOpen) useStore.getState().addStroke(surface, d.s)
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
