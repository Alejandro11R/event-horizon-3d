import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Aperture,
  ChevronRight,
  Focus,
  Keyboard,
  Maximize,
  Mouse,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Waypoints,
} from 'lucide-react'
import { PRESETS, type PhysicalSettings, type Quality } from './data/presets'
import { numberEs, scientific } from './data/numbers'
import { criticalImpactParameter, integratePhotonGeodesic } from './physics/relativity'
import { lensFan } from './physics/photonFan'
import type { Anchor, BlackHoleEngine, LiveMetrics } from './scene/BlackHoleEngine'
import { TopBar } from './components/TopBar'
import { PresetShelf } from './components/PresetShelf'
import { PhysicalDrawer, type SetPhysical } from './components/PhysicalDrawer'
import { PhotonDrawer, type LabTab, type RayEntry } from './components/PhotonDrawer'
import { TelemetryCard } from './components/Telemetry'
import { AnnotationOverlay, Orientation } from './components/StageInstruments'

const initial = PRESETS[0]
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
type Drawer = 'fisica' | LabTab | null
type EngineStatus = 'iniciando' | 'activo' | 'estatico'
function calculateRay(b: number, s: PhysicalSettings) {
  return integratePhotonGeodesic({
    impactParameter: b,
    spin: s.spin,
    lensing: s.lensing,
    inclinationDeg: -23,
    startRadius: 12,
    escapeRadius: 16,
  })
}

