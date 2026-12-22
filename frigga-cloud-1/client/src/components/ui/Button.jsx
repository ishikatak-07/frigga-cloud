import { forwardRef } from 'react';
import clsx from 'clsx';
import Spinner from './Spinner';

const variants = {
  primary:
    'bg-accent text-white hover:bg-accent-hover border border-transparent shadow-subtle',
  secondary:
    'bg-surface text-ink border border-border hover:border-border-strong hover:bg-surface-muted',
  ghost:
    'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-muted border border-transparent',
  danger:
    'bg-danger text-white hover:opacity-90 border border-transparent',
  dangerOutline:
    'bg-surface text-danger border border-danger/30 hover:bg-danger-soft',
};

const sizes = {
  sm: 'min-h-[36px] px-3 text-sm gap-1.5',
  md: 'min-h-[44px] px-4 text-sm gap-2',
  lg: 'min-h-[48px] px-5 text-base gap-2',
};

const Button = forwardRef(function Button(
  {
    type = 'button',
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    className,
    children,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center rounded-sm font-medium transition-colors duration-150 ease-out cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Spinner className="shrink-0" />}
      {children}
    </button>
  );
});

export default Button;
