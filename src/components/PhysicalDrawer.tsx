import { SlidersHorizontal } from 'lucide-react'
import { LIMITS, type PhysicalSettings } from '../data/presets'
import { numberEs, scientific } from '../data/numbers'
import { DrawerTitle, RangeField, Switch } from './InstrumentControls'
import { RadioReference, ThermalLegend, VisionControl } from './VisionControl'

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
      label: 'Giro de Kerr',
      title:
        'Momento angular adimensional. Al aumentar el giro, el horizonte y la ISCO prógrada se contraen.',
      step: 0.001,
      readout: numberEs(s.spin, 3) + ' a*',
    },
    {
      key: 'inclination',
      label: 'Inclinación de cámara',
      title: 'Ángulo entre la cámara y el eje de rotación. A 90° el disco se ve de canto.',
      step: 1,
      readout: numberEs(inclination, 0) + '°',
    },
    {
      key: 'density',
      label: 'Densidad del disco',
      title: 'Profundidad óptica del plasma. Un valor mayor aumenta su opacidad.',
      step: 0.01,
      readout: numberEs(s.density) + ' ×',
    },
    {
      key: 'temperature',
      label: 'Temperatura',
      title:
        'Escala térmica del disco. La emisión sigue un espectro de Planck con temperatura radial proporcional a r⁻³⁄⁴.',
      step: 100,
      readout: numberEs(s.temperature, 0) + ' K',
    },
    {
      key: 'exposure',
      label: 'Exposición',
      title: 'Intensidad de la luz antes de aplicar la curva de tono cinematográfica.',
      step: 0.01,
      readout: numberEs(s.exposure) + ' ×',
    },
    {
      key: 'speed',
      label: 'Velocidad orbital',
      title: 'Multiplicador de la rotación kepleriana del plasma. La velocidad angular disminuye como r⁻³⁄².',
      step: 0.05,
      readout: numberEs(s.speed) + ' ×',
    },
  ] as const
  const toggles = [
    ['doppler', 'Efecto Doppler'],
    ['lensing', 'Lente Gravitacional'],
    ['jets', 'Chorros relativistas'],
    ['bloom', 'Resplandor'],
  ] as const
  return (
    <section className="drawer glass physical-drawer" aria-label="Controles físicos">
      <DrawerTitle icon={<SlidersHorizontal size={17} />} title="Controles físicos" close={close} />
      <div className="drawer-scroll">
        <div className="filter-heading">Ver con otros ojos</div>
        <VisionControl mode={s.visionMode} change={(mode) => change('visionMode', mode)} />
        {s.visionMode === 1 && <RadioReference />}
        {s.visionMode === 2 && <ThermalLegend />}
        <RangeField
          label="Masa"
          min={Math.log10(LIMITS.mass[0])}
          max={Math.log10(LIMITS.mass[1])}
          step={0.005}
          value={Math.log10(s.mass)}
          readout={scientific(s.mass) + ' M☉'}
          title="Masa en unidades solares, con escala logarítmica."
          change={(n) => change('mass', 10 ** n)}
        />
        {fields.map(({ key, ...field }) => (
          <RangeField
            key={key}
            {...field}
            min={LIMITS[key][0]}
            max={LIMITS[key][1]}
            value={key === 'inclination' ? inclination : s[key]}
            change={(n) => change(key, n)}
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
