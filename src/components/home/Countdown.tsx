"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = (cb: () => void) => { const t = setInterval(cb, 1000); return () => clearInterval(t); };
const now = () => Math.floor(Date.now() / 1000);

/** An offer with its real end date. The whole part disappears when the time is over. */
export function Countdown({ until, labels, className, panel, image, after, children }: { until: string; labels: [string, string, string, string]; className: string; panel: string; image?: ReactNode; after: ReactNode; children: ReactNode }) {
  const t = useSyncExternalStore(subscribe, now, () => null);
  const left = t === null ? null : Math.floor(new Date(until).getTime() / 1000) - t;
  if (left !== null && left <= 0) return null;
  const parts = left === null ? ["–", "–", "–", "–"] : [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map(String);
  return (
    <section className={className}>
      <div className={panel}>
        {image}
        <div>
          {children}
          <dl className="mt-6 inline-grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-live="off">
            {parts.map((v, i) => (
              <div key={labels[i]} className="flex min-w-16 flex-col-reverse rounded-2xl border border-current/20 px-3 py-3 text-center sm:min-w-20">
                <dt className="text-xs opacity-80">{labels[i]}</dt>
                <dd className="text-2xl font-semibold tabular-nums sm:text-3xl">{v.padStart(2, "0")}</dd>
              </div>
            ))}
          </dl>
          {after}
        </div>
      </div>
    </section>
  );
}
