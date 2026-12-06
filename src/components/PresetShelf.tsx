import { useEffect, useRef } from 'react'
import { Check, ChevronLeft, ChevronRight, Layers3 } from 'lucide-react'
import { PRESETS } from '../data/presets'

export function PresetShelf({ index, choose }: { index: number; choose: (index: number) => void }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const area = row.current,
      target = area?.children[index] as HTMLElement | undefined
    if (area && target && area.scrollWidth > area.clientWidth) {
      area.scrollTo({
        left: target.offsetLeft - area.offsetLeft - (area.clientWidth - target.clientWidth) / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }, [index])
  return (
    <section className="preset-shelf" aria-label="Catálogo de escenarios">
      <div className="shelf-heading">
        <div>
          <Layers3 size={17} />
          <h2>Catálogo de escenarios</h2>
        </div>
        <div className="shelf-pager">
          <span>
            {String(index + 1).padStart(2, '0')}
            <i>/</i>05
          </span>
          <button
            className="pager-button"
            aria-label="Escenario anterior"
            onClick={() => choose((index + PRESETS.length - 1) % PRESETS.length)}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            className="pager-button"
            aria-label="Escenario siguiente"
            onClick={() => choose((index + 1) % PRESETS.length)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="preset-row" ref={row}>
        {PRESETS.map((s, i) => (
          <button
            key={s.id}
            className="preset-card"
            aria-pressed={index === i}
            aria-label={'Observar ' + s.name}
            onClick={() => choose(i)}
          >
            <span className="preset-image">
              <img alt="" src={import.meta.env.BASE_URL + 'escenarios/' + s.id + '-mini.webp'} />
            </span>
            <span className="preset-copy">
              <strong>{s.name}</strong>
              <small>{s.category}</small>
            </span>
            {index === i && (
              <span className="active-check">
                <Check size={9} strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
      </div>
    </section>
  )
}
