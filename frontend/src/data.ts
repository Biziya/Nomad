type Shifts = Record<string, string[]>

function demoRows(count: number) {
  const rotation = [
    'R+T',
    ...Array(12).fill('S'),
    'S+T',
    ...Array(14).fill('R'),
  ]
  return Array.from({ length: count }, (_, worker) =>
    Array.from({ length: 365 }, (_, day) => {
      if (worker % 4 === 0) {
        const weekday = new Date(2026, 0, day + 1).getDay()
        return weekday === 0 || weekday === 6 ? '' : 'UB'
      }
      return rotation[(day + worker * 5) % rotation.length]
    }).join(','),
  )
}

// An optional, untracked file supplies the local preview schedule.
const local = import.meta.glob<Shifts>('./shifts.json', {
  eager: true,
  import: 'default',
})
const shifts: Shifts = local['./shifts.json'] ?? {
  GEOLOGY: demoRows(24),
  GEOPHYSIC: demoRows(22),
  HYDROGEOLOGY: demoRows(16),
  'DATA MANAGEMENT /GIS': demoRows(5),
}

export type Entry = { code: string; mn: string; en: string; color: string }

export const codes: Entry[] = [
  ['UB', 'Улаанбаатарт ажилласан өдрүүд', 'Ulaanbaatar office', '#ffe0a1'],
  [
    'UB+T',
    'Улаанбаатарт ажиллаад орой нь галт тэргээр зорчсон өдрүүд',
    'Train after work in Ulaanbaatar',
    '#ffbe73',
  ],
  ['S', 'Сайт дээр ажилласан өдрүүд', 'Site work', '#bcf0cf'],
  [
    'S+T',
    'Сайт дээр ажиллаад орой нь галт тэргээр зорчсон өдрүүд',
    'Train after site work',
    '#79dea5',
  ],
  ['R', 'Нөхөн амарсан өдрүүд', 'Recuperation', '#c9dcfa'],
  [
    'R+T',
    'Нөхөн амраад орой нь галт тэргээр зорчсон өдрүүд',
    'Train after recuperation',
    '#bcb7f5',
  ],
  [
    'W+T',
    'Ажлын бус өдрийн орой галт тэргээр зорчсон тохиолдол',
    'Train on a day off',
    '#dde2ea',
  ],
  [
    'WW+T',
    'Ажлын бус өдөр ажиллаад орой нь галт тэргээр зорчсон тохиолдол',
    'Train after working on a day off in Ulaanbaatar',
    '#cbd3dd',
  ],
  ['SSH', 'Сайншандад ажилласан өдрүүд', 'Sainshand office', '#f8cdd2'],
  [
    'SSH+T',
    'Сайншандад ажиллаад орой нь галт тэргээр зорчсон өдрүүд',
    'Train after work in Sainshand',
    '#ffa9af',
  ],
  [
    'CT',
    'Автомашинаар УБ-ДГ/ДГ-УБ чиглэлд зорчсон өдрүүд',
    'By car between Ulaanbaatar and Dornogobi',
    '#d1d5ec',
  ],
  ['UPL', 'Цалингүй чөлөөтэй байсан өдрүүд', 'Unpaid leave', '#dfc2ed'],
  [
    'UPL+T',
    'Цалингүй чөлөөтэй байсан өдрийн орой галт тэргээр зорчсон тохиолдол',
    'Train after unpaid leave',
    '#cca6dc',
  ],
  ['AL', 'Ээлжийн амралттай байсан өдрүүд', 'Annual leave', '#fff2a5'],
  [
    'AL+T',
    'Ээлжийн амралттай байсан өдрийн орой галт тэргээр зорчсон тохиолдол',
    'Train after annual leave',
    '#ffe27c',
  ],
  ['PL', 'Цалинтай чөлөөтэй байсан өдрүүд', 'Paid leave', '#ebd8f5'],
  [
    'PL+T',
    'Цалинтай чөлөөтэй байсан өдрийн орой нь галт тэргээр зорчсон тохиолдол',
    'Train after paid leave',
    '#ddbcee',
  ],
  ['SL', 'Өвчтэй байсан өдрүүд', 'Sick leave', '#dae594'],
  ['M', 'Гадаадад томилолтоор ажилласан өдрүүд', 'Work trip abroad', '#cce9a8'],
  ['D', 'Гэрээс буюу зайнаас ажилласан өдрүүд', 'Remote work', '#adf1ef'],
  [
    'D+T',
    'Гэрээс буюу зайнаас ажилласан өдрийн орой галт тэргээр зорчсон өдрүүд',
    'Train after remote work',
    '#80e5e6',
  ],
  ['OTH', 'Бусад', 'Other', '#dae1f4'],
  [
    'OA+T',
    'Дорноговь аймгаас бусад аймаг руу томилолтоор ажиллахаар зорчсон өдөр',
    'Travel to another province',
    '#e4f3da',
  ],
  [
    'OA',
    'Дорноговь аймгаас бусад аймагт томилолтоор ажилласан өдрүүд',
    'Work in another province',
    '#d8ecc7',
  ],
  [
    'TL',
    'Автомашинаар сайтаас аймаг сум руу зорчсон',
    'Drive from site to soum',
    '#90d4fb',
  ],
  [
    'TS',
    'Автомашинаар аймаг сумаас сайт руу зорчсон',
    'Drive from soum to site',
    '#a4ccff',
  ],
  ['NS', 'Шөнийн ээлж', 'Night shift', '#81d8bf'],
  ['V', 'ОУ-ын нислэг', 'International flight', '#ffddd0'],
].map(([code, mn, en, color]) => ({ code, mn, en, color }))

const names =
  'Altan Bilguun Enkhjin Munkhbat Nomin Temuulen Anu Ganbold Saruul Tuvshin Delger Batbayar Khulan Bayarsaikhan Amar Erdene Sarnai Otgon Bolor Chinguun Dulguun Uuganbayar Ariun Zaya Misheel Solongo Tenger Naran Bilegt Tsengel Oyun Tugs Baatar'.split(
    ' ',
  )
let id = 0
export const departments = Object.entries(shifts)
  .filter(([, rows]) => rows.length)
  .map(([name, rows]) => ({
    name,
    employees: rows.map((row) => {
      const i = id++
      return {
        name:
          String.fromCharCode(65 + ((i * 7) % 26)) +
          '.' +
          names[i % names.length],
        phone: '',
        register: 'DE' + (26010001 + i * 2371),
        days: row.split(','),
      }
    }),
  }))

/** Bundled sample team, used until a manager saves their own roster. */
export const sampleRoster = {
  departments: departments.map((g) => g.name),
  workers: departments.flatMap((g) =>
    g.employees.map((w) => ({
      department: g.name,
      surname: w.name.slice(0, 2),
      givenName: w.name.slice(2),
      register: w.register,
      phone: w.phone,
    })),
  ),
}
