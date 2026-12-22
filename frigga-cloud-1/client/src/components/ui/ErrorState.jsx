import { AlertCircle } from 'lucide-react';
import Button from './Button';

export default function ErrorState({ title = 'Could not load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-md border border-danger/25 bg-danger-soft px-6 py-10 text-center"
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-surface text-danger border border-danger/20">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="text-base font-medium text-ink">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-ink-muted">{message}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
