"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { angka } from "@/components/performa/chart";
import { TARGET_CTR } from "@/lib/ads-creative";
import { PRODUK_DIKENAL, totalIklan, type AdLabel, type AdsPlatform, type ApiAdRow } from "@/lib/integrasi/ads-api";
import { formatDate } from "@/lib/date";

type Anggota = { id: string; nickname: string };
type Urut = "spend" | "ctr" | "conversions" | "impressions";

const rupiah = (n: number | null) => (n === null ? "–" : `Rp${angka(n)}`);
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
  const [urut, setUrut] = useState<Urut>("spend");
  const labelMap = useMemo(() => new Map(labels.map((l) => [l.ad_id, l])), [labels]);
  const nama = useMemo(() => new Map(members.map((m) => [m.id, m.nickname])), [members]);
  const sorted = useMemo(
    () => [...rows].sort((a, b) => (b[urut] ?? -1) - (a[urut] ?? -1)),
    [rows, urut],
  );
  const t = totalIklan(rows);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Iklan tayang" value={angka(t.ads)} />
        <Tile label="Spend" value={rupiah(t.spend)} />
        <Tile label="Impresi" value={angka(t.impressions)} />
        <Tile label="Klik" value={angka(t.clicks)} />
        <Tile label="CTR" value={persen(t.ctr)} tone={t.ctr !== null && t.ctr > TARGET_CTR ? "ok" : undefined} />
        <Tile label="Konversi · CPA" value={`${angka(t.conversions, 1)} · ${rupiah(t.cpa)}`} />
      </div>

      {!labelsReady && canEdit && (
        <p role="alert" className="card p-3 text-xs text-amber-600">
          Tabel label belum disiapkan di database (migrasi 20261207140000). Data tetap tampil, tetapi Produk/Creator/Editor belum bisa disimpan.
        </p>
      )}

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-sunken p-4">
          <h2 className="text-sm font-extrabold text-main">Per iklan</h2>
          <label className="flex items-center gap-2 text-xs text-muted">
            Urutkan
            <select value={urut} onChange={(e) => setUrut(e.target.value as Urut)} className="input py-1 text-xs">
              <option value="spend">Spend terbesar</option>
              <option value="ctr">CTR tertinggi</option>
              <option value="conversions">Konversi terbanyak</option>
              <option value="impressions">Impresi terbanyak</option>
            </select>
          </label>
        </div>
        {sorted.length === 0 ? (
          <p className="p-6 text-sm text-muted">Tidak ada iklan yang tayang pada rentang ini.</p>
        ) : (
          <TabelIklan rows={sorted} platform={platform} labelMap={labelMap} nama={nama} members={members} canEdit={canEdit && labelsReady} />
        )}
      </div>

      {canEdit && tersembunyi.length > 0 && (
        <details className="card overflow-hidden">
          <summary className="cursor-pointer p-4 text-sm font-bold text-main">
            {tersembunyi.length} iklan Khabib disembunyikan (produk bukan/belum terbaca HOLIDAY)
            <span className="block text-xs font-normal text-muted">
              Produk ditebak dari nama campaign. Bila tebakan salah, beri label HOLIDAY agar iklan ikut tampil.
            </span>
          </summary>
          <TabelIklan rows={tersembunyi} platform={platform} labelMap={labelMap} nama={nama} members={members} canEdit={labelsReady} />
        </details>
      )}
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: "ok" }) {
  return (
    <div className="card p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className={"mt-1 text-lg font-black " + (tone === "ok" ? "text-emerald-500" : "text-main")}>{value}</p>
    </div>
  );
}

