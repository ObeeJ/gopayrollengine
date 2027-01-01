export function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card-surface rounded-xl border border-line min-w-0 bg-white p-5 sm:p-6 ${className}`}>
      {title && <h2 className="mb-4 text-lg font-semibold tracking-tight text-dark">{title}</h2>}
      {children}
    </section>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-brand-soft ${className}`} aria-hidden="true" />;
}

export function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-danger">
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="cursor-pointer font-bold underline">
          Try again
        </button>
      )}
    </div>
  );
}
