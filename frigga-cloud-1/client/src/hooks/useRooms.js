import { useState, useEffect, useCallback } from 'react';
import { fetchRooms } from '../api/rooms';
import { parseApiError } from '../lib/errors';

export function useRooms(filters = {}) {
  const [rooms, setRooms] = useState([]);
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
    fetchRooms(JSON.parse(filterKey))
      .then((data) => {
        if (active) {
          setRooms(data);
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

  return { rooms, loading, error, reload };
}
