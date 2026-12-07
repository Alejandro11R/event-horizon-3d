import * as THREE from 'three'
import type { PhotonOutcome, PhotonResult } from '../physics/relativity'
import { kerrHorizonRatio } from '../physics/relativity'
import { probeFrameAt, type ProbeResult } from '../physics/probe'

export const RAY_COLORS: Record<PhotonOutcome, number> = {
  captured: 0xff4768,
  'photon-ring': 0xffcf72,
  deflected: 0x4af0b9,
}
interface DrawnRay {
  curve: THREE.CatmullRomCurve3
  head: THREE.Sprite
  group: THREE.Group
  length: number
  born: number
}
interface DrawnProbe {
  orbit: ProbeResult
  group: THREE.Group
  capsule: THREE.Group
  hull: THREE.MeshStandardMaterial
  trim: THREE.MeshBasicMaterial
  glow: THREE.Sprite
  born: number
}
const cyan = new THREE.Color(0x38bdf8),
  amber = new THREE.Color(0xf59e0b),
  crimson = new THREE.Color(0xaa1236)
const axis = new THREE.Vector3(0, 1, 0)
const white = new THREE.Color(0xffffff)
function probeColor(color: THREE.Color, redshift: number) {
  return color
    .copy(cyan)
    .lerp(amber, THREE.MathUtils.smoothstep(redshift, 0.08, 0.65))
    .lerp(crimson, THREE.MathUtils.smoothstep(redshift, 0.65, 3.5))
}
function glowTexture() {
  const size = 64,
    data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2
      const i = (y * size + x) * 4
      data[i] = data[i + 1] = data[i + 2] = 255
      data[i + 3] = Math.round(255 * Math.max(0, Math.exp(-d * d * 7) - 0.001))
    }
  const map = new THREE.DataTexture(data, size, size)
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}
function release(group: THREE.Object3D) {
  const materials = new Set<THREE.Material>()
  group.traverse((object) => {
    if (object instanceof THREE.Sprite) materials.add(object.material)
    else if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose()
      if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material))
      else materials.add(object.material)
    }
  })
  materials.forEach((material) => material.dispose())
  group.removeFromParent()
}

