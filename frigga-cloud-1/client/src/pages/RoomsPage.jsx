import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowUpRight, MapPin, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { useRooms } from '../hooks/useRooms';
import { createBooking } from '../api/bookings';
import { bookingTitleSchema } from '../lib/validators';
import { ROOM_TYPES, getRoomTypeLabel } from '../lib/rooms';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import {
  buildTimeOptions,
  getTodayLocalDate,
  localDateTimeToUtcIso,
  isFutureIso,
  formatLocalRange,
} from '../lib/time';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Skeleton from '../components/ui/Skeleton';
import ErrorState from '../components/ui/ErrorState';

const ALL_TIME_OPTIONS = buildTimeOptions();
const START_TIME_OPTIONS = ALL_TIME_OPTIONS.slice(0, -1);

function getRoomFloor(room) {
  if (typeof room.floor === 'number') return room.floor;
  const match = room.location?.match(/(\d+)/) || room.name?.match(/FLOOR-(\d+)/i);
  return match ? Number(match[1]) : 1;
}

export default function RoomsPage() {
  const navigate = useNavigate();
  const { rooms, loading, error, reload } = useRooms();

  const [resourceType, setResourceType] = useState('all');
  const [floor, setFloor] = useState('all');
  const [roomId, setRoomId] = useState('');
  const [date, setDate] = useState(getTodayLocalDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [submitting, setSubmitting] = useState(false);
  const [bookedPopup, setBookedPopup] = useState(null);
  const [timeError, setTimeError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookingTitleSchema),
    defaultValues: { title: '' },
  });

  const floorOptions = useMemo(() => {
    const unique = new Set(rooms.map((room) => getRoomFloor(room)));
    return Array.from(unique).sort((a, b) => a - b);
  }, [rooms]);

  const filteredRooms = useMemo(
    () =>
      rooms.filter((room) => {
        const matchesType = resourceType === 'all' || (room.type || 'meeting_room') === resourceType;
        const matchesFloor = floor === 'all' || String(getRoomFloor(room)) === floor;
        return matchesType && matchesFloor;
      }),
    [rooms, resourceType, floor]
  );

  const selectedRoom = useMemo(() => {
    if (filteredRooms.length === 0) return null;
    return filteredRooms.find((room) => room._id === roomId) || filteredRooms[0];
  }, [filteredRooms, roomId]);

  const endTimeOptions = useMemo(
    () => ALL_TIME_OPTIONS.filter((opt) => opt.value > startTime),
    [startTime]
  );

  function handleStartChange(nextStart) {
    setStartTime(nextStart);
    setTimeError(null);
    if (endTime <= nextStart) {
      const nextValidEnd = ALL_TIME_OPTIONS.find((opt) => opt.value > nextStart);
      if (nextValidEnd) setEndTime(nextValidEnd.value);
    }
  }

  async function onSubmit(values) {
    setTimeError(null);

    if (!selectedRoom) {
      toast.error('Select an available room to book');
      return;
    }

    if (endTime <= startTime) {
      setTimeError('End time must be after start time');
      return;
    }

    const startIso = localDateTimeToUtcIso(date, startTime);
    const endIso = localDateTimeToUtcIso(date, endTime);

    if (!isFutureIso(startIso)) {
      setTimeError('Start time must be in the future');
      return;
    }

    setSubmitting(true);
    try {
      await createBooking({
        roomId: selectedRoom._id,
        title: values.title,
        startTime: startIso,
        endTime: endIso,
      });
      toast.success(`Booked ${selectedRoom.name}`);
      navigate('/bookings');
    } catch (err) {
      const parsed = parseApiError(err);
      if (parsed.status === 409) {
        setBookedPopup({
          roomName: selectedRoom.name,
          date,
          rangeLabel: formatLocalRange(startIso, endIso),
          message: parsed.message || 'Room is already booked for the selected time',
        });
      } else {
        applyFieldErrors(parsed.fieldErrors, setError);
        toast.error(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <h1 className="text-3xl sm:text-4xl font-medium text-ink">Book a space</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Filter by resource type, floor, and name, then choose a 30-minute slot between 7:00 AM and 8:00 PM.
        </p>
      </div>

      {loading ? (
        <div className="rounded-md border border-border bg-surface p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
          <Skeleton className="h-12 w-40" />
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="lg:col-span-8 rounded-md border border-border bg-surface p-5 sm:p-6 shadow-subtle space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                label="Resource type"
                value={resourceType}
                onChange={(e) => {
                  setResourceType(e.target.value);
                  setRoomId('');
                }}
              >
                <option value="all">All types</option>
                {ROOM_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>

              <Select
                label="Floor"
                value={floor}
                onChange={(e) => {
                  setFloor(e.target.value);
                  setRoomId('');
                }}
              >
                <option value="all">All floors</option>
                {floorOptions.map((num) => (
                  <option key={num} value={String(num)}>
                    Floor {num}
                  </option>
                ))}
              </Select>

              <Select
                label="Room name"
                value={selectedRoom?._id || ''}
                onChange={(e) => setRoomId(e.target.value)}
                disabled={filteredRooms.length === 0}
              >
                {filteredRooms.length === 0 ? (
                  <option value="">No rooms match</option>
                ) : (
                  filteredRooms.map((room) => (
                    <option key={room._id} value={room._id}>
                      {room.name}
                    </option>
                  ))
                )}
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Date"
                type="date"
                min={getTodayLocalDate()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTimeError(null);
                }}
              />

              <Select
                label="Start time"
                value={startTime}
                onChange={(e) => handleStartChange(e.target.value)}
              >
                {START_TIME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>

              <Select
                label="End time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setTimeError(null);
                }}
              >
                {endTimeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            {timeError && (
              <p role="alert" className="text-xs text-danger">
                {timeError}
              </p>
            )}

            <Input
              label="Meeting title"
              placeholder="e.g. Sprint sync"
              error={errors.title?.message}
              {...register('title')}
            />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="submit"
                loading={submitting}
                disabled={submitting || !selectedRoom}
                className="min-w-[160px]"
              >
                {submitting ? 'Booking...' : 'Book space'}
              </Button>

              {selectedRoom && (
                <Link
                  to={`/rooms/${selectedRoom._id}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-3 text-sm font-medium text-ink-muted hover:text-accent transition-colors duration-150"
                >
                  View day timeline
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </form>

          <aside className="lg:col-span-4 rounded-md border border-border bg-surface-muted/60 p-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-ink-muted">Selected space</p>
              <p className="mt-1 font-mono text-lg font-medium text-ink">
                {selectedRoom ? selectedRoom.name : 'None'}
              </p>
              {selectedRoom && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                  <Layers className="h-3.5 w-3.5" />
                  {getRoomTypeLabel(selectedRoom.type)}
                </p>
              )}
            </div>

            {selectedRoom ? (
              <div className="space-y-2 border-t border-border pt-4 text-sm text-ink-muted">
                <p className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-ink-subtle" />
                  {selectedRoom.location}
                </p>
                {selectedRoom.amenities?.length > 0 && (
                  <p className="text-xs text-ink-subtle">
                    {selectedRoom.amenities.join(' · ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="border-t border-border pt-4 text-xs text-danger">
                No rooms match the selected type and floor.
              </p>
            )}

            <p className="border-t border-border pt-4 font-mono text-xs text-ink-muted tabular-nums">
              {filteredRooms.length} matching · 7:00 AM - 8:00 PM
            </p>
          </aside>
        </div>
      )}

      <Modal
        open={Boolean(bookedPopup)}
        onClose={() => setBookedPopup(null)}
        title="Room already booked"
        size="sm"
      >
        {bookedPopup && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-sm border border-danger/25 bg-danger-soft p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <div className="space-y-1 text-sm">
                <p className="font-medium text-ink">
                  {bookedPopup.roomName} is unavailable for that slot.
                </p>
                <p className="font-mono text-xs text-ink-muted tabular-nums">
                  {bookedPopup.date} · {bookedPopup.rangeLabel}
                </p>
              </div>
            </div>

            <p className="text-sm text-ink-muted">
              Choose a different timing, floor, or room and try again.
            </p>

            <div className="flex justify-end">
              <Button onClick={() => setBookedPopup(null)}>
                Choose another time
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
