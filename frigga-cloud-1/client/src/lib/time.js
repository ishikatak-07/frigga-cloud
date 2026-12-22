import { format, addMinutes, parseISO, differenceInMinutes } from 'date-fns';

export const SLOT_MINUTES = 30;
export const OPEN_HOUR_UTC = 7;
export const CLOSE_HOUR_UTC = 20;
export const OPEN_HOUR_LOCAL = 7;
export const CLOSE_HOUR_LOCAL = 20;

export function getTodayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

export function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalDateFromIso(isoString) {
  if (!isoString) return getTodayLocalDate();
  return format(parseISO(isoString), 'yyyy-MM-dd');
}

export function formatHourLabel(hour, minute) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const displayMin = String(minute).padStart(2, '0');
  return `${displayHour}:${displayMin} ${suffix}`;
}

export function buildTimeOptions({ startHour = OPEN_HOUR_LOCAL, endHour = CLOSE_HOUR_LOCAL } = {}) {
  const options = [];
  for (let hour = startHour; hour <= endHour; hour += 1) {
    for (const minute of [0, 30]) {
      if (hour === endHour && minute === 30) continue;
      const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      options.push({ value, label: formatHourLabel(hour, minute) });
    }
  }
  return options;
}

export function localDateTimeToUtcIso(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

export function isFutureIso(isoString) {
  return new Date(isoString).getTime() > Date.now();
}

export function formatLocalTime(isoString) {
  if (!isoString) return '';
  return format(parseISO(isoString), 'h:mm a');
}

export function formatLocalDate(isoString) {
  if (!isoString) return '';
  return format(parseISO(isoString), 'EEE, d MMM yyyy');
}

export function formatLocalDateTime(isoString) {
  if (!isoString) return '';
  return format(parseISO(isoString), 'd MMM yyyy, h:mm a');
}

export function formatLocalRange(startIso, endIso) {
  if (!startIso || !endIso) return '';
  return `${formatLocalTime(startIso)} – ${formatLocalTime(endIso)}`;
}

export function formatDuration(startIso, endIso) {
  if (!startIso || !endIso) return '';
  const minutes = differenceInMinutes(parseISO(endIso), parseISO(startIso));
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function getUtcDatesForLocalDay(dateStr) {
  const startIso = localDateTimeToUtcIso(dateStr, '07:00');
  const endIso = localDateTimeToUtcIso(dateStr, '19:30');
  const startDate = startIso.slice(0, 10);
  const endDate = endIso.slice(0, 10);
  return startDate === endDate ? [startDate] : [startDate, endDate];
}

export function buildDayTimelineSlots(dateStr, availableSlots = [], ownBooking = null) {
  const freeSet = new Set(availableSlots.map((slot) => slot.startTime));
  const ownStartMs = ownBooking ? new Date(ownBooking.startTime).getTime() : null;
  const ownEndMs = ownBooking ? new Date(ownBooking.endTime).getTime() : null;
  const nowMs = Date.now();

  const [year, month, day] = dateStr.split('-').map(Number);
  const windowStart = new Date(year, month - 1, day, OPEN_HOUR_LOCAL, 0, 0, 0);
  const windowEnd = new Date(year, month - 1, day, CLOSE_HOUR_LOCAL, 0, 0, 0);

  const slots = [];
  for (let cursor = windowStart; cursor < windowEnd; cursor = addMinutes(cursor, SLOT_MINUTES)) {
    const startIso = cursor.toISOString();
    const endIso = addMinutes(cursor, SLOT_MINUTES).toISOString();
    const startMs = cursor.getTime();

    const isOwn =
      ownStartMs !== null && ownEndMs !== null && startMs >= ownStartMs && startMs < ownEndMs;
    const isPast = startMs <= nowMs;
    const isFree = freeSet.has(startIso) || isOwn;

    let state = 'booked';
    if (isPast) {
      state = 'past';
    } else if (isFree) {
      state = 'free';
    }

    slots.push({
      startTime: startIso,
      endTime: endIso,
      localLabel: formatLocalTime(startIso),
      utcLabel: startIso.slice(11, 16),
      state,
      isOwn,
    });
  }

  return slots;
}

export function getContiguousRange(slots, startIso, endIso) {
  const startIdx = slots.findIndex((s) => s.startTime === startIso);
  const endIdx = slots.findIndex((s) => s.startTime === endIso);
  if (startIdx === -1 || endIdx === -1) return null;

  const [from, to] = startIdx <= endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
  const slice = slots.slice(from, to + 1);
  if (slice.some((slot) => slot.state !== 'free')) {
    return null;
  }

  return {
    startTime: slice[0].startTime,
    endTime: slice[slice.length - 1].endTime,
  };
}

export function findNearestFreeSlots(slots, targetStartIso, durationSlots = 1, limit = 3) {
  const targetIdx = Math.max(
    0,
    slots.findIndex((s) => s.startTime === targetStartIso)
  );

  const candidates = [];
  for (let i = 0; i <= slots.length - durationSlots; i += 1) {
    const slice = slots.slice(i, i + durationSlots);
    if (slice.every((slot) => slot.state === 'free')) {
      candidates.push({
        startTime: slice[0].startTime,
        endTime: slice[slice.length - 1].endTime,
        distance: Math.abs(i - targetIdx),
      });
    }
  }

  return candidates
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ startTime, endTime }) => ({ startTime, endTime }));
}

export function getLocalTimezoneLabel() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'local time';
  }
}
