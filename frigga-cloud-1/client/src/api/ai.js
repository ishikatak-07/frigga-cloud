import api from './client';
import { getLocalTimezoneLabel } from '../lib/time';

export async function sendAiMessage(message, history = []) {
  const now = new Date();
  const localNow = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const { data } = await api.post('/ai/chat', {
    message,
    history: history.slice(-10),
    timezone: getLocalTimezoneLabel(),
    tzOffsetMinutes: now.getTimezoneOffset(),
    localNow,
  });
  return data.data;
}