export class GeodesicLayer {
  readonly root = new THREE.Group()
  private readonly horizon = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 40),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true }),
  )
  private readonly glow = glowTexture()
  private readonly rays = new Map<number, DrawnRay>()
  private probe: DrawnProbe | null = null
  private readonly radial = new THREE.Vector3()
  private grid = new THREE.Group()
  private lastGrid = ''
  constructor() {
    this.horizon.renderOrder = -10
    this.root.add(this.horizon, this.grid)
  }
  configure(spin: number, mass: number, visible: boolean) {
    const horizon = kerrHorizonRatio(spin)
    this.horizon.scale.setScalar(horizon)
    this.grid.visible = visible
    const key = spin + '/' + mass
    if (!visible || key === this.lastGrid) return
    this.lastGrid = key
    release(this.grid)
    this.grid = new THREE.Group()
    this.root.add(this.grid)
    const outer = 15,
      rings = 35,
      spokes = 80
    const depth = 0.75 + 0.075 * Math.log10(mass)
    const vertex = (r: number, phi: number) => [
      r * Math.cos(phi),
      -1.35 + depth * (Math.sqrt(Math.max(0, r - horizon)) - Math.sqrt(outer - horizon)),
      r * Math.sin(phi),
    ]
    const major: number[] = [],
      minor: number[] = []
    for (let j = 0; j <= rings; j++) {
      const r = horizon + (outer - horizon) * (j / rings) ** 1.4
      const coords = j % 5 === 0 ? major : minor
      for (let i = 0; i < 144; i++)
        coords.push(...vertex(r, (i * Math.PI) / 72), ...vertex(r, ((i + 1) * Math.PI) / 72))
    }
    for (let k = 0; k < spokes; k++) {
      const phi = (k / spokes) * 2 * Math.PI,
        coords = k % 4 === 0 ? major : minor
      for (let j = 0; j < rings; j++) {
        const r0 = horizon + (outer - horizon) * (j / rings) ** 1.4
        const r1 = horizon + (outer - horizon) * ((j + 1) / rings) ** 1.4
        coords.push(...vertex(r0, phi), ...vertex(r1, phi))
      }
    }
    for (const [positions, opacity] of [
      [major, 0.39],
      [minor, 0.15],
    ] as const) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      this.grid.add(
        new THREE.LineSegments(
          geometry,
          new THREE.LineBasicMaterial({
            color: 0x74adbd,
            transparent: true,
            opacity,
            depthWrite: false,
          }),
        ),
      )
    }
  }
  add(id: number, result: PhotonResult, time: number) {
    const color = new THREE.Color(RAY_COLORS[result.outcome])
    const curve = new THREE.CatmullRomCurve3(result.points.map((p) => new THREE.Vector3(...p)))
    curve.arcLengthDivisions = Math.max(300, result.points.length)
    const group = new THREE.Group()
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.points),
      new THREE.LineBasicMaterial({
        color: color.clone().multiplyScalar(1.7),
        transparent: true,
        opacity: 0.93,
        depthWrite: false,
      }),
    )
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.min(440, result.points.length), 0.029, 5, false),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    const head = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glow,
        color: color.clone().multiplyScalar(3),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    head.scale.setScalar(0.43)
    head.position.copy(curve.points[0])
    group.add(line, tube, head)
    this.root.add(group)
    this.rays.set(id, { curve, head, group, length: curve.getLength(), born: time })
  }
  setProbe(orbit: ProbeResult | null, time: number, keepTime = false) {
    // Cambiar solo la masa modifica las escalas físicas, pero no la curva en rₛ.
    if (orbit && keepTime && this.probe?.orbit.preset === orbit.preset) {
      this.probe.orbit = orbit
      return this.updateProbe(time)
    }
    if (this.probe) release(this.probe.group)
    this.probe = null
    if (!orbit) return null
    const group = new THREE.Group()
    const points = orbit.samples.map((s) => new THREE.Vector3(...s.position))
    const positions = new THREE.BufferGeometry().setFromPoints(points)
    const color = new THREE.Color()
    const colors = orbit.samples.flatMap((s) => probeColor(color, s.redshift).multiplyScalar(1.8).toArray())
    positions.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const line = new THREE.Line(
      positions,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    )
    const curve = new THREE.CatmullRomCurve3(points)
    curve.arcLengthDivisions = points.length
    const halo = new THREE.Mesh(
      new THREE.TubeGeometry(
        curve,
        Math.min(points.length, orbit.outcome === 'precession' ? 720 : 220),
        0.038,
        5,
        false,
      ),
      new THREE.MeshBasicMaterial({
        color: cyan,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    const capsule = new THREE.Group()
    const hull = new THREE.MeshStandardMaterial({
      color: 0xb9d6df,
      metalness: 0.38,
      roughness: 0.45,
      flatShading: true,
      emissive: cyan,
      emissiveIntensity: 0.65,
      transparent: true,
    })
    const trim = new THREE.MeshBasicMaterial({ color: cyan, transparent: true })
    capsule.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.29, 5, 12), hull))
    for (const y of [-0.15, 0.12]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.143, 0.025, 5, 16), trim)
      ring.rotation.x = Math.PI / 2
      ring.position.y = y
      capsule.add(ring)
    }
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.07, 0.18), hull)
      fin.position.set(side * 0.18, -0.14, 0)
      fin.rotation.z = side * 0.3
      capsule.add(fin)
    }
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glow,
        color: cyan,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    glow.scale.setScalar(0.85)
    const light = new THREE.DirectionalLight(0xedf7ff, 2)
    light.position.set(-3, 6, 4)
    group.add(line, halo, capsule, glow, light)
    this.root.add(group)
    this.probe = { orbit, group, capsule, hull, trim, glow, born: time }
    return this.updateProbe(time)
  }
  private updateProbe(time: number) {
    if (!this.probe) return null
    const { orbit, capsule, hull, trim, glow, born } = this.probe
    const rate = orbit.outcome === 'captured' ? 2.8 : 16
    const t = (time - born) * rate
    const frame = probeFrameAt(orbit, t)
    capsule.position.fromArray(frame.position)
    capsule.quaternion.setFromUnitVectors(axis, this.radial.copy(capsule.position).normalize())
    const stretch = 1 + Math.min(3.8, Math.log1p(frame.tidalG / 5) * 0.7)
    const waist = 1 / Math.sqrt(stretch)
    capsule.scale.set(waist, stretch, waist)
    probeColor(hull.emissive, frame.redshift)
    hull.color.copy(hull.emissive).lerp(white, 0.16)
    trim.color.copy(hull.emissive).multiplyScalar(2.4)
    const sinceLastSignal = Math.max(0, t - frame.t) / rate
    const opacity = Math.exp(-sinceLastSignal / 1.5) / (1 + frame.redshift * 0.42)
    hull.opacity = trim.opacity = opacity
    glow.position.copy(capsule.position)
    glow.material.color.copy(trim.color)
    glow.material.opacity = opacity * 0.58
    capsule.visible = glow.visible = opacity > 0.005
    return frame
  }
  update(time: number) {
    this.rays.forEach((ray) => {
      const phase = (((time - ray.born) * 3.4) / Math.max(ray.length, 0.01)) % 1
      ray.curve.getPointAt(Math.max(0, phase), ray.head.position)
      ray.head.scale.setScalar(0.42 + 0.035 * Math.sin(4 * (time - ray.born)))
    })
    return this.updateProbe(time)
  }
  clear() {
    this.rays.forEach((ray) => release(ray.group))
    this.rays.clear()
  }
  remove(id: number) {
    const ray = this.rays.get(id)
    if (ray) {
      release(ray.group)
      this.rays.delete(id)
    }
  }
  dispose() {
    this.clear()
    this.setProbe(null, 0)
    release(this.root)
    this.glow.dispose()
  }
}
