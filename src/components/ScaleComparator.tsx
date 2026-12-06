import { useId } from 'react'
import { Ruler } from 'lucide-react'
import { benchmarks, formatKm, logPosition, scaleComparison } from '../data/scaleComparator'

export function ScaleComparator({ mass }: { mass: number }) {
  const title = useId()
  const { diameter, comparison } = scaleComparison(mass)
  const rows = [{ label: 'Agujero negro · 2 rₛ', km: diameter }, ...benchmarks]
  return (
    <section className="museum-instrument scale-instrument" aria-label="Comparador de escala real">
      <h3>
        <Ruler size={16} /> ¿Qué tan grande es?
      </h3>
      <svg viewBox="0 0 272 167" role="img" aria-labelledby={title}>
        <title id={title}>
          {'Diámetro de Schwarzschild y cinco referencias en escala logarítmica. ' +
            rows.map((row) => row.label + ', ' + formatKm(row.km)).join('. ')}
        </title>
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={'M' + (4 + i * 24) + ' 14v146'}
            stroke="#364552"
            strokeWidth=".65"
            strokeDasharray="1 5"
          />
        ))}
        {rows.map((row, i) => {
          const end = 4 + logPosition(row.km) * 264
          const color = i === 0 ? '#f5bb62' : '#83cbe0'
          return (
            <g key={row.label} transform={'translate(0 ' + (12 + i * 27) + ')'}>
              <text x="4" fill={i === 0 ? color : '#d4dee7'}>
                {row.label}
              </text>
              <text x="268" textAnchor="end" className="scale-number">
                {formatKm(row.km)}
              </text>
              <path d="M4 8H268" stroke="#28333d" strokeWidth="2" />
              <path d={'M4 8H' + end} stroke={color} strokeWidth={i === 0 ? 3.5 : 1.8} />
              <circle cx={end} cy="8" r={i === 0 ? 3.2 : 2.3} fill={color} />
            </g>
          )
        })}
      </svg>
      <p className="scale-callout">{comparison}</p>
      <p className="instrument-note">
        Escala logarítmica en km. Cada división multiplica por diez. La órbita de la Tierra mide 2 UA de lado
        a lado.
      </p>
    </section>
  )
}
