import clsx from 'clsx';

export default function Skeleton({ className }) {
  return (
    <div
      className={clsx('animate-pulse rounded-sm bg-surface-muted', className)}
      aria-hidden="true"
    />
  );
}
