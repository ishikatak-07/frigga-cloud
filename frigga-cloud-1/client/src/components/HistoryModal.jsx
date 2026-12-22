import { Clock, ArrowRight } from 'lucide-react';
import Modal from './ui/Modal';
import Skeleton from './ui/Skeleton';
import ErrorState from './ui/ErrorState';
import EmptyState from './ui/EmptyState';
import { useBookingHistory } from '../hooks/useBookingHistory';
import { formatLocalDateTime, formatLocalRange } from '../lib/time';

const actionLabels = {
  created: 'Created',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
};

export default function HistoryModal({ booking, open, onClose }) {
  const { events, loading, error, reload } = useBookingHistory(booking?._id, open);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Booking history"
      description={booking ? `${booking.title} — ${booking.room?.name || 'Room'}` : undefined}
      size="md"
    >
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-14 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No history recorded"
          description="Events for this booking will appear here."
        />
      ) : (
        <ol className="space-y-4">
          {events.map((event) => (
            <li
              key={event._id}
              className="relative flex gap-3 border-l border-border pl-4 pb-1"
            >
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-ink">
                    {actionLabels[event.action] || event.action}
                  </p>
                  <time className="font-mono text-xs text-ink-muted tabular-nums">
                    {formatLocalDateTime(event.createdAt)}
                  </time>
                </div>
                <p className="text-xs text-ink-muted">
                  by {event.user?.name || 'User'}
                </p>
                {event.action === 'rescheduled' && event.meta?.previousStartTime && (
                  <p className="inline-flex flex-wrap items-center gap-1.5 font-mono text-xs text-ink tabular-nums pt-0.5">
                    <span className="text-ink-muted">
                      {formatLocalRange(event.meta.previousStartTime, event.meta.previousEndTime)}
                    </span>
                    <ArrowRight className="h-3 w-3 text-ink-muted" />
                    <span>
                      {formatLocalRange(event.meta.newStartTime, event.meta.newEndTime)}
                    </span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
