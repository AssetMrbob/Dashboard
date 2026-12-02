"use client";

import { useId, useState, type ReactNode } from "react";
import { Calculator } from "lucide-react";
import { skorIndikator, skorAkhir } from "@/lib/skor";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";

const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const STEPS = [
  { title: "Skor indikator", formula: "Realisasi ÷ Target × 100", desc: "Skor boleh melebihi 100 jika capaian melampaui target." },
  { title: "Skor akhir indikator", formula: "Skor × Bobot ÷ 100", desc: "Kontribusi indikator sesuai bobotnya." },
  { title: "Total skor KPI", formula: "Jumlah seluruh skor akhir", desc: "Akumulasi kontribusi indikator, dibulatkan ke satu angka desimal." },
];
const GRADES = [
  { grade: "A", range: "≥ 93", title: "Sangat Baik", desc: "Melebihi ekspektasi target tim.", color: "var(--s3-ok)" },
  { grade: "B", range: "82 – 92,9", title: "Baik", desc: "Sesuai target standar (On Track).", color: "var(--s3-action-text)" },
  { grade: "C", range: "70 – 81,9", title: "Cukup", desc: "Perlu perhatian dan akselerasi.", color: "var(--s3-warn)" },
  { grade: "—", range: "Di bawah 70", title: "Kurang", desc: "Belum memenuhi batas minimum.", color: "var(--s3-bad)" },
];
const PROJECTS = [
  { title: "Intime", time: "H-2 atau lebih awal", desc: "Selesai minimal dua hari sebelum deadline.", score: "1,0", color: "var(--s3-ok)" },
  { title: "Ontime", time: "H-1", desc: "Selesai satu hari sebelum deadline.", score: "0,5", color: "var(--s3-action-text)" },
  { title: "Overtime", time: "Hari H atau terlambat", desc: "Tidak mendapat poin bonus ketepatan waktu.", score: "0,0", color: "var(--s3-bad)" },
];
const VALIDATION = [
  { title: "Penetapan target", desc: "Leader atau SPV menetapkan indikator, bobot, dan target di awal periode." },
  { title: "Pengisian realisasi & bukti", desc: "Pemilik KPI melengkapi realisasi dan tautan bukti di KPI Scorecard, lalu mengajukannya." },
  { title: "Pemeriksaan & validasi", desc: "Leader atau SPV memeriksa bukti, memvalidasi atau menolak dengan alasan perbaikan." },
  { title: "Valid & terkunci", desc: "Realisasi valid masuk ke perhitungan Leaderboard." },
];

function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="s3-surface min-w-0 space-y-3 p-3 sm:p-4"><h2 className="text-[16px] font-semibold">{title}</h2>{children}</section>;
}

function CalculatorExample() {
  const [target, setTarget] = useState("20");
  const [actual, setActual] = useState("18");
  const [weight, setWeight] = useState("25");
  const id = useId();
  const t = Number(target), a = Number(actual), w = Number(weight);
  const valid = [target, actual, weight].every(v => v.trim() !== "") && [t, a, w].every(Number.isFinite) && t > 0 && a >= 0 && w >= 0 && w <= 100;
  const indicator = { direction: "max" as const, target: t, realisasi: a, weight: w };
  const score = valid ? skorIndikator(indicator) : null;
  const result = valid ? skorAkhir(indicator) : null;
  const show = score !== null && result !== null && Number.isFinite(score) && Number.isFinite(result);
  return <section className="s3-surface min-w-0 space-y-3 p-3 sm:p-4">
    <h2 className="flex items-center gap-2 text-[16px] font-semibold"><Calculator className="size-4 text-[var(--s3-action-text)]" aria-hidden/>Simulasi KPI</h2>
    <div className="grid grid-cols-3 gap-2">
      {[
        { key: "target", label: "Target", value: target, set: setTarget },
        { key: "actual", label: "Realisasi", value: actual, set: setActual },
        { key: "weight", label: "Bobot (%)", value: weight, set: setWeight },
      ].map(f => <div key={f.key} className="min-w-0 space-y-1">
        <label htmlFor={id + f.key} className="block text-[12px] font-medium">{f.label}</label>
        <Input id={id + f.key} type="number" min={0} max={f.key === "weight" ? 100 : undefined} step="any" value={f.value} onChange={e => f.set(e.target.value)} className="s3-tnum min-w-0 px-2.5" />
      </div>)}
    </div>
    <div className="s3-nested p-3" aria-live="polite">
      {show && score !== null && result !== null ? <div className="grid grid-cols-2 items-center gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="text-[12px] text-[var(--s3-muted)]">Skor indikator</div>
          <strong className="s3-tnum block break-words text-[26px] font-bold leading-tight">{fmt.format(score)}</strong>
          <Progress value={score} className="h-1.5 max-w-[180px]" aria-label="Progres skor menuju 100"/>
        </div>
        <div className="min-w-0 space-y-1 border-l border-[var(--s3-border)] pl-3">
          <div className="text-[12px] text-[var(--s3-muted)]">Skor akhir indikator</div>
          <strong className="s3-tnum block break-words text-[26px] font-bold leading-tight text-[var(--s3-action-text)]">{fmt.format(result)}</strong>
          <div className="text-[11px] text-[var(--s3-muted)]">Bobot {fmt.format(w)}%</div>
        </div>
      </div> : <p className="text-[12px] text-[var(--s3-muted)]">Masukkan target positif, realisasi nonnegatif, dan bobot 0–100% dengan angka yang valid.</p>}
    </div>
    <p className="text-[12px] text-[var(--s3-muted)]">Contoh indikator maksimal. Skor akhir adalah kontribusi satu indikator, bukan total KPI. Simulasi tidak menyimpan data.</p>
  </section>;
}

