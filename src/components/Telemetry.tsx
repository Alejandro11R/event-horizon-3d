import { useId, useState } from 'react'
import { Activity, ArrowUpRight, Clock3, Radio, Ruler } from 'lucide-react'
import { numberEs, scientific } from '../data/numbers'
import type { PhysicalSettings } from '../data/presets'
import type { LiveMetrics } from '../scene/BlackHoleEngine'
import { TimeDilationClock, type ProbeClock } from './TimeDilationClock'
import { ScaleComparator } from './ScaleComparator'
import {
  gravitationalRedshift,
  hawkingTemperatureK,
  kerrHorizonRatio,
  progradeIscoRatio,
  schwarzschildRadiusKm,
  timeDilationFactor,
} from '../physics/relativity'

interface Props {
  settings: PhysicalSettings
  metrics: LiveMetrics
  clock: ProbeClock
}
function Spectrum({ temperature }: { temperature: number }) {
  const id = useId()
  const w = 200,
    h = 38
  const peak = 2.897771955e6 / temperature
  const min = Math.min(150, peak * 0.38),
    max = Math.max(1000, peak * 2.2)
  const radiance = (nm: number) =>
    ((peak / nm) ** 5 * Math.expm1(1.438776877e7 / (peak * temperature))) /
    Math.expm1(1.438776877e7 / (nm * temperature))
  const path = Array.from({ length: 81 }, (_, i) => {
    const nm = min + ((max - min) * i) / 80
    return (i ? 'L' : 'M') + ((w * i) / 80).toFixed(2) + ' ' + (h - 2 - (h - 5) * radiance(nm)).toFixed(2)
  }).join(' ')
  const px = (w * (peak - min)) / (max - min)
  return (
    <figure className="spectrum">
      <figcaption>
        <span>Espectro térmico</span>
        <span>{numberEs(peak, 0)} nm</span>
      </figcaption>
      <svg
        viewBox={'0 0 ' + w + ' ' + h}
        preserveAspectRatio="none"
        role="img"
        aria-label={'Espectro de cuerpo negro, máximo en ' + numberEs(peak, 0) + ' nanómetros'}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dea956" stopOpacity=".32" />
            <stop offset="1" stopColor="#dea956" stopOpacity=".015" />
          </linearGradient>
        </defs>
        <path
          d="M0 12H200M0 26H200M22 0V38M66 0V38M110 0V38M154 0V38M198 0V38"
          stroke="#333b43"
          strokeDasharray="2 4"
          strokeWidth=".65"
        />
        <path d={path + ' L200 38H0Z'} fill={'url(#' + id + ')'} />
        <path d={path} fill="none" stroke="#edb763" strokeWidth="1.4" />
        <path
          d={'M' + px + ' 4V38'}
          stroke="#edb763"
          strokeOpacity=".52"
          strokeDasharray="2 3"
          strokeWidth=".8"
        />
        <circle cx={px} cy="3" r="2.1" fill="#ffd68f" />
      </svg>
    </figure>
  )
}
export function TelemetryCard({
  settings: s,
  metrics,
  open,
  paused,
  online,
  clock,
}: Props & { open: () => void; paused: boolean; online: boolean }) {
  const [instrument, setInstrument] = useState<'clock' | 'scale' | null>(null)
  return (
    <aside
      className={'telemetry-card glass' + (instrument ? ' expanded' : '')}
      aria-label="Resumen de telemetría"
    >
      <button className="telemetry-heading" onClick={open} title="Abrir telemetría completa">
        <Activity size={16} />
        <span>Telemetría</span>
        <ArrowUpRight size={14} className="telemetry-open" />
      </button>
      {!instrument && (
        <>
          <dl className="mini-readings">
            <div>
              <dt>Horizonte de eventos</dt>
              <dd>
                {numberEs(kerrHorizonRatio(s.spin), 3)} <small>rₛ</small>
              </dd>
            </div>
            <div>
              <dt>Órbita ISCO</dt>
              <dd>
                {numberEs(progradeIscoRatio(s.spin), 3)} <small>rₛ</small>
              </dd>
            </div>
            <div>
              <dt>Distancia cámara</dt>
              <dd>
                {numberEs(metrics.distance, 1)} <small>rₛ</small>
              </dd>
            </div>
          </dl>
          <Spectrum temperature={s.temperature} />
          <span className={'live-status ' + (!online || paused ? 'muted' : '')}>
            <i />
            {!online ? 'Vista estática' : paused ? 'En pausa' : 'En tiempo real'}
          </span>
        </>
      )}
      <div className="instrument-tabs" role="group" aria-label="Instrumentos de telemetría">
        <button
          aria-expanded={instrument === 'clock'}
          onClick={() => setInstrument(instrument === 'clock' ? null : 'clock')}
        >
          <Clock3 size={13} /> Relojes
        </button>
        <button
          aria-expanded={instrument === 'scale'}
          onClick={() => setInstrument(instrument === 'scale' ? null : 'scale')}
        >
          <Ruler size={13} /> Escala real
        </button>
      </div>
      {instrument === 'clock' && <TimeDilationClock {...clock} />}
      {instrument === 'scale' && <ScaleComparator mass={s.mass} />}
    </aside>
  )
}
export function FullTelemetry({ settings: s, metrics, clock }: Props) {
  const r = metrics.distance
  const rows = [
    ['Radio de Schwarzschild', 'rₛ', scientific(schwarzschildRadiusKm(s.mass)) + ' km'],
    ['Horizonte exterior', 'r₊ / rₛ', numberEs(kerrHorizonRatio(s.spin), 4)],
    ['Órbita estable interna', 'ISCO / rₛ', numberEs(progradeIscoRatio(s.spin), 4)],
    ['Dilatación temporal', 'Δτ / Δt', numberEs(timeDilationFactor(r), 5)],
    ['Corrimiento al rojo', 'z', numberEs(gravitationalRedshift(r), 5)],
    ['Temperatura de Hawking', 'Tₕ', scientific(hawkingTemperatureK(s.mass)) + ' K'],
    ['Distancia cámara', 'r / rₛ', numberEs(r, 2)],
  ]
  return (
    <div className="full-telemetry">
      <TimeDilationClock {...clock} />
      <ScaleComparator mass={s.mass} />
      <div className="data-grid">
        {rows.map(([label, symbol, value]) => (
          <div key={symbol}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{symbol}</small>
          </div>
        ))}
      </div>
      <Spectrum temperature={s.temperature} />
      <p className="model-note">
        <Radio size={15} />
        <span>
          La tabla usa la distancia de la cámara para calcular Δτ / Δt y el corrimiento al rojo. Los relojes
          de la sonda usan su propio control de distancia. La temperatura de Hawking usa la referencia de
          Schwarzschild.
        </span>
      </p>
      <p className="model-note">
        Radios ecuatoriales de Kerr exactos. Las trayectorias combinan la geodésica de Schwarzschild con una
        aproximación de primer orden al arrastre de rotación.
      </p>
    </div>
  )
}
