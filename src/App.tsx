import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'
import { CHAPTERS, MODELS, byId } from './library'
import { Viewer, cam } from './Viewer'
import { Annotate } from './Annotate'
import { Icon } from './icons'
import type { Tool } from './types'
import { COLORS, DRAW, TOOLS, toolForColour } from './tools'
import { RadialMenu } from './Radial'
import { Settings } from './Settings'
import { useSettings } from './prefs'

const WIDTHS = [3, 6, 10]
const SPEEDS = [0.25, 0.5, 1, 2]

function Library() {
  const modelId = useStore((s) => s.modelId)
  const open = useStore((s) => s.libraryOpen)
  return (
    <aside className={`lib ${open ? 'open' : ''}`} aria-label="Library">
      <div className="lib-head">
        <div>
          <div className="lib-kicker">Punjab Board</div>
          <div className="lib-title">FSc Part 1 Physics</div>
        </div>
        <button className="icon only-mobile" onClick={() => useStore.setState({ libraryOpen: false })} aria-label="Close library">
          <Icon name="close" />
        </button>
      </div>
      <ol className="chapters">
        {CHAPTERS.map((c) => {
          const ms = MODELS.filter((m) => m.chapter === c.n)
          return (
            <li key={c.n} className={ms.length ? '' : 'empty'}>
              <div className="ch">
                <span className="ch-n">{c.n}</span>
                <span>{c.title}</span>
              </div>
              {ms.length ? (
                <ul>
                  {ms.map((m) => (
                    <li key={m.id}>
                      <button className={m.id === modelId ? 'model on' : 'model'} onClick={() => openModel(m.id)}>
                        {m.title}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="planned">Models planned</div>
              )}
            </li>
          )
        })}
      </ol>
    </aside>
  )
}

function openModel(id: string) {
  const m = byId(id)
  const defaults = Object.fromEntries(m.params.map((p) => [p.key, p.value]))
  useStore.getState().setModel(m.id, defaults, m.views[0])
  if (location.hash.slice(1) !== m.id) history.replaceState(null, '', `#${m.id}`)
}

function Toolbar() {
  const tool = useStore((s) => s.tool)
  const color = useStore((s) => s.color)
  const width = useStore((s) => s.width)
  const stick = useSettings((s) => s.stick)
  const { set, undo, redoStroke, clear } = useStore.getState()
  return (
    <div className="toolbar" role="toolbar" aria-label="Tools">
      <div className="grp">
        {TOOLS.map((t) => (
          <button key={t.id} className={`tool ${tool === t.id ? 'on' : ''}`} onClick={() => set({ tool: t.id, editingPin: null })} title={`${t.label} (${t.key.toUpperCase()})`} aria-label={t.label} aria-pressed={tool === t.id}>
            <Icon name={t.id} />
          </button>
        ))}
      </div>
      <div className="grp">
        <button
          className={`tool ${stick ? 'on' : ''}`}
          onClick={() => useSettings.getState().setStick(!stick)}
          title={stick ? 'Drawings stick to the model (K). Tap to draw flat on the screen.' : 'Drawings are flat on the screen (K). Tap to stick them to the model.'}
          aria-label="Stick drawings to the model"
          aria-pressed={stick}
        >
          <Icon name={stick ? 'stick' : 'screen'} />
        </button>
      </div>
      <div className="grp">
        {COLORS.map((c) => (
          <button key={c} className={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ color: c, tool: toolForColour(tool) })} aria-label={`Colour ${c}`} />
        ))}
      </div>
      <div className="grp">
        {WIDTHS.map((w) => (
          <button key={w} className={`tool ${width === w ? 'on' : ''}`} onClick={() => set({ width: w })} aria-label={`Line width ${w}`}>
            <span className="dot" style={{ width: w + 3, height: w + 3 }} />
          </button>
        ))}
      </div>
      <div className="grp">
        <button className="tool" onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo"><Icon name="undo" /></button>
        <button className="tool" onClick={redoStroke} title="Redo (Ctrl+Y)" aria-label="Redo"><Icon name="redo" /></button>
        <button className="tool" onClick={clear} title="Clear drawings" aria-label="Clear drawings"><Icon name="trash" /></button>
      </div>
    </div>
  )
}

function PlayBar() {
  const playing = useStore((s) => s.playing)
  const speed = useStore((s) => s.speed)
  const { set } = useStore.getState()
  return (
    <div className="playbar">
      <button className="tool light" onClick={() => set({ playing: !playing })} aria-label={playing ? 'Pause' : 'Play'} title="Play or pause (Space)">
        <Icon name={playing ? 'pause' : 'play'} />
      </button>
      <button className="tool light" onClick={() => set({ resetKey: useStore.getState().resetKey + 1 })} aria-label="Restart" title="Restart">
        <Icon name="reset" />
      </button>
      <div className="speeds" role="group" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button key={s} className={speed === s ? 'on' : ''} onClick={() => set({ speed: s })}>
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}

function Panel() {
  const modelId = useStore((s) => s.modelId)
  const params = useStore((s) => s.params[s.modelId])
  const selected = useStore((s) => s.selected)
  const custom = useStore((s) => s.customViews[s.modelId]) || []
  const open = useStore((s) => s.panelOpen)
  const m = byId(modelId)
  const part = m.parts.find((p) => p.id === selected)
  if (!params) return null
  const { setParam, goView, select, set } = useStore.getState()
  const saveView = () => {
    const v = cam.get?.()
    if (!v) return
    const views = useStore.getState().customViews
    set({ customViews: { ...views, [modelId]: [...custom, { name: `View ${custom.length + 1}`, ...v }] } })
  }
  return (
    <section className={`panel ${open ? '' : 'closed'}`} aria-label="Model details">
      <div className="ch-label">Chapter {m.chapter} · {CHAPTERS[m.chapter - 1].title}</div>
      <h1>{m.title}</h1>
      <p className="summary">{m.summary}</p>

      {part ? (
        <div className="card part">
          <div className="card-head">
            <strong>{part.label}</strong>
            <button className="icon sm" onClick={() => select(null)} aria-label="Close"><Icon name="close" size={18} /></button>
          </div>
          <p>{part.info}</p>
        </div>
      ) : (
        <div className="parts">
          <div className="h">Tap a part on the model, or pick one</div>
          <div className="chips">
            {m.parts.map((p) => (
              <button key={p.id} className="chip" onClick={() => select(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>
      )}

      <div className="h">Change the inputs</div>
      {m.params.map((p) =>
        p.options ? (
          <div key={p.key} className="param">
            <div className="param-top"><span>{p.label}</span></div>
            <div className="seg">
              {p.options.map((o, i) => (
                <button key={o} className={params[p.key] === i ? 'on' : ''} onClick={() => setParam(p.key, i)}>{o}</button>
              ))}
            </div>
          </div>
        ) : (
          <label key={p.key} className="param">
            <div className="param-top">
              <span>{p.label}</span>
              <b>{params[p.key]}{p.unit && p.unit !== '°' ? ` ${p.unit}` : p.unit}</b>
            </div>
            <input type="range" min={p.min} max={p.max} step={p.step} value={params[p.key]} onChange={(e) => setParam(p.key, Number(e.target.value))} />
          </label>
        ),
      )}

      <div className="h">Results</div>
      <dl className="readouts">
        {m.readouts(params).map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>

      <div className="h">Camera views</div>
      <div className="chips">
        {[...m.views, ...custom].map((v) => (
          <button key={v.name} className="chip" onClick={() => goView(v, !v.name.startsWith('View '))}>{v.name}</button>
        ))}
        <button className="chip add" onClick={saveView}><Icon name="camera" size={16} /> Save this view</button>
      </div>
    </section>
  )
}

function Hint() {
  const tool = useStore((s) => s.tool)
  const stick = useSettings((s) => s.stick)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSeen(true), 6000)
    return () => clearTimeout(t)
  }, [])
  const text: Record<Tool, string> = {
    move: 'Drag to rotate · two fingers to move and zoom · double-tap to focus',
    pin: 'Tap the model to pin a note that turns with it',
    pen: stick ? 'Draw on the model; it turns with the model' : 'Draw on the screen',
    highlighter: stick ? 'Highlight on the model; it turns with the model' : 'Highlight on the screen',
    arrow: stick ? 'Drag to draw an arrow that turns with the model' : 'Drag to draw an arrow',
    laser: 'Point and drag; the trail fades',
    eraser: 'Tap or drag over a drawing to erase it',
  }
  if (tool === 'move' && seen) return null
  return <div className="hint">{text[tool]}</div>
}

export default function App() {
  const modelId = useStore((s) => s.modelId)
  const tool = useStore((s) => s.tool)
  const big = useStore((s) => s.big)
  const board = useStore((s) => s.board)
  const labels = useStore((s) => s.showLabels)
  const panelOpen = useStore((s) => s.panelOpen)
  const m = byId(modelId)
  const stage = useRef<HTMLElement>(null)

  useEffect(() => {
    const fromHash = () => {
      const id = location.hash.slice(1)
      if (MODELS.some((x) => x.id === id) && id !== useStore.getState().modelId) openModel(id)
    }
    if (!useStore.getState().modelId) openModel(MODELS.some((x) => x.id === location.hash.slice(1)) ? location.hash.slice(1) : MODELS[0].id)
    addEventListener('hashchange', fromHash)
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea')) return
      const s = useStore.getState()
      if (s.settingsOpen) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? s.redoStroke() : s.undo(); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); s.redoStroke(); return }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === ' ') { e.preventDefault(); s.set({ playing: !s.playing }); return }
      if (e.key.toLowerCase() === 'k') { useSettings.getState().setStick(!useSettings.getState().stick); return }
      const t = TOOLS.find((x) => x.key === e.key.toLowerCase())
      if (t) s.set({ tool: t.id })
      if (e.key === 'Escape') s.set({ tool: 'move', selected: null, editingPin: null })
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('hashchange', fromHash)
      removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    // Re-frame the model when the stage changes shape.
    const s = useStore.getState()
    if (!s.modelId) return
    const t = setTimeout(() => s.goView(byId(s.modelId).views[0], true), 80)
    return () => clearTimeout(t)
  }, [board, panelOpen])

  const full = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* not allowed here */
    }
  }
  const { set } = useStore.getState()
  const drawing = DRAW.includes(tool)
  if (!modelId) return null

  return (
    <div className={`app ${big ? 'big' : ''} ${panelOpen ? '' : 'nopanel'}`}>
      <header className="top">
        <button className="icon only-mobile" onClick={() => set({ libraryOpen: true })} aria-label="Open library"><Icon name="menu" /></button>
        <div className="brand"><span className="logo">T</span><span className="brand-name">Teachersmate</span></div>
        <div className="crumb">{m.title}</div>
        <div className="actions">
          <button className={`btn ${labels ? 'on' : ''}`} onClick={() => set({ showLabels: !labels })} aria-pressed={labels}><Icon name="tag" size={18} /><span>Labels</span></button>
          <button className={`btn ${board ? 'on' : ''}`} onClick={() => set({ board: !board })} aria-pressed={board}><Icon name="board" size={18} /><span>Board</span></button>
          <button className={`btn ${big ? 'on' : ''}`} onClick={() => set({ big: !big })} aria-pressed={big}><Icon name="screen" size={18} /><span>Large screen</span></button>
          <button className="btn" onClick={full} aria-label="Full screen"><Icon name="full" size={18} /><span>Full screen</span></button>
          <button className={`btn ${panelOpen ? 'on' : ''}`} onClick={() => set({ panelOpen: !panelOpen })} aria-pressed={panelOpen}><Icon name="info" size={18} /><span>Details</span></button>
          <button className="btn" onClick={() => set({ settingsOpen: true })} aria-label="Settings" title="Settings"><Icon name="settings" size={18} /></button>
        </div>
      </header>
      <Library />
      <main className="stage" ref={stage}>
        <div className={`split ${board ? 'two' : ''}`}>
          <div className="view3d">
            <Viewer def={m} />
            <Annotate key={m.id} surface={m.id} active={drawing} model />
            <Hint />
            <PlayBar />
          </div>
          {board && (
            <div className="board">
              <Annotate surface="board" active={drawing} />
              {!drawing && <div className="board-hint">Pick the pen to write on the board</div>}
            </div>
          )}
        </div>
        <Toolbar />
      </main>
      <Panel />
      <div className="scrim" onClick={() => set({ libraryOpen: false })} />
      <RadialMenu stage={stage} />
      <Settings />
    </div>
  )
}
