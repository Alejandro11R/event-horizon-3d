import { schwarzschildRadiusKm, SPEED_OF_LIGHT, type Vec3 } from './relativity'

export const PROBE_PRESETS = {
  circular: 'Órbita estable',
  rosette: 'Precesión relativista (roseta)',
  plunge: 'Caída al horizonte',
} as const
export type ProbePreset = keyof typeof PROBE_PRESETS
export type ProbeOutcome = 'stable-orbit' | 'precession' | 'captured'
export const REFERENCE_MASS = 1000 // En masas solares.
const CAPTURE_RADIUS = 1.02
const TURN = 2 * Math.PI

export function tidalRegime(g: number) {
  if (g < 5) return 'Zona segura'
  if (g < 100) return 'Tensión extrema'
  return 'Espaguetificación'
}

interface ProbeOptions {
  preset: ProbePreset
  massSolar?: number
  inclinationDeg?: number
}
interface OrbitalState {
  radius: number
  radialVelocity: number
  phi: number
  t: number
}
export interface ProbeSample extends OrbitalState {
  tau: number
  position: Vec3
  speedC: number
  redshift: number
  tidalG: number
  clockRate: number
}
interface ProbeConstants {
  energy: number
  angularMomentum: number
  inclination: number
  secondsPerUnit: number
  tidalGAtRs: number
}
export interface ProbeResult extends ProbeConstants {
  preset: ProbePreset
  massSolar: number
  samples: ProbeSample[]
  outcome: ProbeOutcome
  minRadius: number
  maxRadius: number
}
export interface ProbeFrame extends ProbeSample {
  frozen: boolean
}

function launchConditions(preset: ProbePreset) {
  switch (preset) {
    case 'circular': {
      const radius = 8
      return { radius, momentum: radius / Math.sqrt(2 * radius - 3), radialVelocity: 0, turns: 1 }
    }
    case 'rosette': {
      // Esta resonancia da ocho vueltas en cinco períodos radiales. Los ápsides
      // fijan L por igualdad de V_eff, sin imponer la forma de la trayectoria.
      const p = 4.98948504741471,
        eccentricity = 0.46
      const apo = p / (1 - eccentricity),
        peri = p / (1 + eccentricity)
      const fa = 1 - 1 / apo,
        fp = 1 - 1 / peri
      const momentum = Math.sqrt((fa - fp) / (fp / peri ** 2 - fa / apo ** 2))
      return { radius: apo, momentum, radialVelocity: 0, turns: 8 }
    }
    case 'plunge':
      return { radius: 8, momentum: 0.75, radialVelocity: -0.25, turns: 1 }
  }
}

function derivative(s: OrbitalState, orbit: ProbeConstants): OrbitalState {
  const invR = 1 / s.radius,
    l = orbit.angularMomentum
  // d²r/dτ² = −½ dV_eff/dr. Esta ecuación atraviesa los puntos de retorno.
  return {
    radius: s.radialVelocity,
    radialVelocity: invR ** 2 * (-0.5 + l ** 2 * invR * (1 - 1.5 * invR)),
    phi: l * invR ** 2,
    t: orbit.energy / (1 - invR),
  }
}

function advance(s: OrbitalState, d: OrbitalState, h: number): OrbitalState {
  return {
    radius: s.radius + h * d.radius,
    radialVelocity: s.radialVelocity + h * d.radialVelocity,
    phi: s.phi + h * d.phi,
    t: s.t + h * d.t,
  }
}

function rk4(s: OrbitalState, h: number, orbit: ProbeConstants): OrbitalState {
  const a = derivative(s, orbit)
  const b = derivative(advance(s, a, h / 2), orbit)
  const c = derivative(advance(s, b, h / 2), orbit)
  const d = derivative(advance(s, c, h), orbit)
  const combine = (key: keyof OrbitalState) => s[key] + (h / 6) * (a[key] + 2 * b[key] + 2 * c[key] + d[key])
  return {
    radius: combine('radius'),
    radialVelocity: combine('radialVelocity'),
    phi: combine('phi'),
    t: combine('t'),
  }
}

