import { useState, useEffect, useCallback } from 'react';
import { fetchBookingHistory } from '../api/bookings';
import { parseApiError } from '../lib/errors';

export function useBookingHistory(bookingId, open) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!bookingId || !open) return undefined;
    let active = true;
    fetchBookingHistory(bookingId)
      .then((data) => {
        if (active) {
          setEvents(data);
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
  }, [bookingId, open, refreshTick]);

  return { events, loading, error, reload };
}
