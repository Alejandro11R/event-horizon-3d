import {
  Activity,
  ArrowDownRight,
  CircleDot,
  Crosshair,
  Orbit,
  Rocket,
  Send,
  Trash2,
  Waypoints,
} from 'lucide-react'
import type { PhysicalSettings } from '../data/presets'
import { numberEs, scientific } from '../data/numbers'
import {
  PROBE_PRESETS,
  REFERENCE_MASS,
  tidalRegime,
  type ProbeFrame,
  type ProbePreset,
  type ProbeResult,
} from '../physics/probe'
import { criticalImpactParameter, type PhotonResult } from '../physics/relativity'
import type { LiveMetrics } from '../scene/BlackHoleEngine'
import { DrawerTitle, RangeField } from './InstrumentControls'
import { FullTelemetry } from './Telemetry'
import type { ProbeClock } from './TimeDilationClock'

export interface RayEntry {
  id: number
  b: number
  result: PhotonResult
}
export const outcomes = { captured: 'Capturado', 'photon-ring': 'Órbita crítica', deflected: 'Desviado' }
const tabs = [
  { id: 'fotones', label: 'Fotones', icon: Waypoints },
  { id: 'sonda', label: 'Sonda espacial', icon: Rocket },
  { id: 'telemetria', label: 'Telemetría', icon: Activity },
] as const
export type LabTab = (typeof tabs)[number]['id']
interface ProbeControls {
  orbit: ProbeResult | null
  frame: ProbeFrame | null
  launch: (preset: ProbePreset) => void
  clear: () => void
  sceneMass: boolean
  setSceneMass: (active: boolean) => void
  online: boolean
}
const probeIcons = { circular: CircleDot, rosette: Orbit, plunge: ArrowDownRight }
const flightLabels = { circular: 'Estable', rosette: 'Roseta', plunge: 'Caída' }
function ProbePanel({ probe, mass }: { probe: ProbeControls; mass: number }) {
  const { orbit, frame } = probe
  const regime = frame && tidalRegime(frame.tidalG)
  const state = frame?.frozen
    ? 'Congelada en horizonte'
    : orbit?.outcome === 'captured'
      ? 'En caída'
      : orbit?.outcome === 'precession'
        ? 'Precesión'
        : 'En órbita'
  const reading = (value: number) =>
    value > 0 && (value < 0.005 || value >= 1e5) ? scientific(value) : numberEs(value)
  return (
    <div className={'probe-panel' + (orbit ? ' in-flight' : '')}>
      <p className="probe-model">Schwarzschild · cápsula de 1,8 m</p>
      <label className="probe-mass">
        Masa central
        <select
          value={probe.sceneMass ? 'escenario' : 'referencia'}
          onChange={(e) => probe.setSceneMass(e.target.value === 'escenario')}
        >
          <option value="referencia">Referencia · {numberEs(REFERENCE_MASS, 0)} M☉</option>
          <option value="escenario">Escenario · {scientific(mass)} M☉</option>
        </select>
      </label>
      <div className="probe-launches" role="group" aria-label="Lanzar una sonda">
        {(Object.keys(PROBE_PRESETS) as ProbePreset[]).map((id) => {
          const Icon = probeIcons[id]
          return (
            <button
              key={id}
              disabled={!probe.online}
              aria-pressed={orbit?.preset === id}
              aria-label={PROBE_PRESETS[id]}
              title={'Lanzar sonda · ' + PROBE_PRESETS[id]}
              onClick={() => probe.launch(id)}
            >
              <Icon size={15} aria-hidden="true" />
              {orbit ? flightLabels[id] : PROBE_PRESETS[id]}
              {!orbit && <Send size={12} aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      {orbit && frame ? (
        <>
          <div className="log-title">
            <h3>Telemetría de vuelo</h3>
            <button onClick={probe.clear}>
              <Trash2 size={12} />
              Limpiar sonda
            </button>
          </div>
          <dl className="probe-readings">
            <div className="full-reading">
              <dt>Estado</dt>
              <dd>{state}</dd>
            </div>
            <div>
              <dt>Radio</dt>
              <dd>{numberEs(frame.radius)} rₛ</dd>
            </div>
            <div>
              <dt>Velocidad local · v/c</dt>
              <dd>{numberEs(frame.speedC, 3)}</dd>
            </div>
            <div className="full-reading">
              <dt>Fuerza de marea</dt>
              <dd className="tidal-reading">
                {reading(frame.tidalG)} g <span className="probe-regime" data-regime={regime}>{regime}</span>
              </dd>
            </div>
            <div className="full-reading">
              <dt>Desplazamiento al rojo · z</dt>
              <dd>{numberEs(frame.redshift, 3)}</dd>
            </div>
            <div>
              <dt>Tiempo propio · τ</dt>
              <dd>{reading(frame.tau * orbit.secondsPerUnit)} s</dd>
            </div>
            <div>
              <dt>Tiempo lejano · t</dt>
              <dd>{reading(frame.t * orbit.secondsPerUnit)} s</dd>
            </div>
          </dl>
          <p className="probe-note">
            {frame.frozen
              ? 'Última señal a 1,02 rₛ. Al aproximarse al horizonte, z tiende a infinito.'
              : orbit.outcome === 'precession'
                ? 'El punto de máximo acercamiento cambia de dirección con cada paso por el periastro.'
                : 'La marea mide la diferencia de aceleración entre los extremos de la cápsula.'}
          </p>
        </>
      ) : (
        <p className="probe-note">
          {probe.online
            ? 'Elige una trayectoria para lanzar la cápsula y recibir su telemetría.'
            : 'La sonda necesita la vista 3D activa.'}
        </p>
      )}
    </div>
  )
}
interface Props {
  tab: LabTab
  setTab: (tab: LabTab) => void
  close: () => void
  impact: number
  setImpact: (b: number) => void
  fire: (burst: boolean) => void
  clear: () => void
  rays: RayEntry[]
  settings: PhysicalSettings
  metrics: LiveMetrics
  clock: ProbeClock
  probe: ProbeControls
}
export function PhotonDrawer({
  tab,
  setTab,
  close,
  impact,
  setImpact,
  fire,
  clear,
  rays,
  settings,
  metrics,
  clock,
  probe,
}: Props) {
  return (
    <section className="drawer glass lab-drawer" aria-label="Laboratorio de fotones, sondas y telemetría">
      <DrawerTitle title="Laboratorio" icon={<Orbit size={18} />} close={close} />
      <div className="lab-tabs" role="tablist" aria-label="Sección del laboratorio">
        {tabs.map(({ id, label, icon: Icon }, index) => (
          <button
            key={id}
            id={'tab-' + id}
            role="tab"
            aria-selected={tab === id}
            aria-controls="lab-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              const indices: Record<string, number> = {
                ArrowLeft: (index + tabs.length - 1) % tabs.length,
                ArrowRight: (index + 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
              }
              if (!(e.key in indices)) return
              e.preventDefault()
              const next = tabs[indices[e.key]].id
              setTab(next)
              document.getElementById('tab-' + next)?.focus()
            }}
          >
            <Icon size={13} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div className="drawer-scroll" id="lab-panel" role="tabpanel" aria-labelledby={'tab-' + tab}>
        {tab === 'telemetria' ? (
          <FullTelemetry settings={settings} metrics={metrics} clock={clock} />
        ) : tab === 'sonda' ? (
          <ProbePanel probe={probe} mass={settings.mass} />
        ) : (
          <>
            <RangeField
              label="Parámetro de impacto (b / rₛ)"
              min={0.5}
              max={6}
              step={0.001}
              value={impact}
              readout={numberEs(impact, 3)}
              marker={criticalImpactParameter()}
              change={setImpact}
            />
            <div className="critical-hint">
              <i />b crítico de Schwarzschild = 2,598 rₛ
            </div>
            <div className="fire-actions">
              <button className="primary-button" onClick={() => fire(false)}>
                <Send size={15} />
                Disparar fotón
              </button>
              <button className="secondary-button" onClick={() => fire(true)}>
                <Waypoints size={16} />
                Ráfaga lente (7 rayos)<kbd>F</kbd>
              </button>
            </div>
            <div className="log-title">
              <h3>
                Registro de rayos <span>{rays.length}</span>
              </h3>
              <button disabled={!rays.length} onClick={clear}>
                <Trash2 size={12} />
                Limpiar
              </button>
            </div>
            {rays.length === 0 ? (
              <div className="empty-log">
                <Crosshair size={24} />
                <p>Sin trayectorias registradas</p>
                <small>Dispara un fotón para medir su recorrido.</small>
              </div>
            ) : (
              <ol className="ray-log">
                {rays.map(({ id, b, result: r }) => (
                  <li key={id}>
                    <div>
                      <span className={'outcome ' + r.outcome}>
                        <i />
                        {outcomes[r.outcome]}
                      </span>
                      <small>#{String(id).padStart(2, '0')}</small>
                    </div>
                    <div className="ray-values">
                      <span>
                        b <b>{numberEs(b, 3)}</b>
                      </span>
                      <span>
                        rₘᵢₙ <b>{numberEs(r.minRadius, 2)}</b>
                      </span>
                      <span>
                        δ <b>{numberEs(r.deflectionDeg, 1)}°</b>
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  )
}
