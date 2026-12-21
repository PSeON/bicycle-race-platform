const locale = 'en-GB';

// Calendar days have no time zone, so they are read and written in UTC.
const longDay = new Intl.DateTimeFormat(locale, {
  dateStyle: 'long',
  timeZone: 'UTC',
});
const shortDay = new Intl.DateTimeFormat(locale, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const shortDayWithYear = new Intl.DateTimeFormat(locale, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const weekday = new Intl.DateTimeFormat(locale, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "20 December 2026" */
export function formatDay(day: string): string {
  return longDay.format(new Date(day));
}

/** "20 Dec" */
export function formatShortDay(day: string): string {
  return shortDay.format(new Date(day));
}

/** "Sun 20 Dec" */
export function formatWeekday(day: string): string {
  return weekday.format(new Date(day)).replace(',', '');
}

/** "15–23 December 2026", or one date for a race of a single day. */
export function formatDays(start: string, end: string): string {
  return longDay.formatRange(new Date(start), new Date(end));
}

/** "15–23 Dec 2026", or one date for a race of a single day, for narrow places such as lists. */
export function formatShortDays(start: string, end: string): string {
  return shortDayWithYear.formatRange(new Date(start), new Date(end));
}

/** The start time where the viewer is, with the name of the zone: "11:00 CET". */
export function formatStartTime(moment: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(new Date(moment));
}

/** When something changed, where the viewer is: "16 Dec, 20:15". */
export function formatMoment(moment: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(new Date(moment));
}
