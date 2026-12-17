export const months =
  'January February March April May June July August September October November December'.split(
    ' ',
  )
export const today = new Date()
/** The year the app opens on. */
export const thisYear = today.getFullYear()
/** The years the backend accepts. */
export const firstYear = 2000
export const lastYear = 2100

export const daysIn = (year: number) =>
  new Date(year, 1, 29).getDate() === 29 ? 366 : 365

/** The month before or after, crossing into the next or previous year. */
export function stepMonth(year: number, month: number, by: number) {
  const total = year * 12 + month + by
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 }
}

export function monthDays(year: number, month: number) {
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

/** "2027-01-04" for a day index of the year, as a date input wants it. */
export function dateOf(year: number, index: number) {
  return new Date(Date.UTC(year, 0, 1 + index)).toISOString().slice(0, 10)
}

/** The day index for a date input's value, or null outside the year. */
export function indexOf(year: number, value: string) {
  const [y, m, d] = value.split('-').map(Number)
  if (y !== year || !m || !d) return null
  return (Date.UTC(y, m - 1, d) - Date.UTC(year, 0, 1)) / 86400000
}

/**
 * The 12 months of the picker's year: which one is on screen, which holds
 * today, and which fall outside the years the app can open.
 */
export function monthGrid(
  year: number,
  shown: { year: number; month: number },
  now = today,
) {
  return months.map((name, month) => ({
    month,
    short: name.slice(0, 3),
    name,
    shown: year === shown.year && month === shown.month,
    today: year === now.getFullYear() && month === now.getMonth(),
    disabled: year < firstYear || year > lastYear,
  }))
}
