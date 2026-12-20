import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Part, Sym, fmt, useSim } from './common'
import type { ModelDef, Params } from '../types'

const N = 72
const X0 = -7
const X1 = 7
const Y = 2
const MARK = 30

function Wave({ p }: { p: Params }) {
  const inst = useRef<THREE.InstancedMesh>(null)
  const mark = useRef<THREE.Mesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  const xs = useMemo(() => Array.from({ length: N }, (_, i) => X0 + ((X1 - X0) * i) / (N - 1)), [])
  const k = (2 * Math.PI) / p.lam
  const w = 2 * Math.PI * p.f
  const longi = p.mode === 1
  const string = useRef<THREE.BufferGeometry>(null)
  const linePos = useMemo(() => new Float32Array(N * 3), [])

  useSim((t) => {
    for (let i = 0; i < N; i++) {
      const ph = k * (xs[i] - X0) - w * t
      const d = p.A * Math.sin(ph)
      const x = longi ? xs[i] + d * 0.6 : xs[i]
      const y = longi ? Y : Y + d
      m.setPosition(x, y, 0)
      inst.current?.setMatrixAt(i, m)
      linePos.set([x, y, 0], i * 3)
      if (i === MARK) mark.current?.position.set(x, y, 0)
    }
    if (inst.current) inst.current.instanceMatrix.needsUpdate = true
    if (string.current) string.current.attributes.position.needsUpdate = true
  })

  const lx = X0 + 1
  return (
    <group>
      <Part id="medium" label="Particles of the medium" at={[X0 + 1.5, Y + p.A + 0.8, 0]}>
        <instancedMesh ref={inst} args={[undefined, undefined, N]}>
          <sphereGeometry args={[0.09, 12, 10]} />
          <meshStandardMaterial color="#4dabf7" roughness={0.35} />
        </instancedMesh>
        {!longi && (
          <line>
            <bufferGeometry ref={string}>
              <bufferAttribute attach="attributes-position" args={[linePos, 3]} />
            </bufferGeometry>
            <lineBasicMaterial color="#74c0fc" transparent opacity={0.6} />
          </line>
        )}
      </Part>
      <Part id="particle" label="One particle: it only oscillates about its place" at={[0, 0, 0]}>
        <mesh ref={mark}>
          <sphereGeometry args={[0.15, 20, 14]} />
          <meshStandardMaterial color="#ff5a36" roughness={0.35} />
        </mesh>
      </Part>
      <Part id="wavelength" label={`Wavelength λ = ${p.lam} m`} at={[lx + p.lam / 2, Y + p.A + 0.95, 0]}>
        <Line points={[[lx, Y + p.A + 0.5, 0], [lx + p.lam, Y + p.A + 0.5, 0]]} color="#f5d547" lineWidth={2} />
        <Line points={[[lx, Y + p.A + 0.35, 0], [lx, Y + p.A + 0.65, 0]]} color="#f5d547" lineWidth={2} />
        <Line points={[[lx + p.lam, Y + p.A + 0.35, 0], [lx + p.lam, Y + p.A + 0.65, 0]]} color="#f5d547" lineWidth={2} />
      </Part>
      <Sym at={[lx + p.lam / 2, Y + p.A + 0.75, 0]} color="#f5d547">λ</Sym>
      {!longi && (
        <Part id="amplitude" label={`Amplitude A = ${p.A} m`} at={[X1 + 0.9, Y + p.A / 2, 0]}>
          <Line points={[[X1 + 0.4, Y, 0], [X1 + 0.4, Y + p.A, 0]]} color="#51cf66" lineWidth={2} />
        </Part>
      )}
      <Line points={[[X0 - 0.3, Y, 0], [X1 + 0.3, Y, 0]]} color="#495057" lineWidth={1} dashed dashSize={0.15} gapSize={0.1} />
      <Sym at={[X1 - 1.2, Y - p.A - 0.7, 0]}>wave travels →</Sym>
    </group>
  )
}

export const wave: ModelDef = {
  id: 'wave',
  chapter: 7,
  title: 'Transverse and longitudinal waves',
  summary:
    'A wave carries energy, not matter. In a transverse wave the particles vibrate at right angles to the direction of travel; in a longitudinal wave they vibrate along it, forming compressions and rarefactions.',
  params: [
    { key: 'mode', label: 'Wave type', min: 0, max: 1, step: 1, value: 0, options: ['Transverse', 'Longitudinal'] },
    { key: 'A', label: 'Amplitude', min: 0.2, max: 1.2, step: 0.05, value: 0.7, unit: 'm' },
    { key: 'f', label: 'Frequency', min: 0.2, max: 2, step: 0.05, value: 0.5, unit: 'Hz' },
    { key: 'lam', label: 'Wavelength', min: 1.5, max: 7, step: 0.1, value: 4, unit: 'm' },
  ],
  parts: [
    { id: 'medium', label: 'Particles of the medium', info: 'Each particle vibrates about its own mean position with the same frequency, but slightly later than the one before it (a phase difference).' },
    { id: 'particle', label: 'One particle', info: 'Watch it: it moves up and down (or back and forth) but never travels along with the wave.' },
    { id: 'wavelength', label: 'Wavelength λ', info: 'The distance between two consecutive crests or compressions, or between any two points in phase.' },
    { id: 'amplitude', label: 'Amplitude A', info: 'The maximum displacement from the mean position. Energy carried by a wave is proportional to A².' },
  ],
  views: [
    { name: 'Front', pos: [0, 2.2, 13], target: [0, 2, 0] },
    { name: '3/4', pos: [8, 5, 10], target: [0, 2, 0] },
    { name: 'Along', pos: [-12, 3, 3], target: [0, 2, 0] },
  ],
  readouts: (p) => [
    { label: 'Wave speed v = f λ', value: `${fmt(p.f * p.lam)} m/s` },
    { label: 'Period T = 1 / f', value: `${fmt(1 / p.f)} s` },
    { label: 'Wave number k = 2π / λ', value: `${fmt((2 * Math.PI) / p.lam)} rad/m` },
  ],
  Component: Wave,
}
