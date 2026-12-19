/** Shimmer placeholders shown while a catalog page streams in (same card proportions → no layout shift). */
export function GridSkeleton({ count = 8, banner = true }: { count?: number; banner?: boolean }) {
  return (
    <div className="container-lm pb-16" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {banner && <div className="skeleton mt-4 h-40 rounded-[28px] sm:h-48" />}
      <div className="mt-8 grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="rounded-[26px] border border-tint-deep bg-tint p-2 sm:p-2.5">
            <div className="skeleton aspect-[var(--card-ratio)] rounded-[20px]" />
            <div className="skeleton mt-4 h-4 w-3/4" />
            <div className="skeleton mt-2 h-3 w-1/2" />
            <div className="mt-5 flex items-center justify-between"><div className="skeleton h-5 w-20" /><div className="skeleton size-10 rounded-xl" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
