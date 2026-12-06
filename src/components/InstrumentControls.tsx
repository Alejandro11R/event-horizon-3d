import { useId, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function ScientificText({ text }: { text: string }) {
  return text.split(/(b_c|r_ISCO)/).map((part, i) => {
    if (part === 'b_c')
      return (
        <span key={i}>
          b<sub>c</sub>
        </span>
      )
    if (part === 'r_ISCO')
      return (
        <span key={i}>
          r<sub>ISCO</sub>
        </span>
      )
    return part
  })
}

interface RangeProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  readout: string
  change: (value: number) => void
  marker?: number
  title?: string
}
export function RangeField({ label, value, min, max, step, readout, change, marker, title }: RangeProps) {
  const id = useId()
  return (
    <div className="range-field" title={title}>
      <div className="range-title">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{readout}</output>
      </div>
      <div
        className="range-track"
        style={{ '--fill': (100 * (value - min)) / (max - min) + '%' } as CSSProperties}
      >
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={readout}
          onChange={(e) => change(Number(e.target.value))}
        />
        {marker !== undefined && (
          <i className="range-marker" style={{ left: (100 * (marker - min)) / (max - min) + '%' }} />
        )}
      </div>
    </div>
  )
}
export function Switch({ label, checked, change }: { label: string; checked: boolean; change: () => void }) {
  return (
    <button className="switch-field" type="button" role="switch" aria-checked={checked} onClick={change}>
      <span>{label}</span>
      <span className="switch-track" aria-hidden="true">
        <i />
      </span>
    </button>
  )
}
export function DrawerTitle({ icon, title, close }: { icon: ReactNode; title: string; close: () => void }) {
  return (
    <div className="drawer-title">
      <span className="tinted-icon">{icon}</span>
      <h2>{title}</h2>
      <button
        className="icon-button close-button"
        aria-label={'Cerrar ' + title.toLocaleLowerCase('es')}
        onClick={close}
      >
        <X size={16} />
      </button>
    </div>
  )
}
