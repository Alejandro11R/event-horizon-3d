import { Activity, ChevronDown, Grid2X2, Gauge, Layers3, Maximize, Orbit, ScanLine } from 'lucide-react'
import { PRESETS, QUALITY, type Quality } from '../data/presets'

interface Props {
  index: number
  choose: (index: number) => void
  annotations: boolean
  grid: boolean
  orbit: boolean
  flipAnnotations: () => void
  flipGrid: () => void
  flipOrbit: () => void
  cine: () => void
  quality: Quality
  changeQuality: (quality: Quality) => void
  fps: number
  paused: boolean
  online: boolean
}
export function TopBar(p: Props) {
  const toggles = [
    { label: 'Anotaciones', icon: ScanLine, checked: p.annotations, click: p.flipAnnotations },
    { label: 'Malla 3D', icon: Grid2X2, checked: p.grid, click: p.flipGrid },
    { label: 'Auto-órbita', icon: Orbit, checked: p.orbit, click: p.flipOrbit },
  ]
  return (
    <header className="top-bar">
      <div className="brand">
        <img src={import.meta.env.BASE_URL + 'horizonte.svg'} width="42" height="42" alt="" />
        <div>
          <div className="brand-name" aria-label="EVENT//HORIZON 3D">
            EVENT<span>//</span>HORIZON <b>3D</b>
          </div>
          <div className="brand-sub">Observatorio relativista</div>
        </div>
      </div>
      <div className="top-tools">
        <label className="menu-select preset-menu" title="Seleccionar escenario">
          <Layers3 size={15} />
          <span>Escenarios</span>
          <ChevronDown size={12} />
          <select
            aria-label="Seleccionar escenario"
            value={p.index}
            onChange={(e) => p.choose(Number(e.target.value))}
          >
            {PRESETS.map((s, i) => (
              <option key={s.id} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <span className="tool-divider" />
        <nav className="view-tools" aria-label="Capas de visualización">
          {toggles.map(({ label, icon: Icon, checked, click }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              aria-pressed={checked}
              title={label}
              onClick={click}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
      <div className="top-status">
        <span className="fps-pill" title="Fotogramas renderizados por segundo">
          <Activity size={13} />
          {p.online && !p.paused && p.fps > 0 ? p.fps : '—'} <small>FPS</small>
        </span>
        <label className="menu-select quality-menu" title="Calidad de renderizado">
          <Gauge size={15} />
          <span>{p.quality}</span>
          <ChevronDown size={12} />
          <select
            aria-label="Calidad de renderizado"
            value={p.quality}
            onChange={(e) => p.changeQuality(e.target.value as Quality)}
          >
            {(Object.keys(QUALITY) as Quality[]).map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <button
          className="cine-button icon-button"
          onClick={p.cine}
          title="Modo Cine [H]"
          aria-label="Modo Cine [H]"
        >
          <Maximize size={17} />
        </button>
      </div>
    </header>
  )
}
