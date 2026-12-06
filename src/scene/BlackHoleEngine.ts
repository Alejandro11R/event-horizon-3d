import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { QUALITY, type PhysicalSettings, type Preset, type Quality } from '../data/presets'
import {
  kerrHorizonRatio,
  photonSphereRatio,
  progradeIscoRatio,
  type PhotonResult,
} from '../physics/relativity'
import {
  displayFragment,
  displayVertex,
  plasmaAtlasFragment,
  transferFragment,
  transferVertex,
} from './blackHoleShader'
import { GeodesicLayer } from './GeodesicLayer'

export interface LiveMetrics {
  fps: number
  distance: number
  inclination: number
  azimuth: number
}
export interface Anchor {
  x: number
  y: number
  visible: boolean
  label: string
  side: -1 | 1
  color: string
}
interface Callbacks {
  metrics: (metrics: LiveMetrics) => void
  annotations: (anchors: Anchor[]) => void
  lost: () => void
}
function noiseLattice() {
  const size = 64,
    data = new Uint8Array(size ** 3)
  let seed = 73619
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const texture = new THREE.Data3DTexture(data, size, size, size)
  texture.format = THREE.RedFormat
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.wrapR = texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}
export class BlackHoleEngine {
  readonly renderer: THREE.WebGLRenderer
  readonly camera = new THREE.PerspectiveCamera(44, 1, 0.1, 300)
  readonly controls: OrbitControls
  private readonly world = new THREE.Scene()
  private readonly transferScene = new THREE.Scene()
  private readonly transferTarget: THREE.WebGLRenderTarget
  private readonly plasmaAtlas = new THREE.WebGLRenderTarget(1024, 1024, {
    type: THREE.HalfFloatType,
    format: THREE.RedFormat,
    wrapS: THREE.RepeatWrapping,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  })
  private readonly transfer: THREE.RawShaderMaterial
  private readonly surface: THREE.ShaderMaterial
  private readonly triangle = new THREE.BufferGeometry()
  private readonly lattice = noiseLattice()
  private readonly composer: EffectComposer
  private readonly renderPass: RenderPass
  private readonly bloom: UnrealBloomPass
  private readonly output = new OutputPass()
  private readonly geodesics = new GeodesicLayer()
  private readonly observer: ResizeObserver
  private readonly viewProjection = new THREE.Matrix4()
  private preset: Preset
  private settings: PhysicalSettings
  private quality: Quality
  private width = 1
  private height = 1
  private transferDirty = true
  private dirty = true
  private drawAnnotations = false
  private grid = false
  private cinema = false
  private paused = false
  private orbit = false
  private frame = 0
  private disposed = false
  private contextLost = false
  private previous = 0
  private sampleStart = 0
  private frames = 0
  private elapsed = 0
  private plasmaTime = 1.5

