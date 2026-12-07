// Unidades geométricas: G = c = 1, longitud en rₛ = 2M y parámetro afín con E = 1.
const G = 6.6743e-11
const C = 299792458
export { C as SPEED_OF_LIGHT }
const SOLAR_MASS = 1.98847e30
const HBAR = 1.054571817e-34
const BOLTZMANN = 1.380649e-23
const TAU = 2 * Math.PI

function positive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(name + ' debe ser positivo y finito')
  return value
}

function progradeSpin(spin: number) {
  if (!Number.isFinite(spin) || spin < 0 || spin > 1) throw new RangeError('El spin debe estar entre 0 y 1')
  return spin
}

export function schwarzschildRadiusKm(solarMasses: number) {
  return ((2 * G * SOLAR_MASS) / (C * C * 1000)) * positive(solarMasses, 'La masa')
}

export function kerrHorizonRatio(spin: number) {
  const a = progradeSpin(spin)
  return 0.5 * (1 + Math.sqrt((1 - a) * (1 + a)))
}

// Bardeen, Press y Teukolsky (1972), ecuación 2.21, convertida de M a rₛ.
export function progradeIscoRatio(spin: number) {
  const a = progradeSpin(spin)
  const z1 = 1 + Math.cbrt((1 - a) * (1 + a)) * (Math.cbrt(1 + a) + Math.cbrt(1 - a))
  const z2 = Math.sqrt(3 * a * a + z1 * z1)
  return 0.5 * (3 + z2 - Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2))))
}

export function photonSphereRatio(spin: number) {
  return 1 + Math.cos((2 / 3) * Math.acos(-progradeSpin(spin)))
}

// Rama ecuatorial prógrada: b/M = a* + (r_fotón/M)^(3/2).
export function criticalImpactParameter(spin = 0) {
  return 0.5 * (spin + (2 * photonSphereRatio(spin)) ** 1.5)
}

export function timeDilationFactor(rOverRs: number) {
  if (rOverRs === 0) return 0
  return Math.sqrt(Math.max(0, 1 - 1 / positive(rOverRs, 'El radio')))
}

export function gravitationalRedshift(rOverRs: number) {
  return 1 / timeDilationFactor(rOverRs) - 1
}

// Temperatura de referencia de Schwarzschild, en kelvin.
export function hawkingTemperatureK(solarMasses: number) {
  return (HBAR * C ** 3) / (8 * Math.PI * G * BOLTZMANN * SOLAR_MASS) / positive(solarMasses, 'La masa')
}

export type Vec3 = [number, number, number]
export type PhotonOutcome = 'captured' | 'photon-ring' | 'deflected'
export interface PhotonResult {
  points: Vec3[]
  outcome: PhotonOutcome
  minRadius: number
  deflectionDeg: number
  revolutions: number
}
export interface GeodesicOptions {
  impactParameter: number
  spin?: number
  lensing?: boolean
  /** Inclinación del plano de lanzamiento respecto al ecuador. */
  inclinationDeg?: number
  startRadius?: number
  escapeRadius?: number
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const advance = (a: Vec3, b: Vec3, h: number): Vec3 => [a[0] + h * b[0], a[1] + h * b[1], a[2] + h * b[2]]
const angle = (a: Vec3, b: Vec3) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b))

// Schwarzschild exacto en coordenadas orbitales cartesianas, más un término
// gravitomagnético de primer orden para visualizar el arrastre de Kerr.
// La función acceleration de blackHoleShader.ts utiliza idénticas unidades y signos.
function acceleration(p: Vec3, v: Vec3, spin: number, lensing: boolean): Vec3 {
  if (!lensing) return [0, 0, 0]
  const r2 = Math.max(dot(p, p), 1e-8)
  const invR3 = 1 / (r2 * Math.sqrt(r2))
  const l = cross(p, v)
  const radial = (-1.5 * dot(l, l) * invR3) / r2
  const field = advance([0, 1, 0], p, (-3 * p[1]) / r2)
  const drag = cross(v, field)
  return advance([p[0] * radial, p[1] * radial, p[2] * radial], drag, 0.5 * spin * invR3)
}

