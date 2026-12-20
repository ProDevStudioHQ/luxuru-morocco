"use client";

import { startTransition, useActionState, useEffect, useMemo, useRef, type FormEvent } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { live, pageIsOutdated, type ActionName } from "@/lib/live-action";

/**
 * useActionState for the shop's forms. What the client typed stays when something is refused (React empties a form
 * after every action), and a lost connection shows a message in the form instead of replacing the whole page.
 */
export function useFormAction<S extends object>(name: ActionName, action: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  const { dict } = useShop();
  const form = useRef<HTMLFormElement>(null);
  const text = dict.common.errorGeneric;
  const safe = useMemo(() => {
    const send = live(name, action);
    return async (prev: S, fd: FormData): Promise<S> => {
      try {
        return await send(prev, fd);
      } catch (e) {
        // redirect() and friends must reach Next.js.
        if (String((e as { digest?: unknown })?.digest ?? "").startsWith("NEXT_")) throw e;
        return { ...prev, ok: false, errors: undefined, message: text, error: text };
      }
    };
  }, [name, action, text]);
  const [state, dispatch, pending] = useActionState<S, FormData>(safe as (prev: Awaited<S>, fd: FormData) => Promise<S>, initial as Awaited<S>);

  // Saved: back to the stored values. An outdated page has no new values from the server, so it keeps what was typed.
  useEffect(() => { if ((state as { ok?: boolean }).ok && !pageIsOutdated()) form.current?.reset(); }, [state]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    form.current = e.currentTarget;
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return [state, { action: dispatch, onSubmit }, pending] as const;
}
