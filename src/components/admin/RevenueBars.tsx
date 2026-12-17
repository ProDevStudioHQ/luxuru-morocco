/** Minimal accessible bar chart (server-rendered SVG, no chart library). */
export function RevenueBars({ data, format }: { data: { day: string; total: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const w = 100 / Math.max(1, data.length);
  const total = data.reduce((s, d) => s + d.total, 0);
  return (
    <figure>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label={`Daily confirmed revenue, ${data.length} days, total ${format(total)}`}>
        <line x1="0" y1="39.8" x2="100" y2="39.8" stroke="var(--color-line)" strokeWidth="0.3" />
        {data.map((d, i) => {
          const h = (d.total / max) * 38;
          return <rect key={d.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} fill="var(--color-primary)" rx="0.3"><title>{`${d.day}: ${format(d.total)}`}</title></rect>;
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted"><span>{data[0]?.day}</span><span>Peak {format(max === 1 ? 0 : max)}</span><span>{data.at(-1)?.day}</span></figcaption>
    </figure>
  );
}
