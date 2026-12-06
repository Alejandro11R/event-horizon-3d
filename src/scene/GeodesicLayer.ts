import * as THREE from 'three'
import type { PhotonOutcome, PhotonResult } from '../physics/relativity'
import { kerrHorizonRatio } from '../physics/relativity'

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
  group.traverse((object) => {
    if (object instanceof THREE.Sprite) object.material.dispose()
    else if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => material.dispose())
    }
  })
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
  update(time: number) {
    this.rays.forEach((ray) => {
      const phase = (((time - ray.born) * 3.4) / Math.max(ray.length, 0.01)) % 1
      ray.curve.getPointAt(Math.max(0, phase), ray.head.position)
      ray.head.scale.setScalar(0.42 + 0.035 * Math.sin(4 * (time - ray.born)))
    })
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
    release(this.root)
    this.glow.dispose()
  }
}
