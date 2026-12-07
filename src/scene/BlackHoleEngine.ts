import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import {
  LIMITS,
  QUALITY,
  presetCamera,
  type CameraView,
  type PhysicalSettings,
  type Preset,
  type Quality,
} from '../data/presets'
import { dopplerRadius, type AnnotationId } from '../data/annotationsInfo'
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
  radioBeamFragment,
  radioIntensityFragment,
  transferFragment,
  transferVertex,
} from './blackHoleShader'
import { GeodesicLayer } from './GeodesicLayer'
import type { ProbeFrame, ProbeResult } from '../physics/probe'

export interface LiveMetrics extends CameraView {
  fps: number
}
export interface Anchor {
  id: AnnotationId
  x: number
  y: number
  visible: boolean
  side: -1 | 1
}
interface Callbacks {
  metrics: (metrics: LiveMetrics) => void
  signal: (probe: ProbeFrame | null, cameraRadius: number) => void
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
  private readonly radioScene = new THREE.Scene()
  private readonly radioTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RedFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  })
  private readonly radioSource: THREE.RawShaderMaterial
  private readonly radioBeam: THREE.RawShaderMaterial
  private readonly radioQuad: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>
  private readonly beamTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  })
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
  private signalAt = 0
  private probeFrame: ProbeFrame | null = null
  private plasmaTime = 1.5
  private flight: { from: CameraView; to: CameraView; fromRoll: number; start: number } | null = null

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
    this.controls.minDistance = LIMITS.distance[0]
    this.controls.maxDistance = LIMITS.distance[1]
    this.controls.minPolarAngle = THREE.MathUtils.degToRad(LIMITS.inclination[0])
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(LIMITS.inclination[1])
    this.controls.addEventListener('change', this.invalidateView)
    this.controls.addEventListener('start', this.cancelFlight)
    this.transferTarget = new THREE.WebGLRenderTarget(1, 1, {
      count: 4,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    })
    // La emisión polar y el índice de encuentros comparten un canal de precisión completa.
    this.transferTarget.textures[3].type = THREE.FloatType
    const comparison = { uCompareEnabled: { value: 0 }, uCompareSplit: { value: 0.5 } }
    const common = {
      ...comparison,
      uInvProjection: { value: this.camera.projectionMatrixInverse },
      uCameraWorld: { value: this.camera.matrixWorld },
      uCameraPos: { value: this.camera.position },
      uHorizon: { value: 1 },
      uIsco: { value: 3 },
      uSpin: { value: 0 },
      uOuter: { value: preset.outerRadius },
      uVisionMode: { value: 0 },
      uDensity: { value: 1 },
      uDoppler: { value: 1 },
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
        uRadio: { value: this.beamTarget.texture },
        uPlasma: { value: this.plasmaAtlas.texture },
        uLattice: { value: this.lattice },
        uTime: { value: this.plasmaTime },
        uTemperature: { value: 6500 },
      },
    })
    this.triangle.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    )
    this.radioSource = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: transferVertex,
      fragmentShader: radioIntensityFragment,
      uniforms: { ...comparison, uSky: { value: this.transferTarget.textures[3] } },
      depthTest: false,
      depthWrite: false,
    })
    this.radioBeam = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: transferVertex,
      fragmentShader: radioBeamFragment,
      uniforms: {
        ...comparison,
        uIntensity: { value: this.radioTarget.texture },
        uBeamStep: { value: new THREE.Vector2() },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.radioQuad = new THREE.Mesh(this.triangle, this.radioSource)
    this.radioQuad.frustumCulled = false
    this.radioScene.add(this.radioQuad)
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
    this.applyPreset(preset, presetCamera(preset), false)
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
    this.radioTarget.setSize(
      Math.max(1, Math.ceil(this.transferTarget.width / 2)),
      Math.max(1, Math.ceil(this.transferTarget.height / 2)),
    )
    this.beamTarget.setSize(Math.ceil(this.radioTarget.width / 2), Math.ceil(this.radioTarget.height / 2))
    this.camera.aspect = this.width / this.height
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(22)) * Math.max(1, 1.28 / this.camera.aspect)),
    )
    const offsetY = this.cinema ? 0 : this.height * (this.width < 650 ? 0.018 : 0.025)
    this.camera.setViewOffset(this.width, this.height, 0, offsetY, this.width, this.height)
    this.camera.updateProjectionMatrix()
    const projection = this.camera.projectionMatrix.elements
    this.radioBeam.uniforms.uBeamStep.value.set(0.014 * projection[0], 0.0115 * projection[5])
    this.invalidateView()
  }
  applyPreset(preset: Preset, view = presetCamera(preset), animate = true) {
    this.preset = preset
    this.grid = preset.grid
    this.transfer.uniforms.uOuter.value = preset.outerRadius
    this.configure(preset.settings)
    this.focusCamera(view, animate)
    this.invalidateView()
  }
  configure(settings: PhysicalSettings) {
    const old = this.settings
    if (
      old.spin !== settings.spin ||
      old.lensing !== settings.lensing ||
      old.jets !== settings.jets ||
      old.visionMode !== settings.visionMode ||
      (settings.visionMode === 1 && (old.doppler !== settings.doppler || old.density !== settings.density))
    )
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
    d.uVisionMode.value = settings.visionMode
    this.renderer.toneMappingExposure = settings.exposure
    this.geodesics.configure(settings.spin, settings.mass, this.grid)
    this.dirty = true
  }
  private clearDamping() {
    const automatic = this.controls.autoRotate
    const position = this.camera.position.clone()
    this.controls.autoRotate = this.controls.enableDamping = false
    this.controls.update(0)
    this.camera.position.copy(position)
    this.controls.update(0)
    this.controls.enableDamping = true
    this.controls.autoRotate = automatic
  }
  getCameraView(): CameraView {
    const p = this.camera.position
    const distance = p.length()
    return {
      distance,
      inclination: THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(p.y / distance, -1, 1))),
      azimuth: THREE.MathUtils.radToDeg(Math.atan2(p.x, p.z)),
    }
  }
  private aimCamera(view: CameraView, rollDegrees: number) {
    const roll = THREE.MathUtils.degToRad(rollDegrees)
    this.camera.up.set(-Math.sin(roll), Math.cos(roll), 0)
    this.camera.position.setFromSphericalCoords(
      view.distance,
      THREE.MathUtils.degToRad(view.inclination),
      THREE.MathUtils.degToRad(view.azimuth),
    )
    this.controls.update(0)
    this.invalidateView()
  }
  private cancelFlight = () => {
    this.flight = null
  }
  focusCamera(view: CameraView, animate = true) {
    this.clearDamping()
    this.cancelFlight()
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.aimCamera(view, this.preset.roll)
      return
    }
    this.flight = {
      from: this.getCameraView(),
      to: view,
      fromRoll: THREE.MathUtils.radToDeg(Math.atan2(-this.camera.up.x, this.camera.up.y)),
      start: performance.now(),
    }
  }
  private advanceFlight(now: number) {
    if (!this.flight) return
    const { from, to, fromRoll, start } = this.flight
    const t = THREE.MathUtils.smoothstep((now - start) / 850, 0, 1)
    const arc = THREE.MathUtils.euclideanModulo(to.azimuth - from.azimuth + 180, 360) - 180
    this.aimCamera(
      {
        distance: THREE.MathUtils.lerp(from.distance, to.distance, t),
        inclination: THREE.MathUtils.lerp(from.inclination, to.inclination, t),
        azimuth: from.azimuth + t * arc,
      },
      THREE.MathUtils.lerp(fromRoll, this.preset.roll, t),
    )
    if (t === 1) this.cancelFlight()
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
  setProbe(probe: ProbeResult | null, keepTime = false) {
    this.probeFrame = this.geodesics.setProbe(probe, this.elapsed, keepTime)
    this.dirty = true
    this.signalAt = 0
    return this.probeFrame
  }
  setComparison(enabled: boolean, split: number) {
    const { uCompareEnabled, uCompareSplit } = this.transfer.uniforms
    const x = THREE.MathUtils.clamp(split, 0.05, 0.95)
    if (uCompareEnabled.value === Number(enabled) && uCompareSplit.value === x) return
    uCompareEnabled.value = Number(enabled)
    uCompareSplit.value = x
    this.invalidateView()
  }

  async captureSnapshot(caption: string) {
    if (this.disposed || this.contextLost) return false
    // El framebuffer por defecto solo es legible antes de devolver el control
    // al navegador. La copia 2D se termina en el mismo turno que el render.
    this.renderScene(0)
    const source = this.renderer.domElement
    const card = document.createElement('canvas')
    const scale = source.width / this.width
    const bar = Math.round(48 * scale),
      margin = Math.round(16 * scale)
    card.width = source.width
    card.height = source.height + bar
    const ink = card.getContext('2d')
    if (!ink) return false
    ink.drawImage(source, 0, 0)
    const { uCompareEnabled, uCompareSplit } = this.surface.uniforms
    if (uCompareEnabled.value > 0.5) {
      ink.fillStyle = '#9dddf1'
      ink.fillRect(Math.round(card.width * uCompareSplit.value), 0, Math.max(1, scale), source.height)
    }
    ink.fillStyle = '#080d14'
    ink.fillRect(0, source.height, card.width, bar)
    ink.fillStyle = '#f59e0b'
    ink.fillRect(margin, source.height + bar * 0.28, 2 * scale, bar * 0.44)
    const available = card.width - 2 * margin - 12 * scale
    let size = 14 * scale
    ink.font = '500 ' + size + 'px "JetBrains Mono", monospace'
    size *= Math.min(1, available / ink.measureText(caption).width)
    ink.font = '500 ' + size + 'px "JetBrains Mono", monospace'
    ink.fillStyle = '#e2e8f0'
    ink.textBaseline = 'middle'
    ink.fillText(caption, margin + 12 * scale, source.height + bar / 2)
    const filename = 'event-horizon-' + this.preset.id + '.png'
    const blob = await new Promise<Blob | null>((resolve) => card.toBlob(resolve, 'image/png'))
    if (!blob) return false
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  }

  private reportAnchors() {
    const { spin } = this.settings
    const h = kerrHorizonRatio(spin),
      ph = photonSphereRatio(spin),
      isco = progradeIscoRatio(spin)
    const p = this.camera.position
    const right = new THREE.Vector3(p.z, 0, -p.x).normalize()
    const near = new THREE.Vector3(p.x, 0, p.z).normalize()
    const markers: [AnnotationId, THREE.Vector3, -1 | 1][] = [
      ['horizon', near.clone().multiplyScalar(h), -1],
      ['photons', right.clone().multiplyScalar(ph), 1],
      ['isco', near.clone().multiplyScalar(isco), 1],
      ['blue', right.clone().multiplyScalar(-dopplerRadius(spin)), -1],
      ['red', right.clone().multiplyScalar(dopplerRadius(spin)), 1],
    ]
    this.callbacks.annotations(
      markers
        .filter((_, i) => i < 3 || this.settings.doppler)
        .map(([id, v, side]) => {
          v.project(this.camera)
          return {
            id,
            side,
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
    this.controls.autoRotate = this.orbit && !this.paused && !this.flight
    if (this.flight) this.advanceFlight(now)
    else this.controls.update(dt)
    if (!this.paused) {
      this.elapsed += dt
      this.plasmaTime += dt * this.settings.speed
      this.surface.uniforms.uTime.value = this.plasmaTime
      this.probeFrame = this.geodesics.update(this.elapsed)
    }
    if (now - this.signalAt >= 100) {
      this.callbacks.signal(this.probeFrame, this.camera.position.length())
      this.signalAt = now
    }
    if (this.transferDirty || this.dirty || !this.paused) {
      this.renderScene(dt)
      this.frames++
    }
    if (this.sampleStart === 0) this.sampleStart = now
    if (now - this.sampleStart >= 700) {
      this.callbacks.metrics({
        fps: Math.round((this.frames * 1000) / (now - this.sampleStart)),
        ...this.getCameraView(),
      })
      this.frames = 0
      this.sampleStart = now
    }
  }
  private renderScene(dt: number) {
    this.camera.updateMatrixWorld()
    this.viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    if (this.transferDirty) {
      this.renderer.setRenderTarget(this.transferTarget)
      this.renderer.render(this.transferScene, this.camera)
      if (this.settings.visionMode === 1) {
        this.radioQuad.material = this.radioSource
        this.renderer.setRenderTarget(this.radioTarget)
        this.renderer.render(this.radioScene, this.camera)
        this.radioQuad.material = this.radioBeam
        this.renderer.setRenderTarget(this.beamTarget)
        this.renderer.render(this.radioScene, this.camera)
      }
      this.renderer.setRenderTarget(null)
    }
    if (this.drawAnnotations && (this.transferDirty || this.dirty)) this.reportAnchors()
    if (this.settings.bloom && this.settings.visionMode === 0) this.composer.render(dt)
    else this.renderer.render(this.world, this.camera)
    this.transferDirty = this.dirty = false
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost)
    this.controls.removeEventListener('change', this.invalidateView)
    this.controls.removeEventListener('start', this.cancelFlight)
    this.controls.dispose()
    this.geodesics.dispose()
    this.transferTarget.dispose()
    this.radioTarget.dispose()
    this.radioSource.dispose()
    this.beamTarget.dispose()
    this.radioBeam.dispose()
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
    this.radioScene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
