import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { formatDate } from "@/lib/date";
import { loadNaskahQc, loadNaskahQcItem } from "@/lib/naskah-qc";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type MarketingRequest } from "@/lib/requests";
import type { ContentItem, Person } from "@/lib/content";
import { ScriptDocumentPreview } from "../../scripts-v3/[id]/preview";
import { NaskahQcPanel } from "../../scripts-v3/[id]/qc-panel";
import type { AdScript } from "../../scripts-v3/ads/workspace";
import { requestDocSeed } from "../request-doc-button";
import "@/components/spv3/theme.css";

export const metadata = { title: "Request", robots: { index: false, follow: false } };

const PRIORITAS: Record<string, string> = { normal: "Normal", tinggi: "Tinggi", mendesak: "Mendesak" };
const isUrl = (u: string | null | undefined) => !!u && /^https?:\/\//i.test(u);

/**
 * Halaman request = dokumen naskah (editor, komentar, QC sama persis) dengan data request di atasnya.
 * Dokumen dibuat sekali; brief pemohon menjadi isi awal, kosong bila belum ada brief.
 */
export default async function RequestDocPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tema?: string; mode?: string }> }) {
  const { supabase, profile, team, teams } = await getMe();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id) || sp.mode === "fixture") notFound();
  const theme = sp.tema === "gelap" ? "dark" : "light";
  const isMarketing = profile.role === "super_admin" || team?.slug === "marketing";
  // Di luar tim Marketing, request tetap dibuka lewat tracking (tanpa dokumen).
  if (!isMarketing) redirect(`/preview-dashboard/request-v3?r=${id}${theme === "dark" ? "&tema=gelap" : ""}`);

  const reqRes = await supabase.from("marketing_requests").select("*").eq("id", id).maybeSingle<MarketingRequest>();
  if (reqRes.error) throw Error("Request belum dapat dimuat.");
  const req = reqRes.data;
  if (!req) notFound();

  let docRes = await supabase.from("ad_scripts").select("*").eq("request_id", id).maybeSingle<AdScript>();
  if (docRes.error) throw Error("Dokumen request belum dapat dimuat.");
  if (!docRes.data) {
    const teamId = team?.slug === "marketing" ? team.id : teams.find((t) => t.slug === "marketing")?.id;
    if (!teamId) throw Error("Tim Marketing tidak ditemukan.");
    const ins = await supabase.from("ad_scripts").insert({ team_id: teamId, title: req.title.slice(0, 300) || "Dokumen request", platform: "other", content: requestDocSeed(req.brief), request_id: id }).select("*").single<AdScript>();
    // Dua orang membuka bersamaan: baris kedua ditolak unique, baca ulang.
    docRes = ins.error ? await supabase.from("ad_scripts").select("*").eq("request_id", id).maybeSingle<AdScript>() : ins;
    if (!docRes.data) throw Error("Dokumen request belum dapat dibuat.");
  }
  const doc = docRes.data;

  const [peopleRes, picRes] = await Promise.all([
    supabase.rpc("ad_script_people", { p_script: doc.id }),
    req.pic_id ? supabase.from("profiles").select("nickname").eq("id", req.pic_id).maybeSingle<{ nickname: string }>() : Promise.resolve({ data: null }),
  ]);
  const people: Person[] = ((peopleRes.data ?? []) as { id: string; nickname: string }[]).map((p) => ({ ...p, job_title: "", avatar_url: null }));
  const picName = picRes.data?.nickname ?? (req.legacy_pic_name || null);

  const { request_id: _r, pic_id: _p, ...docBase } = doc; void _r; void _p;
  const item: ContentItem = { ...docBase, platform: "instagram", format: null, pic_id: null, pillar: null, script_status: "draft", production_status: null, thumbnail_status: null, content_status: null, revision_count: 0, is_idea: false, publish_at: null, post_url: null, talent: "", reference: "", assets: "", thumbnail_url: null, template: "request", source: "request" };
  const operational = todoOperationalEnabled(process.env.NODE_ENV, sp.mode);
  const qc = await loadNaskahQc(supabase, doc.id);
  const qcItem = await loadNaskahQcItem(supabase, qc.itemId, doc.id);
  const qcBase = "/preview-dashboard/qc-v3" + (operational ? "?mode=operasional" + (theme === "dark" ? "&tema=gelap" : "") : theme === "dark" ? "?tema=gelap" : "");
  const kelolaHref = `/preview-dashboard/request-v3?r=${id}&kelola=1${theme === "dark" ? "&tema=gelap" : ""}`;

  const rows: [string, React.ReactNode][] = [
    ["Divisi", req.division || "—"],
    ["Pemohon", [req.requester_name, req.requester_email, req.requester_phone].filter(Boolean).join(" · ") || "—"],
    ["Jenis", [req.request_type, req.deliverable].filter(Boolean).join(" · ") || "—"],
    ["Prioritas", PRIORITAS[req.priority] ?? req.priority],
    ["Masuk", req.received_on ? formatDate(req.received_on) : formatDate(req.created_at.slice(0, 10))],
    ["Deadline", req.requested_deadline ? formatDate(req.requested_deadline) : "Tanpa deadline"],
    ["Jadwal", req.scheduled_date ? formatDate(req.scheduled_date) : "—"],
    ["PIC", picName ?? "Belum ada PIC"],
    ["Status", REQUEST_STATUS_LABEL[req.status] ?? req.status],
    ["Crosscheck", REVIEW_STATUS_LABEL[req.review_status] ?? req.review_status],
    ["Jumlah", req.quantity || "—"],
    ["Tujuan", req.purpose || "—"],
  ];
  const links = [{ label: "Referensi", url: req.reference_url }, { label: "File bahan", url: req.reference_file_url }, { label: "Hasil", url: req.result_url }].filter((l) => isUrl(l.url));

  const info = (
    <div className="mt-5 text-[14px]">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[14px] font-semibold text-[var(--s3-muted)]">Data request</h2>
        <Link href={kelolaHref} className="s3-focus rounded-lg border border-[var(--s3-border)] px-2.5 py-1 text-[12px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]">Crosscheck, PIC & jadwal</Link>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="grid min-h-9 min-w-0 grid-cols-[110px_minmax(0,1fr)] items-center gap-3">
            <dt className="text-[var(--s3-muted)]">{label}</dt>
            <dd className="m-0 min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {links.length ? <p className="m-0 mt-2 flex flex-wrap gap-3">{links.map((l) => <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="text-[var(--s3-action-text)] underline">{l.label}</a>)}</p> : null}
      {req.review_note?.trim() ? <p className="s3-nested m-0 mt-3 p-3 text-[13px]">{req.review_note}</p> : null}
    </div>
  );

  return <ScriptDocumentPreview key={`${doc.id}-${operational}`} me={profile} teamSlug={team?.slug} item={item} theme={theme} operational={operational} people={people} eligiblePeople={people}
    ad={{ platform: doc.platform, picId: null }} requestDoc={{ requestId: id, info }} qc={qc} qcBase={qcBase}
    qcPanel={qcItem ? <NaskahQcPanel me={profile} item={qcItem.item} targetLeaderRole={qcItem.targetLeaderRole} operational={operational} /> : undefined} />;
}
