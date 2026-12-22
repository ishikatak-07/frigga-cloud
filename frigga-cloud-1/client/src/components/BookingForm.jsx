import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CalendarCheck2 } from 'lucide-react';
import { bookingTitleSchema } from '../lib/validators';
import { formatLocalDate, formatLocalRange, formatDuration } from '../lib/time';
import Input from './ui/Input';
import Button from './ui/Button';

export default function BookingForm({
  selection,
  conflict,
  submitting,
  onSubmit,
  onPickSuggestion,
  onClearConflict,
  onClearSelection,
  defaultTitle = '',
  submitLabel = 'Confirm booking',
}) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookingTitleSchema),
    defaultValues: { title: defaultTitle },
  });

  useEffect(() => {
    reset({ title: defaultTitle });
  }, [defaultTitle, reset]);

  async function submitHandler(values) {
    if (!selection) return;
    await onSubmit(values, setError);
  }

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="space-y-4">
      <div className="rounded-md border border-border bg-surface-muted/60 px-4 py-3">
        {selection ? (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink-muted">
                  {formatLocalDate(selection.startTime)}
                </p>
                <p className="font-mono text-sm font-medium text-ink tabular-nums">
                  {formatLocalRange(selection.startTime, selection.endTime)}{' '}
                  <span className="font-sans text-xs font-normal text-ink-muted">
                    ({formatDuration(selection.startTime, selection.endTime)})
                  </span>
                </p>
              </div>
            </div>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="shrink-0 rounded-sm px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink transition-colors duration-150 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            Select a 30-minute slot from the timeline to continue.
          </p>
        )}
      </div>

      {conflict && (
        <div
          role="alert"
          className="rounded-md border border-warning/35 bg-warning-soft p-4 space-y-2.5"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">{conflict.message}</p>
              <p className="text-xs text-ink-muted">
                Your selection has been kept. Choose another open time below or pick a new slot on the timeline.
              </p>
            </div>
          </div>

          {conflict.suggestions?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {conflict.suggestions.map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  onClick={() => {
                    onPickSuggestion(slot);
                    onClearConflict?.();
                  }}
                  className="min-h-[36px] rounded-sm border border-warning/40 bg-surface px-3 font-mono text-xs font-medium text-ink tabular-nums hover:border-accent hover:text-accent transition-colors duration-150 cursor-pointer"
                >
                  {formatLocalRange(slot.startTime, slot.endTime)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <Input
        label="Meeting title"
        placeholder="e.g. Weekly design review"
        error={errors.title?.message}
        {...register('title')}
      />

      <Button
        type="submit"
        loading={submitting}
        disabled={!selection || submitting}
        className="w-full"
      >
        {submitting ? 'Booking...' : submitLabel}
      </Button>
    </form>
  );
}
