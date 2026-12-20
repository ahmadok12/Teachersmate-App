import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { COLORS, RADIAL_ITEMS, type RadialItem } from './tools'

export type MenuSize = 'small' | 'medium' | 'large'

export type RadialSettings = {
  /** Open the menu when the screen is held. */
  enabled: boolean
  /** How long to hold, in milliseconds. */
  holdMs: number
  /** Also open on a held mouse button (many classroom panels report touch as a mouse). */
  mouse: boolean
  size: MenuSize
  /** Tools and actions in the ring, in order. */
  items: RadialItem[]
  /** Show the colour button in the middle. */
  colours: boolean
  /** Colours in the expandable ring. */
  palette: string[]
  /** Open the colour ring together with the menu. */
  coloursOpen: boolean
}

export const RADIAL_DEFAULTS: RadialSettings = {
  enabled: true,
  holdMs: 1000,
  mouse: true,
  size: 'medium',
  items: ['move', 'pen', 'highlighter', 'arrow', 'laser', 'eraser', 'undo', 'clear', 'stick'],
  colours: true,
  palette: [...COLORS],
  coloursOpen: false,
}

type SettingsState = {
  radial: RadialSettings
  /** New drawings on a model stick to it (turn, pan and zoom with it) instead of staying flat on the screen. */
  stick: boolean
  setStick: (v: boolean) => void
  setRadial: (p: Partial<RadialSettings>) => void
  toggleItem: (id: RadialItem) => void
  toggleColour: (c: string) => void
  resetRadial: () => void
}

const ORDER = RADIAL_ITEMS.map((x) => x.id)

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      radial: RADIAL_DEFAULTS,
      stick: true,
      setStick: (stick) => set({ stick }),
      setRadial: (p) => set((s) => ({ radial: { ...s.radial, ...p } })),
      toggleItem: (id) =>
        set((s) => {
          const has = s.radial.items.includes(id)
          if (has && s.radial.items.length <= 1) return s
          const items = has ? s.radial.items.filter((x) => x !== id) : ORDER.filter((x) => x === id || s.radial.items.includes(x))
          return { radial: { ...s.radial, items } }
        }),
      toggleColour: (c) =>
        set((s) => {
          const has = s.radial.palette.includes(c)
          if (has && s.radial.palette.length <= 1) return s
          return { radial: { ...s.radial, palette: has ? s.radial.palette.filter((x) => x !== c) : [...s.radial.palette, c] } }
        }),
      resetRadial: () => set({ radial: RADIAL_DEFAULTS }),
    }),
    {
      name: 'teachersmate-settings',
      version: 1,
      partialize: (s) => ({ radial: s.radial, stick: s.stick }),
      merge: (saved, cur) => {
        const v = saved as Partial<SettingsState> | undefined
        return { ...cur, stick: v?.stick ?? cur.stick, radial: { ...RADIAL_DEFAULTS, ...v?.radial } }
      },
    },
  ),
)
