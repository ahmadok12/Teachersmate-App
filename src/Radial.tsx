import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useStore } from './store'
import { useSettings, type MenuSize } from './prefs'
import { Icon } from './icons'
import { isAction, itemLabel, toolForColour, type RadialItem } from './tools'
import type { Tool } from './types'

/** A press that drifts further than this (px) is a drag, not a hold. */
const SLOP = 10
/** Don't show the hold ring for quick taps. */
const RING_DELAY = 150
/** After the menu opens, the finger must travel this far before a release picks an item. */
const PICK_TRAVEL = 18

const SIZES: Record<MenuSize, { r: number; b: number }> = {
  small: { r: 74, b: 46 },
  medium: { r: 92, b: 54 },
  large: { r: 118, b: 66 },
}

type Open = { x: number; y: number; pointerId: number | null; held: boolean }
type Pending = { x: number; y: number; pointerId: number }

const iconFor = (id: RadialItem) => (id === 'clear' ? 'trash' : id)

/**
 * Press and hold anywhere on the stage to open a ring of annotation tools
 * around the finger, with an expandable ring of colours in the middle.
 */
export function RadialMenu({ stage }: { stage: RefObject<HTMLElement | null> }) {
  const cfg = useSettings((s) => s.radial)
  const tool = useStore((s) => s.tool)
  const color = useStore((s) => s.color)
  const stick = useSettings((s) => s.stick)
  const [pending, setPending] = useState<Pending | null>(null)
  const [open, setOpen] = useState<Open | null>(null)
  const [coloursOut, setColoursOut] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const menu = useRef<HTMLDivElement>(null)

  const close = () => {
    setOpen(null)
    setHot(null)
    useStore.setState({ radialOpen: false })
  }

  const pick = (key: string) => {
    const s = useStore.getState()
    if (key === 'colours') {
      setColoursOut((v) => !v)
      return
    }
    if (key.startsWith('#')) s.set({ color: key, tool: toolForColour(s.tool) })
    else if (key === 'undo') s.undo()
    else if (key === 'redo') s.redoStroke()
    else if (key === 'clear') s.clear()
    else if (key === 'stick') useSettings.getState().setStick(!useSettings.getState().stick)
    else s.set({ tool: key as Tool, editingPin: null })
    close()
  }

  // Watch the stage for a press that stays still for the hold time.
  useEffect(() => {
    const el = stage.current
    if (!el || !cfg.enabled) return
    const down = new Set<number>()
    let timer = 0
    let ringTimer = 0
    let start: Pending | null = null
    let swallowClick = false

    const cancel = () => {
      clearTimeout(timer)
      clearTimeout(ringTimer)
      start = null
      setPending(null)
    }
    const onDown = (e: PointerEvent) => {
      down.add(e.pointerId)
      if (down.size > 1) return cancel() // pinch or two-finger pan
      if (e.pointerType === 'mouse' && (!cfg.mouse || e.button !== 0)) return
      if ((e.target as Element).closest('button, input, textarea, .toolbar, .playbar, .pin')) return
      if (useStore.getState().radialOpen) return
      start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId }
      const at = start
      ringTimer = window.setTimeout(() => setPending(at), RING_DELAY)
      timer = window.setTimeout(() => {
        clearTimeout(ringTimer)
        setPending(null)
        start = null
        swallowClick = true
        setColoursOut(useSettings.getState().radial.coloursOpen)
        setOpen({ x: at.x, y: at.y, pointerId: at.pointerId, held: true })
        useStore.setState({ radialOpen: true })
        navigator.vibrate?.(15)
      }, cfg.holdMs)
    }
    const onMove = (e: PointerEvent) => {
      if (start && e.pointerId === start.pointerId && Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) cancel()
    }
    const onUp = (e: PointerEvent) => {
      down.delete(e.pointerId)
      if (start && e.pointerId === start.pointerId) cancel()
      // Touch releases that moved may never produce a click; don't eat the next real one.
      if (swallowClick) setTimeout(() => (swallowClick = false), 400)
    }
    // The release after a hold must not also count as a tap (e.g. drop a pin).
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return
      swallowClick = false
      e.stopPropagation()
      e.preventDefault()
    }
    const onBlur = () => {
      down.clear()
      cancel()
    }
    el.addEventListener('pointerdown', onDown, true)
    addEventListener('pointermove', onMove, true)
    addEventListener('pointerup', onUp, true)
    addEventListener('pointercancel', onUp, true)
    addEventListener('click', onClick, true)
    addEventListener('blur', onBlur)
    el.addEventListener('contextmenu', prevent)
    return () => {
      cancel()
      el.removeEventListener('pointerdown', onDown, true)
      removeEventListener('pointermove', onMove, true)
      removeEventListener('pointerup', onUp, true)
      removeEventListener('pointercancel', onUp, true)
      removeEventListener('click', onClick, true)
      removeEventListener('blur', onBlur)
      el.removeEventListener('contextmenu', prevent)
    }
  }, [stage, cfg.enabled, cfg.mouse, cfg.holdMs])

  // While the opening finger is still down, slide onto an item and let go to pick it.
  useEffect(() => {
    if (!open || open.pointerId === null) return
    const id = open.pointerId
    let travelled = false
    const keyAt = (e: PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]') as HTMLElement | null)?.dataset.key ?? null
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      if (Math.hypot(e.clientX - open.x, e.clientY - open.y) > PICK_TRAVEL) travelled = true
      if (travelled) setHot(keyAt(e))
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      setOpen((o) => (o ? { ...o, pointerId: null } : o))
      setHot(null)
      const key = travelled ? keyAt(e) : null
      if (key) pick(key)
    }
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    addEventListener('pointercancel', onUp)
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.pointerId, open?.x, open?.y])

  useEffect(() => {
    if (!open) return
    menu.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [open])

  // Turning the feature off closes the menu.
  useEffect(() => {
    if (!cfg.enabled && open) close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.enabled])

  const { b } = SIZES[cfg.size]
  const items = cfg.items
  // Grow the ring when it holds many items so buttons never overlap.
  const r = Math.max(SIZES[cfg.size].r, (items.length * (b + 10)) / (2 * Math.PI))
  const sw = Math.round(b * 0.74)
  const r2 = r + b / 2 + 14 + sw / 2
  const rc = Math.max(r2, (cfg.palette.length * (sw + 8)) / (2 * Math.PI))
  const extent = (cfg.colours ? rc + sw / 2 : r + b / 2) + 10

  return (
    <>
      {pending && (
        <div className="hold-ring" style={{ left: pending.x, top: pending.y, '--hold': `${cfg.holdMs - RING_DELAY}ms` } as CSSProperties} aria-hidden="true">
          <svg viewBox="0 0 60 60" width="60" height="60">
            <circle cx="30" cy="30" r="26" />
          </svg>
        </div>
      )}
      {open && (
        <div className="radial-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
          <div
            ref={menu}
            className="radial"
            role="menu"
            aria-label="Annotation tools"
            tabIndex={-1}
            style={{
              left: clamp(open.x, extent, innerWidth),
              top: clamp(open.y, extent, innerHeight),
              '--b': `${b}px`,
              '--sw': `${sw}px`,
            } as CSSProperties}
          >
            {cfg.colours && <div className={`radial-disc outer ${coloursOut ? 'out' : ''}`} style={{ width: (rc + sw / 2 + 10) * 2, height: (rc + sw / 2 + 10) * 2 }} />}
            <div className="radial-disc" style={{ width: (r + b / 2 + 8) * 2, height: (r + b / 2 + 8) * 2 }} />
            {items.map((id, i) => {
              const a = -Math.PI / 2 + (i / items.length) * Math.PI * 2
              const toggle = id === 'stick'
              const on = toggle ? stick : !isAction(id) && tool === id
              return (
                <button
                  key={id}
                  data-key={id}
                  role={toggle ? 'menuitemcheckbox' : isAction(id) ? 'menuitem' : 'menuitemradio'}
                  aria-checked={isAction(id) && !toggle ? undefined : on}
                  aria-label={itemLabel(id)}
                  title={itemLabel(id)}
                  className={`ri ${on ? 'on' : ''} ${hot === id ? 'hot' : ''}`}
                  style={{ '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r}px`, '--i': i } as CSSProperties}
                  onClick={() => pick(id)}
                >
                  <Icon name={iconFor(id)} size={Math.round(b * 0.44)} />
                </button>
              )
            })}
            {cfg.colours ? (
              <button
                data-key="colours"
                className={`ri centre ${hot === 'colours' ? 'hot' : ''}`}
                aria-label={coloursOut ? 'Hide colours' : 'Show colours'}
                aria-expanded={coloursOut}
                title="Colours"
                onClick={() => pick('colours')}
              >
                <span className="centre-swatch" style={{ background: color }} />
              </button>
            ) : (
              <button className="ri centre" aria-label="Close menu" onClick={close}>
                <Icon name="close" size={Math.round(b * 0.44)} />
              </button>
            )}
            {cfg.colours &&
              cfg.palette.map((c, i) => {
                const a = -Math.PI / 2 + (i / cfg.palette.length) * Math.PI * 2
                return (
                  <button
                    key={c}
                    data-key={coloursOut ? c : undefined}
                    tabIndex={coloursOut ? 0 : -1}
                    aria-hidden={!coloursOut}
                    aria-label={`Colour ${c}`}
                    className={`rc ${coloursOut ? 'out' : ''} ${color === c ? 'on' : ''} ${hot === c ? 'hot' : ''}`}
                    style={{ background: c, '--x': `${Math.cos(a) * rc}px`, '--y': `${Math.sin(a) * rc}px`, '--i': i } as CSSProperties}
                    onClick={() => pick(c)}
                  />
                )
              })}
          </div>
        </div>
      )}
    </>
  )
}

function prevent(e: Event) {
  // A long press on touch screens otherwise opens the browser's own menu.
  e.preventDefault()
}

function clamp(v: number, pad: number, max: number) {
  if (max < pad * 2) return max / 2
  return Math.min(Math.max(v, pad), max - pad)
}
