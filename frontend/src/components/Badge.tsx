import type { Entry } from '../data'
export function codeStyle(color?: string) {
  if (!color) return {}
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return {
    backgroundColor: color,
    color: 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? 'white' : '#102030',
  }
}
export function Badge({ item }: { item: Entry }) {
  return (
    <b className="badge" style={codeStyle(item.color)}>
      {item.code}
    </b>
  )
}
