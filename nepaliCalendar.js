// Bikram Sambat (B.S.) calendar data and conversion helpers.
//
// Months are 1-based (1 = Baisakh … 12 = Chaitra) everywhere in this module.

export const MONTH_NAMES = [
  'Baisakh', 'Jestha', 'Ashar', 'Shrawan', 'Bhadra', 'Ashoj',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

// Number of days in each month, per B.S. year.
const MONTH_DAYS = {
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

export const MIN_YEAR = 2074;
export const MAX_YEAR = 2090;

const YEAR_DAYS = {};
for (const [year, days] of Object.entries(MONTH_DAYS))
  YEAR_DAYS[year] = days.reduce((sum, d) => sum + d, 0);

// 2074 Baisakh 1 B.S. is 14 April 2017 A.D.
const REF_AD = {year: 2017, month: 3, day: 14}; // JS month (0-based)

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Whole days since the epoch for a calendar date, independent of time zone
// and daylight saving changes.
function _dayNumber(year, month, day) {
  return Math.floor(Date.UTC(year, month, day) / MS_PER_DAY);
}

const REF_DAY_NUMBER = _dayNumber(REF_AD.year, REF_AD.month, REF_AD.day);

export function isSupportedYear(year) {
  return year >= MIN_YEAR && year <= MAX_YEAR;
}

export function daysInMonth(year, month) {
  return MONTH_DAYS[year][month - 1];
}

/**
 * Converts an A.D. date (a JS Date, read in local time) to B.S.
 *
 * @param {Date} date
 * @returns {{year: number, month: number, day: number}|null} null when the
 *   date falls outside the supported range.
 */
export function adToBs(date) {
  let remaining =
    _dayNumber(date.getFullYear(), date.getMonth(), date.getDate()) -
    REF_DAY_NUMBER;

  if (remaining < 0)
    return null;

  for (let year = MIN_YEAR; year <= MAX_YEAR; year++) {
    if (remaining >= YEAR_DAYS[year]) {
      remaining -= YEAR_DAYS[year];
      continue;
    }

    const months = MONTH_DAYS[year];
    for (let i = 0; i < months.length; i++) {
      if (remaining < months[i])
        return {year, month: i + 1, day: remaining + 1};
      remaining -= months[i];
    }
  }

  return null;
}

/**
 * Converts a B.S. date to an A.D. JS Date at local midnight.
 *
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @returns {Date}
 */
export function bsToAd(year, month, day) {
  let offset = day - 1;

  for (let y = MIN_YEAR; y < year; y++)
    offset += YEAR_DAYS[y];

  for (let m = 1; m < month; m++)
    offset += daysInMonth(year, m);

  return new Date(REF_AD.year, REF_AD.month, REF_AD.day + offset);
}

/**
 * Returns the month that is `delta` months away from year/month, or null
 * when it falls outside the supported range.
 *
 * @param {number} year
 * @param {number} month
 * @param {number} delta
 * @returns {{year: number, month: number}|null}
 */
export function addMonths(year, month, delta) {
  const index = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(index / 12);

  if (!isSupportedYear(newYear))
    return null;

  return {year: newYear, month: (index % 12) + 1};
}

export function sameDay(a, b) {
  return !!a && !!b &&
    a.year === b.year && a.month === b.month && a.day === b.day;
}

export function formatDate({year, month, day}) {
  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}
