import clsx from 'clsx';
import { X } from 'lucide-react';
import { getContiguousRange, formatLocalTime, getLocalTimezoneLabel } from '../lib/time';

export default function SlotTimeline({
  slots,
  selection,
  onSelect,
  compact = false,
}) {
  const tz = getLocalTimezoneLabel();

  const selectedStartMs = selection ? new Date(selection.startTime).getTime() : null;
  const selectedEndMs = selection ? new Date(selection.endTime).getTime() : null;

  function isSelected(slot) {
    if (selectedStartMs === null || selectedEndMs === null) return false;
    const ms = new Date(slot.startTime).getTime();
    return ms >= selectedStartMs && ms < selectedEndMs;
  }

  function handleSlotClick(slot) {
    if (slot.state !== 'free') return;

    if (!selection) {
      onSelect({ startTime: slot.startTime, endTime: slot.endTime });
      return;
    }

    if (selection.startTime === slot.startTime && selection.endTime === slot.endTime) {
      onSelect(null);
      return;
    }

    if (isSelected(slot)) {
      if (slot.startTime === selection.startTime) {
        onSelect({ startTime: slot.endTime, endTime: selection.endTime });
      } else if (slot.endTime === selection.endTime) {
        onSelect({ startTime: selection.startTime, endTime: slot.startTime });
      } else {
        onSelect(null);
      }
      return;
    }

    const selectionStart = selection.startTime;
    const selectionLastSlotStart = slots.find((s) => s.endTime === selection.endTime)?.startTime;

    if (new Date(slot.startTime).getTime() > new Date(selectionStart).getTime()) {
      const range = getContiguousRange(slots, selectionStart, slot.startTime);
      if (range) {
        onSelect(range);
        return;
      }
    } else if (selectionLastSlotStart) {
      const range = getContiguousRange(slots, slot.startTime, selectionLastSlotStart);
      if (range) {
        onSelect(range);
        return;
      }
    }

    onSelect({ startTime: slot.startTime, endTime: slot.endTime });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="font-mono tabular-nums">7:00 AM – 8:00 PM ({tz})</span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] border border-slot-free-border bg-slot-free" />
            Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] border border-slot-booked-border bg-slot-booked" />
            Booked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] bg-slot-selected" />
            Selected
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div
          role="group"
          aria-label="30-minute availability timeline"
          className={clsx(
            'grid gap-1.5',
            compact
              ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6'
              : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-7'
          )}
        >
          {slots.map((slot) => {
            const selected = isSelected(slot);
            const disabled = slot.state !== 'free';

            return (
              <button
                key={slot.startTime}
                type="button"
                disabled={disabled}
                onClick={() => handleSlotClick(slot)}
                aria-pressed={selected}
                aria-label={`${formatLocalTime(slot.startTime)} to ${formatLocalTime(slot.endTime)} — ${
                  selected ? 'selected' : slot.state
                }`}
                className={clsx(
                  'min-h-[50px] rounded-sm border px-2 py-2 text-left transition-colors duration-150 ease-out flex flex-col justify-between',
                  selected &&
                    'border-accent bg-slot-selected text-white cursor-pointer',
                  !selected &&
                    slot.state === 'free' &&
                    'border-slot-free-border bg-slot-free text-ink hover:border-accent hover:bg-accent-soft cursor-pointer',
                  !selected &&
                    slot.state === 'booked' &&
                    'border-slot-booked-border bg-slot-booked text-slot-booked-ink cursor-not-allowed',
                  !selected &&
                    slot.state === 'past' &&
                    'border-border bg-slot-past text-ink-subtle cursor-not-allowed opacity-60'
                )}
              >
                <span className="font-mono text-[11px] font-medium tabular-nums whitespace-nowrap">
                  {slot.localLabel}
                </span>
                <span
                  className={clsx(
                    'text-[10px] leading-none mt-1',
                    selected
                      ? 'text-white/85'
                      : slot.state === 'booked'
                      ? 'text-slot-booked-ink'
                      : 'text-ink-muted'
                  )}
                >
                  {selected
                    ? 'Selected'
                    : slot.isOwn && slot.state === 'free'
                    ? 'Current'
                    : slot.state === 'free'
                    ? 'Free'
                    : slot.state === 'booked'
                    ? 'Booked'
                    : 'Past'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          Click a free slot to start, click another to extend, or click a selected slot to unselect.
        </p>
        {selection && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-ink-muted hover:border-border-strong hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Clear selection
          </button>
        )}
      </div>
    </div>
  );
}
