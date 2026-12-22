import { forwardRef, useId } from 'react';
import clsx from 'clsx';

const Select = forwardRef(function Select(
  { label, error, id: providedId, className, children, ...props },
  ref
) {
  const generatedId = useId();
  const id = providedId || generatedId;

  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={clsx(
          'min-h-[44px] w-full rounded-sm border bg-surface px-3 text-sm text-ink transition-colors duration-150 ease-out',
          error ? 'border-danger' : 'border-border hover:border-border-strong focus:border-accent'
        )}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
});

export default Select;
