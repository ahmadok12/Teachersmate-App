import type { Tool } from './types'

export const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: 'move', label: 'Rotate and move', key: 'v' },
  { id: 'pin', label: 'Pin a note to the model', key: 'n' },
  { id: 'pen', label: 'Pen', key: 'p' },
  { id: 'highlighter', label: 'Highlighter', key: 'h' },
  { id: 'arrow', label: 'Arrow', key: 'a' },
  { id: 'laser', label: 'Laser pointer', key: 'l' },
  { id: 'eraser', label: 'Eraser', key: 'e' },
]

/** The toolbar's fixed colours. */
export const COLORS = ['#ff5a36', '#f5d547', '#51cf66', '#4dabf7', '#ffffff', '#15171b']

/** Colours offered in Settings for the long-press menu. */
export const PRESET_COLORS = [...COLORS, '#ff922b', '#e64980', '#9775fa', '#22b8cf']

export const DRAW: Tool[] = ['pen', 'highlighter', 'arrow', 'laser', 'eraser']

/** Picking a colour while on a tool that has no colour switches to the pen. */
export const toolForColour = (tool: Tool): Tool => (tool === 'pen' || tool === 'highlighter' || tool === 'arrow' ? tool : 'pen')

export type Action = 'undo' | 'redo' | 'clear' | 'stick'
export type RadialItem = Tool | Action

export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'undo', label: 'Undo' },
  { id: 'redo', label: 'Redo' },
  { id: 'clear', label: 'Clear drawings' },
  { id: 'stick', label: 'Stick drawings to the model' },
]

export const RADIAL_ITEMS: { id: RadialItem; label: string }[] = [...TOOLS.map(({ id, label }) => ({ id, label })), ...ACTIONS]
export const itemLabel = (id: RadialItem) => RADIAL_ITEMS.find((x) => x.id === id)?.label ?? id
export const isAction = (id: RadialItem): id is Action => ACTIONS.some((a) => a.id === id)
