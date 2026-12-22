import { useState, useEffect, useCallback } from 'react';
import { fetchBookings } from '../api/bookings';
import { parseApiError } from '../lib/errors';

export function useBookings(filters = {}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const filterKey = JSON.stringify(filters);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchBookings(JSON.parse(filterKey))
      .then((data) => {
        if (active) {
          setBookings(data);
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
  }, [filterKey, refreshTick]);

  return { bookings, loading, error, reload };
}
