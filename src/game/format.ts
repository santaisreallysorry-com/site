const UNITS: [number, string][] = [
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
]

export function formatNumber(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  for (const [size, suffix] of UNITS) {
    if (n >= size) return (Math.floor(n / (size / 10)) / 10).toFixed(1) + suffix
  }
  return String(Math.floor(n))
}

export function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${s}`
  return `${m}:${s}`
}
