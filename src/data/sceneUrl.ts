import { LIMITS, PRESETS, presetCamera, type CameraView, type PhysicalSettings, type Preset } from './presets'

export interface SharedScene {
  preset: Preset
  settings: PhysicalSettings
  camera: CameraView
  grid: boolean
  annotations: boolean
}

export function parseSceneUrl(search: string): SharedScene {
  const query = new URLSearchParams(search)
  const preset = PRESETS.find((item) => item.id === query.get('preset')) ?? PRESETS[0]
  const settings = { ...preset.settings }
  function numeric(key: keyof typeof LIMITS, fallback: number) {
    const raw = query.get(key)?.trim()
    if (!raw || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return fallback
    const n = Number(raw)
    const [min, max] = LIMITS[key]
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
  }
  function flag(key: string, fallback: boolean) {
    const raw = query.get(key)
    if (raw === '1' || raw === 'true') return true
    if (raw === '0' || raw === 'false') return false
    return fallback
  }
  for (const key of ['mass', 'spin', 'inclination', 'density', 'temperature', 'exposure', 'speed'] as const)
    settings[key] = numeric(key, settings[key])
  for (const key of ['lensing', 'doppler', 'jets', 'bloom'] as const) settings[key] = flag(key, settings[key])
  const vision = query.get('vision')
  if (vision === '0' || vision === '1' || vision === '2') settings.visionMode = Number(vision) as 0 | 1 | 2
  const camera = presetCamera(preset)
  return {
    preset,
    settings,
    camera: {
      inclination: settings.inclination,
      distance: numeric('distance', camera.distance),
      azimuth: numeric('azimuth', camera.azimuth),
    },
    grid: flag('grid', preset.grid),
    annotations: flag('annotations', false),
  }
}

export function serializeSceneUrl(href: string, scene: SharedScene): string {
  const url = new URL(href)
  const q = url.searchParams
  const { preset, settings, camera } = scene
  q.set('preset', preset.id)
  q.set('vision', String(settings.visionMode))
  for (const key of ['lensing', 'doppler', 'jets'] as const) q.set(key, settings[key] ? '1' : '0')
  q.set('grid', scene.grid ? '1' : '0')
  q.set('annotations', scene.annotations ? '1' : '0')
  q.set('mass', String(settings.mass))
  q.set('spin', String(settings.spin))
  for (const key of ['inclination', 'distance', 'azimuth'] as const)
    q.set(key, String(Number(camera[key].toFixed(5))))
  for (const key of ['density', 'temperature', 'exposure', 'speed', 'bloom'] as const) {
    if (settings[key] === preset.settings[key]) q.delete(key)
    else q.set(key, key === 'bloom' ? String(Number(settings.bloom)) : String(settings[key]))
  }
  return url.href
}

export async function copySceneUrl(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    const previous = document.activeElement
    const field = document.createElement('textarea')
    field.value = url
    field.className = 'clipboard-field'
    field.readOnly = true
    document.body.append(field)
    field.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      field.remove()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }
}
