import api from './client';

export async function fetchBookings(params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await api.get('/bookings', { params: cleaned });
  return data.data;
}

export async function createBooking(payload) {
  const { data } = await api.post('/bookings', payload);
  return data.data;
}

export async function cancelBooking(bookingId) {
  const { data } = await api.patch(`/bookings/${bookingId}/cancel`);
  return data.data;
}

export async function rescheduleBooking(bookingId, payload) {
  const { data } = await api.patch(`/bookings/${bookingId}/reschedule`, payload);
  return data.data;
}

export async function fetchBookingHistory(bookingId) {
  const { data } = await api.get(`/bookings/${bookingId}/history`);
  return data.data;
}
