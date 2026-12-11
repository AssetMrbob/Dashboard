"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Pencil, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { angka } from "@/components/performa/chart";
import {
  PRODUK_DIKENAL, TARGET_CTR_IKLAN, lolosCtr, namaRapi,
  type AdLabel, type AdsPlatform, type ApiAdRow,
} from "@/lib/integrasi/ads-api";

type Anggota = { id: string; nickname: string };
type Saring = "semua" | "lolos" | "belum";
type Urut = "ctr" | "impressions" | "hook2";

const persen = (n: number | null, d = 2) => (n === null ? "–" : `${angka(n, d)}%`);

export function AdsApiView({
  platform, rows, tersembunyi, labels, members, canEdit, labelsReady,
}: {
  platform: AdsPlatform;
  rows: ApiAdRow[];
  tersembunyi: ApiAdRow[];
  labels: AdLabel[];
  members: Anggota[];
  canEdit: boolean;
  labelsReady: boolean;
}) {
  const isTikTok = platform === "tiktok";
  const [saring, setSaring] = useState<Saring>("semua");
  const [urut, setUrut] = useState<Urut>("ctr");
  const labelMap = useMemo(() => new Map(labels.map((l) => [l.ad_id, l])), [labels]);
  const nama = useMemo(() => new Map(members.map((m) => [m.id, m.nickname])), [members]);

  const ringkas = useMemo(() => {
    const imp = rows.reduce((s, r) => s + r.impressions, 0);
    const klik = rows.reduce((s, r) => s + r.clicks, 0);
    const w2 = rows.reduce((s, r) => s + (r.watched2s ?? 0), 0);
    return {
      lolos: rows.filter((r) => lolosCtr(r.ctr)).length,
      ctr: imp > 0 ? (klik / imp) * 100 : null,
      hook: imp > 0 && isTikTok ? (w2 / imp) * 100 : null,
    };
  }, [rows, isTikTok]);

  const tampil = useMemo(() => {
    const f = rows.filter((r) => saring === "semua" || (saring === "lolos") === lolosCtr(r.ctr));
    return f.sort((a, b) => (b[urut] ?? -1) - (a[urut] ?? -1));
  }, [rows, saring, urut]);

  return (
    <div className="space-y-4">
      <div className={`grid grid-cols-2 gap-3 ${isTikTok ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <Tile label="Iklan tayang" value={angka(rows.length)} />
        <Tile label={`Lolos target CTR > ${TARGET_CTR_IKLAN}%`} value={`${ringkas.lolos} dari ${rows.length}`} good={ringkas.lolos > 0} />
        <Tile label="CTR keseluruhan" value={persen(ringkas.ctr)} good={lolosCtr(ringkas.ctr)} />
        {isTikTok && <Tile label="Penonton bertahan 2 detik" value={persen(ringkas.hook, 1)} hint="dari semua tayangan" />}
      </div>

      {!labelsReady && canEdit && (
        <p role="alert" className="card p-3 text-xs text-amber-600">Label Creator/Editor belum bisa disimpan (tabel label belum siap).</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Saring iklan" className="inline-flex rounded-full border border-line p-0.5 text-xs font-bold">
          {([["semua", "Semua"], ["lolos", "Lolos target"], ["belum", "Di bawah target"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={saring === id} onClick={() => setSaring(id)}
              className={"tap rounded-full px-3 py-1.5 " + (saring === id ? "bg-kobalt text-white" : "text-muted hover:text-main")}>
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          Urutkan
          <select value={urut} onChange={(e) => setUrut(e.target.value as Urut)} className="input w-auto py-1 text-xs">
            <option value="ctr">CTR tertinggi</option>
            <option value="impressions">Paling banyak dilihat</option>
            {isTikTok && <option value="hook2">Hook terkuat</option>}
          </select>
        </label>
      </div>

      {tampil.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Tidak ada iklan pada pilihan ini.</p>
      ) : (
        <ul className="space-y-2">
          {tampil.map((r) => (
            <BarisIklan key={r.adId} r={r} label={labelMap.get(r.adId)} nama={nama} members={members}
              platform={platform} canEdit={canEdit && labelsReady} />
          ))}
        </ul>
      )}

      {canEdit && tersembunyi.length > 0 && (
        <details className="card overflow-hidden">
          <summary className="cursor-pointer p-4 text-sm font-bold text-main">
            {tersembunyi.length} iklan Khabib disembunyikan (bukan produk HOLIDAY)
            <span className="block text-xs font-normal text-muted">Bila salah, buka iklannya lalu pilih produk HOLIDAY agar ikut tampil.</span>
          </summary>
          <ul className="space-y-2 p-3 pt-0">
            {tersembunyi.map((r) => (
              <BarisIklan key={r.adId} r={r} label={labelMap.get(r.adId)} nama={nama} members={members}
                platform={platform} canEdit={labelsReady} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Tile({ label, value, good, hint }: { label: string; value: string; good?: boolean; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={"mt-1 text-2xl font-black " + (good ? "text-emerald-500" : "text-main")}>{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

function BarisIklan({
  r, label, nama, members, platform, canEdit,
}: {
  r: ApiAdRow;
  label: AdLabel | undefined;
  nama: Map<string, string>;
  members: Anggota[];
  platform: AdsPlatform;
  canEdit: boolean;
}) {
  const [edit, setEdit] = useState(false);
  const lolos = lolosCtr(r.ctr);
  const creator = label?.creator_id ? nama.get(label.creator_id) : null;
  const editor = label?.editor_id ? nama.get(label.editor_id) : null;
  const isTikTok = platform === "tiktok";

  return (
    <li className="card p-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-bold leading-snug text-main" title={r.adName}>{namaRapi(r.adName)}</p>
          <p className="mt-0.5 truncate text-xs text-muted" title={r.campaign}>
            {!isTikTok && <>{r.advertiser} · </>}{r.campaign || "–"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Creator <b className="text-main">{creator ?? "–"}</b> · Editor <b className="text-main">{editor ?? "–"}</b>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={"text-2xl font-black leading-none " + (lolos ? "text-emerald-500" : "text-main")}>{persen(r.ctr)}</p>
          <p className={"mt-1 inline-flex items-center gap-1 text-[11px] font-bold " + (lolos ? "text-emerald-500" : "text-amber-500")}>
            {lolos ? <><CheckCircle2 className="size-3" /> Lolos target</> : <>Di bawah {TARGET_CTR_IKLAN}%</>}
          </p>
        </div>
        {canEdit && (
          <button type="button" onClick={() => setEdit(!edit)} aria-label={edit ? "Tutup" : `Isi Creator/Editor ${namaRapi(r.adName)}`}
            className="tap shrink-0 rounded-full border border-line p-2 text-muted hover:text-main">
            {edit ? <X className="size-4" /> : <Pencil className="size-4" />}
          </button>
        )}
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        <Angka label="Dilihat" value={angka(r.impressions)} />
        <Angka label="Diklik" value={angka(r.clicks)} />
        {isTikTok && <Angka label="Bertahan 2 dtk" value={persen(r.hook2, 1)} />}
        {isTikTok && <Angka label="Lanjut sampai 6 dtk" value={persen(r.hold6, 1)} />}
      </dl>

      {edit && <FormLabel platform={platform} row={r} label={label} members={members} onDone={() => setEdit(false)} />}
    </li>
  );
}

function Angka({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold text-main">{value}</dd>
    </div>
  );
}

function FormLabel({
  platform, row, label, members, onDone,
}: {
  platform: AdsPlatform;
  row: ApiAdRow;
  label: AdLabel | undefined;
  members: Anggota[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [creator, setCreator] = useState(label?.creator_id ?? "");
  const [editor, setEditor] = useState(label?.editor_id ?? "");
  const [produk, setProduk] = useState(label?.produk ?? "");
  const [contentUrl,setContentUrl]=useState(label?.content_url??"");
  const [simpan, setSimpan] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  const kirim = async () => {
    if(contentUrl.trim()&&!/^https?:\/\/\S+$/i.test(contentUrl.trim())){setPesan("Link creative asli harus HTTP/HTTPS.");return;}
    setSimpan(true);
    setPesan(null);
    const { error } = await createClient().from("ads_api_labels").upsert({
      platform, ad_id: row.adId, produk: produk || null, creator_id: creator || null, editor_id: editor || null,
      catatan: label?.catatan ?? null,
      ...(contentUrl.trim()||label?.content_url?{content_url:contentUrl.trim()||null}:{}),
    });
    setSimpan(false);
    if (error) { setPesan("Gagal disimpan. Hanya leader Marketing dan Bayu yang bisa mengisi."); return; }
    onDone();
    router.refresh();
  };

  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
      <label className="text-xs text-muted">
        Creator
        <select value={creator} onChange={(e) => setCreator(e.target.value)} className="input mt-1 block w-40 text-xs">
          <option value="">–</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.nickname}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">
        Editor
        <select value={editor} onChange={(e) => setEditor(e.target.value)} className="input mt-1 block w-40 text-xs">
          <option value="">–</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.nickname}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Link konten asli (KPI)<input type="url" maxLength={1000} className="input mt-1 block w-56 text-xs" value={contentUrl} onChange={e=>setContentUrl(e.target.value)} placeholder="https://..." /></label>
      {platform === "google" && (
        <label className="text-xs text-muted">
          Produk
          <select value={produk} onChange={(e) => setProduk(e.target.value)} className="input mt-1 block w-36 text-xs">
            <option value="">{row.produk ? `Otomatis: ${row.produk}` : "–"}</option>
            {PRODUK_DIKENAL.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      )}
      <button type="button" disabled={simpan} onClick={kirim}
        className="tap rounded-full bg-kobalt px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
        {simpan ? "Menyimpan..." : "Simpan"}
      </button>
      {pesan && <p role="alert" className="w-full text-xs text-red-500">{pesan}</p>}
    </div>
  );
}
