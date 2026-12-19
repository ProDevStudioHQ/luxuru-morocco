/** Product page placeholder: gallery + purchase panel shapes, shimmering. */
export default function Loading() {
  return (
    <div className="container-lm grid gap-8 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="skeleton aspect-[var(--card-ratio)] rounded-[var(--radius-lg)]" />
      <div className="space-y-4 pt-2">
        <div className="skeleton h-6 w-32 rounded-full" />
        <div className="skeleton h-12 w-4/5" />
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-8 w-28" />
        <div className="skeleton h-12 w-full rounded-full" />
        <div className="skeleton h-12 w-full rounded-full" />
      </div>
    </div>
  );
}
