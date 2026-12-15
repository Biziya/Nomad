export const months =
  'January February March April May June July August September October November December'.split(
    ' ',
  )
export const today = new Date()
export const year = 2026
export function monthDays(month: number) {
  return Array.from(
    { length: new Date(year, month + 1, 0).getDate() },
    (_, i) => {
      const day = i + 1
      const weekday = new Date(year, month, day).getDay()
      const current =
        year === today.getFullYear() &&
        month === today.getMonth() &&
        day === today.getDate()
      return {
        day,
        index: (Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / 86400000,
        label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][weekday],
        css: current
          ? 'today'
          : weekday === 0 || weekday === 6
            ? 'weekend'
            : '',
      }
    },
  )
}
