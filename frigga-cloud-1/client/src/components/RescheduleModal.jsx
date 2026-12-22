import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import Modal from './ui/Modal';
import Input from './ui/Input';
import Skeleton from './ui/Skeleton';
import ErrorState from './ui/ErrorState';
import SlotTimeline from './SlotTimeline';
import BookingForm from './BookingForm';
import { useRoomAvailability } from '../hooks/useRoomAvailability';
import { rescheduleBooking } from '../api/bookings';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import {
  buildDayTimelineSlots,
  findNearestFreeSlots,
  getTodayLocalDate,
  getLocalDateFromIso,
} from '../lib/time';

function RescheduleForm({ booking, onClose, onRescheduled }) {
  const [date, setDate] = useState(() => getLocalDateFromIso(booking.startTime));
  const [selection, setSelection] = useState(() => ({
    startTime: booking.startTime,
    endTime: booking.endTime,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(null);

  const roomId = booking.room?._id || booking.room;
  const { availability, loading, error, reload } = useRoomAvailability(roomId, date);

  const timelineSlots = useMemo(() => {
    const isSameDay = getLocalDateFromIso(booking.startTime) === date;
    return buildDayTimelineSlots(
      date,
      availability?.availableSlots || [],
      isSameDay ? booking : null
    );
  }, [date, availability, booking]);

  async function handleSubmit(values, setError) {
    if (!selection) return;
    setSubmitting(true);
    setConflict(null);
    try {
      await rescheduleBooking(booking._id, {
        startTime: selection.startTime,
        endTime: selection.endTime,
        title: values.title,
      });
      toast.success('Booking rescheduled');
      onRescheduled();
      onClose();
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
          message: 'That time was just taken. Your original booking is still confirmed.',
          suggestions,
        });
        reload();
      } else {
        applyFieldErrors(parsed.fieldErrors, setError);
        toast.error(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="max-w-xs">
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

      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {Array.from({ length: 12 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <SlotTimeline
          slots={timelineSlots}
          selection={selection}
          onSelect={(next) => {
            setSelection(next);
            setConflict(null);
          }}
          compact
        />
      )}

      <div className="border-t border-border pt-5">
        <BookingForm
          selection={selection}
          conflict={conflict}
          submitting={submitting}
          defaultTitle={booking.title || ''}
          submitLabel="Save new time"
          onSubmit={handleSubmit}
          onPickSuggestion={(slot) => setSelection(slot)}
          onClearConflict={() => setConflict(null)}
          onClearSelection={() => {
            setSelection(null);
            setConflict(null);
          }}
        />
      </div>
    </div>
  );
}

export default function RescheduleModal({ booking, open, onClose, onRescheduled }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reschedule booking"
      description={
        booking?.room?.name
          ? `${booking.room.name} — extend or move to a new 30-minute slot`
          : undefined
      }
      size="lg"
    >
      {open && booking && (
        <RescheduleForm
          key={booking._id}
          booking={booking}
          onClose={onClose}
          onRescheduled={onRescheduled}
        />
      )}
    </Modal>
  );
}
