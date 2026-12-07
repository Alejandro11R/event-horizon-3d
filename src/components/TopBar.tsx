import {
  Activity,
  BookOpen,
  Camera,
  ChevronDown,
  Columns2,
  Grid2X2,
  Gauge,
  Layers3,
  Maximize,
  Orbit,
  Route,
  ScanLine,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react'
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
  tourOpen: boolean
  tour: () => void
  docsOpen: boolean
  openDocs: () => void
  share: () => void
  comparing: boolean
  compare: () => void
  audioEnabled: boolean
  audio: () => void
  capture: () => void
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
          <div className="brand-sub">Museo relativista</div>
        </div>
      </div>
      <div className="top-tools">
        <button
          id="tour-trigger"
          className="tour-trigger"
          aria-expanded={p.tourOpen}
          aria-controls={p.tourOpen ? 'guided-tour' : undefined}
          onClick={p.tour}
        >
          <Route size={16} />
          Recorrido guiado
        </button>
        <button
          id="docs-trigger"
          type="button"
          className="docs-trigger"
          aria-expanded={p.docsOpen}
          aria-controls={p.docsOpen ? 'docs-modal' : undefined}
          aria-label="Documentación científica y motor 3D"
          title="Cómo funciona: física y motor 3D [G]"
          onClick={p.openDocs}
        >
          <BookOpen size={15} />
          <span>Guía</span>
        </button>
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
          <button
            className="compare-trigger"
            aria-label="Comparar"
            title="Comparar Schwarzschild y Kerr extremo"
            aria-pressed={p.comparing}
            disabled={!p.online}
            onClick={p.compare}
          >
            <Columns2 size={15} aria-hidden="true" />
            <span>Comparar</span>
          </button>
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
        <button
          className="share-button utility-button"
          aria-label="Audio"
          aria-pressed={p.audioEnabled}
          title={p.audioEnabled ? 'Desactivar sonificación' : 'Activar sonificación relativista'}
          onClick={p.audio}
        >
          {p.audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span>Audio</span>
        </button>
        <button
          className="share-button utility-button"
          aria-label="Capturar"
          title="Capturar postal PNG"
          disabled={!p.online}
          onClick={p.capture}
        >
          <Camera size={15} aria-hidden="true" />
          <span>Capturar</span>
        </button>
        <button
          className="share-button"
          title="Compartir vista"
          aria-label="Compartir vista"
          onClick={p.share}
        >
          <Share2 size={15} />
          <span>Compartir vista</span>
        </button>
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
