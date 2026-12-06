const formatters = new Map<number, Intl.NumberFormat>()
export function numberEs(value: number, digits = 2): string {
  let format = formatters.get(digits)
  if (!format) {
    format = new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    })
    formatters.set(digits, format)
  }
  return format.format(value)
}
const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹'
export function scientific(value: number, digits = 2) {
  if (!value || !Number.isFinite(value)) return String(value)
  const exponent = Math.floor(Math.log10(Math.abs(value)))
  const suffix = String(exponent)
    .replace(/\d/g, (digit) => superscripts[Number(digit)])
    .replace('-', '⁻')
  return numberEs(value / 10 ** exponent, digits) + ' × 10' + suffix
}
