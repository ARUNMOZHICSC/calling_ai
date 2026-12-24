const formatterCache = new Map();

function formatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }));
  }
  return formatterCache.get(timeZone);
}

export function zonedParts(date, timeZone) {
  const parts = formatter(timeZone).formatToParts(date);
  const values = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  if (values.hour === 24) values.hour = 0;
  return values;
}

function offsetAt(date, timeZone) {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export function zonedDateToUtc(year, month, day, hour = 0, minute = 0, second = 0, timeZone) {
  const desired = Date.UTC(year, month - 1, day, hour, minute, second);
  let candidate = desired;
  for (let index = 0; index < 3; index += 1) {
    candidate = desired - offsetAt(new Date(candidate), timeZone);
  }
  return new Date(candidate);
}

export function dayRange(date, timeZone) {
  const parts = zonedParts(date, timeZone);
  const start = zonedDateToUtc(parts.year, parts.month, parts.day, 0, 0, 0, timeZone);
  const nextDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  const nextParts = zonedParts(nextDay, timeZone);
  const end = zonedDateToUtc(nextParts.year, nextParts.month, nextParts.day, 0, 0, 0, timeZone);
  return { start, end };
}

export function minutesFromTime(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isQuietHours(date, timeZone, start, end) {
  const startMinutes = minutesFromTime(start);
  const endMinutes = minutesFromTime(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return false;
  const parts = zonedParts(date, timeZone);
  const current = parts.hour * 60 + parts.minute;
  if (startMinutes < endMinutes) return current >= startMinutes && current < endMinutes;
  return current >= startMinutes || current < endMinutes;
}

export function nextOutsideQuietHours(date, timeZone, start, end) {
  let candidate = new Date(date);
  for (let index = 0; index < 52; index += 1) {
    if (!isQuietHours(candidate, timeZone, start, end)) return candidate;
    candidate = new Date(candidate.getTime() + 30 * 60 * 1000);
  }
  return new Date(date.getTime() + 24 * 60 * 60 * 1000);
}