interface State {
  p: Vec3
  v: Vec3
}

function rk4({ p, v }: State, h: number, spin: number, lensing: boolean): State {
  const a1 = acceleration(p, v, spin, lensing)
  const v2 = advance(v, a1, h / 2)
  const a2 = acceleration(advance(p, v, h / 2), v2, spin, lensing)
  const v3 = advance(v, a2, h / 2)
  const a3 = acceleration(advance(p, v2, h / 2), v3, spin, lensing)
  const v4 = advance(v, a3, h)
  const a4 = acceleration(advance(p, v3, h), v4, spin, lensing)
  function combine(base: Vec3, k1: Vec3, k2: Vec3, k3: Vec3, k4: Vec3): Vec3 {
    const next: Vec3 = [0, 0, 0]
    for (let i = 0; i < 3; i++) next[i] = base[i] + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])
    return next
  }
  return { p: combine(p, v, v2, v3, v4), v: combine(v, a1, a2, a3, a4) }
}

export function integratePhotonGeodesic({
  impactParameter: b,
  spin = 0,
  lensing = true,
  inclinationDeg = 0,
  startRadius = 22,
  escapeRadius = Math.max(startRadius, 25),
}: GeodesicOptions): PhotonResult {
  progradeSpin(spin)
  const horizon = kerrHorizonRatio(spin)
  if (
    !Number.isFinite(b) ||
    b < 0 ||
    !Number.isFinite(inclinationDeg) ||
    !Number.isFinite(startRadius) ||
    startRadius <= Math.max(b, horizon) ||
    !Number.isFinite(escapeRadius) ||
    escapeRadius < startRadius
  ) {
    throw new RangeError('Geometría de lanzamiento no válida')
  }
  // En el límite estático se impone exactamente L/E=b incluso a distancia finita.
  const s = b / startRadius
  const c = Math.sqrt(1 - s * s)
  const tilt = (inclinationDeg * Math.PI) / 180
  const radial: Vec3 = [-c, s * Math.sin(tilt), s * Math.cos(tilt)]
  const tangent: Vec3 = [s, c * Math.sin(tilt), c * Math.cos(tilt)]
  const inward = -Math.sqrt(1 - s * s + (lensing ? (s * s) / startRadius : 0))
  let state: State = {
    p: advance([0, 0, 0], radial, startRadius),
    v: advance(advance([0, 0, 0], radial, inward), tangent, s),
  }
  const points: Vec3[] = [state.p]
  let minRadius = startRadius
  let swept = 0
  let turn = 0
  let outcome: PhotonOutcome = 'photon-ring'
  // Cerca de la órbita inestable, el tiempo de permanencia distingue el anillo.
  for (let i = 0; i < 12000; i++) {
    const r = Math.hypot(...state.p)
    const h = Math.min(r * 0.018, Math.max(0.35, startRadius / 60))
    const next = rk4(state, h, spin, lensing)
    let radius = Math.hypot(...next.p)
    if (radius <= horizon) {
      // Intersección del último segmento con la superficie del horizonte.
      const d = advance(next.p, state.p, -1)
      const pd = dot(state.p, d)
      const dd = Math.max(dot(d, d), 1e-14)
      const t = (-pd - Math.sqrt(Math.max(0, pd * pd - dd * (r * r - horizon * horizon)))) / dd
      next.p = advance(state.p, d, Math.min(1, Math.max(0, t)))
      radius = horizon
    }
    swept += angle(state.p, next.p)
    turn += angle(state.v, next.v)
    points.push(next.p)
    minRadius = Math.min(minRadius, radius)
    if (radius <= horizon) {
      outcome = 'captured'
      break
    }
    if (radius >= escapeRadius && dot(next.p, next.v) > 0) {
      outcome = 'deflected'
      break
    }
    if (swept > 2 * TAU && Math.abs(dot(next.p, next.v)) / radius < 0.015) break
    state = next
  }
  return { points, outcome, minRadius, deflectionDeg: (turn * 180) / Math.PI, revolutions: swept / TAU }
}
