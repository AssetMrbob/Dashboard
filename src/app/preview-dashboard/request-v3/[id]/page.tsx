import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { diffDays, formatDate, todayWib } from "@/lib/date";
import { CalendarDays, CircleDot, UserRound, Users, Hourglass, TrendingUp, ListChecks, Archive, Building2, FileText, Flag, Target, Hash, Link2 } from "lucide-react";
import { NTag } from "@/components/spv3/notion-fields";
import { Avatar } from "@/components/ui/avatar";
import { PROJECT_FIELDS, type Project, type Profile } from "@/lib/types";
import type { RequestTracking } from "@/lib/requests";
import { RequestPreview } from "../preview";
import { RequestProjectDelete } from "./request-project-delete";
import { loadNaskahQc, loadNaskahQcItem } from "@/lib/naskah-qc";
import { REQUEST_STAGE_LABEL, requestStage, type MarketingRequest } from "@/lib/requests";
import type { ContentItem, Person } from "@/lib/content";
import { ScriptDocumentPreview } from "../../scripts-v3/[id]/preview";
import { NaskahQcPanel } from "../../scripts-v3/[id]/qc-panel";
import type { AdScript } from "../../scripts-v3/ads/workspace";
import { requestDocSeed } from "@/lib/request-doc";
import "@/components/spv3/theme.css";

export const metadata = { title: "Request", robots: { index: false, follow: false } };

const PRIORITAS: Record<string, string> = { normal: "Normal", tinggi: "Tinggi", mendesak: "Mendesak" };
const isUrl = (u: string | null | undefined) => !!u && /^https?:\/\//i.test(u);

/**
 * Halaman request = dokumen naskah (editor, komentar, QC sama persis) dengan data request di atasnya.
 * Dokumen dibuat sekali; brief pemohon menjadi isi awal, kosong bila belum ada brief.
 */
