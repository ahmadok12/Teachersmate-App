import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Arrow, type ArrowHandle, Part, Sym, G, deg, fmt, useSim, vec } from './common'
import type { ModelDef, Params } from '../types'

const LEN = 7 // slope length in m (1 unit = 1 m)
const B = 0.8 // block size
const K = 0.035 // arrow units per newton

function forces(p: Params) {
  const th = p.angle * deg
  const W = p.m * G
  const N = W * Math.cos(th)
  const along = W * Math.sin(th)
  const fsMax = p.mu * N
  const slides = along > fsMax
  const f = slides ? fsMax : along
  const a = slides ? G * (Math.sin(th) - p.mu * Math.cos(th)) : 0
  return { th, W, N, along, f, slides, a }
}

function Incline({ p }: { p: Params }) {
  const F = forces(p)
  const b = LEN * Math.cos(F.th)
  const h = LEN * Math.sin(F.th)
  const d = vec(Math.cos(F.th), -Math.sin(F.th), 0) // down the slope
  const n = vec(Math.sin(F.th), Math.cos(F.th), 0) // out of the slope
  const top = vec(-b / 2, h, 0)
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-b / 2, 0)
    s.lineTo(b / 2, 0)
    s.lineTo(-b / 2, h)
    s.closePath()
    return s
  }, [b, h])
  const block = useRef<THREE.Group>(null)
  const aW = useRef<ArrowHandle>(null)
  const aN = useRef<ArrowHandle>(null)
  const aF = useRef<ArrowHandle>(null)
  const aPar = useRef<ArrowHandle>(null)
  const aPer = useRef<ArrowHandle>(null)
  const travel = LEN - B - 0.4

  useSim((t) => {
    let s = 0.2
    if (F.slides) {
      const tEnd = Math.sqrt((2 * travel) / F.a)
      const tt = t % (tEnd + 1)
      s += Math.min(0.5 * F.a * tt * tt, travel)
    }
    const c = top.clone().addScaledVector(d, s + B / 2).addScaledVector(n, B / 2)
    block.current?.position.copy(c)
    aW.current?.set(c, vec(0, -F.W * K, 0))
    aN.current?.set(c, n.clone().multiplyScalar(F.N * K))
    aF.current?.set(c.clone().addScaledVector(n, -B / 2 + 0.05), d.clone().multiplyScalar(-F.f * K))
    aPar.current?.set(c, d.clone().multiplyScalar(F.along * K))
    aPer.current?.set(c, n.clone().multiplyScalar(-F.N * K))
  })

  return (
    <group position={[0, 0, 0]}>
      <Part id="incline" label="Inclined plane" at={[0.6, h / 2 + 0.4, 1.2]}>
        <mesh position={[0, 0, -1]}>
          <extrudeGeometry args={[shape, { depth: 2, bevelEnabled: false }]} />
          <meshStandardMaterial color="#8d6e52" roughness={0.9} />
        </mesh>
      </Part>
      <Sym at={[b / 2 - 1.1, 0.3, 1.05]}>θ = {p.angle}°</Sym>
      <group ref={block} rotation-z={-F.th}>
        <Part id="block" label={`Block, m = ${p.m} kg`} at={[0, 0.9, 0]}>
          <mesh castShadow>
            <boxGeometry args={[B, B, B]} />
            <meshStandardMaterial color="#4dabf7" roughness={0.4} />
          </mesh>
        </Part>
      </group>
      <Part id="weight" label={`Weight W = mg = ${fmt(F.W, 1)} N`}>
        <Arrow ref={aW} color="#ff5a36" r={0.05} />
      </Part>
      <Part id="normal" label={`Normal force N = ${fmt(F.N, 1)} N`}>
        <Arrow ref={aN} color="#51cf66" r={0.05} />
      </Part>
      <Part id="friction" label={`Friction f = ${fmt(F.f, 1)} N`}>
        <Arrow ref={aF} color="#f5d547" r={0.045} />
      </Part>
      <Part id="parallel" label={`mg sin θ = ${fmt(F.along, 1)} N`}>
        <Arrow ref={aPar} color="#ffa8a8" r={0.025} />
      </Part>
      <Part id="perp" label={`mg cos θ = ${fmt(F.N, 1)} N`}>
        <Arrow ref={aPer} color="#ffa8a8" r={0.025} />
      </Part>
      <Line points={[[b / 2 - 1.4, 0.01, 1.01], [b / 2, 0.01, 1.01]]} color="#ffffff" lineWidth={1} />
    </group>
  )
}

export const incline: ModelDef = {
  id: 'incline',
  chapter: 2,
  title: 'Forces on an inclined plane',
  summary:
    'Resolve the weight of a block into components along and perpendicular to the slope. The block slides when mg sin θ is larger than the maximum friction μN.',
  params: [
    { key: 'angle', label: 'Angle of incline', min: 5, max: 60, step: 1, value: 30, unit: '°' },
    { key: 'm', label: 'Mass', min: 1, max: 10, step: 0.5, value: 5, unit: 'kg' },
    { key: 'mu', label: 'Coefficient of friction μ', min: 0, max: 1, step: 0.05, value: 0.3 },
  ],
  parts: [
    { id: 'block', label: 'Block', info: 'Three forces act on it: its weight, the normal force from the surface and friction along the surface.' },
    { id: 'weight', label: 'Weight W', info: 'W = mg acts vertically downward. It is resolved into mg sin θ along the slope and mg cos θ into the slope.' },
    { id: 'normal', label: 'Normal force N', info: 'Perpendicular to the surface. It balances mg cos θ, so N = mg cos θ.' },
    { id: 'friction', label: 'Friction f', info: 'Opposes motion along the surface. Static friction can grow up to μN; once sliding, f = μN.' },
    { id: 'parallel', label: 'mg sin θ', info: 'The component of weight that pulls the block down the slope.' },
    { id: 'perp', label: 'mg cos θ', info: 'The component of weight that presses the block into the slope.' },
    { id: 'incline', label: 'Inclined plane', info: 'A simple machine: a smaller force along a longer path raises a load through a height.' },
  ],
  views: [
    { name: 'Front', pos: [0, 2.4, 9.5], target: [0, 1.8, 0] },
    { name: '3/4', pos: [8, 6, 9], target: [0, 1.5, 0] },
    { name: 'Top', pos: [0, 14, 0.01], target: [0, 0, 0] },
    { name: 'Side', pos: [12, 3, 0.01], target: [0, 1.5, 0] },
  ],
  readouts: (p) => {
    const F = forces(p)
    return [
      { label: 'Weight W = mg', value: `${fmt(F.W, 1)} N` },
      { label: 'Normal force N = mg cos θ', value: `${fmt(F.N, 1)} N` },
      { label: 'Down-slope force mg sin θ', value: `${fmt(F.along, 1)} N` },
      { label: 'Friction f', value: `${fmt(F.f, 1)} N` },
      { label: 'Acceleration a = g (sin θ − μ cos θ)', value: F.slides ? `${fmt(F.a)} m/s²` : '0 (block stays at rest)' },
    ]
  },
  Component: Incline,
}
