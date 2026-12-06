// El centro coincide con el impacto elegido. En los extremos se abre un abanico hacia un solo lado.
export function lensFan(b: number) {
  const low = Math.max(0.5, b - 1.05),
    high = Math.min(6, b + 1.36)
  if (b - low < 0.01 || high - b < 0.01)
    return Array.from({ length: 7 }, (_, i) => low + ((high - low) * i) / 6)
  return [
    low,
    b - (b - low) * 0.42,
    b - (b - low) * 0.021,
    b,
    b + (high - b) * 0.019,
    b + (high - b) * 0.44,
    high,
  ]
}
