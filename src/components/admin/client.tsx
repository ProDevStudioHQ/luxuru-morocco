"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

export function Submit({ children = "Save", className = "btn-primary", confirm }: { children?: ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? "Working…" : children}
    </button>
  );
}