  constructor(
    private host: HTMLElement,
    preset: Preset,
    quality: Quality,
    private callbacks: Callbacks,
  ) {
    this.preset = preset
    this.settings = { ...preset.settings }
    this.quality = quality
    const canvas = document.createElement('canvas')
    canvas.setAttribute(
      'aria-label',
      'Vista tridimensional del agujero negro. Arrastra para orbitar y usa la rueda para acercar.',
    )
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    })
    if (!context || !context.getExtension('EXT_color_buffer_float'))
      throw new Error('Se requiere WebGL 2 con color flotante')
    this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: false })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor(0x05070b)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.1
    this.controls.rotateSpeed = 0.52
    this.controls.zoomSpeed = 0.8
    this.controls.autoRotateSpeed = 0.35
    this.controls.minDistance = 7.5
    this.controls.maxDistance = 72
    this.controls.minPolarAngle = 0.035
    this.controls.maxPolarAngle = Math.PI - 0.035
    this.controls.addEventListener('change', this.invalidateView)
    this.transferTarget = new THREE.WebGLRenderTarget(1, 1, {
      count: 4,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    })
    // La emisión polar y el índice de encuentros comparten un canal de precisión completa.
    this.transferTarget.textures[3].type = THREE.FloatType
    const common = {
      uInvProjection: { value: this.camera.projectionMatrixInverse },
      uCameraWorld: { value: this.camera.matrixWorld },
      uCameraPos: { value: this.camera.position },
      uHorizon: { value: 1 },
      uIsco: { value: 3 },
      uOuter: { value: preset.outerRadius },
    }
    this.transfer = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: transferVertex,
      fragmentShader: transferFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...common,
        uLattice: { value: this.lattice },
        uSpin: { value: 0 },
        uLensing: { value: 1 },
        uJets: { value: 0 },
        uSteps: { value: QUALITY[quality].steps },
      },
    })
    this.surface = new THREE.ShaderMaterial({
      vertexShader: displayVertex,
      fragmentShader: displayFragment,
      depthTest: true,
      depthWrite: true,
      uniforms: {
        ...common,
        uViewProjection: { value: this.viewProjection },
        uPrimary: { value: this.transferTarget.textures[0] },
        uSecondary: { value: this.transferTarget.textures[1] },
        uTertiary: { value: this.transferTarget.textures[2] },
        uSky: { value: this.transferTarget.textures[3] },
        uPlasma: { value: this.plasmaAtlas.texture },
        uLattice: { value: this.lattice },
        uTime: { value: this.plasmaTime },
        uDensity: { value: 1 },
        uTemperature: { value: 6500 },
        uDoppler: { value: 1 },
      },
    })
    this.triangle.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    )
    const atlasMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: transferVertex,
      fragmentShader: plasmaAtlasFragment,
      uniforms: { uLattice: { value: this.lattice } },
      depthTest: false,
      depthWrite: false,
    })
    const atlasMesh = new THREE.Mesh(this.triangle, atlasMaterial)
    atlasMesh.frustumCulled = false
    this.transferScene.add(atlasMesh)
    this.renderer.setRenderTarget(this.plasmaAtlas)
    this.renderer.render(this.transferScene, this.camera)
    this.renderer.setRenderTarget(null)
    this.transferScene.remove(atlasMesh)
    atlasMaterial.dispose()
    const map = new THREE.Mesh(this.triangle, this.transfer)
    const background = new THREE.Mesh(this.triangle, this.surface)
    map.frustumCulled = background.frustumCulled = false
    background.renderOrder = -100
    this.transferScene.add(map)
    this.world.add(background, this.geodesics.root)
    this.composer = new EffectComposer(this.renderer)
    this.renderPass = new RenderPass(this.world, this.camera)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 1.0)
    this.composer.addPass(this.renderPass)
    this.composer.addPass(this.bloom)
    this.composer.addPass(this.output)
    host.append(canvas)
    canvas.addEventListener('webglcontextlost', this.onContextLost)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(host)
    this.applyPreset(preset)
    this.resize()
    this.frame = requestAnimationFrame(this.tick)
  }

  private invalidateView = () => {
    this.transferDirty = this.dirty = true
  }
  private onContextLost = (event: Event) => {
    event.preventDefault()
    this.contextLost = true
    cancelAnimationFrame(this.frame)
    this.callbacks.lost()
  }
  private onVisibility = () => {
    cancelAnimationFrame(this.frame)
    if (!document.hidden && !this.disposed && !this.contextLost) {
      this.previous = this.sampleStart = this.frames = 0
      this.frame = requestAnimationFrame(this.tick)
    }
  }
  private resize = () => {
    this.width = Math.max(1, Math.round(this.host.clientWidth))
    this.height = Math.max(1, Math.round(this.host.clientHeight))
    const dpr = QUALITY[this.quality].dpr
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(this.width, this.height, false)
    this.composer.setPixelRatio(dpr)
    this.composer.setSize(this.width, this.height)
    this.bloom.setSize(this.width * dpr * 0.5, this.height * dpr * 0.5)
    this.transferTarget.setSize(this.renderer.domElement.width, this.renderer.domElement.height)
    this.camera.aspect = this.width / this.height
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(22)) * Math.max(1, 1.28 / this.camera.aspect)),
    )
    const offsetY = this.cinema ? 0 : this.height * (this.width < 650 ? 0.018 : 0.025)
    this.camera.setViewOffset(this.width, this.height, 0, offsetY, this.width, this.height)
    this.camera.updateProjectionMatrix()
    this.invalidateView()
  }
  applyPreset(preset: Preset) {
    this.preset = preset
    this.grid = preset.grid
    this.transfer.uniforms.uOuter.value = preset.outerRadius
    this.configure(preset.settings)
    this.resetCamera()
    this.invalidateView()
  }
  configure(settings: PhysicalSettings) {
    const old = this.settings
    if (old.spin !== settings.spin || old.lensing !== settings.lensing || old.jets !== settings.jets)
      this.invalidateView()
    this.settings = { ...settings }
    const t = this.transfer.uniforms,
      d = this.surface.uniforms
    t.uSpin.value = settings.spin
    t.uLensing.value = Number(settings.lensing)
    t.uJets.value = Number(settings.jets)
    t.uHorizon.value = kerrHorizonRatio(settings.spin)
    t.uIsco.value = progradeIscoRatio(settings.spin)
    d.uDensity.value = settings.density
    d.uTemperature.value = settings.temperature
    d.uDoppler.value = Number(settings.doppler)
    this.renderer.toneMappingExposure = settings.exposure
    this.geodesics.configure(settings.spin, settings.mass, this.grid)
    if (settings.inclination !== old.inclination) this.setInclination(settings.inclination)
    this.dirty = true
  }
  private clearDamping() {
    const automatic = this.controls.autoRotate
    this.controls.autoRotate = this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    this.controls.autoRotate = automatic
  }
  resetCamera() {
    this.clearDamping()
    const phi = THREE.MathUtils.degToRad(this.preset.settings.inclination)
    const roll = THREE.MathUtils.degToRad(this.preset.roll)
    this.camera.up.set(-Math.sin(roll), Math.cos(roll), 0)
    this.controls.target.set(0, 0, 0)
    this.camera.position.set(0, Math.cos(phi) * this.preset.distance, Math.sin(phi) * this.preset.distance)
    this.camera.lookAt(this.controls.target)
    this.controls.update(0)
    this.invalidateView()
  }
  setInclination(degrees: number) {
    this.clearDamping()
    const p = this.camera.position,
      r = p.length()
    const phi = THREE.MathUtils.degToRad(degrees),
      theta = Math.atan2(p.x, p.z)
    p.set(r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.cos(theta))
    this.controls.update(0)
    this.invalidateView()
  }
  setQuality(quality: Quality) {
    if (quality === this.quality) return
    this.quality = quality
    this.transfer.uniforms.uSteps.value = QUALITY[quality].steps
    this.resize()
  }
  setView(grid: boolean, annotations: boolean, orbit: boolean, cinema: boolean, paused: boolean) {
    if (this.grid !== grid) this.geodesics.configure(this.settings.spin, this.settings.mass, grid)
    this.grid = grid
    this.drawAnnotations = annotations && !cinema
    this.orbit = orbit
    this.paused = paused
    if (cinema !== this.cinema) {
      this.cinema = cinema
      this.resize()
    }
    this.dirty = true
  }
  addRay(id: number, ray: PhotonResult) {
    this.geodesics.add(id, ray, this.elapsed)
    this.dirty = true
  }
  removeRay(id: number) {
    this.geodesics.remove(id)
    this.dirty = true
  }
  clearRays() {
    this.geodesics.clear()
    this.dirty = true
  }

  private reportAnchors() {
    const { spin } = this.settings
    const h = kerrHorizonRatio(spin),
      ph = photonSphereRatio(spin),
      isco = progradeIscoRatio(spin)
    const p = this.camera.position
    const right = new THREE.Vector3(p.z, 0, -p.x).normalize()
    const near = new THREE.Vector3(p.x, 0, p.z).normalize()
    const markers: [string, THREE.Vector3, -1 | 1, string][] = [
      ['Horizonte de eventos (r₊)', near.clone().multiplyScalar(h), -1, '#d9dee6'],
      ['Esfera de fotones', new THREE.Vector3(0, ph, 0), 1, '#85d7f5'],
      ['ISCO', near.clone().multiplyScalar(isco), 1, '#f4c273'],
      [
        'Lado Doppler azul (acercándose)',
        right.clone().multiplyScalar(-Math.max(3.5, isco + 1)),
        -1,
        '#8edbff',
      ],
      ['Lado Doppler rojo (alejándose)', right.clone().multiplyScalar(Math.max(3.5, isco + 1)), 1, '#f4919b'],
    ]
    this.callbacks.annotations(
      markers
        .filter((_, i) => i < 3 || this.settings.doppler)
        .map(([label, v, side, color]) => {
          v.project(this.camera)
          return {
            label,
            side,
            color,
            x: ((v.x + 1) * this.width) / 2,
            y: ((1 - v.y) * this.height) / 2,
            visible: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1,
          }
        }),
    )
  }
  private tick = (now: number) => {
    if (this.disposed || this.contextLost) return
    this.frame = requestAnimationFrame(this.tick)
    const dt = this.previous ? Math.min(0.1, (now - this.previous) / 1000) : 0
    this.previous = now
    this.controls.autoRotate = this.orbit && !this.paused
    this.controls.update(dt)
    if (!this.paused) {
      this.elapsed += dt
      this.plasmaTime += dt * this.settings.speed
      this.surface.uniforms.uTime.value = this.plasmaTime
      this.geodesics.update(this.elapsed)
    }
    if (this.transferDirty || this.dirty || !this.paused) {
      this.camera.updateMatrixWorld()
      this.viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
      if (this.transferDirty) {
        this.renderer.setRenderTarget(this.transferTarget)
        this.renderer.render(this.transferScene, this.camera)
        this.renderer.setRenderTarget(null)
      }
      if (this.drawAnnotations && (this.transferDirty || this.dirty)) this.reportAnchors()
      if (this.settings.bloom) this.composer.render(dt)
      else this.renderer.render(this.world, this.camera)
      this.transferDirty = this.dirty = false
      this.frames++
    }
    if (this.sampleStart === 0) this.sampleStart = now
    if (now - this.sampleStart >= 700) {
      const p = this.camera.position,
        distance = p.length()
      this.callbacks.metrics({
        fps: Math.round((this.frames * 1000) / (now - this.sampleStart)),
        distance,
        inclination: THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(p.y / distance, -1, 1))),
        azimuth: THREE.MathUtils.radToDeg(Math.atan2(p.x, p.z)),
      })
      this.frames = 0
      this.sampleStart = now
    }
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost)
    this.controls.removeEventListener('change', this.invalidateView)
    this.controls.dispose()
    this.geodesics.dispose()
    this.transferTarget.dispose()
    this.plasmaAtlas.dispose()
    this.triangle.dispose()
    this.surface.dispose()
    this.transfer.dispose()
    this.lattice.dispose()
    this.bloom.dispose()
    this.output.dispose()
    this.renderPass.dispose()
    this.composer.dispose()
    this.world.clear()
    this.transferScene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
