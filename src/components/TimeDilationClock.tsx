import { useEffect, useState } from 'react'
import { Clock3, Earth, Navigation, Rocket } from 'lucide-react'
import { numberEs } from '../data/numbers'
import {
  formatDilationMultiplier,
  PROBE_MAX,
  PROBE_MIN,
  readClocks,
  type ProbeReading,
} from '../data/timeDilation'
import { RangeField } from './InstrumentControls'

export function useProbeClock() {
  const [probe, setProbe] = useState<ProbeReading>(() => ({
    radius: 10,
    since: performance.now(),
    ship: 0,
    earth: 0,
  }))
  function setRadius(radius: number) {
    const now = performance.now()
    setProbe((previous) => ({
      ...readClocks(previous, now),
      radius: Math.max(PROBE_MIN, Math.min(PROBE_MAX, radius)),
      since: now,
    }))
  }
  return { probe, setRadius }
}
export type ProbeClock = ReturnType<typeof useProbeClock>

function timecode(elapsed: number) {
  const seconds = Math.floor(elapsed)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

export function TimeDilationClock({ probe, setRadius }: ProbeClock) {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(performance.now()), 150)
    return () => window.clearInterval(timer)
  }, [])
  const times = readClocks(probe, now)
  return (
    <section className="museum-instrument time-instrument" aria-label="Relojes de dilatación temporal">
      <h3>
        <Clock3 size={16} /> Nave vs Tierra
      </h3>
      <div className="clock-pair">
        <div>
          <span>
            <Rocket size={13} /> Nave · τ
          </span>
          <time role="timer" aria-label="Reloj en la nave">
            {timecode(times.ship)}
          </time>
        </div>
        <div>
          <span>
            <Earth size={13} /> Tierra · t
          </span>
          <time role="timer" aria-label="Reloj en la Tierra">
            {timecode(times.earth)}
          </time>
        </div>
      </div>
      <strong className="clock-comparison">{formatDilationMultiplier(probe.radius)}</strong>
      <RangeField
        label="Distancia de la sonda"
        value={probe.radius}
        min={PROBE_MIN}
        max={PROBE_MAX}
        step={0.01}
        readout={numberEs(probe.radius) + ' rₛ'}
        change={setRadius}
      />
      <button className="probe-edge" onClick={() => setRadius(PROBE_MIN)}>
        <Navigation size={13} /> Acercar al borde del horizonte
      </button>
      <p className="instrument-note">
        Modelo de Schwarzschild con la nave suspendida y la Tierra lejana. Un segundo real cuenta como un
        segundo a bordo.
      </p>
    </section>
  )
}
