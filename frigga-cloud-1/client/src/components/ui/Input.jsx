import { forwardRef, useId } from 'react';
import clsx from 'clsx';

const Input = forwardRef(function Input(
  { label, error, hint, id: providedId, className, inputClassName, ...props },
  ref
) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const errorId = `${id}-error`;

  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        className={clsx(
          'min-h-[44px] w-full rounded-sm border bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 ease-out',
          error
            ? 'border-danger focus-visible:outline-danger'
            : 'border-border hover:border-border-strong focus:border-accent',
          'disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed',
          inputClassName
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
});

export default Input;
