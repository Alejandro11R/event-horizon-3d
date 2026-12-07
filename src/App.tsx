import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Aperture,
  BookOpen,
  Check,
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
  X,
} from 'lucide-react'
import {
  PRESETS,
  presetCamera,
  type CameraView,
  type PhysicalSettings,
  type Preset,
  type Quality,
} from './data/presets'
import { guidedTour } from './data/guidedTour'
import type { DocDemoAction } from './data/documentation'
import { copySceneUrl, parseSceneUrl, serializeSceneUrl } from './data/sceneUrl'
import type { AnnotationId } from './data/annotationsInfo'
import { numberEs, scientific } from './data/numbers'
import { criticalImpactParameter, integratePhotonGeodesic } from './physics/relativity'
import { lensFan } from './physics/photonFan'
import {
  integrateMassiveProbe,
  REFERENCE_MASS,
  type ProbeFrame,
  type ProbePreset,
  type ProbeResult,
} from './physics/probe'
import { RelativityAudio } from './audio/relativityAudio'
import type { Anchor, BlackHoleEngine, LiveMetrics } from './scene/BlackHoleEngine'
import { TopBar } from './components/TopBar'
import { CompareOverlay } from './components/CompareOverlay'
import { DocsModal } from './components/DocsModal'
import { PresetShelf } from './components/PresetShelf'
import { PhysicalDrawer, type SetPhysical } from './components/PhysicalDrawer'
import { PhotonDrawer, type LabTab, type RayEntry } from './components/PhotonDrawer'
import { TelemetryCard } from './components/Telemetry'
import { AnnotationOverlay, Orientation, ScienceCard } from './components/StageInstruments'
import { GuidedTour } from './components/GuidedTour'
import { useProbeClock } from './components/TimeDilationClock'
import { RadioReference, ThermalLegend, VisionControl, visionModes } from './components/VisionControl'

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
  const [initial] = useState(() => parseSceneUrl(window.location.search))
  const [index, setIndex] = useState(() => PRESETS.indexOf(initial.preset)),
    preset = PRESETS[index]
  const [settings, setSettings] = useState(initial.settings)
  const [quality, setQuality] = useState<Quality>('Alto')
  const [grid, setGrid] = useState(initial.grid),
    [annotations, setAnnotations] = useState(initial.annotations),
    [orbit, setOrbit] = useState(false)
  const [paused, setPaused] = useState(reduced),
    [cinema, setCinema] = useState(false),
    [drawer, setDrawer] = useState<Drawer>(null)
  const [status, setStatus] = useState<EngineStatus>('iniciando'),
    [retry, setRetry] = useState(0)
  const [impact, setImpact] = useState(() => criticalImpactParameter())
  const [rays, setRays] = useState<RayEntry[]>(() =>
    initial.preset.burst
      ? lensFan(criticalImpactParameter())
          .map((b, i) => ({ id: i + 1, b, result: calculateRay(b, initial.settings) }))
          .reverse()
      : [],
  )
  const [tourStep, setTourStep] = useState<number | null>(null)
  const [docsOpen, setDocsOpen] = useState(false)
  const [comparing, setComparing] = useState(false),
    [split, setSplit] = useState(0.5)
  const [probe, setProbe] = useState<ProbeResult | null>(null)
  const [probeFrame, setProbeFrame] = useState<ProbeFrame | null>(null)
  const [sceneMass, setSceneMass] = useState(false)
  const probeMass = sceneMass ? settings.mass : REFERENCE_MASS
  const [audioEnabled, setAudioEnabled] = useState(false)
  const audio = useRef<RelativityAudio | null>(null)
  const [notice, setNotice] = useState<{ text: string } | null>(null)
  const [selected, setSelected] = useState<AnnotationId | null>(null)
  const [shareNotice, setShareNotice] = useState<{ copied: boolean; url: string } | null>(null)
  const clock = useProbeClock()
  const [anchors, setAnchors] = useState<Anchor[]>([])
  const [metrics, setMetrics] = useState<LiveMetrics>({
    fps: 0,
    ...initial.camera,
  })
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<BlackHoleEngine | null>(null)
  const rayList = useRef(rays),
    serial = useRef(rays.length)
  const camera = useRef<CameraView>(initial.camera)
  const stage = useRef<HTMLElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null),
    restore = useRef<HTMLButtonElement>(null)
  const app = useRef<HTMLElement>(null)
  const viewState = {
    preset,
    settings,
    quality,
    grid,
    annotations,
    orbit,
    cinema,
    paused,
    comparing,
    split,
    probe,
    drawer,
  }
  const current = useRef(viewState)
  useLayoutEffect(() => {
    current.current = viewState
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
              if (alive) {
                camera.current = m
                setMetrics(m)
              }
            },
            annotations: (a) => {
              if (alive) setAnchors(a)
            },
            signal: (frame, radius) => {
              if (!alive) return
              const view = current.current
              audio.current?.update(
                frame?.radius ?? radius,
                view.settings.spin,
                frame?.clockRate,
                view.paused || frame?.frozen,
              )
              if (view.drawer === 'sonda') setProbeFrame(frame)
            },
            lost: () => {
              if (alive) {
                setSelected(null)
                setComparing(false)
                audio.current?.dispose()
                audio.current = null
                setAudioEnabled(false)
                setStatus('estatico')
              }
            },
          })
          engine.current = instance
          instance.configure(s.settings)
          instance.focusCamera(camera.current, false)
          instance.setView(s.grid, s.annotations && !s.comparing, s.orbit, s.cinema, s.paused)
          instance.setComparison(s.comparing, s.split)
          if (s.probe) setProbeFrame(instance.setProbe(s.probe))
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
    engine.current?.setView(grid, annotations && !comparing, orbit, cinema, paused)
  }, [grid, annotations, orbit, cinema, paused, comparing])
  useLayoutEffect(() => {
    engine.current?.setComparison(comparing, split)
  }, [comparing, split])
  useEffect(() => {
    if (!probe || probe.massSolar === probeMass) return
    const rescaled = integrateMassiveProbe({ preset: probe.preset, massSolar: probeMass })
    setProbe(rescaled)
    setProbeFrame(engine.current?.setProbe(rescaled, true) ?? null)
  }, [probe, probeMass])
  useEffect(
    () => () => {
      audio.current?.dispose()
      audio.current = null
    },
    [],
  )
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
  const panel = drawer === 'fisica' ? 'fisica' : drawer ? 'laboratorio' : null
  useEffect(() => {
    if (panel)
      app.current?.querySelector<HTMLButtonElement>('.drawer .close-button')?.focus({ preventScroll: true })
  }, [panel])
  useEffect(() => {
    if (!shareNotice?.copied) return
    const timer = window.setTimeout(() => setShareNotice(null), 3400)
    return () => window.clearTimeout(timer)
  }, [shareNotice])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 3400)
    return () => window.clearTimeout(timer)
  }, [notice])
  async function toggleAudio() {
    if (audio.current) {
      audio.current.dispose()
      audio.current = null
      setAudioEnabled(false)
      return
    }
    const sound = new RelativityAudio()
    audio.current = sound
    setAudioEnabled(true)
    const ready = await sound.enable()
    if (audio.current !== sound) return
    if (ready) {
      sound.update(
        probeFrame?.radius ?? camera.current.distance,
        settings.spin,
        probeFrame?.clockRate,
        paused || probeFrame?.frozen,
      )
    } else {
      sound.dispose()
      audio.current = null
      setAudioEnabled(false)
      setShareNotice(null)
      setNotice({ text: 'Audio no disponible en este navegador' })
    }
  }
  async function capture() {
    const spin = comparing ? '0,00 / ' + numberEs(Math.max(settings.spin, 0.99)) : numberEs(settings.spin, 3)
    const caption = [
      'EVENT//HORIZON 3D',
      preset.name,
      'a* = ' + spin,
      visionModes[settings.visionMode].label,
    ].join(' · ')
    const saved = await engine.current?.captureSnapshot(caption).catch(() => false)
    setShareNotice(null)
    setNotice({ text: saved ? 'Postal descargada' : 'No se pudo guardar la postal' })
  }
  function toggleComparison() {
    if (!comparing) {
      setTourStep(null)
      setSelected(null)
    }
    setComparing(!comparing)
  }
  async function share() {
    setNotice(null)
    const url = serializeSceneUrl(window.location.href, {
      preset,
      settings,
      grid,
      annotations,
      camera: status === 'activo' && engine.current ? engine.current.getCameraView() : camera.current,
    })
    setShareNotice({ copied: await copySceneUrl(url), url })
  }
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
    audio.current?.playPhotonCue(entries[Math.floor(entries.length / 2)].result.outcome)
    const next = [...entries.reverse(), ...rayList.current]
    next.slice(35).forEach((r) => engine.current?.removeRay(r.id))
    for (const r of entries) engine.current?.addRay(r.id, r.result)
    rayList.current = next.slice(0, 35)
    setRays(rayList.current)
  }, [])
  const fire = (burst: boolean) => launch(impact, burst, settings)
  function launchProbe(id: ProbePreset) {
    if (!engine.current) return
    const orbit = integrateMassiveProbe({ preset: id, massSolar: probeMass })
    setProbe(orbit)
    setProbeFrame(engine.current.setProbe(orbit))
    audio.current?.playProbeCue()
  }
  function clearProbe() {
    engine.current?.setProbe(null)
    setProbe(null)
    setProbeFrame(null)
  }
  function observe(next: Preset, view: CameraView, overrides?: Partial<PhysicalSettings>) {
    clear()
    clearProbe()
    camera.current = view
    const mergedSettings: PhysicalSettings = {
      ...next.settings,
      ...overrides,
      inclination: view.inclination,
    }
    engine.current?.applyPreset({ ...next, settings: mergedSettings }, view)
    setIndex(PRESETS.indexOf(next))
    setSettings(mergedSettings)
    setGrid(next.grid)
    setDrawer(null)
    setSelected(null)
    if (status !== 'activo') setMetrics((m) => ({ ...m, ...view }))
    const b = criticalImpactParameter()
    setImpact(b)
    if (next.burst) launch(b, true, mergedSettings)
  }
  function choose(i: number) {
    setTourStep(null)
    observe(PRESETS[i], presetCamera(PRESETS[i]))
  }
  function goToChapter(step: number) {
    const chapter = guidedTour[step]
    if (!chapter || step === tourStep) return
    setComparing(false)
    const next = PRESETS.find((p) => p.id === chapter.preset)!
    setTourStep(step)
    setOrbit(false)
    setAnnotations(chapter.id === 'doppler')
    if (chapter.id === 'tiempo') clock.setRadius(1.2)
    observe(next, chapter.camera)
  }
  function closeTour() {
    setTourStep(null)
    document.getElementById('tour-trigger')?.focus({ preventScroll: true })
  }
  function closeNote() {
    setSelected(null)
    document.getElementById('annotation-' + selected)?.focus({ preventScroll: true })
  }
  const change: SetPhysical = (key, value) => {
    const next = { ...settings, [key]: value }
    if (key === 'inclination') {
      camera.current = {
        ...(engine.current?.getCameraView() ?? camera.current),
        inclination: next.inclination,
      }
      engine.current?.focusCamera(camera.current, false)
      setMetrics((m) => ({ ...m, inclination: next.inclination }))
    }
    if (key === 'doppler' && !next.doppler && (selected === 'blue' || selected === 'red')) setSelected(null)
    if ((key === 'spin' || key === 'lensing') && rayList.current.length) {
      engine.current?.clearRays()
      rayList.current = rayList.current.map((r) => ({ ...r, result: calculateRay(r.b, next) }))
      rayList.current.forEach((r) => engine.current?.addRay(r.id, r.result))
      setRays(rayList.current)
    }
    setSettings(next)
  }
  function openDocs() {
    setSelected(null)
    setDocsOpen(true)
  }
  function closeDocs() {
    setDocsOpen(false)
    document.getElementById('docs-trigger')?.focus({ preventScroll: true })
  }
  function runDocDemo(action: DocDemoAction) {
    setDocsOpen(false)
    setCinema(false)
    setTourStep(null)
    setSelected(null)
    setShareNotice(null)
    const findPreset = (id: Preset['id']) => PRESETS.find((p) => p.id === id) ?? PRESETS[0]
    switch (action) {
      case 'horizon-shadow': {
        const next = findPreset('schwarzschild')
        setComparing(false)
        setAnnotations(true)
        observe(next, presetCamera(next))
        setGrid(false)
        setNotice({ text: 'Escenario Schwarzschild: compara horizonte rₛ y sombra 2,6 rₛ' })
        break
      }
      case 'lensing-rays': {
        const next = findPreset('laboratorio')
        setComparing(false)
        setAnnotations(false)
        observe(next, presetCamera(next))
        setDrawer('fotones')
        break
      }
      case 'doppler-disco': {
        const next = findPreset('gargantua')
        setComparing(false)
        setAnnotations(true)
        observe(next, presetCamera(next), { visionMode: 0, doppler: true })
        setDrawer('fisica')
        break
      }
      case 'time-dilation': {
        const next = findPreset('sagitario')
        setComparing(false)
        setAnnotations(false)
        observe(next, presetCamera(next))
        clock.setRadius(1.25)
        setDrawer('telemetria')
        setNotice({ text: 'Sonda situada a 1,25 rₛ: compara reloj propio vs lejano' })
        break
      }
      case 'rosette-probe': {
        setComparing(false)
        setPaused(false)
        setDrawer('sonda')
        launchProbe('rosette')
        break
      }
      case 'plunge-probe': {
        setComparing(false)
        setPaused(false)
        setDrawer('sonda')
        launchProbe('plunge')
        break
      }
      case 'm87-radio': {
        const next = findPreset('m87')
        setComparing(false)
        setAnnotations(true)
        observe(next, presetCamera(next), { visionMode: 1 })
        setNotice({ text: 'M87* en filtro Radio EHT (1,3 mm)' })
        break
      }
      case 'thermal-map': {
        const next = findPreset('gargantua')
        setComparing(false)
        setAnnotations(false)
        observe(next, presetCamera(next), { visionMode: 2 })
        setNotice({ text: 'Mapa térmico cuantitativo de desplazamiento Doppler / redshift' })
        break
      }
      case 'compare-kerr': {
        setSplit(0.5)
        setComparing(true)
        break
      }
      case 'flamm-grid': {
        const next = findPreset('gargantua')
        setComparing(false)
        setAnnotations(true)
        observe(next, presetCamera(next))
        setGrid(true)
        setNotice({ text: 'Paraboloide de Flamm 3D activado alrededor del horizonte' })
        break
      }
    }
  }
  const reset = () => {
    camera.current = presetCamera(preset)
    engine.current?.focusCamera(camera.current)
    setSettings((s) => ({ ...s, inclination: preset.settings.inclination }))
    if (status !== 'activo') setMetrics((m) => ({ ...m, ...camera.current }))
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
        if (docsOpen) closeDocs()
        else if (shareNotice && !shareNotice.copied) setShareNotice(null)
        else if (cinema) setCinema(false)
        else if (tourStep !== null) closeTour()
        else if (selected) closeNote()
        else if (drawer) {
          setDrawer(null)
          previousFocus.current?.focus({ preventScroll: true })
        }
        return
      }
      if (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return
      if (docsOpen) {
        if (e.key.toLowerCase() === 'g') {
          e.preventDefault()
          closeDocs()
        }
        return
      }
      if (tourStep !== null && !cinema && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        goToChapter(tourStep + (e.key === 'ArrowLeft' ? -1 : 1))
        return
      }
      if (e.key === ' ' && target.closest('button, a')) return
      switch (e.key.toLowerCase()) {
        case 'g':
          e.preventDefault()
          openDocs()
          break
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
      className={[
        'observatory',
        cinema && 'cinema',
        drawer && 'with-drawer',
        drawer === 'sonda' && 'with-probe',
        drawer === 'fisica' && 'with-physical',
        tourStep !== null && !cinema && 'in-tour',
        annotations && !comparing && 'annotated',
        comparing && 'comparing',
      ]
        .filter(Boolean)
        .join(' ')}
      ref={app}
      aria-label="Observatorio relativista EVENT//HORIZON 3D"
    >
      <div className="scene-viewport">
        <div
          className="sky-still"
          style={{
            backgroundImage: 'url(' + import.meta.env.BASE_URL + 'escenarios/' + preset.id + '.webp)',
          }}
          aria-hidden="true"
        />
        <div className={'webgl-host ' + (status === 'estatico' ? 'unavailable' : '')} ref={host} />
        {annotations && !comparing && online && !cinema && (
          <AnnotationOverlay
            key={drawer === 'fisica' ? 'left' : 'right'}
            anchors={tourStep === 2 ? anchors.filter((a) => a.id === 'blue' || a.id === 'red') : anchors}
            drawerOpen={drawer !== null}
            stage={stage}
            selected={selected}
            select={(id) => {
              if (id === selected) closeNote()
              else setSelected(id)
            }}
          />
        )}
      </div>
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
            annotations={annotations && !comparing}
            grid={grid}
            orbit={orbit}
            flipAnnotations={() => {
              setSelected(null)
              if (comparing) {
                setComparing(false)
                setAnnotations(true)
                return
              }
              setAnnotations((v) => !v)
            }}
            flipGrid={() => setGrid((v) => !v)}
            flipOrbit={() => setOrbit((v) => !v)}
            cine={toggleCine}
            quality={quality}
            changeQuality={setQuality}
            fps={metrics.fps}
            paused={paused}
            online={online}
            tourOpen={tourStep !== null}
            tour={() => (tourStep === null ? goToChapter(0) : closeTour())}
            docsOpen={docsOpen}
            openDocs={() => (docsOpen ? closeDocs() : openDocs())}
            share={share}
            comparing={comparing}
            compare={toggleComparison}
            audioEnabled={audioEnabled}
            audio={toggleAudio}
            capture={capture}
          />
          {comparing && <CompareOverlay split={split} change={setSplit} />}
          <section ref={stage} className="stage" aria-label="Campo de observación">
            <div className="frame-corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="stage-ticks ticks-left" aria-hidden="true" />
            <div className="stage-ticks ticks-right" aria-hidden="true" />
            {comparing && drawer !== 'fisica' && (
              <div className="compare-filter">
                <VisionControl mode={settings.visionMode} change={(mode) => change('visionMode', mode)} />
              </div>
            )}
            {!comparing && drawer !== 'fisica' && !selected && (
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
                    <small>Giro</small>
                    {numberEs(settings.spin, 3)} <em>a*</em>
                  </span>
                </div>
                <div className="stage-filter">
                  <VisionControl mode={settings.visionMode} change={(mode) => change('visionMode', mode)} />
                  {settings.visionMode === 1 && <RadioReference />}
                </div>
              </div>
            )}
            {selected && annotations && online && (
              <ScienceCard
                id={selected}
                settings={settings}
                inclination={metrics.inclination}
                close={closeNote}
              />
            )}
            {!comparing && (!drawer || (drawer === 'fisica' && !selected)) && tourStep !== 5 ? (
              <TelemetryCard
                settings={settings}
                metrics={metrics}
                open={() => openDrawer('telemetria')}
                paused={paused}
                online={online}
                clock={clock}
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
            {drawer && drawer !== 'fisica' && (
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
                clock={clock}
                probe={{
                  orbit: probe,
                  frame: probeFrame,
                  launch: launchProbe,
                  clear: clearProbe,
                  sceneMass,
                  setSceneMass,
                  online,
                }}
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
                onClick={() => openDrawer(drawer === 'sonda' ? null : 'fotones')}
                aria-expanded={drawer === 'fotones' || drawer === 'sonda'}
              >
                <Waypoints size={16} />
                Laboratorio de fotones{rays.length > 0 && <b className="ray-count">{rays.length}</b>}
              </button>
            </div>
            {settings.visionMode === 2 ? (
              <div className="hud-legend">
                <ThermalLegend />
              </div>
            ) : (
              <div className="orbit-hint">
                <Mouse size={14} />
                <span>Arrastra para orbitar</span>
                <i />
                <span>Rueda para acercar</span>
              </div>
            )}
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
          {tourStep === null ? (
            <PresetShelf index={index} choose={choose} />
          ) : (
            <GuidedTour
              step={tourStep}
              go={goToChapter}
              close={closeTour}
              settings={settings}
              toggle={(key) => change(key, !settings[key])}
              clock={clock}
            />
          )}
          {shareNotice && (
            <div className="share-notice glass">
              {shareNotice.copied ? (
                <span role="status">
                  <Check size={16} /> Enlace de la vista copiado
                </span>
              ) : (
                <label>
                  Copia el enlace de esta vista
                  <input
                    aria-label="Enlace para copiar"
                    readOnly
                    value={shareNotice.url}
                    autoFocus
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </label>
              )}
              <button className="icon-button" aria-label="Cerrar aviso" onClick={() => setShareNotice(null)}>
                <X size={14} />
              </button>
            </div>
          )}
          {notice && (
            <div className="share-notice glass" role="status">
              {notice.text}
            </div>
          )}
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
              <button onClick={() => (docsOpen ? closeDocs() : openDocs())}>
                <kbd>G</kbd>Guía
              </button>
            </div>
            <div className="mobile-shortcuts">
              <button onClick={() => (docsOpen ? closeDocs() : openDocs())}>
                <BookOpen size={13} /> Guía
              </button>
              <button onClick={() => setPaused((v) => !v)}>
                {paused ? <Play size={13} /> : <Pause size={13} />} {paused ? 'Reanudar' : 'Pausar'}
              </button>
            </div>
          </footer>
        </>
      )}
      <DocsModal
        open={docsOpen}
        close={closeDocs}
        presetName={preset.name}
        settings={settings}
        probeRadius={probeFrame?.radius ?? clock.probe.radius}
        runDemo={runDocDemo}
      />
    </main>
  )
}
