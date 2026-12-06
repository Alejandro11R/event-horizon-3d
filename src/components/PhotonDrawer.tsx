import { Activity, Crosshair, Orbit, Send, Trash2, Waypoints } from 'lucide-react'
import type { PhysicalSettings } from '../data/presets'
import { numberEs } from '../data/numbers'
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
export type LabTab = 'fotones' | 'telemetria'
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
}: Props) {
  return (
    <section className="drawer glass lab-drawer" aria-label="Laboratorio de fotones y telemetría">
      <DrawerTitle title="Laboratorio" icon={<Orbit size={18} />} close={close} />
      <div className="lab-tabs" aria-label="Sección del laboratorio">
        <button aria-pressed={tab === 'fotones'} onClick={() => setTab('fotones')}>
          <Waypoints size={14} />
          Fotones
        </button>
        <button aria-pressed={tab === 'telemetria'} onClick={() => setTab('telemetria')}>
          <Activity size={14} />
          Telemetría
        </button>
      </div>
      <div className="drawer-scroll">
        {tab === 'telemetria' ? (
          <FullTelemetry settings={settings} metrics={metrics} clock={clock} />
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
