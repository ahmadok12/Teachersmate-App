import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'
import { useSettings, type MenuSize } from './prefs'
import { Icon } from './icons'
import { PRESET_COLORS, RADIAL_ITEMS } from './tools'

const SIZES: { id: MenuSize; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
]

function Toggle({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="set-row">
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function Settings() {
  const open = useStore((s) => s.settingsOpen)
  const r = useSettings((s) => s.radial)
  const stick = useSettings((s) => s.stick)
  const { setStick, setRadial, toggleItem, toggleColour, resetRadial } = useSettings.getState()
  const dlg = useRef<HTMLDialogElement>(null)
  const [custom, setCustom] = useState('#ff4fd8')

  useEffect(() => {
    const d = dlg.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const closeIt = () => useStore.setState({ settingsOpen: false })
  const extra = r.palette.filter((c) => !PRESET_COLORS.includes(c))

  return (
    <dialog ref={dlg} className="settings" aria-labelledby="set-title" onClose={closeIt} onClick={(e) => e.target === e.currentTarget && closeIt()}>
      <div className="set-head">
        <h2 id="set-title">Settings</h2>
        <button className="icon sm" onClick={closeIt} aria-label="Close settings"><Icon name="close" size={18} /></button>
      </div>

      <h3>Drawings</h3>
      <Toggle
        label="Stick drawings to the model"
        note={stick ? 'Pen, highlighter and arrows stay on the model as it turns, moves and zooms. Shortcut: K.' : 'Pen, highlighter and arrows stay flat on the screen while the model turns underneath. Shortcut: K.'}
        checked={stick}
        onChange={setStick}
      />

      <h3>Long-press menu</h3>
      <p className="set-note">Hold a finger still on the model or board to open a ring of annotation tools around it. The centre button opens the colours.</p>

      <Toggle label="Open the menu on a long press" checked={r.enabled} onChange={(v) => setRadial({ enabled: v })} />

      <fieldset disabled={!r.enabled}>
        <label className="param">
          <div className="param-top">
            <span>Hold time</span>
            <b>{(r.holdMs / 1000).toFixed(1)} s</b>
          </div>
          <input type="range" min={300} max={2000} step={100} value={r.holdMs} onChange={(e) => setRadial({ holdMs: Number(e.target.value) })} />
        </label>

        <Toggle label="Also with a mouse" note="Hold the left button. Turn on for smart boards that act as a mouse." checked={r.mouse} onChange={(v) => setRadial({ mouse: v })} />

        <div className="set-label">Menu size</div>
        <div className="seg">
          {SIZES.map((s) => (
            <button key={s.id} type="button" className={r.size === s.id ? 'on' : ''} onClick={() => setRadial({ size: s.id })}>{s.label}</button>
          ))}
        </div>

        <div className="set-label">Tools in the menu</div>
        <div className="chips">
          {RADIAL_ITEMS.map((it) => {
            const on = r.items.includes(it.id)
            return (
              <button key={it.id} type="button" className={`chip pick ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleItem(it.id)}>
                <Icon name={it.id === 'clear' ? 'trash' : it.id} size={16} />
                {it.label}
              </button>
            )
          })}
        </div>

        <Toggle label="Colour button in the centre" checked={r.colours} onChange={(v) => setRadial({ colours: v })} />

        <fieldset disabled={!r.colours}>
          <Toggle label="Show colours as soon as the menu opens" checked={r.coloursOpen} onChange={(v) => setRadial({ coloursOpen: v })} />
          <div className="set-label">Colours</div>
          <div className="set-swatches">
            {[...PRESET_COLORS, ...extra].map((c) => {
              const on = r.palette.includes(c)
              return <button key={c} type="button" className={`swatch ${on ? 'on' : 'off'}`} style={{ background: c }} aria-pressed={on} aria-label={`Colour ${c}`} onClick={() => toggleColour(c)} />
            })}
            <span className="add-colour">
              <input type="color" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Pick a new colour" />
              <button type="button" className="chip" onClick={() => !r.palette.includes(custom) && toggleColour(custom)}>Add</button>
            </span>
          </div>
        </fieldset>
      </fieldset>

      <div className="set-foot">
        <button type="button" className="chip add" onClick={resetRadial}>Reset to defaults</button>
        <button type="button" className="btn on" onClick={closeIt}>Done</button>
      </div>
    </dialog>
  )
}
