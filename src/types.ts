import type { FC } from 'react'

export type V3 = [number, number, number]

export type Param = {
  key: string
  label: string
  min: number
  max: number
  step: number
  value: number
  unit?: string
  options?: string[]
}

export type Part = { id: string; label: string; info: string }
export type View = { name: string; pos: V3; target: V3 }
export type Readout = { label: string; value: string }
export type Params = Record<string, number>

export type ModelDef = {
  id: string
  chapter: number
  title: string
  summary: string
  params: Param[]
  parts: Part[]
  views: View[]
  readouts: (p: Params) => Readout[]
  Component: FC<{ p: Params }>
}

export type Tool = 'move' | 'pin' | 'pen' | 'highlighter' | 'arrow' | 'laser' | 'eraser'

export type Stroke = {
  id: number
  tool: 'pen' | 'highlighter' | 'arrow'
  color: string
  width: number
  pts: number[] // normalised x,y pairs (0..1 of surface)
}

export type Pin = { id: number; model: string; pos: V3; text: string }