function sample(s: OrbitalState, tau: number, orbit: ProbeConstants): ProbeSample {
  const f = 1 - 1 / s.radius
  const transverse = s.radius * Math.sin(s.phi)
  return {
    ...s,
    tau,
    position: [
      -s.radius * Math.cos(s.phi),
      transverse * Math.sin(orbit.inclination),
      transverse * Math.cos(orbit.inclination),
    ],
    // Velocidad respecto a un observador estático local, con γ = E/√f.
    speedC: Math.sqrt(Math.max(0, 1 - f / orbit.energy ** 2)),
    redshift: 1 / Math.sqrt(Math.max(f, 1e-4)) - 1,
    tidalG: orbit.tidalGAtRs / s.radius ** 3,
    clockRate: f / orbit.energy,
  }
}

export function integrateMassiveProbe({
  preset,
  massSolar = REFERENCE_MASS,
  inclinationDeg = 32,
}: ProbeOptions): ProbeResult {
  if (!Number.isFinite(inclinationDeg)) throw new RangeError('La inclinación debe ser finita')
  const secondsPerUnit = (schwarzschildRadiusKm(massSolar) * 1000) / SPEED_OF_LIGHT
  // (2GM/r³) · 1,8 m en g terrestres. En rₛ, 2GM = c²rₛ.
  const tidalGAtRs = 1.8 / (9.80665 * secondsPerUnit ** 2)
  if (!Number.isFinite(tidalGAtRs) || tidalGAtRs === 0)
    throw new RangeError('La masa excede la escala numérica')
  const { radius, momentum, radialVelocity, turns } = launchConditions(preset)
  const phi0 = 0.58
  let state = { radius, radialVelocity, phi: phi0, t: 0 },
    tau = 0
  const orbit = {
    energy: Math.sqrt(radialVelocity ** 2 + (1 - 1 / radius) * (1 + (momentum / radius) ** 2)),
    angularMomentum: momentum,
    inclination: ((inclinationDeg % 360) * Math.PI) / 180,
    secondsPerUnit,
    tidalGAtRs,
  }
  const samples = [sample(state, tau, orbit)]
  let minRadius = radius,
    maxRadius = radius
  const finished = (s: OrbitalState) => s.radius <= CAPTURE_RADIUS || s.phi >= phi0 + turns * TURN
  while (!finished(state)) {
    // Reducir el paso también resuelve el rápido crecimiento de dt/dτ al caer.
    let h = Math.min(0.24, (0.04 * (state.radius - 1)) / Math.max(0.25, Math.abs(state.radialVelocity)))
    let next = rk4(state, h, orbit)
    if (finished(next)) {
      let lo = 0,
        hi = h
      for (let i = 0; i < 34; i++) {
        const mid = (lo + hi) / 2
        if (finished(rk4(state, mid, orbit))) hi = mid
        else lo = mid
      }
      h = hi
      next = rk4(state, h, orbit)
    }
    tau += h
    state = next
    samples.push(sample(state, tau, orbit))
    minRadius = Math.min(minRadius, state.radius)
    maxRadius = Math.max(maxRadius, state.radius)
  }
  const outcome =
    minRadius <= CAPTURE_RADIUS ? 'captured' : maxRadius - minRadius > 0.01 ? 'precession' : 'stable-orbit'
  return { ...orbit, preset, massSolar, samples, outcome, minRadius, maxRadius }
}

// El observador reproduce la trayectoria en t. Los dos relojes siguen contando
// al repetir una órbita cerrada. La última señal de una caída se conserva.
export function probeFrameAt(probe: ProbeResult, coordinateTime: number): ProbeFrame {
  if (!Number.isFinite(coordinateTime)) throw new RangeError('El tiempo debe ser finito')
  const { samples } = probe
  const last = samples[samples.length - 1]
  const time = Math.max(0, coordinateTime)
  if (probe.outcome === 'captured' && time >= last.t) return { ...last, frozen: true }
  const cycles = probe.outcome === 'captured' ? 0 : Math.floor(time / last.t)
  const t = time % last.t
  let lo = 0,
    hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1
    if (samples[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = samples[lo],
    b = samples[hi],
    fraction = (t - a.t) / (b.t - a.t)
  const lerp = (k: keyof OrbitalState | 'tau') => a[k] + fraction * (b[k] - a[k])
  const phi = lerp('phi') + cycles * (last.phi - samples[0].phi)
  return {
    ...sample(
      { radius: lerp('radius'), radialVelocity: lerp('radialVelocity'), phi, t: time },
      lerp('tau') + cycles * last.tau,
      probe,
    ),
    frozen: false,
  }
}
