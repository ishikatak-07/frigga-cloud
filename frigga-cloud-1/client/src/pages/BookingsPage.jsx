import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, History, CalendarRange, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { useBookings } from '../hooks/useBookings';
import { cancelBooking } from '../api/bookings';
import { parseApiError } from '../lib/errors';
import { formatLocalDate, formatLocalRange, formatDuration } from '../lib/time';
import { getRoomTypeLabel } from '../lib/rooms';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import RescheduleModal from '../components/RescheduleModal';
import HistoryModal from '../components/HistoryModal';

const TABS = [
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' },
];

export default function BookingsPage() {
  const [statusFilter, setStatusFilter] = useState('confirmed');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const filters = useMemo(
    () => (statusFilter === 'all' ? {} : { status: statusFilter }),
    [statusFilter]
  );

  const { bookings, loading, error, reload } = useBookings(filters);

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget._id);
      toast.success('Booking cancelled');
      setCancelTarget(null);
      reload();
    } catch (err) {
      const parsed = parseApiError(err);
      toast.error(parsed.message);
      reload();
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl font-medium text-ink">My bookings</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Review upcoming reservations, reschedule times, or inspect event history.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter bookings by status"
          className="inline-flex rounded-sm border border-border bg-surface p-1 self-start"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={clsx(
                'min-h-[36px] rounded-[3px] px-3.5 text-sm font-medium transition-colors duration-150 cursor-pointer',
                statusFilter === tab.id
                  ? 'bg-accent text-white'
                  : 'text-ink-muted hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={
            statusFilter === 'all'
              ? 'No bookings yet'
              : `No ${statusFilter} bookings`
          }
          description="Reserve a room from the directory to see your schedule here."
          action={
            <Link to="/rooms">
              <Button size="sm">Browse rooms</Button>
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-border border border-border bg-surface rounded-md shadow-subtle">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'confirmed';
            return (
              <li
                key={booking._id}
                className="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-medium text-ink truncate">
                      {booking.title}
                    </h2>
                    <span
                      className={clsx(
                        'inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium',
                        isConfirmed
                          ? 'bg-success-soft text-success'
                          : 'bg-surface-muted text-ink-muted'
                      )}
                    >
                      {isConfirmed ? 'Confirmed' : 'Cancelled'}
                    </span>
                  </div>

                  <p className="text-sm text-ink-muted">
                    {booking.room?.name || 'Room'}
                    {booking.room?.type ? ` · ${getRoomTypeLabel(booking.room.type)}` : ''}
                    {booking.room?.location ? ` · ${booking.room.location}` : ''}
                  </p>

                  <p className="font-mono text-xs text-ink tabular-nums">
                    {formatLocalDate(booking.startTime)} ·{' '}
                    {formatLocalRange(booking.startTime, booking.endTime)}{' '}
                    <span className="text-ink-muted">
                      ({formatDuration(booking.startTime, booking.endTime)})
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHistoryTarget(booking)}
                  >
                    <History className="h-4 w-4" />
                    History
                  </Button>

                  {isConfirmed && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setRescheduleTarget(booking)}
                      >
                        <CalendarRange className="h-4 w-4" />
                        Reschedule
                      </Button>
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        onClick={() => setCancelTarget(booking)}
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RescheduleModal
        booking={rescheduleTarget}
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={reload}
      />

      <HistoryModal
        booking={historyTarget}
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
      />

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel booking"
        description={
          cancelTarget
            ? `Release ${formatLocalRange(
                cancelTarget.startTime,
                cancelTarget.endTime
              )} in ${cancelTarget.room?.name || 'this room'}?`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setCancelTarget(null)}
            disabled={cancelling}
          >
            Keep booking
          </Button>
          <Button variant="danger" loading={cancelling} onClick={confirmCancel}>
            {cancelling ? 'Cancelling...' : 'Cancel booking'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
