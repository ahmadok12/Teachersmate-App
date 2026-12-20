import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Part, fmt, useSim } from './common'
import type { ModelDef, Params } from '../types'

const N = 140
const R = 1.6
const PR = 0.07

function Gas({ p }: { p: Params }) {
  const inst = useRef<THREE.InstancedMesh>(null)
  const heater = useRef<THREE.MeshStandardMaterial>(null)
  const state = useMemo(() => {
    const pos = new Float32Array(N * 3)
    const vel = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2
      const rr = Math.sqrt(Math.random()) * (R - 0.2)
      pos.set([rr * Math.cos(a), 0.2 + Math.random() * 2.5, rr * Math.sin(a)], i * 3)
      const u = new THREE.Vector3().randomDirection().multiplyScalar(0.6 + Math.random() * 0.8)
      vel.set([u.x, u.y, u.z], i * 3)
    }
    return { pos, vel }
  }, [])
  const scale = Math.sqrt(p.T / 300) * 2.2
  const h = p.V
  const m = useMemo(() => new THREE.Matrix4(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    if (heater.current) heater.current.emissiveIntensity = Math.max(0.05, (p.T - 150) / 650) * 1.2
  }, [p.T])

  useSim((_, dt) => {
    const { pos, vel } = state
    for (let i = 0; i < N; i++) {
      const j = i * 3
      for (let k = 0; k < 3; k++) pos[j + k] += vel[j + k] * scale * dt
      // cylinder wall
      const x = pos[j], z = pos[j + 2]
      const rr = Math.hypot(x, z)
      if (rr > R - PR) {
        const nx = x / rr, nz = z / rr
        const dot = vel[j] * nx + vel[j + 2] * nz
        if (dot > 0) {
          vel[j] -= 2 * dot * nx
          vel[j + 2] -= 2 * dot * nz
        }
        pos[j] = nx * (R - PR)
        pos[j + 2] = nz * (R - PR)
      }
      if (pos[j + 1] < 0.1 + PR) { pos[j + 1] = 0.1 + PR; vel[j + 1] = Math.abs(vel[j + 1]) }
      if (pos[j + 1] > h - PR) { pos[j + 1] = h - PR; vel[j + 1] = -Math.abs(vel[j + 1]) }
      m.setPosition(pos[j], pos[j + 1], pos[j + 2])
      inst.current?.setMatrixAt(i, m)
      const sp = Math.hypot(vel[j], vel[j + 1], vel[j + 2]) * scale
      col.setHSL(THREE.MathUtils.clamp(0.62 - sp * 0.12, 0, 0.62), 0.9, 0.58)
      inst.current?.setColorAt(i, col)
    }
    if (inst.current) {
      inst.current.instanceMatrix.needsUpdate = true
      if (inst.current.instanceColor) inst.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <group>
      <Part id="molecules" label="Gas molecules" at={[0, h + 0.9, 0]}>
        <instancedMesh ref={inst} args={[undefined, undefined, N]}>
          <sphereGeometry args={[PR, 10, 8]} />
          <instancedBufferAttribute attach="instanceColor" args={[new Float32Array(N * 3).fill(0.6), 3]} />
          <meshStandardMaterial roughness={0.3} />
        </instancedMesh>
      </Part>
      <Part id="cylinder" label="Cylinder (fixed amount of gas)" at={[R + 0.6, 1.5, 0]}>
        <mesh position={[0, 2.25, 0]}>
          <cylinderGeometry args={[R + 0.03, R + 0.03, 4.5, 48, 1, true]} />
          <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.14} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </Part>
      <Part id="piston" label="Piston" at={[0, h + 0.5, R]}>
        <mesh position={[0, h + 0.1, 0]}>
          <cylinderGeometry args={[R, R, 0.2, 48]} />
          <meshStandardMaterial color="#adb5bd" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, h + 1.2, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 2, 16]} />
          <meshStandardMaterial color="#868e96" metalness={0.7} roughness={0.3} />
        </mesh>
      </Part>
      <Part id="heater" label={`Heater, T = ${p.T} K`} at={[R + 0.4, 0, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[R + 0.15, R + 0.25, 0.1, 48]} />
          <meshStandardMaterial ref={heater} color="#5c2b1a" emissive="#ff4d1a" emissiveIntensity={0.5} />
        </mesh>
      </Part>
    </group>
  )
}

export const gas: ModelDef = {
  id: 'gas',
  chapter: 6,
  title: 'Kinetic model of a gas',
  summary:
    'Gas pressure comes from molecules hitting the walls. Heat the gas and the molecules move faster; push the piston down and they hit the walls more often. Both raise the pressure.',
  params: [
    { key: 'T', label: 'Temperature', min: 100, max: 800, step: 10, value: 300, unit: 'K' },
    { key: 'V', label: 'Piston height (volume)', min: 1.2, max: 4, step: 0.1, value: 3, unit: 'units' },
  ],
  parts: [
    { id: 'molecules', label: 'Gas molecules', info: 'Move randomly in straight lines and collide elastically. Colour shows speed: blue is slow, red is fast. Average kinetic energy ∝ absolute temperature.' },
    { id: 'piston', label: 'Piston', info: 'Changes the volume. Halving the volume at constant temperature doubles the pressure (Boyle’s law).' },
    { id: 'cylinder', label: 'Cylinder', info: 'Contains a fixed mass of gas, so the number of molecules does not change.' },
    { id: 'heater', label: 'Heater', info: 'Raising the absolute temperature raises the mean square speed: ⟨v²⟩ ∝ T.' },
  ],
  views: [
    { name: '3/4', pos: [4.5, 4.5, 6], target: [0, 1.8, 0] },
    { name: 'Front', pos: [0, 2, 8], target: [0, 2, 0] },
    { name: 'Top', pos: [0, 9, 0.01], target: [0, 1.5, 0] },
  ],
  readouts: (p) => {
    const rel = (p.T / 300) * (3 / p.V)
    const vrms = Math.sqrt((3 * 8.314 * p.T) / 0.028)
    return [
      { label: 'Pressure, relative to start (P ∝ T / V)', value: `${fmt(rel)} ×` },
      { label: 'rms speed of N₂ molecules √(3RT/M)', value: `${fmt(vrms, 0)} m/s` },
      { label: 'Mean KE per molecule (3/2) kT', value: `${(1.5 * 1.38e-23 * p.T).toExponential(2)} J` },
    ]
  },
  Component: Gas,
}
