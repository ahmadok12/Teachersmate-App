import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Part, Sym, fmt, useSim, vec } from './common'
import type { ModelDef, Params } from '../types'

const Y = 2.2
const RAD = 0.32

type Q = { p: THREE.Vector3; q: number }

function field(at: THREE.Vector3, qs: Q[]) {
  const e = vec()
  for (const c of qs) {
    const d = at.clone().sub(c.p)
    const r2 = Math.max(d.lengthSq(), 1e-4)
    e.addScaledVector(d.normalize(), c.q / r2)
  }
  return e
}

function trace(qs: Q[]) {
  const lines: THREE.Vector3[][] = []
  const src = qs.filter((c) => c.q !== 0)
  const anyPos = src.some((c) => c.q > 0)
  for (const c of src) {
    if (anyPos ? c.q < 0 : false) continue
    const sign = c.q > 0 ? 1 : -1
    const n = Math.round(Math.abs(c.q) * 7)
    for (let i = 0; i < n; i++) {
      // Fibonacci sphere directions
      const y = 1 - (2 * (i + 0.5)) / n
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.39996
      const dir = vec(r * Math.cos(a), y, r * Math.sin(a))
      let pt = c.p.clone().addScaledVector(dir, RAD + 0.02)
      const pts = [pt.clone()]
      for (let s = 0; s < 500; s++) {
        const e = field(pt, src)
        if (e.lengthSq() < 1e-8) break
        pt = pt.clone().addScaledVector(e.normalize(), 0.06 * sign)
        pts.push(pt)
        if (pt.distanceTo(vec(0, Y, 0)) > 9) break
        if (src.some((o) => o !== c && pt.distanceTo(o.p) < RAD)) break
      }
      if (pts.length > 3) lines.push(pts)
    }
  }
  return lines
}

function Charge({ q, at, id, name }: { q: number; at: THREE.Vector3; id: string; name: string }) {
  if (q === 0) return null
  const pos = q > 0
  return (
    <Part id={id} label={`${name}: ${q > 0 ? '+' : ''}${q} μC`} at={[at.x, at.y + 0.75, at.z]}>
      <mesh position={at}>
        <sphereGeometry args={[RAD, 32, 20]} />
        <meshStandardMaterial color={pos ? '#ff5a36' : '#4dabf7'} emissive={pos ? '#ff5a36' : '#4dabf7'} emissiveIntensity={0.35} roughness={0.3} />
      </mesh>
      <Sym at={[at.x, at.y, at.z + RAD + 0.05]} color="#fff">{pos ? '+' : '−'}</Sym>
    </Part>
  )
}

function EField({ p }: { p: Params }) {
  const a = useMemo(() => vec(-p.d / 2, Y, 0), [p.d])
  const b = useMemo(() => vec(p.d / 2, Y, 0), [p.d])
  const lines = useMemo(() => trace([{ p: a, q: p.q1 }, { p: b, q: p.q2 }]), [a, b, p.q1, p.q2])
  const dots = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  const anyPos = p.q1 > 0 || p.q2 > 0

  useSim((t) => {
    if (!dots.current) return
    lines.forEach((ln, i) => {
      const f = ((t * 0.25 + (i * 0.37) % 1) % 1) * (ln.length - 1)
      const idx = anyPos ? Math.floor(f) : ln.length - 1 - Math.floor(f)
      const pt = ln[Math.max(0, Math.min(ln.length - 1, idx))]
      m.setPosition(pt.x, pt.y, pt.z)
      dots.current!.setMatrixAt(i, m)
    })
    dots.current.count = lines.length
    dots.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <Charge q={p.q1} at={a} id="qa" name="Charge A" />
      <Charge q={p.q2} at={b} id="qb" name="Charge B" />
      <Part id="lines" label="Electric field lines" at={[0, Y + 2.6, 0]}>
        {lines.map((ln, i) => (
          <Line key={`${p.q1}-${p.q2}-${p.d}-${i}`} points={ln} color="#ffd43b" lineWidth={1.2} transparent opacity={0.75} />
        ))}
      </Part>
      <Part id="test" label="Positive test charges drift along the field">
        <instancedMesh ref={dots} args={[undefined, undefined, 64]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </instancedMesh>
      </Part>
    </group>
  )
}

export const efield: ModelDef = {
  id: 'efield',
  chapter: 9,
  title: 'Electric field of two charges',
  summary:
    'Field lines start on positive charges and end on negative ones. Their direction shows the force on a positive test charge, and where they crowd together the field is strong. Try like and unlike charges.',
  params: [
    { key: 'q1', label: 'Charge A', min: -3, max: 3, step: 1, value: 2, unit: 'μC' },
    { key: 'q2', label: 'Charge B', min: -3, max: 3, step: 1, value: -2, unit: 'μC' },
    { key: 'd', label: 'Separation', min: 2, max: 6, step: 0.5, value: 4, unit: 'm' },
  ],
  parts: [
    { id: 'qa', label: 'Charge A', info: 'A point charge. The number of lines leaving or entering it is proportional to the size of its charge.' },
    { id: 'qb', label: 'Charge B', info: 'Set both charges to the same sign to see the neutral point between them, where the field is zero.' },
    { id: 'lines', label: 'Field lines', info: 'Never cross each other. The tangent at any point gives the direction of E; their density shows its strength.' },
    { id: 'test', label: 'Test charges', info: 'A small positive charge placed in the field is pushed along the field lines, away from + and towards −.' },
  ],
  views: [
    { name: '3/4', pos: [5, 6, 9], target: [0, 2.2, 0] },
    { name: 'Front', pos: [0, 2.2, 10], target: [0, 2.2, 0] },
    { name: 'Top', pos: [0, 12, 0.01], target: [0, 2.2, 0] },
  ],
  readouts: (p) => {
    const F = (8.99e9 * p.q1 * p.q2 * 1e-12) / (p.d * p.d)
    return [
      { label: 'Coulomb force F = k q₁q₂ / r²', value: `${fmt(Math.abs(F) * 1000, 2)} mN` },
      { label: 'Nature of force', value: p.q1 * p.q2 > 0 ? 'Repulsive' : p.q1 * p.q2 < 0 ? 'Attractive' : 'None' },
      { label: 'Field at midpoint (k = 8.99 × 10⁹)', value: `${fmt((8.99e9 * Math.abs(p.q1 - p.q2) * 1e-6) / ((p.d / 2) ** 2) / 1000, 1)} kN/C` },
    ]
  },
  Component: EField,
}
