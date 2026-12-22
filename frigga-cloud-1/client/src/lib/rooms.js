export const ROOM_TYPES = [
  { value: 'meeting_room', label: 'Meeting room' },
  { value: 'boardroom', label: 'Boardroom' },
  { value: 'focus_pod', label: 'Focus pod' },
  { value: 'individual_room', label: 'Individual room' },
  { value: 'call_room', label: 'Call room' },
];

export const ROOM_TYPE_VALUES = ROOM_TYPES.map((item) => item.value);

export function getRoomTypeLabel(type) {
  return ROOM_TYPES.find((item) => item.value === type)?.label || 'Meeting room';
}
