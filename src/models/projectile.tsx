import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Arrow, type ArrowHandle, Part, Sym, G, deg, fmt, useSim, vec } from './common'
import type { ModelDef, Params } from '../types'

const S = 0.2 // world units per metre
const X0 = -6.5
const AV = 0.12 // arrow units per m/s

function flight(p: Params) {
  const th = p.angle * deg
  const vx = p.v * Math.cos(th)
  const vy = p.v * Math.sin(th)
  const T = (2 * vy) / G
  return { th, vx, vy, T, H: (vy * vy) / (2 * G), R: vx * T }
}

function Projectile({ p }: { p: Params }) {
  const f = flight(p)
  const ball = useRef<THREE.Mesh>(null)
  const av = useRef<ArrowHandle>(null)
  const ax = useRef<ArrowHandle>(null)
  const ay = useRef<ArrowHandle>(null)
  const path = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 60; i++) {
      const t = (f.T * i) / 60
      pts.push(vec(X0 + S * f.vx * t, S * (f.vy * t - 0.5 * G * t * t), 0))
    }
    return pts
  }, [f.T, f.vx, f.vy])

  useSim((t) => {
    const tt = t % (f.T + 1.2)
    const tf = Math.min(tt, f.T)
    const x = X0 + S * f.vx * tf
    const y = Math.max(0, S * (f.vy * tf - 0.5 * G * tf * tf)) + 0.15
    ball.current?.position.set(x, y, 0)
    const vyNow = tt < f.T ? f.vy - G * tf : 0
    const vxNow = tt < f.T ? f.vx : 0
    const o = vec(x, y, 0)
    av.current?.set(o, vec(vxNow * AV, vyNow * AV, 0))
    ax.current?.set(o, vec(vxNow * AV, 0, 0))
    ay.current?.set(o, vec(0, vyNow * AV, 0))
  })

  const hx = X0 + (S * f.R) / 2
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[18, 4]} />
        <meshStandardMaterial color="#3b4a3a" roughness={1} />
      </mesh>
      <Part id="launcher" label="Launcher" at={[X0 - 0.6, 1.1, 0]}>
        <group position={[X0, 0.15, 0]} rotation-z={f.th - Math.PI / 2}>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.16, 0.2, 1, 20]} />
            <meshStandardMaterial color="#9aa3ad" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
        <mesh position={[X0, 0.12, 0]}>
          <boxGeometry args={[0.7, 0.24, 0.8]} />
          <meshStandardMaterial color="#59616b" />
        </mesh>
      </Part>
      <Sym at={[X0 + 1.3, 0.45, 0]}>θ = {p.angle}°</Sym>
      <Part id="path" label="Trajectory (a parabola)" at={[hx, S * f.H + 0.7, 0]}>
        <Line points={path} color="#f5d547" lineWidth={2} dashed dashSize={0.25} gapSize={0.15} />
      </Part>
      <Part id="ball" label="Projectile" at={[0, 0, 0]}>
        <mesh ref={ball} castShadow>
          <sphereGeometry args={[0.15, 24, 16]} />
          <meshStandardMaterial color="#ff5a36" roughness={0.35} />
        </mesh>
      </Part>
      <Part id="velocity" label="Velocity v">
        <Arrow ref={av} color="#ffffff" r={0.045} />
      </Part>
      <Part id="vx" label="Horizontal component vx">
        <Arrow ref={ax} color="#ff6b6b" r={0.035} />
      </Part>
      <Part id="vy" label="Vertical component vy">
        <Arrow ref={ay} color="#4dabf7" r={0.035} />
      </Part>
      <Part id="height" label={`Maximum height H = ${fmt(f.H)} m`} at={[hx + 0.2, (S * f.H) / 2, 0]}>
        <Line points={[[hx, 0, 0], [hx, S * f.H + 0.15, 0]]} color="#adb5bd" lineWidth={1.5} dashed dashSize={0.12} gapSize={0.1} />
      </Part>
      <Part id="range" label={`Range R = ${fmt(f.R)} m`} at={[hx, -0.25, 0.9]}>
        <Line points={[[X0, 0.02, 0.7], [X0 + S * f.R, 0.02, 0.7]]} color="#adb5bd" lineWidth={2} />
        <mesh position={[X0 + S * f.R, 0.02, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.18, 0.28, 32]} />
          <meshBasicMaterial color="#f5d547" />
        </mesh>
      </Part>
    </group>
  )
}

export const projectile: ModelDef = {
  id: 'projectile',
  chapter: 2,
  title: 'Projectile motion',
  summary:
    'A body launched at an angle moves with constant horizontal velocity and uniformly accelerated vertical velocity, so its path is a parabola. Change the speed and angle and compare the range and height.',
  params: [
    { key: 'v', label: 'Launch speed', min: 5, max: 25, step: 0.5, value: 15, unit: 'm/s' },
    { key: 'angle', label: 'Launch angle', min: 10, max: 80, step: 1, value: 45, unit: '°' },
  ],
  parts: [
    { id: 'ball', label: 'Projectile', info: 'Only gravity acts on it after launch (air resistance ignored), so its acceleration is g = 9.8 m/s² downward the whole time.' },
    { id: 'velocity', label: 'Velocity v', info: 'Always tangent to the path. It is smallest at the top, where only the horizontal component remains.' },
    { id: 'vx', label: 'Horizontal component vx', info: 'vx = v cos θ stays constant, because no horizontal force acts.' },
    { id: 'vy', label: 'Vertical component vy', info: 'vy = v sin θ − g t. It decreases by 9.8 m/s every second, becomes zero at the top, then points downward.' },
    { id: 'path', label: 'Trajectory', info: 'y = x tan θ − g x² / (2 v² cos² θ): the equation of a parabola.' },
    { id: 'height', label: 'Maximum height', info: 'H = v² sin² θ / 2g. Reached when vy = 0, at half the time of flight.' },
    { id: 'range', label: 'Range', info: 'R = v² sin 2θ / g. For a given speed it is largest at 45°, and angles that add to 90° give the same range.' },
    { id: 'launcher', label: 'Launcher', info: 'Sets the launch speed v and angle θ above the horizontal.' },
  ],
  views: [
    { name: 'Side', pos: [0, 2.5, 15], target: [0, 1.8, 0] },
    { name: '3/4', pos: [9, 6, 11], target: [0, 1.2, 0] },
    { name: 'Top', pos: [0, 16, 0.01], target: [0, 0, 0] },
    { name: 'Behind', pos: [-12, 3, 0.01], target: [0, 1.5, 0] },
  ],
  readouts: (p) => {
    const f = flight(p)
    return [
      { label: 'Time of flight T = 2v sin θ / g', value: `${fmt(f.T)} s` },
      { label: 'Maximum height H = v² sin² θ / 2g', value: `${fmt(f.H)} m` },
      { label: 'Range R = v² sin 2θ / g', value: `${fmt(f.R)} m` },
      { label: 'vx = v cos θ', value: `${fmt(f.vx)} m/s` },
    ]
  },
  Component: Projectile,
}