export default async function RequestDocPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tema?: string; mode?: string; tampilan?: string }> }) {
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

  const [peopleRes, picRes, projectRes] = await Promise.all([
    supabase.rpc("ad_script_people", { p_script: doc.id }),
    req.pic_id ? supabase.from("profiles").select("nickname,avatar_url").eq("id", req.pic_id).maybeSingle<{ nickname: string; avatar_url: string | null }>() : Promise.resolve({ data: null }),
    supabase.from("projects").select(PROJECT_FIELDS).eq("request_id", id).maybeSingle<Project>(),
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

  const canManage = profile.role === "super_admin" || (profile.role === "leader" && team?.slug === "marketing");
  const project = projectRes.data;
  const [rosterRes, taskRes] = project ? await Promise.all([
    supabase.rpc("project_roster", { p_project: project.id }),
    supabase.from("project_tasks").select("id,title,status,deadline,parent_id").eq("project_id", project.id).order("sort_order"),
  ]) : [null, null];
  const roster = (rosterRes?.data ?? []) as { user_id: string; nickname: string; member_role: string }[];
  const tasks = (taskRes?.data ?? []) as { id: string; title: string; status: string; deadline: string | null; parent_id: string | null }[];
  const top = tasks.filter(t => !t.parent_id);
  const stage = requestStage(req);
  const tone = ({ waiting: "gray", progress: "blue", revision: "orange", dealdone: "green", canceled: "red" } as const)[stage];
  const deadline = req.requested_deadline;
  const remaining = deadline ? diffDays(todayWib(), deadline) : null;
  const countdown = req.status === "selesai" ? "Selesai" : stage === "canceled" ? "Canceled" : remaining === null ? "Empty" : remaining < 0 ? `${-remaining} hari melebihi deadline` : remaining === 0 ? "Deadline hari ini" : `${remaining} hari lagi`;
  const query = new URLSearchParams();
  if (theme === "dark") query.set("tema", "gelap");
  if (sp.mode) query.set("mode", sp.mode);
  const suffix = query.size ? "?" + query.toString() : "";
  const closeHref = "/preview-dashboard/request-v3" + suffix;
  const fullQuery = new URLSearchParams(query);
  fullQuery.set("tampilan", "halaman");
  const fullHref = `/preview-dashboard/request-v3/${id}?${fullQuery}`;
  const projectQuery = new URLSearchParams(query);
  if (project) projectQuery.set("p", project.id);
  const projectHref = "/preview-dashboard/project-v3?" + projectQuery.toString();
  const links = [{ label: "Referensi", url: req.reference_url }, { label: "File bahan", url: req.reference_file_url }, { label: "Hasil", url: req.result_url }].filter(l => isUrl(l.url));
  const rows: { label: string; icon: typeof CircleDot; value: React.ReactNode }[] = [
    { label: "PIC utama", icon: UserRound, value: picName ? <span className="flex items-center gap-2"><Avatar name={picName} src={picRes.data?.avatar_url ?? null} size={22}/>{picName}</span> : "Belum ada PIC" },
    ...(project ? [
      { label: "Anggota", icon: Users, value: rosterRes?.error ? "Belum dapat dimuat" : roster.length ? <ul className="flex flex-wrap gap-2">{roster.map(r=><li key={r.user_id} className="inline-flex items-center gap-1.5"><Avatar name={r.nickname} size={22}/>{r.nickname}</li>)}</ul> : "—" },
      { label: "Progress", icon: TrendingUp, value: <div className="flex max-w-[280px] items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)]" style={{width: `${Math.max(0,Math.min(100,project.progress))}%`}}/></div><span className="s3-tnum text-[12px]">{project.progress}%</span></div> },
      { label: "Tugas selesai", icon: ListChecks, value: taskRes?.error ? "Belum dapat dimuat" : `${top.filter(t=>t.status==="selesai").length}/${top.length}` },
      { label: "Arsip", icon: Archive, value: project.archived ? "Diarsipkan" : "Tidak" },
    ] : []),
    { label: "Countdown", icon: Hourglass, value: <span className={req.status==="selesai"?"text-[var(--s3-ok)]":remaining!==null&&remaining<0&&stage!=="canceled"?"text-[var(--s3-bad)]":""}>{countdown}</span> },
    { label: "Divisi", icon: Building2, value: req.division || "—" },
    { label: "Pemohon", icon: UserRound, value: [req.requester_name, req.requester_email, req.requester_phone].filter(Boolean).join(" · ") || "—" },
    { label: "Jenis", icon: FileText, value: [req.request_type, req.deliverable].filter(Boolean).join(" · ") || "—" },
    { label: "Prioritas", icon: Flag, value: PRIORITAS[req.priority] ?? req.priority },
    { label: "Masuk", icon: CalendarDays, value: req.received_on ? formatDate(req.received_on) : formatDate(req.created_at.slice(0,10)) },
    { label: "Jadwal", icon: CalendarDays, value: req.scheduled_date ? formatDate(req.scheduled_date) : "—" },
    { label: "Jumlah", icon: Hash, value: req.quantity || "—" },
    { label: "Tujuan", icon: Target, value: req.purpose || "—" },
    ...links.map(l => ({ label: l.label, icon: Link2, value: <a href={l.url} target="_blank" rel="noopener noreferrer" className="break-all underline">{l.label}</a> })),
  ];
  const info = <div className="mt-5 text-[14px]">
    <div className="grid grid-cols-2 gap-x-6">
      <div><p className="flex items-center gap-2 font-semibold text-[var(--s3-muted)]"><CircleDot className="size-4"/>Status</p><div className="mt-1 min-h-8 px-1.5 py-1"><NTag tone={tone}>{REQUEST_STAGE_LABEL[stage]}</NTag></div></div>
      <div><p className="flex items-center gap-2 font-semibold text-[var(--s3-muted)]"><CalendarDays className="size-4"/>Deadline</p><div className="mt-1 min-h-8 px-1.5 py-1">{deadline?formatDate(deadline):<span className="text-[var(--s3-muted)]">Empty</span>}</div></div>
    </div>
    <div className="mb-1 mt-8 flex flex-wrap items-center justify-between gap-2">
      <h2 className="m-0 text-[14px] font-semibold text-[var(--s3-muted)]">Properties</h2>
      {canManage && <Link href={kelolaHref} className="s3-focus rounded-lg border border-[var(--s3-border)] px-2.5 py-1 text-[12px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]">Ubah status, PIC & jadwal</Link>}
    </div>
    <dl className="space-y-0.5">{rows.map(({label,icon:Icon,value})=><div key={label} className="grid min-h-9 min-w-0 grid-cols-[122px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[155px_minmax(0,1fr)]"><dt className="flex items-center gap-2.5 text-[var(--s3-muted)]"><Icon className="size-4 shrink-0" aria-hidden/>{label}</dt><dd className="m-0 min-w-0 break-words px-1.5 py-1">{value}</dd></div>)}</dl>
    {req.review_note?.trim() && <p className="s3-nested m-0 mt-3 p-3 text-[13px]">{req.review_note}</p>}
    {project && canManage && operational && project.status==="selesai" && req.status==="selesai" && (profile.role==="super_admin"||project.team_id===profile.team_id) && <RequestProjectDelete key={project.id} projectId={project.id} requestId={id} title={project.title}/>}
    {project && <section className="mt-8 space-y-2 border-b-2 border-[var(--s3-line)] pb-6"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="m-0 text-[14px] font-medium text-[var(--s3-muted)]">Tugas mingguan</h2><Link href={projectHref} className="text-[12px] font-semibold text-[var(--s3-action-text)] underline">Buka project / kelola tugas</Link></div>
      {taskRes?.error ? <p className="text-[13px] text-[var(--s3-muted)]">Tugas belum dapat dimuat.</p> : !top.length ? <p className="text-[13px] text-[var(--s3-muted)]">Belum ada tugas.</p> : top.map(t=><div key={t.id} className="space-y-1"><div className="flex flex-wrap items-center gap-2 text-[13px]"><span>{t.status==="selesai"?"✓":"○"}</span><span className="min-w-0 flex-1 break-words">{t.title}</span>{t.deadline&&<span className="text-[var(--s3-muted)]">{formatDate(t.deadline)}</span>}</div>{tasks.filter(s=>s.parent_id===t.id).map(s=><p key={s.id} className="ml-5 text-[12px] text-[var(--s3-muted)]">{s.status==="selesai"?"✓":"○"} {s.title}</p>)}</div>)}
    </section>}
  </div>;
  let background: React.ReactNode = null;
  if (sp.tampilan !== "halaman") {
    const marketing = teams.find(t=>t.slug==="marketing");
    const [requests,tracking,members] = await Promise.all([
      supabase.from("marketing_requests").select("*").order("created_at",{ascending:false}).returns<MarketingRequest[]>(),
      supabase.from("marketing_request_tracking").select("*").order("created_at",{ascending:false}).returns<RequestTracking[]>(),
      marketing ? supabase.from("profiles").select("*").eq("team_id",marketing.id).eq("active",true).order("nickname").returns<Profile[]>() : Promise.resolve({data:[],error:null}),
    ]);
    // Background is the real Request board, without another AppShell or a second detail dialog.
    background = requests.error||tracking.error||members.error ? <p className="p-5 text-sm text-[var(--s3-muted)]">Daftar request belum dapat dimuat.</p> : <RequestPreview embedded me={profile} teamSlug={team?.slug} isMarketing canManage={canManage} operational={canManage&&operational} initialRequestId={null} today={todayWib()} requests={requests.data??[]} tracking={tracking.data??[]} members={members.data??[]} initialTheme={theme}/>;
  }

  return <ScriptDocumentPreview key={`${doc.id}-${operational}`} me={profile} teamSlug={team?.slug} item={item} theme={theme} operational={operational} people={people} eligiblePeople={people}
    ad={{ platform: doc.platform, picId: null }} requestDoc={{ requestId: id, info, modal: sp.tampilan === "halaman" ? undefined : { background, closeHref, fullHref } }} qc={qc} qcBase={qcBase}
    qcPanel={qcItem ? <NaskahQcPanel me={profile} item={qcItem.item} targetLeaderRole={qcItem.targetLeaderRole} operational={operational} /> : undefined} />;
}
