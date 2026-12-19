"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";
import { intlLocale } from "@/lib/i18n/config";
import { WhatsAppButton, whatsappHref } from "./WhatsAppButton";

type Msg = { id: string; fromStaff: boolean; body: string; at: string };
type State = { active: boolean; unread: number; messages: Msg[] };
/** Set once a visitor has written, so other visitors never cause background requests. */
const FLAG = "lm_chat_started";
const flagged = () => { try { return localStorage.getItem(FLAG) === "1"; } catch { return false; } };

/**
 * Floating contact buttons: WhatsApp (when a number is set) and the shop's own chat.
 * The conversation is stored on the server and tied to this browser by an httpOnly cookie; the team answers in the dashboard.
 */
export function ChatDock({ chat, whatsapp, welcome, brand }: { chat: boolean; whatsapp: string | null; welcome: string; brand: string }) {
  const { dict, locale } = useShop();
  const t = dict.chat;
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ active: false, unread: 0, messages: [] });
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (seen: boolean) => {
    try {
      const r = await fetch(`/api/chat${seen ? "?seen=1" : ""}`, { cache: "no-store" });
      if (r.ok) setState((await r.json()) as State);
    } catch { /* offline: the next poll tries again */ }
  }, []);

  // Poll quickly while the panel is open, slowly in the background — and only for visitors who have a conversation.
  useEffect(() => {
    if (!chat || (!open && !flagged())) return;
    const tick = () => { if (!document.hidden && flagged()) void load(open); };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, open ? 5000 : 45_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [chat, open, load]);

  const count = state.messages.length;
  useEffect(() => { if (open) list.current?.scrollTo({ top: list.current.scrollHeight }); }, [open, count]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("textarea")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); launcher.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (path.includes("/checkout")) return null;

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, name: name.trim(), email: email.trim(), locale, page: window.location.pathname, website: trap }),
      });
      if (!r.ok) { setError(r.status === 429 ? dict.common.tooManyRequests : r.status === 422 ? t.checkEmail : dict.common.errorGeneric); return; }
      try { localStorage.setItem(FLAG, "1"); } catch { /* private mode: the chat still works while open */ }
      setState((await r.json()) as State);
      setText("");
    } catch {
      setError(dict.common.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
  const bubble = "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[0.9375rem] leading-relaxed";

  return (
    <>
      {whatsapp && !open && <WhatsAppButton number={whatsapp} raised={chat} />}
      {chat && (
        <button ref={launcher} type="button" aria-expanded={open} aria-controls="chat-panel" aria-label={open ? t.close : state.unread ? `${t.open} (${state.unread})` : t.open}
          onClick={() => setOpen((o) => !o)}
          className={`fixed bottom-4 end-4 z-40 flex size-12 sm:size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lift transition-transform duration-300 hover:scale-105 sm:bottom-7 sm:end-7 ${open ? "max-sm:hidden" : ""}`}>
          <Icon name={open ? "close" : "chat"} size={24} />
          {!open && state.unread > 0 && <span className="absolute -end-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">{state.unread}</span>}
        </button>
      )}
      {chat && open && (
        <div ref={panel} id="chat-panel" role="dialog" aria-label={t.title}
          className="fixed inset-x-0 bottom-0 z-[56] flex h-[min(88dvh,40rem)] flex-col overflow-hidden rounded-t-[26px] border border-line bg-surface shadow-lift animate-rise sm:inset-x-auto sm:bottom-28 sm:end-7 sm:h-[min(70dvh,34rem)] sm:w-[23.5rem] sm:rounded-[26px]">
          <div className="flex items-center gap-3 bg-night px-5 py-4 text-white">
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-lg leading-tight">{brand}</p>
              <p className="text-xs text-white/70">{t.subtitle}</p>
            </div>
            {whatsapp && (
              <a href={whatsappHref(whatsapp, dict.whatsapp.greeting)} target="_blank" rel="noopener noreferrer" aria-label={dict.whatsapp.label} className="flex size-11 items-center justify-center rounded-full bg-[#25D366] text-white"><Icon name="whatsapp" size={20} /></a>
            )}
            <button type="button" onClick={() => { setOpen(false); launcher.current?.focus(); }} aria-label={t.close} className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"><Icon name="close" size={20} /></button>
          </div>
          <div ref={list} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-5" role="log" aria-live="polite" tabIndex={0} aria-label={t.title}>
            <p dir="auto" className={`${bubble} bg-tint`}>{welcome || t.welcome}</p>
            {state.messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.fromStaff ? "items-start" : "items-end"}`}>
                <p className={`${bubble} ${m.fromStaff ? "bg-tint" : "bg-primary text-on-primary"}`}><span className="sr-only">{m.fromStaff ? brand : t.you}: </span><span dir="auto" className="block">{m.body}</span></p>
                <time dateTime={m.at} className="mt-1 px-1 text-[0.6875rem] text-muted">{time.format(new Date(m.at))}</time>
              </div>
            ))}
          </div>
          <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            {!state.active && (
              <div className="mb-2 grid grid-cols-2 gap-2">
                <input className="input" aria-label={dict.common.name} placeholder={dict.common.name} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
                <input className="input" type="email" aria-label={`${dict.common.email} (${dict.common.optional})`} placeholder={`${dict.common.email} (${dict.common.optional})`} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" />
                <div aria-hidden className="sr-only"><input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></div>
                <p className="col-span-2 text-xs text-muted">{t.emailHint}</p>
              </div>
            )}
            {error && <p role="alert" className="field-error mb-2">{error}</p>}
            <div className="flex items-end gap-2">
              <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label={t.placeholder} placeholder={t.placeholder}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
                className="input max-h-28 flex-1 resize-none [field-sizing:content]" style={{ minHeight: "2.875rem" }} />
              <button type="submit" disabled={busy || !text.trim()} aria-label={t.send} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:opacity-40"><Icon name="arrowRight" size={18} className="flip-rtl" /></button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
