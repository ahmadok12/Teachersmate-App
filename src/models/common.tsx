import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../store'
import type { V3 } from '../types'

export const G = 9.8
export const deg = Math.PI / 180
export const fmt = (x: number, d = 2) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(d))

/** Simulation clock: respects play/pause, speed and reset. */
export function useSim(cb: (t: number, dt: number) => void) {
  const t = useRef(0)
  const reset = useStore((s) => s.resetKey)
  useEffect(() => {
    t.current = 0
    cb(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reset])
  useFrame((_, d) => {
    const s = useStore.getState()
    const dt = s.playing ? Math.min(d, 0.05) * s.speed : 0
    t.current += dt
    cb(t.current, dt)
  })
}

const UP = new THREE.Vector3(0, 1, 0)

export type ArrowHandle = { set: (o: THREE.Vector3, v: THREE.Vector3) => void }

/** A solid 3D arrow. Static via o/v props, or animated via ref.set(). */
export const Arrow = forwardRef<ArrowHandle, { color: string; r?: number; o?: V3; v?: V3; children?: ReactNode }>(
  function Arrow({ color, r = 0.05, o, v, children }, ref) {
    const g = useRef<THREE.Group>(null)
    const shaft = useRef<THREE.Mesh>(null)
    const head = useRef<THREE.Mesh>(null)
    const tip = useRef<THREE.Group>(null)
    const api = useMemo<ArrowHandle>(
      () => ({
        set(oo, vv) {
          if (!g.current || !shaft.current || !head.current || !tip.current) return
          const len = vv.length()
          g.current.visible = len > 1e-3
          if (len <= 1e-3) return
          const hl = Math.min(r * 5, len * 0.45)
          const sl = Math.max(len - hl, 1e-3)
          g.current.position.copy(oo)
          g.current.quaternion.setFromUnitVectors(UP, vv.clone().normalize())
          shaft.current.scale.set(1, sl, 1)
          shaft.current.position.y = sl / 2
          head.current.position.y = sl + hl / 2
          head.current.scale.set(1, hl, 1)
          tip.current.position.y = len
          tip.current.quaternion.copy(g.current.quaternion).invert()
        },
      }),
      [r],
    )
    useImperativeHandle(ref, () => api, [api])
    useEffect(() => {
      if (o && v) api.set(new THREE.Vector3(...o), new THREE.Vector3(...v))
    })
    return (
      <group ref={g}>
        <mesh ref={shaft}>
          <cylinderGeometry args={[r, r, 1, 12]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
        <mesh ref={head}>
          <coneGeometry args={[r * 2.4, 1, 16]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
        <group ref={tip}>{children}</group>
      </group>
    )
  },
)

/** A tappable named part. Shows its label when selected or when all labels are on. */
export function Part({ id, label, at = [0, 0.4, 0], children }: { id: string; label: string; at?: V3; children: ReactNode }) {
  const selected = useStore((s) => s.selected === id)
  const all = useStore((s) => s.showLabels)
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const s = useStore.getState()
    if (s.tool !== 'move' || e.delta > 6) return
    e.stopPropagation()
    s.select(s.selected === id ? null : id)
  }
  return (
    <group
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {children}
      {(selected || all) && <Tag at={at} strong={selected}>{label}</Tag>}
    </group>
  )
}

export function Tag({ at, children, strong }: { at: V3; children: ReactNode; strong?: boolean }) {
  return (
    <Html position={at} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className={strong ? 'tag strong' : 'tag'}>{children}</div>
    </Html>
  )
}

/** Small always-on text in the scene (symbols like θ, λ, +). */
export function Sym({ at, children, color }: { at: V3; children: ReactNode; color?: string }) {
  return (
    <Html position={at} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div className="sym" style={{ color }}>{children}</div>
    </Html>
  )
}

export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
