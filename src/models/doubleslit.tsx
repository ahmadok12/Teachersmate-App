import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Part, Sym, fmt, useSim } from './common'
import type { ModelDef, Params } from '../types'

const BX = -2 // barrier x
const Y = 2
const SCREEN_MM = 30 // half-height of screen shown, in mm

export function waveColor(nm: number) {
  let r = 0, g = 0, b = 0
  if (nm < 440) { r = -(nm - 440) / 60; b = 1 }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1 }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20 }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1 }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65 }
  else r = 1
  return new THREE.Color(r, g, b)
}

const ARCS = 22

function DoubleSlit({ p }: { p: Params }) {
  const color = useMemo(() => waveColor(p.lam), [p.lam])
  const dVis = 0.4 + (p.d - 0.1) * 3 // slit separation in the scene (not to scale)
  const SX = BX + 2 + p.D * 2 // screen x
  const lamVis = 0.22 + ((p.lam - 400) / 300) * 0.25
  const canvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 512
    return c
  }, [])
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [canvas])
  useEffect(() => {
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(4, 512)
    const lam = p.lam * 1e-9, d = p.d * 1e-3, a = d / 4, D = p.D
    for (let j = 0; j < 512; j++) {
      const y = ((j / 511) * 2 - 1) * SCREEN_MM * 1e-3
      const beta = (Math.PI * a * y) / (lam * D)
      const env = beta === 0 ? 1 : (Math.sin(beta) / beta) ** 2
      const I = Math.cos((Math.PI * d * y) / (lam * D)) ** 2 * env
      for (let i = 0; i < 4; i++) {
        const k = (j * 4 + i) * 4
        img.data[k] = color.r * 255 * I
        img.data[k + 1] = color.g * 255 * I
        img.data[k + 2] = color.b * 255 * I
        img.data[k + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }, [p.lam, p.d, p.D, canvas, tex, color])

  const arcGeo = useMemo(() => {
    const pts: number[] = []
    for (let i = 0; i <= 48; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 48
      pts.push(Math.cos(a), Math.sin(a), 0)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [])
  const arcs = useMemo(() => {
    const mk = () => new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }))
    return { a: Array.from({ length: ARCS }, mk), b: Array.from({ length: ARCS }, mk) }
  }, [arcGeo, color])
  const plane = useRef<(THREE.Mesh | null)[]>([])
  const maxR = SX - BX

  useSim((t) => {
    const shift = (t * 0.9) % lamVis
    for (let i = 0; i < ARCS; i++) {
      const r = i * lamVis + shift
      const op = r > maxR ? 0 : 0.85 * (1 - r / maxR)
      for (const [list, dy] of [[arcs.a, dVis / 2], [arcs.b, -dVis / 2]] as const) {
        const l = list[i]
        if (!l) continue
        l.scale.setScalar(Math.max(r, 0.01))
        l.position.set(BX, Y + dy, 0)
        ;(l.material as THREE.LineBasicMaterial).opacity = op
      }
    }
    for (let i = 0; i < 10; i++) {
      const pm = plane.current[i]
      if (pm) pm.position.x = -6.2 + ((i * lamVis + shift) % (4.2))
    }
  })

  const wall = '#495057'
  const gap = 0.12
  return (
    <group>
      <Part id="source" label={`Monochromatic light, λ = ${p.lam} nm`} at={[-6.6, Y + 1, 0]}>
        <mesh position={[-6.6, Y, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.35, 0.45, 0.8, 24]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
        <mesh position={[-6.18, Y, 0]} rotation-y={Math.PI / 2}>
          <circleGeometry args={[0.3, 24]} />
          <meshBasicMaterial color={color} />
        </mesh>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} ref={(el) => { plane.current[i] = el }} position={[-6, Y, 0]}>
            <planeGeometry args={[0.03, 2.4]} />
            <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </Part>
      <Part id="slits" label={`Double slit, d = ${p.d} mm`} at={[BX, Y + 2.3, 0]}>
        <mesh position={[BX, Y + dVis / 2 + gap + 0.9, 0]}>
          <boxGeometry args={[0.08, 1.8, 1.6]} />
          <meshStandardMaterial color={wall} />
        </mesh>
        <mesh position={[BX, Y, 0]}>
          <boxGeometry args={[0.08, Math.max(dVis - 2 * gap, 0.02), 1.6]} />
          <meshStandardMaterial color={wall} />
        </mesh>
        <mesh position={[BX, Y - dVis / 2 - gap - 0.9, 0]}>
          <boxGeometry args={[0.08, 1.8, 1.6]} />
          <meshStandardMaterial color={wall} />
        </mesh>
      </Part>
      <Part id="wavefronts" label="Wavefronts from the two slits overlap" at={[(BX + SX) / 2, Y + 2.2, 0]}>
        {[...arcs.a, ...arcs.b].map((l) => (
          <primitive key={l.uuid} object={l} />
        ))}
      </Part>
      <Part id="screen" label={`Screen at D = ${p.D} m`} at={[SX + 0.3, Y + 2.2, 0]}>
        <mesh position={[SX, Y, 0]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[1.6, 3.6]} />
          <meshBasicMaterial map={tex} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh position={[SX + 0.06, Y, 0]}>
          <boxGeometry args={[0.08, 3.8, 1.8]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
      </Part>
      <Part id="central" label="Central bright fringe (path difference 0)" at={[SX - 0.2, Y, 1.3]}>
        <mesh position={[SX - 0.03, Y, 0.9]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </Part>
      <Sym at={[SX - 0.5, Y - 2.2, 0]}>Not to scale</Sym>
    </group>
  )
}

function spacing(p: Params) {
  return ((p.lam * 1e-9 * p.D) / (p.d * 1e-3)) * 1000
}

export const doubleslit: ModelDef = {
  id: 'doubleslit',
  chapter: 8,
  title: "Young's double-slit experiment",
  summary:
    'Light from two coherent slits overlaps and interferes. Bright fringes appear where the path difference is a whole number of wavelengths, dark fringes where it is a half-odd number.',
  params: [
    { key: 'lam', label: 'Wavelength', min: 400, max: 700, step: 10, value: 550, unit: 'nm' },
    { key: 'd', label: 'Slit separation', min: 0.1, max: 0.5, step: 0.05, value: 0.25, unit: 'mm' },
    { key: 'D', label: 'Distance to screen', min: 1, max: 3, step: 0.1, value: 2, unit: 'm' },
  ],
  parts: [
    { id: 'source', label: 'Light source', info: 'Monochromatic light of a single wavelength. Change λ to see the fringe colour and spacing change.' },
    { id: 'slits', label: 'Double slit', info: 'The two slits act as coherent sources: same frequency and a constant phase difference.' },
    { id: 'wavefronts', label: 'Wavefronts', info: 'Where a crest meets a crest the waves add (constructive interference); where a crest meets a trough they cancel (destructive).' },
    { id: 'screen', label: 'Screen', info: 'Shows equally spaced bright and dark fringes. Fringe spacing Δy = λD / d.' },
    { id: 'central', label: 'Central bright fringe', info: 'Equidistant from both slits, so the path difference is zero and the interference is constructive.' },
  ],
  views: [
    { name: 'Side', pos: [-0.3, 2.3, 11], target: [-0.3, 2, 0] },
    { name: '3/4', pos: [4, 5, 9], target: [-0.3, 2, 0] },
    { name: 'Screen', pos: [-1, 2, 0.01], target: [6, 2, 0] },
  ],
  readouts: (p) => [
    { label: 'Fringe spacing Δy = λD / d', value: `${fmt(spacing(p))} mm` },
    { label: 'Angle of first bright fringe sin θ = λ / d', value: `${fmt(Math.asin((p.lam * 1e-9) / (p.d * 1e-3)) * (180 / Math.PI), 3)}°` },
    { label: 'Bright fringes on a 6 cm screen', value: `${Math.floor((2 * SCREEN_MM) / spacing(p)) | 1}` },
  ],
  Component: DoubleSlit,
}
