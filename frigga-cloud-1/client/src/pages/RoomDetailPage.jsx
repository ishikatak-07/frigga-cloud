import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Layers } from 'lucide-react';
import { getRoomTypeLabel } from '../lib/rooms';
import { toast } from 'sonner';
import { fetchRoom } from '../api/rooms';
import { createBooking } from '../api/bookings';
import { useRoomAvailability } from '../hooks/useRoomAvailability';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import {
  getTodayLocalDate,
  buildDayTimelineSlots,
  findNearestFreeSlots,
} from '../lib/time';
import Input from '../components/ui/Input';
import Skeleton from '../components/ui/Skeleton';
import ErrorState from '../components/ui/ErrorState';
import SlotTimeline from '../components/SlotTimeline';
import BookingForm from '../components/BookingForm';

export default function RoomDetailPage() {
  const { id: roomId } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState(null);

  const [date, setDate] = useState(getTodayLocalDate);
  const [selection, setSelection] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(null);

  useEffect(() => {
    let active = true;
    fetchRoom(roomId)
      .then((data) => {
        if (active) {
          setRoom(data);
          setRoomError(null);
        }
      })
      .catch((err) => {
        if (active) setRoomError(parseApiError(err));
      })
      .finally(() => {
        if (active) setRoomLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roomId]);

  const {
    availability,
    loading: availLoading,
    error: availError,
    reload: reloadAvailability,
  } = useRoomAvailability(roomId, date);

  const timelineSlots = useMemo(
    () => buildDayTimelineSlots(date, availability?.availableSlots || []),
    [date, availability]
  );

  async function handleBook(values, setError) {
    if (!selection) return;
    setSubmitting(true);
    setConflict(null);
    try {
      await createBooking({
        roomId,
        title: values.title,
        startTime: selection.startTime,
        endTime: selection.endTime,
      });
      toast.success('Room booked');
      navigate('/bookings');
    } catch (err) {
      const parsed = parseApiError(err);
      if (parsed.status === 409) {
        const durationSlots = Math.max(
          1,
          Math.round(
            (new Date(selection.endTime).getTime() -
              new Date(selection.startTime).getTime()) /
              (30 * 60 * 1000)
          )
        );
        const suggestions = findNearestFreeSlots(
          timelineSlots,
          selection.startTime,
          durationSlots
        );
        setConflict({
          message:
            parsed.message ||
            'Someone booked that slot just before you. Pick another time below.',
          suggestions,
        });
        reloadAvailability();
      } else {
        applyFieldErrors(parsed.fieldErrors, setError);
        toast.error(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (roomLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (roomError) {
    return (
      <div className="space-y-6">
        <Link
          to="/rooms"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to rooms
        </Link>
        <ErrorState
          title={roomError.status === 404 ? 'Room not found' : 'Could not load room'}
          message={roomError.message}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/rooms"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150"
        >
          <ArrowLeft className="h-4 w-4" />
          All rooms
        </Link>

        <div className="mt-3 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-medium text-ink">{room.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-ink-subtle" />
                {getRoomTypeLabel(room.type)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-ink-subtle" />
                {room.location}
              </span>
            </div>
            {room.amenities?.length > 0 && (
              <p className="mt-2 text-xs text-ink-subtle">
                {room.amenities.join(' · ')}
              </p>
            )}
          </div>

          <div className="w-full sm:w-52">
            <Input
              label="Date"
              type="date"
              value={date}
              min={getTodayLocalDate()}
              onChange={(e) => {
                setDate(e.target.value);
                setSelection(null);
                setConflict(null);
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <section
          aria-label="Availability timeline"
          className="lg:col-span-8 rounded-md border border-border bg-surface p-5 sm:p-6 shadow-subtle"
        >
          <h2 className="text-xl font-medium text-ink mb-4">Availability</h2>
          {availLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 gap-1.5">
              {Array.from({ length: 18 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : availError ? (
            <ErrorState message={availError.message} onRetry={reloadAvailability} />
          ) : (
            <SlotTimeline
              slots={timelineSlots}
              selection={selection}
              onSelect={(next) => {
                setSelection(next);
                setConflict(null);
              }}
            />
          )}
        </section>

        <section
          aria-label="Reservation details"
          className="lg:col-span-4 rounded-md border border-border bg-surface p-5 sm:p-6 shadow-subtle lg:sticky lg:top-8"
        >
          <h2 className="text-xl font-medium text-ink mb-4">Reserve</h2>
          <BookingForm
            selection={selection}
            conflict={conflict}
            submitting={submitting}
            onSubmit={handleBook}
            onPickSuggestion={(slot) => setSelection(slot)}
            onClearConflict={() => setConflict(null)}
            onClearSelection={() => {
              setSelection(null);
              setConflict(null);
            }}
          />
        </section>
      </div>
    </div>
  );
}
