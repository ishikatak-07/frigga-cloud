import api from './client';

export async function fetchRooms(params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await api.get('/rooms', { params: cleaned });
  return data.data;
}

export async function fetchRoom(roomId) {
  const { data } = await api.get(`/rooms/${roomId}`);
  return data.data;
}

export async function fetchRoomAvailability(roomId, date, slotMinutes = 30) {
  const { data } = await api.get(`/rooms/${roomId}/availability`, {
    params: { date, slotMinutes },
  });
  return data.data;
}

export async function createRoom(payload) {
  const { data } = await api.post('/rooms', payload);
  return data.data;
}

export async function updateRoom(roomId, payload) {
  const { data } = await api.patch(`/rooms/${roomId}`, payload);
  return data.data;
}

export async function deleteRoom(roomId) {
  const { data } = await api.delete(`/rooms/${roomId}`);
  return data.data;
}
