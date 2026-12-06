import { useEffect, useLayoutEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Check, Route, ToggleLeft, ToggleRight, X } from 'lucide-react'
import { guidedTour } from '../data/guidedTour'
import type { PhysicalSettings } from '../data/presets'
import { TimeDilationClock, type ProbeClock } from './TimeDilationClock'
import { ScientificText } from './InstrumentControls'

type ChapterId = (typeof guidedTour)[number]['id']
function ChapterDiagram({ id }: { id: ChapterId }) {
  return (
    <svg className="chapter-diagram" viewBox="0 0 110 84" aria-hidden="true" fill="none">
      <path d="M4 42h102M55 4v76" stroke="#34525e" strokeDasharray="2 4" />
      {id === 'sombra' && (
        <g>
          <circle cx="55" cy="42" r="31" stroke="#f3b963" strokeDasharray="2 3" />
          <circle cx="55" cy="42" r="12" fill="#172b38" stroke="#65d3f9" />
          <path d="M55 42h12m-12 0L33 20" stroke="#b7cbd4" />
          <circle cx="55" cy="42" r="2" fill="#d9e3ea" />
          <text x="52" y="50" fill="#a6def0" fontSize="7">
            r₊
          </text>
          <text x="73" y="15" fill="#e6bf85" fontSize="8">
            2,6 rₛ
          </text>
        </g>
      )}
      {id === 'lente' && (
        <g stroke="#62c7e9">
          <circle cx="55" cy="42" r="12" fill="#05070b" stroke="#f3b963" />
          <path d="M3 31q19 1 35-9 18-14 32 0t36 20M3 53q19-1 35 9 18 14 32 0t36-20" />
          <path d="M3 37q23-3 36-10t30 0 37 15" opacity=".5" />
        </g>
      )}
      {id === 'doppler' && (
        <g>
          <ellipse cx="55" cy="42" rx="37" ry="16" stroke="#596679" />
          <path d="M54 58C5 58 5 26 55 26" stroke="#38bdf8" strokeWidth="3.5" />
          <path d="M56 26c48 0 48 32 0 32" stroke="#f43f5e" strokeWidth="2" />
          <path d="m13 43 5 5 4-7m64-2 5-4 3 7" stroke="#dce5e9" />
          <circle cx="55" cy="42" r="8" fill="#05070b" stroke="#f3b963" />
        </g>
      )}
      {id === 'fotones' && (
        <g>
          <circle cx="61" cy="45" r="9" stroke="#f3b963" />
          <path d="M3 29c43 0 50 2 55 14" stroke="#f87590" />
          <path d="M3 22c46 0 70 1 70 24 0 19-33 19-29-2 4-18 31-15 27 6" stroke="#f3b963" />
          <path d="M3 15c50 0 75-2 80 27 3 14-1 24-8 35" stroke="#34d399" />
        </g>
      )}
      {id === 'chorros' && (
        <g transform="rotate(14 55 42)">
          <ellipse cx="55" cy="42" rx="28" ry="8" stroke="#f3b963" />
          <path d="M52 38q1-14-4-33m10 33Q55 24 62 5m-10 41q1 14-4 33m10-33q-3 14 4 33" stroke="#67d2ff" />
          <path d="M55 6v29m0 14v29" stroke="#70cbfa" strokeDasharray="2 3" />
          <circle cx="55" cy="42" r="6" fill="#05070b" stroke="#edbb78" />
        </g>
      )}
    </svg>
  )
}

interface Props {
  step: number
  go: (step: number) => void
  close: () => void
  settings: PhysicalSettings
  toggle: (effect: 'lensing' | 'doppler') => void
  clock: ProbeClock
}

export function GuidedTour({ step, go, close, settings, toggle, clock }: Props) {
  const root = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const chapter = guidedTour[step]
  const effect = 'toggle' in chapter ? chapter.toggle : null
  const ToggleIcon = effect && settings[effect] ? ToggleRight : ToggleLeft
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
  }, [])
  useLayoutEffect(() => {
    const node = root.current!
    const parent = node.parentElement!
    const measure = () => parent.style.setProperty('--tour-height', node.offsetHeight + 'px')
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return () => {
      observer.disconnect()
      parent.style.removeProperty('--tour-height')
    }
  }, [step])
  return (
    <section
      ref={root}
      className={'tour-dock' + (chapter.id === 'tiempo' ? ' tour-clock' : '')}
      id="guided-tour"
      aria-label="Viaje hacia el Horizonte"
    >
      {chapter.id !== 'tiempo' && (
        <div className="tour-plate">
          <ChapterDiagram id={chapter.id} />
        </div>
      )}
      <div className="tour-copy">
        <div className="tour-caption">
          <Route size={14} />
          Viaje hacia el Horizonte <i /> Capítulo {step + 1}
        </div>
        <h2 ref={title} tabIndex={-1} aria-live="polite">
          {chapter.title}
        </h2>
        <p>
          <ScientificText text={chapter.text} />
        </p>
        {effect && (
          <button className="tour-experiment" aria-pressed={settings[effect]} onClick={() => toggle(effect)}>
            <ToggleIcon size={17} />
            {effect === 'lensing' ? 'Alternar Lente' : 'Alternar Doppler'}
            <span>{settings[effect] ? 'Activo' : 'Inactivo'}</span>
          </button>
        )}
      </div>
      {chapter.id === 'tiempo' && <TimeDilationClock {...clock} />}
      <div className="tour-navigation">
        <button className="tour-close" onClick={close} title="Cerrar recorrido (Esc)">
          <X size={14} /> Cerrar
        </button>
        <div className="tour-progress">
          <nav className="tour-dots" aria-label="Capítulos del recorrido">
            {guidedTour.map((item, i) => (
              <button
                key={item.id}
                aria-label={'Capítulo ' + (i + 1) + ' · ' + item.title}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => go(i)}
              >
                <i />
              </button>
            ))}
          </nav>
          <span>
            {step + 1} / {guidedTour.length}
          </span>
        </div>
        <div className="tour-arrows">
          <button className="secondary-button" disabled={step === 0} onClick={() => go(step - 1)}>
            <ArrowLeft size={14} /> Anterior
          </button>
          {step === guidedTour.length - 1 ? (
            <button className="primary-button" onClick={close}>
              Finalizar <Check size={14} />
            </button>
          ) : (
            <button className="primary-button" onClick={() => go(step + 1)}>
              Siguiente <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
