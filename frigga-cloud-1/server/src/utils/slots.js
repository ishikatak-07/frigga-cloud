const MS_PER_MINUTE = 60 * 1000;
const SLOT_MINUTES = 30;
const SLOT_MS = SLOT_MINUTES * MS_PER_MINUTE;

function parseUtcIso(value) {
  return new Date(value);
}

function rangesOverlap(startA, endA, startB, endB) {
  return startA.getTime() < endB.getTime() && endA.getTime() > startB.getTime();
}

function buildBookingSlots(start, end) {
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (startMs % SLOT_MS !== 0 || endMs % SLOT_MS !== 0) {
    return null;
  }
  const slots = [];
  for (let ms = startMs; ms < endMs; ms += SLOT_MS) {
    slots.push(new Date(ms));
  }
  return slots;
}

function getUtcDayBounds(dateStr) {
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * MS_PER_MINUTE);
  return { dayStart, dayEnd };
}

function getAvailableSlots({
  date,
  bookings,
  slotMinutes = SLOT_MINUTES,
  openHourUtc = 0,
  closeHourUtc = 24,
}) {
  const { dayStart } = getUtcDayBounds(date);
  const windowStartMs = dayStart.getTime() + openHourUtc * 60 * MS_PER_MINUTE;
  const windowEndMs = dayStart.getTime() + closeHourUtc * 60 * MS_PER_MINUTE;
  const stepMs = slotMinutes * MS_PER_MINUTE;

  const slots = [];
  for (let currentMs = windowStartMs; currentMs + stepMs <= windowEndMs; currentMs += stepMs) {
    const slotStart = new Date(currentMs);
    const slotEnd = new Date(currentMs + stepMs);

    const isOccupied = bookings.some((booking) =>
      rangesOverlap(slotStart, slotEnd, new Date(booking.startTime), new Date(booking.endTime))
    );

    if (!isOccupied) {
      slots.push({
        startTime: slotStart.toISOString(),
        endTime: slotEnd.toISOString(),
      });
    }
  }

  return slots;
}

module.exports = {
  SLOT_MINUTES,
  parseUtcIso,
  rangesOverlap,
  buildBookingSlots,
  getUtcDayBounds,
  getAvailableSlots,
};
