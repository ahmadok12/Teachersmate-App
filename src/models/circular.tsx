import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { Arrow, type ArrowHandle, Part, fmt, useSim, vec } from './common'
import type { ModelDef, Params } from '../types'

const Y = 1.2

function calc(p: Params) {
  const w = p.v / p.r
  const a = (p.v * p.v) / p.r
  return { w, a, F: p.m * a, T: (2 * Math.PI) / w }
}

function Circular({ p }: { p: Params }) {
  const c = calc(p)
  const ball = useRef<THREE.Mesh>(null)
  const str = useRef<THREE.Mesh>(null)
  const av = useRef<ArrowHandle>(null)
  const af = useRef<ArrowHandle>(null)
  const ring = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2
      pts.push([p.r * Math.cos(t), Y, p.r * Math.sin(t)])
    }
    return pts
  }, [p.r])
  const fLen = Math.min(0.4 + c.F * 0.04, p.r * 0.85)

  useSim((t) => {
    const ang = c.w * t
    const pos = vec(p.r * Math.cos(ang), Y, -p.r * Math.sin(ang))
    ball.current?.position.copy(pos)
    if (str.current) {
      str.current.position.set(pos.x / 2, Y, pos.z / 2)
      str.current.rotation.set(0, ang, Math.PI / 2)
    }
    const tangent = vec(-Math.sin(ang), 0, -Math.cos(ang))
    av.current?.set(pos, tangent.multiplyScalar(p.v * 0.3))
    af.current?.set(pos, pos.clone().setY(0).normalize().multiplyScalar(-fLen))
  })

  return (
    <group>
      <Part id="centre" label="Centre of the circle" at={[0, Y + 1.2, 0]}>
        <mesh position={[0, Y / 2, 0]}>
          <cylinderGeometry args={[0.08, 0.12, Y, 16]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, Y, 0]}>
          <sphereGeometry args={[0.12, 16, 12]} />
          <meshStandardMaterial color="#dee2e6" />
        </mesh>
      </Part>
      <Part id="path" label={`Circular path, r = ${p.r} m`} at={[p.r, Y + 0.4, 0]}>
        <Line points={ring} color="#f5d547" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.12} />
      </Part>
      <Part id="string" label="String (provides tension)">
        <mesh ref={str}>
          <cylinderGeometry args={[0.02, 0.02, p.r, 8]} />
          <meshStandardMaterial color="#e9ecef" />
        </mesh>
      </Part>
      <Part id="ball" label={`Mass m = ${p.m} kg`}>
        <mesh ref={ball} castShadow>
          <sphereGeometry args={[0.22, 28, 18]} />
          <meshStandardMaterial color="#ff5a36" roughness={0.35} />
        </mesh>
      </Part>
      <Part id="velocity" label={`Velocity v = ${p.v} m/s (tangent)`}>
        <Arrow ref={av} color="#ffffff" r={0.045} />
      </Part>
      <Part id="force" label={`Centripetal force F = ${fmt(c.F, 1)} N`}>
        <Arrow ref={af} color="#51cf66" r={0.05} />
      </Part>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <circleGeometry args={[p.r + 1, 64]} />
        <meshStandardMaterial color="#2b3036" roughness={1} />
      </mesh>
    </group>
  )
}

export const circular: ModelDef = {
  id: 'circular',
  chapter: 3,
  title: 'Uniform circular motion',
  summary:
    'A mass whirled on a string moves at constant speed, but its velocity keeps changing direction. The string pulls it towards the centre with the centripetal force F = mv²/r.',
  params: [
    { key: 'r', label: 'Radius', min: 1, max: 4, step: 0.1, value: 2.5, unit: 'm' },
    { key: 'v', label: 'Speed', min: 1, max: 8, step: 0.1, value: 3, unit: 'm/s' },
    { key: 'm', label: 'Mass', min: 0.5, max: 5, step: 0.5, value: 1, unit: 'kg' },
  ],
  parts: [
    { id: 'ball', label: 'Mass', info: 'Moves with constant speed, yet it is accelerating, because the direction of its velocity changes all the time.' },
    { id: 'velocity', label: 'Velocity', info: 'Always tangent to the circle and perpendicular to the radius. If the string breaks, the mass flies off along this line.' },
    { id: 'force', label: 'Centripetal force', info: 'F = mv²/r = mrω², always directed towards the centre. Here the tension in the string supplies it.' },
    { id: 'string', label: 'String', info: 'Its tension is the centripetal force. Double the speed and the tension becomes four times larger.' },
    { id: 'path', label: 'Circular path', info: 'One revolution takes T = 2πr / v. The angle swept per second is the angular velocity ω = v / r.' },
    { id: 'centre', label: 'Centre', info: 'The centripetal acceleration a = v²/r always points here.' },
  ],
  views: [
    { name: '3/4', pos: [4.8, 4, 5.6], target: [0, 1, 0] },
    { name: 'Top', pos: [0, 11, 0.01], target: [0, 1, 0] },
    { name: 'Side', pos: [0, 1.8, 10], target: [0, 1, 0] },
  ],
  readouts: (p) => {
    const c = calc(p)
    return [
      { label: 'Angular velocity ω = v / r', value: `${fmt(c.w)} rad/s` },
      { label: 'Period T = 2πr / v', value: `${fmt(c.T)} s` },
      { label: 'Centripetal acceleration a = v² / r', value: `${fmt(c.a)} m/s²` },
      { label: 'Centripetal force F = mv² / r', value: `${fmt(c.F)} N` },
    ]
  },
  Component: Circular,
}
