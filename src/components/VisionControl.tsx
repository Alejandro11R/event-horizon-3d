import { Aperture, ArrowUpRight, Radio, Thermometer } from 'lucide-react'
import type { VisionMode } from '../data/presets'

export const visionModes = [
  { mode: 0, label: 'Óptico', icon: Aperture, detail: 'Luz visible del disco de acreción' },
  { mode: 1, label: 'Radio EHT', icon: Radio, detail: 'Emisión a 1,3 mm con el haz del telescopio simulado' },
  { mode: 2, label: 'Térmico', icon: Thermometer, detail: 'Mapa del cambio de frecuencia de la luz' },
] as const

export function VisionControl({ mode, change }: { mode: VisionMode; change: (value: VisionMode) => void }) {
  return (
    <div className="vision-control" role="group" aria-label="Filtro de telescopio">
      {visionModes.map(({ mode: value, label, icon: Icon, detail }) => (
        <button key={value} aria-pressed={value === mode} title={detail} onClick={() => change(value)}>
          <Icon size={14} />
          {label}
        </button>
      ))}
    </div>
  )
}

export function ThermalLegend() {
  return (
    <figure className="thermal-legend" aria-label="Escala del factor de frecuencia observado sobre emitido">
      <figcaption>
        Corrimiento espectral{' '}
        <b>
          g = ν<sub>obs</sub> / ν<sub>em</sub>
        </b>
      </figcaption>
      <div className="thermal-strip" />
      <div className="thermal-values">
        <span>Rojo ≤ 0,38</span>
        <span>1</span>
        <span>Azul ≥ 1,60</span>
      </div>
    </figure>
  )
}

export function RadioReference() {
  return (
    <p className="filter-note">
      Haz simulado · 1,3 mm{' '}
      <a href="https://www.eso.org/public/spain/images/eso1907a/" target="_blank" rel="noreferrer">
        Imagen del EHT <ArrowUpRight size={11} />
      </a>
    </p>
  )
}
