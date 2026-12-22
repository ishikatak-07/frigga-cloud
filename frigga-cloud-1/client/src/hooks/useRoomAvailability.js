import { useState, useEffect, useCallback } from 'react';
import { fetchRoomAvailability } from '../api/rooms';
import { parseApiError } from '../lib/errors';
import { getUtcDatesForLocalDay } from '../lib/time';

export function useRoomAvailability(roomId, date) {
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!roomId || !date) return undefined;
    let active = true;
    const utcDates = getUtcDatesForLocalDay(date);

    Promise.all(utcDates.map((d) => fetchRoomAvailability(roomId, d, 30)))
      .then((results) => {
        if (active) {
          const mergedSlots = results.flatMap((res) => res.availableSlots || []);
          const uniqueSlots = Array.from(
            new Map(mergedSlots.map((slot) => [slot.startTime, slot])).values()
          );
          setAvailability({
            roomId,
            date,
            slotMinutes: 30,
            availableSlots: uniqueSlots,
          });
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(parseApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [roomId, date, refreshTick]);

  return { availability, loading, error, reload };
}