export default function App() {
  const [index, setIndex] = useState(0),
    preset = PRESETS[index]
  const [settings, setSettings] = useState<PhysicalSettings>({ ...initial.settings })
  const [quality, setQuality] = useState<Quality>('Alto')
  const [grid, setGrid] = useState(false),
    [annotations, setAnnotations] = useState(false),
    [orbit, setOrbit] = useState(false)
  const [paused, setPaused] = useState(reduced),
    [cinema, setCinema] = useState(false),
    [drawer, setDrawer] = useState<Drawer>(null)
  const [status, setStatus] = useState<EngineStatus>('iniciando'),
    [retry, setRetry] = useState(0)
  const [impact, setImpact] = useState(() => criticalImpactParameter())
  const [rays, setRays] = useState<RayEntry[]>([])
  const [anchors, setAnchors] = useState<Anchor[]>([])
  const [metrics, setMetrics] = useState<LiveMetrics>({
    fps: 0,
    distance: initial.distance,
    inclination: initial.settings.inclination,
    azimuth: 0,
  })
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<BlackHoleEngine | null>(null)
  const rayList = useRef<RayEntry[]>([]),
    serial = useRef(0)
  const previousFocus = useRef<HTMLElement | null>(null),
    restore = useRef<HTMLButtonElement>(null)
  const app = useRef<HTMLElement>(null)
  const current = useRef({ preset, settings, quality, grid, annotations, orbit, cinema, paused })
  useLayoutEffect(() => {
    current.current = { preset, settings, quality, grid, annotations, orbit, cinema, paused }
  })

  useEffect(() => {
    let alive = true
    const start = requestAnimationFrame(() => {
      void import('./scene/BlackHoleEngine')
        .then(({ BlackHoleEngine: Engine }) => {
          if (!alive || !host.current) return
          const s = current.current
          const instance = new Engine(host.current, s.preset, s.quality, {
            metrics: (m) => {
              if (alive) setMetrics(m)
            },
            annotations: (a) => {
              if (alive) setAnchors(a)
            },
            lost: () => {
              if (alive) setStatus('estatico')
            },
          })
          engine.current = instance
          instance.configure(s.settings)
          instance.setView(s.grid, s.annotations, s.orbit, s.cinema, s.paused)
          rayList.current.forEach((r) => instance.addRay(r.id, r.result))
          setStatus('activo')
        })
        .catch(() => {
          if (alive) setStatus('estatico')
        })
    })
    return () => {
      alive = false
      cancelAnimationFrame(start)
      engine.current?.dispose()
      engine.current = null
    }
  }, [retry])
  useEffect(() => {
    engine.current?.configure(settings)
  }, [settings])
  useEffect(() => {
    engine.current?.setQuality(quality)
  }, [quality])
  useEffect(() => {
    engine.current?.setView(grid, annotations, orbit, cinema, paused)
  }, [grid, annotations, orbit, cinema, paused])
  useEffect(() => {
    const pref = window.matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => {
      if (pref.matches) {
        setPaused(true)
        setOrbit(false)
      }
    }
    pref.addEventListener('change', changed)
    return () => pref.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    if (drawer)
      app.current?.querySelector<HTMLButtonElement>('.drawer .close-button')?.focus({ preventScroll: true })
  }, [drawer])
  function openDrawer(next: Drawer) {
    if (next === drawer || !next) {
      setDrawer(null)
      previousFocus.current?.focus({ preventScroll: true })
    } else {
      if (!drawer) previousFocus.current = document.activeElement as HTMLElement
      setDrawer(next)
    }
  }
  const clear = useCallback(() => {
    engine.current?.clearRays()
    rayList.current = []
    setRays([])
  }, [])
  const launch = useCallback((b: number, burst: boolean, s: PhysicalSettings) => {
    const values = burst ? lensFan(b) : [b]
    const entries = values.map((value) => ({
      id: ++serial.current,
      b: value,
      result: calculateRay(value, s),
    }))
    const next = [...entries.reverse(), ...rayList.current]
    next.slice(35).forEach((r) => engine.current?.removeRay(r.id))
    for (const r of entries) engine.current?.addRay(r.id, r.result)
    rayList.current = next.slice(0, 35)
    setRays(rayList.current)
  }, [])
  const fire = (burst: boolean) => launch(impact, burst, settings)
  function choose(i: number) {
    const next = PRESETS[i]
    clear()
    engine.current?.applyPreset(next)
    setIndex(i)
    setSettings({ ...next.settings })
    setGrid(next.grid)
    setDrawer(null)
    setMetrics((m) => ({ ...m, distance: next.distance, inclination: next.settings.inclination, azimuth: 0 }))
    const b = criticalImpactParameter()
    setImpact(b)
    if (next.burst) launch(b, true, next.settings)
  }
  const change: SetPhysical = (key, value) => {
    const next = { ...settings, [key]: value }
    if (key === 'inclination') {
      engine.current?.setInclination(next.inclination)
      setMetrics((m) => ({ ...m, inclination: next.inclination }))
    }
    if ((key === 'spin' || key === 'lensing') && rayList.current.length) {
      engine.current?.clearRays()
      rayList.current = rayList.current.map((r) => ({ ...r, result: calculateRay(r.b, next) }))
      rayList.current.forEach((r) => engine.current?.addRay(r.id, r.result))
      setRays(rayList.current)
    }
    setSettings(next)
  }
  const reset = () => {
    engine.current?.resetCamera()
    setSettings((s) => ({ ...s, inclination: preset.settings.inclination }))
    setMetrics((m) => ({
      ...m,
      distance: preset.distance,
      inclination: preset.settings.inclination,
      azimuth: 0,
    }))
  }
  const toggleCine = () => setCinema((v) => !v)
  useEffect(() => {
    if (cinema) restore.current?.focus({ preventScroll: true })
  }, [cinema])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      const target = e.target as HTMLElement
      if (e.key === 'Escape') {
        if (cinema) setCinema(false)
        else if (drawer) {
          setDrawer(null)
          previousFocus.current?.focus({ preventScroll: true })
        }
        return
      }
      if (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return
      switch (e.key.toLowerCase()) {
        case 'h':
          e.preventDefault()
          toggleCine()
          break
        case ' ':
          e.preventDefault()
          setPaused((v) => !v)
          break
        case 'r':
          e.preventDefault()
          reset()
          break
        case 'f':
          e.preventDefault()
          fire(true)
          break
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const online = status === 'activo'
  return (
    <main
      className={'observatory ' + (cinema ? 'cinema ' : '') + (drawer ? 'with-drawer' : '')}
      ref={app}
      aria-label="Observatorio relativista EVENT//HORIZON 3D"
    >
      <div
        className="sky-still"
        style={{ backgroundImage: 'url(' + import.meta.env.BASE_URL + 'escenarios/' + preset.id + '.webp)' }}
        aria-hidden="true"
      />
      <div className={'webgl-host ' + (status === 'estatico' ? 'unavailable' : '')} ref={host} />
      {cinema ? (
        <button
          ref={restore}
          className="restore-pill glass"
          onClick={toggleCine}
          title="Restaurar la interfaz [H]"
        >
          <Maximize size={14} />
          Salir del modo cine<kbd>H</kbd>
        </button>
      ) : (
        <>
          <TopBar
            index={index}
            choose={choose}
            annotations={annotations}
            grid={grid}
            orbit={orbit}
            flipAnnotations={() => setAnnotations((v) => !v)}
            flipGrid={() => setGrid((v) => !v)}
            flipOrbit={() => setOrbit((v) => !v)}
            cine={toggleCine}
            quality={quality}
            changeQuality={setQuality}
            fps={metrics.fps}
            paused={paused}
            online={online}
          />
          <section className="stage" aria-label="Campo de observación">
            <div className="frame-corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="stage-ticks ticks-left" aria-hidden="true" />
            <div className="stage-ticks ticks-right" aria-hidden="true" />
            {drawer !== 'fisica' && (
              <div className="object-info">
                <div className="object-kicker">
                  <i />
                  Objeto en observación
                </div>
                <h1>{preset.name}</h1>
                <p>{preset.description}</p>
                <div className="object-specs">
                  <span>
                    <small>Masa</small>
                    {scientific(settings.mass, 2)} <em>M☉</em>
                  </span>
                  <i />
                  <span>
                    <small>Spin</small>
                    {numberEs(settings.spin, 3)} <em>a*</em>
                  </span>
                </div>
              </div>
            )}
            {!drawer || drawer === 'fisica' ? (
              <TelemetryCard
                settings={settings}
                metrics={metrics}
                open={() => openDrawer('telemetria')}
                paused={paused}
                online={online}
              />
            ) : null}
            {drawer === 'fisica' && (
              <PhysicalDrawer
                settings={settings}
                inclination={metrics.inclination}
                change={change}
                close={() => openDrawer(null)}
              />
            )}
            {(drawer === 'fotones' || drawer === 'telemetria') && (
              <PhotonDrawer
                tab={drawer}
                setTab={setDrawer}
                close={() => openDrawer(null)}
                impact={impact}
                setImpact={setImpact}
                fire={fire}
                clear={clear}
                rays={rays}
                settings={settings}
                metrics={metrics}
              />
            )}
            <div className="stage-actions">
              <button
                className="primary-button"
                onClick={() => openDrawer('fisica')}
                aria-expanded={drawer === 'fisica'}
              >
                <SlidersHorizontal size={16} />
                Controles físicos
                <ChevronRight size={13} className="control-chevron" />
              </button>
              <button
                className="secondary-button"
                onClick={() => openDrawer('fotones')}
                aria-expanded={drawer === 'fotones'}
              >
                <Waypoints size={16} />
                Laboratorio de fotones{rays.length > 0 && <b className="ray-count">{rays.length}</b>}
              </button>
            </div>
            <div className="orbit-hint">
              <Mouse size={14} />
              <span>Arrastra para orbitar</span>
              <i />
              <span>Rueda para acercar</span>
            </div>
            <div className="orientation-box">
              <Orientation metrics={metrics} roll={preset.roll} />
              <div>
                <span>Inclinación</span>
                <b>{numberEs(metrics.inclination, 1)}°</b>
              </div>
            </div>
            <div className="mobile-view-tools">
              <button
                className="icon-button"
                aria-label="Abrir telemetría"
                title="Telemetría"
                onClick={() => openDrawer('telemetria')}
              >
                <Aperture size={16} />
              </button>
              <button
                className="icon-button"
                aria-label="Restablecer cámara"
                title="Restablecer cámara"
                onClick={reset}
              >
                <Focus size={16} />
              </button>
            </div>
          </section>
          {annotations && online && <AnnotationOverlay anchors={anchors} />}
          {status === 'estatico' && (
            <div className="fallback-message glass" role="status">
              Vista estática · WebGL 2 no disponible
              <button
                onClick={() => {
                  setStatus('iniciando')
                  setRetry((v) => v + 1)
                }}
              >
                <RotateCcw size={12} />
                Reintentar
              </button>
            </div>
          )}
          <PresetShelf index={index} choose={choose} />
          <footer className="status-bar">
            <div className="engine-status">
              <span className={'status-dot ' + (paused || !online ? 'stopped' : '')} />
              {status === 'iniciando'
                ? 'Iniciando motor'
                : online
                  ? paused
                    ? 'Simulación en pausa'
                    : 'Simulación activa'
                  : 'Vista estática'}
              <i />
              <span className="unit-status">
                Unidades normalizadas <b>rₛ = 1</b>
              </span>
            </div>
            <div className="shortcuts">
              <Keyboard size={14} />
              <button onClick={() => setPaused((v) => !v)}>
                {paused ? <Play size={12} /> : <Pause size={12} />}
                <kbd>Espacio</kbd>
                {paused ? 'Reanudar' : 'Pausar'}
              </button>
              <button onClick={reset}>
                <kbd>R</kbd>Restablecer vista
              </button>
              <button onClick={toggleCine}>
                <kbd>H</kbd>Modo cine
              </button>
            </div>
            <div className="mobile-shortcuts">
              <button onClick={() => setPaused((v) => !v)}>
                {paused ? <Play size={13} /> : <Pause size={13} />} {paused ? 'Reanudar' : 'Pausar'}
              </button>
            </div>
          </footer>
        </>
      )}
    </main>
  )
}
