import Link from "next/link";
import type { ContentPage } from "@prisma/client";
import { db } from "@/lib/db";
import { LEGAL_SLUGS } from "@/lib/services/cms";
import { Area, Check, Field, Flash, PageHeader, Pill, Section, Select, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { deletePage, savePage, setMessageStatus } from "../../_actions/cms";

export const metadata = { title: "Content" };

function PageForm({ p }: { p?: ContentPage }) {
  return (
    <form action={savePage} className="grid gap-3 md:grid-cols-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Slug" name="slug" defaultValue={p?.slug ?? ""} required help="e.g. terms, privacy, about, journal/zellige-guide" />
      <Select label="Language" name="locale" defaultValue={p?.locale ?? "en"} options={[["en", "English"], ["fr", "Français"], ["ar", "العربية"]]} />
      <Field label="Title" name="title" defaultValue={p?.title ?? ""} required className="md:col-span-2" />
      <Area label="Body" name="body" defaultValue={p?.body ?? ""} className="md:col-span-4" dir={p?.locale === "ar" ? "rtl" : "ltr"} rows={16}
        help="Markdown-lite: ## Heading, ### Subheading, - list, **bold**, [link](/en/contact). No raw HTML." />
      <Field label="SEO title" name="seoTitle" defaultValue={p?.seoTitle ?? ""} maxLength={70} />
      <Field label="SEO description" name="seoDescription" defaultValue={p?.seoDescription ?? ""} maxLength={170} className="md:col-span-2" />
      <div className="grid gap-2 pt-5"><Check label="Published" name="isPublished" defaultChecked={p?.isPublished ?? true} /><Check label="Needs legal review (banner shown)" name="needsReview" defaultChecked={p?.needsReview ?? false} /></div>
      <div><Submit className="btn-primary btn-sm">{p ? "Save page" : "Create page"}</Submit></div>
    </form>
  );
}

export default async function Content({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tab = one(sp.tab) || "pages";
  const edit = one(sp.edit);
  return (
    <>
      <PageHeader title="Content" intro="Legal pages, the brand story, journal articles and customer messages." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <nav className="mb-6 flex gap-2 border-b border-line" aria-label="Content views">
        {[["pages", "Pages & journal"], ["messages", "Contact messages"]].map(([k, l]) => <Link key={k} href={`/admin/content?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${tab === k ? "border-accent" : "border-transparent text-muted"}`}>{l}</Link>)}
      </nav>
      {tab === "pages" ? <Pages edit={edit} /> : <Messages />}
    </>
  );
}

async function Pages({ edit }: { edit: string }) {
  const pages = await db.contentPage.findMany({ orderBy: [{ slug: "asc" }, { locale: "asc" }] });
  const editing = edit ? pages.find((p) => p.id === edit) : undefined;
  const missingLegal = LEGAL_SLUGS.flatMap((s) => (["en", "fr", "ar"] as const).filter((l) => !pages.some((p) => p.slug === s && p.locale === l)).map((l) => `${s} (${l})`));
  return (
    <div className="space-y-6">
      {missingLegal.length > 0 && <p className="notice-warn">Missing legal pages: {missingLegal.join(", ")}. Missing translations fall back to English.</p>}
      {pages.some((p) => p.needsReview) && <p className="notice-warn">Pages marked “needs review” are templates. Have them reviewed by a qualified lawyer for your company and markets, then untick the flag.</p>}
      {editing && <Section title={`Edit — ${editing.slug} (${editing.locale})`}><PageForm p={editing} />
        <form action={deletePage} className="mt-3"><input type="hidden" name="id" value={editing.id} /><Submit className="text-xs text-danger underline" confirm="Delete this page?">Delete page</Submit></form></Section>}
      <Table head={["Page", "Language", "Title", "Status", "Updated", ""]} empty={!pages.length}>
        {pages.map((p) => (
          <tr key={p.id}>
            <Td className="font-medium">{p.slug}</Td><Td>{p.locale}</Td><Td>{p.title}</Td>
            <Td>{p.isPublished ? <Pill tone="ok">Live</Pill> : <Pill>Draft</Pill>} {p.needsReview && <Pill tone="warn">Needs review</Pill>}</Td>
            <Td>{p.updatedAt.toISOString().slice(0, 10)}</Td>
            <Td><Link className="link" href={`/admin/content?edit=${p.id}`}>Edit</Link></Td>
          </tr>
        ))}
      </Table>
      {!editing && <Section title="New page"><PageForm /></Section>}
    </div>
  );
}

async function Messages() {
  const rows = await db.contactMessage.findMany({ orderBy: [{ createdAt: "desc" }], take: 200 });
  if (!rows.length) return <p className="text-sm text-muted">No messages yet.</p>;
  return (
    <div className="space-y-3">
      {rows.map((m) => (
        <details key={m.id} className="rounded-sm border border-line bg-white" open={m.status === "NEW"}>
          <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-3 text-sm"><Pill tone={m.status === "NEW" ? "warn" : m.status === "SPAM" ? "bad" : "neutral"}>{m.status}</Pill><strong className="font-medium">{m.subject}</strong><span>{m.name} · {m.email}</span><span className="text-muted">{m.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span></summary>
          <div className="border-t border-line p-5 text-sm">
            <p className="whitespace-pre-line">{m.message}</p>
            {m.phone && <p className="mt-2 text-muted">{m.phone}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <a className="btn-primary btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>Reply by email</a>
              {["READ", "REPLIED", "SPAM"].map((s) => <form key={s} action={setMessageStatus}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value={s} /><button className="btn-outline btn-sm">Mark {s.toLowerCase()}</button></form>)}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