export function GuidePreview() {
  return <div className="min-w-0 space-y-3 pb-3">
    <PageHeader title="Panduan KPI" date="Standar penilaian Creative Marketing" indicator={<PreviewIndicator>PRATINJAU</PreviewIndicator>}/>
    <Tabs defaultValue="rumus" className="min-w-0">
      <TabsList aria-label="Topik panduan KPI" className="max-w-full">
        <TabsTrigger value="rumus" className="px-2.5 sm:px-4">Rumus skor</TabsTrigger>
        <TabsTrigger value="grade" className="px-2.5 sm:px-4">Grade</TabsTrigger>
        <TabsTrigger value="project" className="px-2.5 sm:px-4">Project</TabsTrigger>
        <TabsTrigger value="validasi" className="px-2.5 sm:px-4">Validasi</TabsTrigger>
      </TabsList>
      <TabsContent value="rumus" className="mt-3">
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <GuideSection title="Perhitungan skor KPI">
            <div className="divide-y divide-[var(--s3-border)]">
              {STEPS.map((step, i) => <div key={step.title} className="flex items-start gap-3 py-2.5 first:pt-0">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--s3-nested)] text-[13px] font-semibold text-[var(--s3-action-text)]">{i + 1}</span>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-[13px] font-semibold">{step.title}</h3>
                  <p className="text-[14px] font-medium">{step.formula}</p>
                  <p className="text-[12px] text-[var(--s3-muted)]">{step.desc}</p>
                </div>
              </div>)}
            </div>
            <div className="s3-nested space-y-1.5 p-3 text-[12px] leading-relaxed">
              <h3 className="text-[13px] font-semibold">Ketentuan khusus</h3>
              <p>Untuk indikator minimal dengan target 0 (misalnya revisi atau kendala), realisasi 0 mendapat skor 100; realisasi di atas 0 mendapat skor 0.</p>
              <p className="text-[var(--s3-muted)]">Realisasi kosong berkontribusi 0. Bobot indikator tetap diperhitungkan.</p>
            </div>
          </GuideSection>
          <CalculatorExample/>
        </div>
      </TabsContent>
      <TabsContent value="grade" className="mt-3 max-w-[760px]">
        <GuideSection title="Standar grade rapor">
          <div className="divide-y divide-[var(--s3-border)]">
            {GRADES.map(g => <div key={g.grade} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--s3-nested)] text-[24px] font-bold" style={{color:g.color}}>{g.grade}</span>
              <div className="min-w-0 flex-1 space-y-0.5"><h3 className="text-[14px] font-semibold">{g.title}</h3><p className="text-[12px] text-[var(--s3-muted)]">{g.desc}</p></div>
              <div className="s3-tnum shrink-0 text-right text-[13px] font-semibold">{g.range}</div>
            </div>)}
          </div>
        </GuideSection>
      </TabsContent>
      <TabsContent value="project" className="mt-3 max-w-[760px]">
        <GuideSection title="Ketepatan waktu project">
          <p className="text-[12px] text-[var(--s3-muted)]">Penilaian penyelesaian target mingguan berdasarkan tanggal deadline (WIB).</p>
          <div className="divide-y divide-[var(--s3-border)]">
            {PROJECTS.map(p => <div key={p.title} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 space-y-0.5"><h3 className="text-[14px] font-semibold">{p.title} <span className="text-[12px] font-medium text-[var(--s3-muted)]">· {p.time}</span></h3><p className="text-[12px] text-[var(--s3-muted)]">{p.desc}</p></div>
              <strong className="s3-tnum shrink-0 text-[24px] font-bold" style={{color:p.color}}>{p.score}</strong>
            </div>)}
          </div>
        </GuideSection>
      </TabsContent>
      <TabsContent value="validasi" className="mt-3 max-w-[760px]">
        <GuideSection title="Alur pengisian & validasi">
          <ol className="space-y-3">
            {VALIDATION.map((v,i) => <li key={v.title} className="relative flex items-start gap-3">
              {i < VALIDATION.length - 1 && <span aria-hidden className="absolute bottom-[-12px] left-[13px] top-7 w-px bg-[var(--s3-border)]"/>}
              <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-[var(--s3-action)] text-[13px] font-semibold text-[var(--s3-on-action)]">{i+1}</span>
              <div className="min-w-0 space-y-1 pb-1"><h3 className="text-[14px] font-semibold">{v.title}</h3><p className="text-[13px] leading-relaxed text-[var(--s3-muted)]">{v.desc}</p></div>
            </li>)}
          </ol>
          <div className="s3-nested p-3 text-[12px] leading-relaxed"><strong className="font-semibold">Perhatian:</strong> Leader tidak dapat memvalidasi realisasi KPI sendiri. Validasi KPI Leader dilakukan SPV.</div>
        </GuideSection>
      </TabsContent>
    </Tabs>
  </div>;
}
