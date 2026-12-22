const DAY = 24 * 60 * 60 * 1000

function daysUntilDate(from: Date, month: number, day: number) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let target = new Date(from.getFullYear(), month, day)
  if (target < today) target = new Date(from.getFullYear() + 1, month, day)
  return Math.round((target.getTime() - today.getTime()) / DAY)
}

// The countdown in its two parts: 3, "sleeps till Christmas". Whole calendar
// days, so it rolls over at midnight. After Christmas it counts to New Year,
// then to next Christmas; on the days themselves there's no figure.
export function christmasCountdown(date: Date): { figure: number | null, words: string } {
  const christmas = daysUntilDate(date, 11, 25)
  if (christmas === 0) return { figure: null, words: 'Merry Christmas!' }
  if (date.getMonth() === 0 && date.getDate() === 1) return { figure: null, words: 'Happy New Year!' }
  if (date.getMonth() === 11 && date.getDate() > 25) {
    const newYear = daysUntilDate(date, 0, 1)
    return { figure: newYear, words: `${newYear === 1 ? 'day' : 'days'} till New Year` }
  }
  return { figure: christmas, words: `${christmas === 1 ? 'sleep' : 'sleeps'} till Christmas` }
}

// The day of an advent calendar it is: 1 to 25 in December, 0 before it
// (every door still shut) and 25 once Christmas has been, until New Year
export function adventDay(date: Date): number {
  return date.getMonth() === 11 ? Math.min(25, date.getDate()) : 0
}
