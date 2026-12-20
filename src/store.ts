import { create } from 'zustand'
import type { Params, Pin, Stroke, Tool, V3, View } from './types'

type ViewReq = { pos: V3; target: V3; n: number; fit?: boolean }

type State = {
  modelId: string
  params: Record<string, Params>
  playing: boolean
  speed: number
  resetKey: number
  selected: string | null
  showLabels: boolean
  viewReq: ViewReq | null
  customViews: Record<string, View[]>
  tool: Tool
  color: string
  width: number
  strokes: Record<string, Stroke[]>
  redo: Record<string, Stroke[]>
  lastSurface: string
  pins: Pin[]
  editingPin: number | null
  big: boolean
  board: boolean
  libraryOpen: boolean
  panelOpen: boolean
  /** The long-press annotation menu is showing. */
  radialOpen: boolean
  settingsOpen: boolean
  setModel: (id: string, defaults: Params, view: View) => void
  setParam: (k: string, v: number) => void
  set: (s: Partial<State>) => void
  select: (id: string | null) => void
  goView: (v: { pos: V3; target: V3 }, fit?: boolean) => void
  addStroke: (surface: string, s: Stroke) => void
  removeStroke: (surface: string, id: number) => void
  undo: () => void
  redoStroke: () => void
  clear: () => void
  addPin: (pos: V3) => void
  updatePin: (id: number, text: string) => void
  removePin: (id: number) => void
}

let seq = 1
export const nextId = () => seq++

export const useStore = create<State>((set, get) => ({
  modelId: '',
  params: {},
  playing: true,
  speed: 1,
  resetKey: 0,
  selected: null,
  showLabels: false,
  viewReq: null,
  customViews: {},
  tool: 'move',
  color: '#ff5a36',
  width: 4,
  strokes: {},
  redo: {},
  lastSurface: '',
  pins: [],
  editingPin: null,
  big: false,
  board: false,
  libraryOpen: false,
  panelOpen: true,
  radialOpen: false,
  settingsOpen: false,
  setModel: (id, defaults, view) =>
    set((s) => ({
      modelId: id,
      params: s.params[id] ? s.params : { ...s.params, [id]: { ...defaults } },
      selected: null,
      resetKey: s.resetKey + 1,
      playing: true,
      lastSurface: id,
      libraryOpen: false,
      viewReq: { pos: view.pos, target: view.target, fit: true, n: Date.now() },
    })),
  setParam: (k, v) =>
    set((s) => ({ params: { ...s.params, [s.modelId]: { ...s.params[s.modelId], [k]: v } }, resetKey: s.resetKey + 1 })),
  set: (p) => set(p),
  select: (id) => set({ selected: id }),
  goView: (v, fit) => set({ viewReq: { pos: v.pos, target: v.target, fit, n: Date.now() } }),
  addStroke: (surface, st) =>
    set((s) => ({
      strokes: { ...s.strokes, [surface]: [...(s.strokes[surface] || []), st] },
      redo: { ...s.redo, [surface]: [] },
      lastSurface: surface,
    })),
  removeStroke: (surface, id) =>
    set((s) => {
      const list = s.strokes[surface] || []
      const gone = list.find((x) => x.id === id)
      return {
        strokes: { ...s.strokes, [surface]: list.filter((x) => x.id !== id) },
        redo: gone ? { ...s.redo, [surface]: [...(s.redo[surface] || []), gone] } : s.redo,
        lastSurface: surface,
      }
    }),
  undo: () => {
    const { lastSurface: k, strokes, redo } = get()
    const list = strokes[k] || []
    if (!list.length) return
    set({ strokes: { ...strokes, [k]: list.slice(0, -1) }, redo: { ...redo, [k]: [...(redo[k] || []), list[list.length - 1]] } })
  },
  redoStroke: () => {
    const { lastSurface: k, strokes, redo } = get()
    const r = redo[k] || []
    if (!r.length) return
    set({ strokes: { ...strokes, [k]: [...(strokes[k] || []), r[r.length - 1]] }, redo: { ...redo, [k]: r.slice(0, -1) } })
  },
  clear: () => {
    const { lastSurface: k, strokes, pins, modelId, board } = get()
    set({
      strokes: { ...strokes, [k]: [] },
      pins: k === modelId && !board ? pins.filter((p) => p.model !== modelId) : pins,
    })
  },
  addPin: (pos) => {
    const id = nextId()
    set((s) => ({ pins: [...s.pins, { id, model: s.modelId, pos, text: '' }], editingPin: id }))
  },
  updatePin: (id, text) => set((s) => ({ pins: s.pins.map((p) => (p.id === id ? { ...p, text } : p)) })),
  removePin: (id) => set((s) => ({ pins: s.pins.filter((p) => p.id !== id), editingPin: null })),
}))

export const useParams = () => useStore((s) => s.params[s.modelId])