function TabelIklan({
  rows, platform, labelMap, nama, members, canEdit,
}: {
  rows: ApiAdRow[];
  platform: AdsPlatform;
  labelMap: Map<string, AdLabel>;
  nama: Map<string, string>;
  members: Anggota[];
  canEdit: boolean;
}) {
  const [edit, setEdit] = useState<string | null>(null);
  const isTikTok = platform === "tiktok";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-line bg-surface text-left text-muted">
            <th className="px-4 py-2.5">Iklan</th>
            {!isTikTok && <th className="px-3 py-2.5">Advertiser</th>}
            <th className="px-3 py-2.5">Produk</th>
            <th className="px-3 py-2.5">Creator / Editor</th>
            <th className="px-3 py-2.5 text-right">Spend</th>
            <th className="px-3 py-2.5 text-right">Impresi</th>
            <th className="px-3 py-2.5 text-right">Klik</th>
            <th className="px-3 py-2.5 text-right">CTR</th>
            <th className="px-3 py-2.5 text-right">Konversi</th>
            <th className="px-3 py-2.5 text-right">CPA</th>
            {isTikTok && <th className="px-3 py-2.5 text-right" title="Persen impresi yang ditonton minimal 2 detik">Hook 2 dtk</th>}
            {isTikTok && <th className="px-3 py-2.5 text-right" title="Persen penonton 2 detik yang bertahan sampai 6 detik">Hold 6 dtk</th>}
            {canEdit && <th className="px-3 py-2.5"><span className="sr-only">Aksi</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const l = labelMap.get(r.adId);
            const menang = r.ctr !== null && r.ctr > TARGET_CTR;
            return (
              <Fragment key={r.adId}>
                <tr className="border-b border-line align-top">
                  <td className="max-w-[260px] px-4 py-2.5">
                    <p className="font-bold text-main break-words">{r.adName}</p>
                    <p className="text-muted break-words">{r.campaign || "–"}</p>
                    <p className="text-[10px] text-muted">
                      {formatDate(r.firstDate)}–{formatDate(r.lastDate)} · {r.days} hari · ID {r.adId}
                    </p>
                  </td>
                  {!isTikTok && <td className="px-3 py-2.5 text-main">{r.advertiser}</td>}
                  <td className="px-3 py-2.5">
                    {r.produk ? (
                      <span className="rounded-full bg-surface-sunken px-2 py-0.5 font-bold text-main" title={r.produkDariLabel ? "Dari label" : "Ditebak dari nama campaign"}>
                        {r.produk}{!r.produkDariLabel && " ?"}
                      </span>
                    ) : <span className="text-muted">–</span>}
                  </td>
                  <td className="px-3 py-2.5 text-main">
                    {l?.creator_id ? nama.get(l.creator_id) ?? "?" : "–"} / {l?.editor_id ? nama.get(l.editor_id) ?? "?" : "–"}
                    {l?.catatan && <p className="text-[10px] text-muted">{l.catatan}</p>}
                  </td>
                  <td className="px-3 py-2.5 text-right text-main">{rupiah(r.spend)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(r.impressions)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(r.clicks)}</td>
                  <td className={"px-3 py-2.5 text-right font-bold " + (menang ? "text-emerald-500" : "text-main")}>{persen(r.ctr)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(r.conversions, 1)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{rupiah(r.cpa)}</td>
                  {isTikTok && <td className="px-3 py-2.5 text-right text-main">{persen(r.hook2, 1)}</td>}
                  {isTikTok && <td className="px-3 py-2.5 text-right text-main">{persen(r.hold6, 1)}</td>}
                  {canEdit && (
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setEdit(edit === r.adId ? null : r.adId)}
                        aria-label={`Ubah label ${r.adName}`}
                        className="tap rounded-full border border-line p-1.5 text-muted hover:text-main"
                      >
                        {edit === r.adId ? <X className="size-3.5" /> : <Pencil className="size-3.5" />}
                      </button>
                    </td>
                  )}
                </tr>
                {edit === r.adId && (
                  <tr className="border-b border-line bg-surface-sunken">
                    <td colSpan={14} className="px-4 py-3">
                      <FormLabel platform={platform} row={r} label={l} members={members} onDone={() => setEdit(null)} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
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
  const [produk, setProduk] = useState(label?.produk ?? (row.produkDariLabel ? row.produk ?? "" : ""));
  const [creator, setCreator] = useState(label?.creator_id ?? "");
  const [editor, setEditor] = useState(label?.editor_id ?? "");
  const [catatan, setCatatan] = useState(label?.catatan ?? "");
  const [simpan, setSimpan] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  const kirim = async () => {
    setSimpan(true);
    setPesan(null);
    const supabase = createClient();
    const { error } = await supabase.from("ads_api_labels").upsert({
      platform,
      ad_id: row.adId,
      produk: produk || null,
      creator_id: creator || null,
      editor_id: editor || null,
      catatan: catatan.trim().slice(0, 300) || null,
    });
    setSimpan(false);
    if (error) {
      setPesan("Label gagal disimpan. Hanya leader Marketing dan Bayu yang bisa memberi label.");
      return;
    }
    onDone();
    router.refresh();
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-xs text-muted">
        Produk
        <select value={produk} onChange={(e) => setProduk(e.target.value)} className="input mt-1 block text-xs">
          <option value="">{row.produk && !row.produkDariLabel ? `Tebakan: ${row.produk}` : "Belum ada"}</option>
          {PRODUK_DIKENAL.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">
        Creator
        <select value={creator} onChange={(e) => setCreator(e.target.value)} className="input mt-1 block text-xs">
          <option value="">–</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.nickname}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">
        Editor
        <select value={editor} onChange={(e) => setEditor(e.target.value)} className="input mt-1 block text-xs">
          <option value="">–</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.nickname}</option>)}
        </select>
      </label>
      <label className="min-w-[180px] flex-1 text-xs text-muted">
        Catatan
        <input value={catatan} maxLength={300} onChange={(e) => setCatatan(e.target.value)} className="input mt-1 block w-full text-xs" />
      </label>
      <button
        type="button"
        disabled={simpan}
        onClick={kirim}
        className="tap rounded-full bg-kobalt px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {simpan ? "Menyimpan..." : "Simpan label"}
      </button>
      {pesan && <p role="alert" className="w-full text-xs text-red-500">{pesan}</p>}
    </div>
  );
}
