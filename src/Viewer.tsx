import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree, type RootState, type ThreeEvent } from '@react-three/fiber'
import { Grid, Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OC } from 'three-stdlib'
import { useStore, useParams } from './store'
import type { ModelDef, V3 } from './types'

/** Lets UI outside the canvas read the current camera (for "Save view"). */
export const cam: { get: null | (() => { pos: V3; target: V3 }) } = { get: null }

/** Lets the drawing layer raycast the model and redraw as the camera moves. */
export const scene3d: { get: null | (() => RootState); model: THREE.Object3D | null; frame: Set<() => void> } = {
  get: null,
  model: null,
  frame: new Set(),
}

function Bridge() {
  const get = useThree((s) => s.get)
  useEffect(() => {
    scene3d.get = get
    return () => {
      scene3d.get = null
    }
  }, [get])
  // Mounted after the camera rig and controls, so the camera has settled for this frame.
  useFrame(({ camera }) => {
    if (!scene3d.frame.size) return
    camera.updateMatrixWorld()
    scene3d.frame.forEach((f) => f())
  })
  return null
}

function CameraRig() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as OC | null
  const req = useStore((s) => s.viewReq)
  const get = useThree((s) => s.get)
  const anim = useRef<null | { p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3; k: number }>(null)
  useEffect(() => {
    if (!controls) return
    cam.get = () => ({ pos: camera.position.toArray() as V3, target: controls.target.toArray() as V3 })
  }, [camera, controls])
  useEffect(() => {
    if (!req || !controls) return
    const t1 = new THREE.Vector3(...req.target)
    const p1 = new THREE.Vector3(...req.pos)
    if (req.fit) {
      // Pull back on narrow (portrait) screens so the whole model stays in frame.
      const { width, height } = get().size
      const aspect = width / Math.max(height, 1)
      p1.sub(t1).multiplyScalar(Math.max(1, 1.3 / aspect)).add(t1)
    }
    anim.current = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0 }
  }, [req, controls, camera, get])
  useFrame((_, d) => {
    const a = anim.current
    if (!a || !controls) return
    a.k = Math.min(1, a.k + d / 0.7)
    const e = 1 - Math.pow(1 - a.k, 3)
    camera.position.lerpVectors(a.p0, a.p1, e)
    controls.target.lerpVectors(a.t0, a.t1, e)
    controls.update()
    if (a.k >= 1) anim.current = null
  })
  return null
}

function Pins({ model }: { model: string }) {
  const all = useStore((s) => s.pins)
  const editing = useStore((s) => s.editingPin)
  const { set, updatePin, removePin } = useStore.getState()
  const pins = all.filter((p) => p.model === model)
  return (
    <>
      {pins.map((p, i) => (
        <Html key={p.id} position={p.pos} zIndexRange={[40, 0]}>
          <div className="pin">
            <button className="pin-dot" onClick={() => set({ editingPin: editing === p.id ? null : p.id })} aria-label={`Note ${i + 1}`}>
              {i + 1}
            </button>
            {editing === p.id ? (
              <form
                className="pin-edit"
                onSubmit={(e) => {
                  e.preventDefault()
                  set({ editingPin: null })
                }}
              >
                <input autoFocus value={p.text} placeholder="Type a note" onChange={(e) => updatePin(p.id, e.target.value)} />
                <button type="button" onClick={() => removePin(p.id)} aria-label="Delete note">×</button>
              </form>
            ) : (
              p.text && <span className="pin-text">{p.text}</span>
            )}
          </div>
        </Html>
      ))}
    </>
  )
}

function Scene({ def }: { def: ModelDef }) {
  const p = useParams()
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as OC | null
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const s = useStore.getState()
    if (s.tool !== 'pin' || e.delta > 6) return
    e.stopPropagation()
    s.addPin(e.point.toArray() as V3)
  }
  const onDouble = (e: ThreeEvent<MouseEvent>) => {
    if (useStore.getState().tool !== 'move' || !controls) return
    e.stopPropagation()
    const target = e.point.clone()
    const dir = camera.position.clone().sub(controls.target)
    const pos = target.clone().add(dir.multiplyScalar(0.55))
    useStore.getState().goView({ pos: pos.toArray() as V3, target: target.toArray() as V3 })
  }
  return (
    <group ref={(g) => void (scene3d.model = g)} onClick={onClick} onDoubleClick={onDouble}>
      {p && <def.Component key={def.id} p={p} />}
    </group>
  )
}

export function Viewer({ def }: { def: ModelDef }) {
  const tool = useStore((s) => s.tool)
  const radial = useStore((s) => s.radialOpen)
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: def.views[0].pos, fov: 45, near: 0.1, far: 200 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onPointerMissed={(e) => e.type === 'click' && useStore.getState().select(null)}
    >
      <color attach="background" args={['#15171b']} />
      <hemisphereLight args={['#e6ecff', '#2a2622', 1.1]} />
      <directionalLight position={[6, 10, 6]} intensity={1.8} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-6, 4, -4]} intensity={0.4} />
      <Grid position={[0, -0.03, 0]} args={[40, 40]} cellSize={1} sectionSize={5} cellColor="#262a31" sectionColor="#363c46" fadeDistance={45} infiniteGrid />
      <Scene def={def} />
      <Pins model={def.id} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} enabled={(tool === 'move' || tool === 'pin') && !radial} />
      <CameraRig />
      <Bridge />
    </Canvas>
  )
}
