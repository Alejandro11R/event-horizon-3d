import { SlidersHorizontal } from 'lucide-react'
import type { PhysicalSettings } from '../data/presets'
import { numberEs, scientific } from '../data/numbers'
import { DrawerTitle, RangeField, Switch } from './InstrumentControls'

export type SetPhysical = <K extends keyof PhysicalSettings>(key: K, value: PhysicalSettings[K]) => void
interface Props {
  settings: PhysicalSettings
  inclination: number
  change: SetPhysical
  close: () => void
}
export function PhysicalDrawer({ settings: s, inclination, change, close }: Props) {
  const fields = [
    {
      key: 'spin',
      label: 'Spin de Kerr',
      title:
        'Momento angular adimensional. Al aumentar el spin, el horizonte y la ISCO prógrada se contraen.',
      min: 0,
      max: 0.998,
      step: 0.001,
      readout: numberEs(s.spin, 3) + ' a*',
    },
    {
      key: 'inclination',
      label: 'Inclinación de cámara',
      title: 'Ángulo entre la cámara y el eje de rotación. A 90° el disco se ve de canto.',
      min: 1,
      max: 179,
      step: 1,
      readout: numberEs(inclination, 0) + '°',
    },
    {
      key: 'density',
      label: 'Densidad del disco',
      title: 'Profundidad óptica del plasma. Un valor mayor aumenta su opacidad.',
      min: 0,
      max: 2.5,
      step: 0.01,
      readout: numberEs(s.density) + ' ×',
    },
    {
      key: 'temperature',
      label: 'Temperatura',
      title:
        'Escala térmica del disco. La emisión sigue un espectro de Planck con temperatura radial proporcional a r⁻³⁄⁴.',
      min: 2500,
      max: 20000,
      step: 100,
      readout: numberEs(s.temperature, 0) + ' K',
    },
    {
      key: 'exposure',
      label: 'Exposición',
      title: 'Intensidad de la luz antes de aplicar la curva de tono cinematográfica.',
      min: 0.35,
      max: 2,
      step: 0.01,
      readout: numberEs(s.exposure) + ' ×',
    },
    {
      key: 'speed',
      label: 'Velocidad orbital',
      title: 'Multiplicador de la rotación kepleriana del plasma. La velocidad angular disminuye como r⁻³⁄².',
      min: 0,
      max: 3,
      step: 0.05,
      readout: numberEs(s.speed) + ' ×',
    },
  ] as const
  const toggles = [
    ['doppler', 'Efecto Doppler'],
    ['lensing', 'Lente Gravitacional'],
    ['jets', 'Chorro Relativista'],
    ['bloom', 'Bloom'],
  ] as const
  return (
    <section className="drawer glass physical-drawer" aria-label="Controles físicos">
      <DrawerTitle icon={<SlidersHorizontal size={17} />} title="Controles físicos" close={close} />
      <div className="drawer-scroll">
        <RangeField
          label="Masa"
          min={1}
          max={10.2}
          step={0.005}
          value={Math.log10(s.mass)}
          readout={scientific(s.mass) + ' M☉'}
          title="Masa en unidades solares, con escala logarítmica."
          change={(n) => change('mass', 10 ** n)}
        />
        {fields.map((f) => (
          <RangeField
            key={f.key}
            {...{ label: f.label, title: f.title, min: f.min, max: f.max, step: f.step, readout: f.readout }}
            value={f.key === 'inclination' ? inclination : s[f.key]}
            change={(n) => change(f.key, n)}
          />
        ))}
        <div className="subsection-label">Efectos relativistas</div>
        <div className="switch-list">
          {toggles.map(([key, label]) => (
            <Switch key={key} label={label} checked={s[key]} change={() => change(key, !s[key])} />
          ))}
        </div>
      </div>
    </section>
  )
}
