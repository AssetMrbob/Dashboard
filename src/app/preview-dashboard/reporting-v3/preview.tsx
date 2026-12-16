"use client";

import * as React from "react";
import {useDashboardSync} from "@/lib/use-dashboard-sync";
import { Check, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatLongDate, formatTime, todayWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { DEFAULT_CATEGORIES, mergeCategories, saveCategory } from "@/lib/todo-categories";
import { CustomDropdown } from "@/components/custom-dropdown";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { isSmo, isPublicationTodo, publicationState, loadPublicationStates, type PublicationContent, type PublicationState } from "@/lib/smo-publication";

type Props = {
  me: Profile; teamSlug?: string; today: string; tomorrow: string; todayTodos: Todo[];
  tomorrowTodos: Todo[]; overdueTodos: Todo[]; report: DailyReport | null;
  publicationOptions?: PublicationContent[]; publicationOptionsError?: boolean;
  history?: DailyReport[]; picOptions: Profile[]; categories?: string[]; initialTheme: "light" | "dark"; fixture?: boolean; operational?: boolean;
};

const STEPS = ["To-do hari ini", "Kendala", "Kirim"] as const;
const field = "s3-focus w-full rounded-[10px] border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2 text-[13px] text-[var(--s3-text)] placeholder:text-[var(--s3-muted)]";

/** Kendala & solusi disimpan di kolom problems agar Laporan Tim / Absen tetap membacanya. */
export function composeProblems(kendala: string, solusi: string, belumAda: boolean) {
  const k = kendala.trim();
  if (!k) return "";
  return `${k}\nSolusi: ${belumAda || !solusi.trim() ? "belum ada" : solusi.trim()}`;
}
export function parseProblems(text: string) {
  const [k, ...rest] = (text ?? "").split("\nSolusi: ");
  const s = rest.join("\nSolusi: ").trim();
  return { kendala: k.trim(), solusi: s === "belum ada" ? "" : s, belumAda: s === "belum ada" };
}

/** Laporan harian 3 langkah: to-do (bisa diedit) → kendala → ringkasan satu baris & kirim. */
export function ReportingPreview({ me, teamSlug, today, todayTodos, report, categories = DEFAULT_CATEGORIES, initialTheme, fixture = false, operational = false, publicationOptions = [], publicationOptionsError = false }: Props) {
  const writable = operational && !fixture && me.fills_daily && me.role !== "super_admin";
  const [todos, setTodos] = React.useState(todayTodos);
  const confirmedTodos=React.useRef(new Map(todayTodos.map(t=>[t.id,t])));
  const [cats, setCats] = React.useState(categories);
  const [saved, setSaved] = React.useState(report);
  const [editing, setEditing] = React.useState(!report);
  const [step, setStep] = React.useState(0);
  const parsed = parseProblems(report?.problems ?? "");
  const [ada, setAda] = React.useState<"" | "ada" | "tidak">(report ? (parsed.kendala ? "ada" : "tidak") : "");
  const [kendala, setKendala] = React.useState(parsed.kendala);
  const [solusi, setSolusi] = React.useState(parsed.solusi);
  const [belumAda, setBelumAda] = React.useState(parsed.belumAda);
  const showDesignRef = teamSlug === "marketing" && /desain/i.test(me.job_title);
  const [designRef, setDesignRef] = React.useState(Boolean(report?.extras?.referensi_desain));
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
  const lock = React.useRef(false);

  const smo=isSmo(me,teamSlug);
  const [publicationStates,setPublicationStates]=React.useState<Record<string,PublicationState>>({});
  const [publicationBusy,setPublicationBusy]=React.useState(false);
  const publicationLock=React.useRef(false);
  const serverReport=React.useRef(report);
  React.useEffect(()=>{if(!operational||fixture||lock.current||publicationLock.current)return;confirmedTodos.current=new Map(todayTodos.map(t=>[t.id,t]));setTodos(todayTodos);},[todayTodos,operational,fixture]);
  React.useEffect(()=>{if(serverReport.current===report)return;serverReport.current=report;if(operational&&!fixture&&!editing&&!lock.current)setSaved(report);},[report,operational,fixture,editing]);
  const linkedIds=[...new Set(todos.flatMap(t=>t.publication_content_id?[t.publication_content_id]:[]))].sort().join(",");
  React.useEffect(()=>{
    if(!smo||fixture||!linkedIds)return;
    let active=true;
    const refresh=async()=>{try{const data=await loadPublicationStates(createClient(),linkedIds.split(","));if(active)setPublicationStates(data);}catch{/* Retain last confirmed state. */}};
    // Cek otomatis hanya mulai 15.15 WIB, lalu tiap 5 menit. Sebelum itu mati.
    let last=0;
    const tick=()=>{
      const wib=new Date(Date.now()+7*3600_000);
      if(wib.getUTCHours()*60+wib.getUTCMinutes()<15*60+15)return;
      if(document.visibilityState!=="visible"||Date.now()-last<300000)return;
      last=Date.now();void refresh();
    };
    tick();const timer=window.setInterval(tick,30000);
    return()=>{active=false;window.clearInterval(timer);};
  },[smo,fixture,linkedIds]);
  useDashboardSync(["workflow","work"],()=>{if(!smo||fixture||!linkedIds)return;void loadPublicationStates(createClient(),linkedIds.split(",")).then(setPublicationStates,()=>{});},operational&&!fixture);
  const stateFor=(t:Todo)=>t.publication_content_id?(publicationStates[t.publication_content_id]??publicationState(publicationOptions.find(c=>c.id===t.publication_content_id))):null;
  async function updatePublication(t:Todo,changes:Partial<Todo>){
    if(!writable||!smo||!isPublicationTodo(t)||publicationLock.current||lock.current)return;
    publicationLock.current=true;setPublicationBusy(true);setNotice(null);
    try{
      const {data,error}=await createClient().from("todos").update(changes).eq("id",t.id).eq("user_id",me.id).eq("date",today).select().single<Todo>();
      if(error||!data)throw error??new Error("To-do tidak tersimpan.");
      confirmedTodos.current.set(t.id,data);
      setTodos(xs=>xs.map(x=>x.id===t.id?data:x));
      setNotice({ok:true,text:"Status pekerjaan diperbarui. Laporan yang sudah dikirim tetap tersimpan."});
    }catch(err){setNotice({ok:false,text:`Tugas “${t.title}”: ${pesanError(err)}`});}
    finally{publicationLock.current=false;setPublicationBusy(false);}
  }
  const publicationTasks=todos.filter(isPublicationTodo);
  const pendingPublications=publicationTasks.filter(t=>!t.done&&t.publication_content_id&&["Ready","Scheduled"].includes(stateFor(t)?.label??"")).length;
  const done = todos.filter((t) => t.done).length;
  const kendalaOk = ada === "tidak" || (ada === "ada" && !!kendala.trim() && (belumAda || !!solusi.trim()));
  const summary = `${done} dari ${todos.length} to-do selesai${pendingPublications? ` · ${pendingPublications} siap/terjadwal tayang`:""} · ${ada === "ada" ? `Kendala: ${kendala.trim()}${belumAda || !solusi.trim() ? " (belum ada solusi)" : ""}` : "Tanpa kendala"}`;

  async function patch(id: string, changes: Partial<Todo>) {
    if (!writable || publicationLock.current || lock.current) return;
    const task=confirmedTodos.current.get(id);
    if(!task)return;
    publicationLock.current=true;setPublicationBusy(true);setNotice(null);
    try {
      const { data, error } = await createClient().from("todos").update(changes).eq("id", id).eq("user_id", me.id).eq("date", today).select().single<Todo>();
      if (error || !data) throw error??new Error("To-do tidak tersimpan.");
      confirmedTodos.current.set(id,data);
      setTodos(xs=>xs.map(t=>t.id===id?data:t));
    } catch(err) {
      setTodos(xs=>xs.map(t=>t.id===id?task:t));
      setNotice({ok:false,text:`Tugas “${task.title}”: Perubahan belum tersimpan. ${pesanError(err)}`});
    } finally {publicationLock.current=false;setPublicationBusy(false);}
  }

  async function addCategory(name: string) {
    setCats((xs) => mergeCategories(xs, [name]));
    if (!writable) return;
    const err = await saveCategory(createClient(), name);
    if (err) setNotice({ ok: false, text: "Kategori belum tersimpan untuk lain kali. " + err });
  }

  async function submit() {
    if (!writable || !kendalaOk || lock.current || publicationLock.current) return;
    if (todayWib() !== today) { setNotice({ ok: false, text: "Tanggal sudah berganti. Muat ulang halaman." }); return; }
    lock.current = true; setBusy(true); setNotice(null);
    try {
      const supabase = createClient();
      const extras = { ...(saved?.extras ?? {}), ...(showDesignRef ? { referensi_desain: designRef } : {}) };
      const payload = { notes: "", problems: ada === "ada" ? composeProblems(kendala, solusi, belumAda) : "", extras };
      const result = saved
        ? await supabase.from("daily_reports").update(payload).eq("id", saved.id).eq("user_id", me.id).eq("date", today).select().single<DailyReport>()
        : await supabase.from("daily_reports").insert({ user_id: me.id, ...payload }).select().single<DailyReport>();
      if (result.error || !result.data) {
        if (!saved && result.error?.code === "23505") { setNotice({ ok: false, text: "Laporan hari ini sudah ada. Muat ulang halaman." }); return; }
        throw result.error ?? new Error("Laporan tidak tersimpan.");
      }
      setSaved(result.data); setEditing(false);
      setNotice({ ok: true, text: "Laporan terkirim ke dashboard." });
    } catch (err) { setNotice({ ok: false, text: "Laporan belum tersimpan. " + pesanError(err) }); }
    finally { lock.current = false; setBusy(false); }
  }

  return (
    <AppShell role={me.role} teamSlug={teamSlug} activeHref={me.role === "leader" ? "/laporan-harian" : "/laporan"} initialTheme={initialTheme} dataFixture={fixture}>
      <div className="mx-auto flex w-full max-w-[720px] min-w-0 flex-col gap-4 py-1">
        <PageHeader title="Laporan Harian" date={formatLongDate(today)} />
        {notice ? <p role="status" className={`s3-nested px-3 py-2 text-[13px] ${notice.ok ? "text-[var(--s3-ok)]" : "text-[var(--s3-bad)]"}`}>{notice.text}</p> : null}

        {smo&&publicationTasks.length>0&&<Card className="space-y-3 p-4">
          <div><strong className="text-sm">Publikasi malam</strong><p className="mt-1 text-xs text-[var(--s3-muted)]">Hubungkan to-do ke konten kalender saat siap tayang. Laporan sore tetap bisa dikirim; status publikasi mengikuti kalender dan data API. Setelah link tersedia, selesaikan to-do tanpa mengirim ulang laporan.</p></div>
          {publicationOptionsError&&<p className="text-xs text-[var(--s3-warn)]">Jadwal belum dapat dimuat. Muat ulang halaman.</p>}
          {publicationTasks.map(t=>{
            const state=stateFor(t);
            const options=publicationOptions.filter(c=>!todos.some(other=>other.id!==t.id&&other.publication_content_id===c.id));
            const ownOption=options.some(c=>c.id===t.publication_content_id);
            return <div key={t.id} className="space-y-2 rounded-lg border border-[var(--s3-border)] p-3 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2"><strong>{t.title}</strong>{state&&<span className={state.label==="Terhubung"||state.label==="Published"?"text-[var(--s3-ok)]":"text-[var(--s3-warn)]"}>{state.label}</span>}</div>
              <select aria-label={`Jadwal untuk ${t.title}`} className={field} disabled={!writable||busy||publicationBusy||t.done} value={t.publication_content_id??""} onChange={e=>void updatePublication(t,{publication_content_id:e.target.value||null})}>
                <option value="">Pilih konten kalender…</option>{t.publication_content_id&&!ownOption&&<option value={t.publication_content_id}>Konten terhubung (di luar jadwal saat ini)</option>}
                {options.map(c=><option key={c.id} value={c.id}>{c.platform.toUpperCase()} · {c.title}</option>)}
              </select>
              {state?.url&&<div className="flex flex-wrap items-center gap-2"><a href={state.url} target="_blank" rel="noreferrer" className="text-xs text-[var(--s3-action-text)] underline">Buka postingan</a>{!t.done&&<Button size="sm" disabled={!writable||busy||publicationBusy} onClick={()=>void updatePublication(t,{work_url:state.url,progress:100,done:true})}>Selesaikan dengan link</Button>}</div>}
              {state&&!state.url&&<p className="text-xs text-[var(--s3-muted)]">{state.label==="Published"?"Link postingan belum tersedia atau bukan link postingan asli. Isi link Instagram /p/ atau /reel/, atau link TikTok lengkap /@akun/video/ID di Kalender Konten.": "Link belum tersedia; tidak menghalangi pengiriman laporan."}</p>}
            </div>;
          })}
        </Card>}
        {!me.fills_daily ? <Card className="p-4 text-[13px] text-[var(--s3-muted)]">Akun ini tidak mengisi laporan harian.</Card>
        : saved && !editing ? (
          <Card className="space-y-3 p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold"><Check className="size-5 text-[var(--s3-ok)]" />Laporan terkirim · {formatTime(saved.submitted_at)} WIB{saved.on_time ? "" : " · terlambat"}</div>
            <p className="text-[13px] text-[var(--s3-muted)]">{summary}</p>
            <div className="flex flex-wrap gap-2">
              {writable ? <Button variant="secondary" onClick={() => { setEditing(true); setStep(0); setNotice(null); }}>Ubah laporan</Button> : null}
            </div>
          </Card>
        ) : (
          <Card className="p-0">
            <ol className="flex border-b border-[var(--s3-border)] text-[12px]" aria-label="Langkah laporan">
              {STEPS.map((s, i) => (
                <li key={s} aria-current={i === step ? "step" : undefined} className={`flex flex-1 items-center justify-center gap-2 py-3 ${i === step ? "font-semibold text-[var(--s3-action-text)]" : "text-[var(--s3-muted)]"}`}>
                  <span className={`grid size-5 place-items-center rounded-full text-[11px] ${i <= step ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]" : "bg-[var(--s3-nested)]"}`}>{i < step ? <Check className="size-3" /> : i + 1}</span>{s}
                </li>
              ))}
            </ol>

            <div className="p-4 sm:p-5">
              {step === 0 ? (
                todos.length ? (
                  <div className="overflow-x-auto rounded-[10px] border-[var(--s3-border)] md:border">
                    <table className="s3-stack s3-stack-check w-full min-w-[520px] border-collapse text-[13px] [&_td+td]:border-l [&_th+th]:border-l [&_td]:border-[var(--s3-border)] [&_th]:border-[var(--s3-border)] [&_td]:px-2 [&_th]:px-2">
                      <thead><tr className="bg-[var(--s3-nested)] text-left text-[12px] text-[var(--s3-muted)] [&>th]:py-2"><th className="w-10 font-medium" /><th className="font-medium">Pekerjaan</th><th className="w-40 font-medium">Kategori</th><th className="w-36 font-medium">Progress</th></tr></thead>
                      <tbody>
                        {todos.map((t) => (
                          <tr key={t.id} className="border-t border-[var(--s3-border)]">
                            <td className="py-2"><input type="checkbox" className="s3-choice size-5" aria-label={`Selesai: ${t.title}`} checked={t.done} disabled={!writable||busy||publicationBusy} onChange={(e) => void patch(t.id, { done: e.target.checked, progress: e.target.checked ? 100 : t.progress === 100 ? 0 : t.progress })} /></td>
                            <td className={`py-2 pr-3 ${t.done ? "text-[var(--s3-muted)] line-through" : ""}`}>{t.title}{stateFor(t)&&<span className="ml-2 inline-block text-xs text-[var(--s3-action-text)]">{stateFor(t)?.label}</span>}</td>
                            <td className="py-2 pr-3"><CustomDropdown value={t.category ?? null} onChange={(v) => void patch(t.id, { category: v })} options={mergeCategories(cats, [t.category]).map((c) => ({ value: c, label: c }))} allowCustom customLabelPrefix="Tambah kategori" onRegisterCustom={addCategory} placeholder="Pilih / ketik" clearLabel="Tanpa kategori" disabled={!writable||busy||publicationBusy} size="sm" ariaLabel={`Kategori: ${t.title}`} /></td>
                            <td className="py-2">
                              <div className="flex items-center gap-2">
                                <input type="range" min={0} max={100} step={10} value={t.progress} disabled={!writable||busy||publicationBusy} aria-label={`Progress: ${t.title}`} className="w-20 accent-[var(--s3-brand)]"
                                  onChange={(e) => setTodos((xs) => xs.map((x) => (x.id === t.id ? { ...x, progress: Number(e.target.value) } : x)))}
                                  onPointerUp={(e) => void patch(t.id, { progress: Number((e.target as HTMLInputElement).value), done: Number((e.target as HTMLInputElement).value) === 100 })}
                                  onKeyUp={(e) => void patch(t.id, { progress: Number((e.target as HTMLInputElement).value), done: Number((e.target as HTMLInputElement).value) === 100 })} />
                                <span className="s3-tnum w-9 text-right">{t.progress}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-[13px] text-[var(--s3-muted)]">Belum ada to-do hari ini.</p>
              ) : null}

              {step === 1 ? (
                <div className="space-y-4 text-[13px]">
                  <div className="flex gap-2" role="radiogroup" aria-label="Ada kendala hari ini?">
                    {(["tidak", "ada"] as const).map((v) => (
                      <button key={v} type="button" role="radio" aria-checked={ada === v} onClick={() => setAda(v)} className={`s3-focus h-10 flex-1 rounded-[10px] border font-semibold ${ada === v ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] text-[var(--s3-muted)]"}`}>{v === "tidak" ? "Tidak ada kendala" : "Ada kendala"}</button>
                    ))}
                  </div>
                  {ada === "ada" ? (
                    <>
                      <label className="block font-semibold">Kendala<textarea className={`${field} mt-1.5`} rows={2} value={kendala} onChange={(e) => setKendala(e.target.value)} maxLength={1000} /></label>
                      <label className="block font-semibold">Solusi<textarea className={`${field} mt-1.5`} rows={2} value={solusi} disabled={belumAda} onChange={(e) => setSolusi(e.target.value)} maxLength={1000} /></label>
                      <label className="flex items-center gap-2"><input type="checkbox" className="s3-choice" checked={belumAda} onChange={(e) => setBelumAda(e.target.checked)} />Belum ada solusi</label>
                    </>
                  ) : null}
                  {showDesignRef ? <label className="flex items-center gap-2"><input type="checkbox" className="s3-choice" checked={designRef} onChange={(e) => setDesignRef(e.target.checked)} />Referensi desain hari ini sudah dikirim ke Leader</label> : null}
                </div>
              ) : null}

              {step === 2 ? <p className="s3-nested px-3 py-3 text-[13px]">{summary}</p> : null}
            </div>

            <div className="flex justify-between gap-3 border-t border-[var(--s3-border)] p-4">
              <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Kembali</Button>
              {step < 2
                ? <Button disabled={step === 1 && !kendalaOk} onClick={() => setStep((s) => s + 1)}>Lanjut</Button>
                : <Button disabled={!writable || busy || !kendalaOk} onClick={() => void submit()}><Send className="size-4" />{busy ? "Mengirim…" : "Kirim laporan"}</Button>}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
