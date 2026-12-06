export const QUALITY = {
  Bajo: { steps: 72, dpr: 1 },
  Medio: { steps: 110, dpr: 1.25 },
  Alto: { steps: 150, dpr: 1.5 },
  Ultra: { steps: 210, dpr: 2 },
} as const
export type Quality = keyof typeof QUALITY
export type VisionMode = 0 | 1 | 2
export interface CameraView {
  distance: number
  inclination: number
  azimuth: number
}
export const LIMITS = {
  mass: [10, 10 ** 10.2],
  spin: [0, 0.998],
  inclination: [1, 179],
  distance: [7.5, 72],
  azimuth: [-180, 180],
  density: [0, 2.5],
  temperature: [2500, 20000],
  exposure: [0.35, 2],
  speed: [0, 3],
} as const
export interface PhysicalSettings {
  mass: number
  spin: number
  inclination: number
  density: number
  temperature: number
  exposure: number
  speed: number
  doppler: boolean
  lensing: boolean
  jets: boolean
  bloom: boolean
  visionMode: VisionMode
}
export type PresetId = 'gargantua' | 'sagitario' | 'm87' | 'schwarzschild' | 'laboratorio'
export interface Preset {
  id: PresetId
  name: string
  category: string
  description: string
  color: string
  settings: PhysicalSettings
  grid: boolean
  burst: boolean
  outerRadius: number
  distance: number
  roll: number
}
const base: PhysicalSettings = {
  mass: 1e8,
  spin: 0.99,
  inclination: 84,
  density: 1.06,
  temperature: 5700,
  exposure: 1,
  speed: 1,
  doppler: true,
  lensing: true,
  jets: false,
  bloom: true,
  visionMode: 0,
}
export const PRESETS: readonly Preset[] = [
  {
    id: 'gargantua',
    name: 'Gargantúa',
    category: 'Kerr extremo',
    description: 'Un agujero negro supermasivo en rotación extrema.',
    color: '#efb661',
    settings: { ...base },
    grid: false,
    burst: false,
    outerRadius: 9.6,
    distance: 21,
    roll: -9,
  },
  {
    id: 'sagitario',
    name: 'Sagitario A*',
    category: 'Centro galáctico',
    description: 'El agujero negro que ocupa el centro de la Vía Láctea.',
    color: '#ee8e72',
    settings: { ...base, mass: 4.15e6, spin: 0.55, inclination: 61, density: 1.3, temperature: 4400 },
    grid: false,
    burst: false,
    outerRadius: 6.8,
    distance: 20,
    roll: -14,
  },
  {
    id: 'm87',
    name: 'M87*',
    category: 'Chorros polares',
    description: 'El núcleo de Messier 87 impulsa dos chorros de plasma relativista.',
    color: '#86cae6',
    settings: { ...base, mass: 6.5e9, spin: 0.9, inclination: 72, jets: true, temperature: 15000 },
    grid: false,
    burst: false,
    outerRadius: 7.8,
    distance: 23,
    roll: -16,
  },
  {
    id: 'schwarzschild',
    name: 'Schwarzschild',
    category: 'Sin rotación',
    description: 'Una sombra esférica en el límite estático de la relatividad.',
    color: '#f1ca86',
    settings: { ...base, mass: 1e7, spin: 0, inclination: 28, doppler: false, temperature: 8600 },
    grid: false,
    burst: false,
    outerRadius: 7.2,
    distance: 22,
    roll: 4,
  },
  {
    id: 'laboratorio',
    name: 'Laboratorio de Rayos',
    category: 'Geodésicas 3D',
    description: 'Siete fotones exploran la frontera entre la captura y el escape.',
    color: '#87d9d1',
    settings: { ...base, mass: 1e6, spin: 0, inclination: 60, density: 0.38, temperature: 9700 },
    grid: true,
    burst: true,
    outerRadius: 6.4,
    distance: 27,
    roll: 0,
  },
]

export function presetCamera(preset: Preset): CameraView {
  return { distance: preset.distance, inclination: preset.settings.inclination, azimuth: 0 }
}
