import { useEffect, useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Arrow, type ArrowHandle, Part, Sym, G, deg, fmt, useSim, vec } from './common'
import type { ModelDef, Params } from '../types'

const PY = 4.2 // pivot height
const GX = 1.2 // graph left edge
const GW = 5 // graph width (6 s)
const GH = 1.4 // graph half height
const GY = 2.2
const SAMPLES = 240

function Pendulum({ p }: { p: Params }) {
  const L = p.L
  const A = p.A * deg
  const sim = useRef({ th: A, w: 0, t: 0 })
  const bob = useRef<THREE.Mesh>(null)
  const rod = useRef<THREE.Group>(null)
  const av = useRef<ArrowHandle>(null)
  const af = useRef<ArrowHandle>(null)
  const hist = useMemo(() => new Float32Array(SAMPLES * 3), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(hist, 3))
    return g
  }, [hist])
  const graphLine = useMemo(() => new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#f5d547' })), [geo])
  useEffect(() => {
    sim.current = { th: A, w: 0, t: 0 }
    for (let i = 0; i < SAMPLES; i++) hist.set([GX + (i / (SAMPLES - 1)) * GW, GY, 0.01], i * 3)
    geo.attributes.position.needsUpdate = true
  }, [A, L, hist, geo])
  const arc = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const a = -A + (2 * A * i) / 40
      pts.push([L * Math.sin(a) - 2.2, PY - L * Math.cos(a), 0])
    }
    return pts
  }, [A, L])

  useSim((_, dt) => {
    const s = sim.current
    const steps = Math.max(1, Math.ceil(dt / 0.002))
    const h = dt / steps
    for (let i = 0; i < steps; i++) {
      const acc = (-G / L) * Math.sin(s.th)
      s.w += acc * h
      s.th += s.w * h
    }
    s.t += dt
    const x = -2.2 + L * Math.sin(s.th)
    const y = PY - L * Math.cos(s.th)
    bob.current?.position.set(x, y, 0)
    rod.current?.rotation.set(0, 0, s.th)
    const tan = vec(Math.cos(s.th), Math.sin(s.th), 0)
    const o = vec(x, y, 0)
    av.current?.set(o, tan.clone().multiplyScalar(s.w * L * 0.35))
    af.current?.set(o, tan.clone().multiplyScalar(-Math.sin(s.th) * 3))
    if (dt > 0) {
      // shift graph left, append newest sample at right
      for (let i = 0; i < SAMPLES - 1; i++) hist[i * 3 + 1] = hist[(i + 1) * 3 + 1]
      hist[(SAMPLES - 1) * 3 + 1] = GY + (s.th / (40 * deg)) * GH
      geo.attributes.position.needsUpdate = true
    }
  })

  return (
    <group>
      <Part id="pivot" label="Fixed support" at={[-2.2, PY + 0.5, 0]}>
        <mesh position={[-2.2, PY + 0.1, 0]}>
          <boxGeometry args={[1.6, 0.2, 0.6]} />
          <meshStandardMaterial color="#868e96" />
        </mesh>
        <mesh position={[-2.2, PY / 2, -0.4]}>
          <boxGeometry args={[0.15, PY + 0.2, 0.15]} />
          <meshStandardMaterial color="#59616b" />
        </mesh>
      </Part>
      <group ref={rod} position={[-2.2, PY, 0]}>
        <Part id="string" label={`String, L = ${L} m`} at={[0.35, -L / 2, 0]}>
          <mesh position={[0, -L / 2, 0]}>
            <cylinderGeometry args={[0.015, 0.015, L, 8]} />
            <meshStandardMaterial color="#e9ecef" />
          </mesh>
        </Part>
      </group>
      <Part id="bob" label="Bob">
        <mesh ref={bob} castShadow>
          <sphereGeometry args={[0.2, 28, 18]} />
          <meshStandardMaterial color="#ff5a36" metalness={0.3} roughness={0.3} />
        </mesh>
      </Part>
      <Part id="velocity" label="Velocity (largest at the mean position)">
        <Arrow ref={av} color="#ffffff" r={0.035} />
      </Part>
      <Part id="restoring" label="Restoring force mg sin θ">
        <Arrow ref={af} color="#51cf66" r={0.04} />
      </Part>
      <Line points={arc} color="#adb5bd" lineWidth={1} dashed dashSize={0.1} gapSize={0.08} />
      <Line points={[[-2.2, PY, 0], [-2.2, PY - L - 0.4, 0]]} color="#6c757d" lineWidth={1} dashed dashSize={0.1} gapSize={0.1} />
      <Part id="graph" label="Displacement–time graph (last 6 s)" at={[GX + GW / 2, GY + GH + 0.4, 0]}>
        <mesh position={[GX + GW / 2, GY, -0.01]}>
          <planeGeometry args={[GW + 0.3, GH * 2 + 0.4]} />
          <meshStandardMaterial color="#20242a" />
        </mesh>
        <Line points={[[GX, GY, 0], [GX + GW, GY, 0]]} color="#6c757d" lineWidth={1} />
        <primitive object={graphLine} />
      </Part>
      <Sym at={[GX + GW + 0.25, GY, 0]}>t</Sym>
      <Sym at={[GX - 0.3, GY + GH, 0]}>θ</Sym>
    </group>
  )
}

export const pendulum: ModelDef = {
  id: 'pendulum',
  chapter: 7,
  title: 'Simple pendulum (SHM)',
  summary:
    'For small angles a simple pendulum performs simple harmonic motion: the restoring force is proportional to displacement and the period depends only on length and g.',
  params: [
    { key: 'L', label: 'Length', min: 0.5, max: 3.5, step: 0.1, value: 2.5, unit: 'm' },
    { key: 'A', label: 'Amplitude', min: 5, max: 40, step: 1, value: 15, unit: '°' },
  ],
  parts: [
    { id: 'bob', label: 'Bob', info: 'Its speed is greatest at the mean position and zero at the extreme positions, where its acceleration is largest.' },
    { id: 'string', label: 'String', info: 'Doubling the length increases the period by √2, since T = 2π√(L/g).' },
    { id: 'restoring', label: 'Restoring force', info: 'F = −mg sin θ ≈ −mg θ for small angles, always towards the mean position: the condition for SHM.' },
    { id: 'velocity', label: 'Velocity', info: 'Tangent to the arc. Maximum speed v = √(2gL(1 − cos θ₀)).' },
    { id: 'graph', label: 'Displacement–time graph', info: 'A sine curve. Its period is the time for one complete oscillation.' },
    { id: 'pivot', label: 'Fixed support', info: 'The point the pendulum swings about.' },
  ],
  views: [
    { name: 'Front', pos: [0.6, 2.6, 8.6], target: [0.6, 2.4, 0] },
    { name: '3/4', pos: [6, 5, 8], target: [0, 2.3, 0] },
    { name: 'Side', pos: [-11, 3, 0.01], target: [-2.2, 2.5, 0] },
  ],
  readouts: (p) => {
    const T = 2 * Math.PI * Math.sqrt(p.L / G)
    return [
      { label: 'Period T = 2π √(L / g)', value: `${fmt(T)} s` },
      { label: 'Frequency f = 1 / T', value: `${fmt(1 / T)} Hz` },
      { label: 'Maximum speed √(2gL(1 − cos θ₀))', value: `${fmt(Math.sqrt(2 * G * p.L * (1 - Math.cos(p.A * deg))))} m/s` },
    ]
  },
  Component: Pendulum,
}
