"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Plus, Trash2, Copy, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiSource, Period, Profile, Team } from "@/lib/types";
import { formatDate, todayWib, workdaysBetween } from "@/lib/date";
import { InsightList, KpiStrip } from "@/components/kpi-strip";
import { kpiTargetInsights, kpiTargetSummary, kpiTargetTiles } from "@/lib/insight";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";
import { CustomDropdown } from "@/components/custom-dropdown";

const SOURCE_LABEL: Record<KpiSource, string> = {
  otomatis: "Otomatis",
  semi_otomatis: "Semi-otomatis",
  manual: "Manual",
  dikosongkan: "Dikosongkan",
};

type Row = Omit<KpiIndicator, "id" | "user_id" | "period_id"> & { id?: string; _key: string };
/**
 * Satu item p_items untuk RPC save_kpi_indicators. Kunci persis kolom yang boleh diubah;
 * user_id/period_id dikirim lewat parameter RPC, bukan per item.
 */
type KpiItem = Pick<KpiIndicator, "sort_order" | "name" | "weight" | "target" | "unit" | "direction" | "source" | "rule"> & { id?: string };
type SaveKpiArgs = { p_period_id: string; p_user_id: string; p_items: KpiItem[] };

const periodLabel = (p: Period) =>
  `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n);

export function KpiTargets({ me, members, teams, user, periods, period, initial, canEdit }: {
  me: Profile; members: Profile[]; teams: Team[]; user: Profile; periods: Period[]; period: Period | null;
  initial: KpiIndicator[]; canEdit: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(initial.map((k) => ({ ...k, _key: k.id })));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  // Setelah simpan + refresh: ambil baris dari server (baris baru kini punya id).
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) { setSeen(initial); if (!editing) setRows(initial.map((k) => ({ ...k, _key: k.id }))); }

  const total = rows.reduce((s, r) => s + Number(r.weight || 0), 0);
  const nav = (u: string, p: string) => startTransition(() => router.push(`/target-kpi?u=${u}&p=${p}`));

  function update(key: string, c: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r._key === key ? { ...r, ...c } : r)));
  }

  async function save() {
    if (!period || saving) return;
    setMsg("");
    // Kunci item = nama kolom tabel kpi_indicators; baris lama membawa `id`, baris baru tanpa `id`.
    const items: KpiItem[] = rows.map((r, i) => ({
      ...(r.id ? { id: r.id } : {}),
      sort_order: i + 1,
      name: r.name.trim(), weight: Number(r.weight) || 0, target: Number(r.target) || 0,
      unit: r.unit, direction: r.direction, source: r.source, rule: r.rule,
    }));
    if (items.some((p) => !p.name)) return setMsg("Nama indikator tidak boleh kosong.");
    const names = items.map((p) => p.name.toLowerCase());
    if (new Set(names).size !== names.length) return setMsg("Ada nama indikator yang dobel.");
    setSaving(true);
    // Satu panggilan atomik: hapus yang tidak ada di daftar, upsert sisanya (semua atau tidak sama sekali).
    const args: SaveKpiArgs = { p_period_id: period.id, p_user_id: user.id, p_items: items };
    const { error } = await supabase.rpc("save_kpi_indicators", args);
    setSaving(false);
    if (error) return setMsg(`Target belum tersimpan. ${pesanError(error)}`);
    setEditing(false);
    startTransition(() => router.refresh());
  }

  async function copyPrev() {
    if (!period) return;
    const prev = periods.find((p) => p.end_date < period.start_date);
    if (!prev) return setMsg("Tidak ada periode sebelumnya.");
    setMsg("");
    const { data, error } = await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", prev.id).order("sort_order");
    if (error) return setMsg(`Gagal mengambil target periode sebelumnya. ${pesanError(error)}`);
    if (!data?.length) return setMsg("Periode sebelumnya juga belum punya target.");
    setRows(data.map((k: KpiIndicator) => ({ ...k, id: undefined, _key: crypto.randomUUID() })));
    setEditing(true);
  }

  const grouped = teams.map((t) => ({ team: t, people: members.filter((m) => m.team_id === t.id) })).filter((g) => g.people.length);
  const noTeam = members.filter((m) => !m.team_id);

  // Dihitung dari baris yang sedang tampil, jadi ikut berubah saat leader mengedit sebelum menyimpan.
  const ksum = kpiTargetSummary(rows, period, todayWib(), workdaysBetween);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Target KPI"
        subtitle="Indikator, bobot penilaian, dan target berkala per anggota untuk periode berjalan."
        eyebrow="Target & Evaluasi"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {members.length > 1 && (
              <div className="w-48 sm:w-56">
                <CustomDropdown
                  value={user.id}
                  onChange={(val) => val && nav(val, period?.id ?? "")}
                  options={[
                    ...noTeam.map((m) => ({
                      value: m.id,
                      label: `${m.nickname} ${m.id === me.id ? "(Saya)" : ""}`,
                    })),
                    ...grouped.flatMap((g) =>
                      g.people.map((m) => ({
                        value: m.id,
                        label: `${m.nickname} ${m.id === me.id ? "(Saya)" : ""}`,
                        badge: g.team.name,
                      }))
                    ),
                  ]}
                  clearable={false}
                  size="sm"
                  triggerClassName="h-9 font-semibold"
                />
              </div>
            )}
            <div className="w-56 sm:w-64">
              <CustomDropdown
                value={period?.id ?? ""}
                onChange={(val) => val && nav(user.id, val)}
                options={periods.map((p) => ({
                  value: p.id,
                  label: periodLabel(p),
                  badge: p.status === "berjalan" ? "berjalan" : p.status === "arsip" ? "arsip" : undefined,
                  badgeTone: p.status === "berjalan" ? "hijau" : undefined,
                }))}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>
          </div>
        }
      />

      <div className="space-y-4">
        <KpiStrip tiles={kpiTargetTiles(ksum)} label={`Ringkasan target KPI ${user.nickname}`} />
        <InsightList items={kpiTargetInsights(ksum, user.nickname)} title="Insight Target KPI" />
      </div>

      <div
        className={clsx("card overflow-hidden shadow-xs transition-opacity", isPending && "opacity-60")}
        aria-busy={isPending}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-line bg-sunken/40">
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-extrabold text-sm text-main">{user.nickname}</span>
            <span className="text-xs text-muted font-normal">({user.job_title || "Anggota"})</span>
          </div>
          {canEdit && !editing && (
            <button className="btn-outline h-8 px-3 text-xs font-bold" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" /> Ubah Target
            </button>
          )}
        </div>

        {rows.length === 0 && !editing ? (
          <div className="text-center py-12 px-4">
            <p className="text-sm text-muted">Belum ada target untuk periode ini.</p>
            {canEdit && <button className="btn-outline mt-4" onClick={copyPrev}><Copy className="size-4" />Salin dari periode sebelumnya</button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="font-medium px-5 py-2.5 w-8">#</th>
                  <th className="font-medium py-2.5 min-w-64">Indikator</th>
                  <th className="font-medium py-2.5 px-3 text-right w-20">Bobot</th>
                  <th className="font-medium py-2.5 px-3 text-right w-28">Target</th>
                  <th className="font-medium py-2.5 px-3 w-32">Sumber</th>
                  {editing && <th className="w-10" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((r, i) => (
                  <tr key={r._key} className="align-top">
                    <td className="px-5 py-3 text-muted tabular-nums">{i + 1}</td>
                    <td className="py-3 pr-3">
                      {editing ? (
                        <div className="space-y-1.5">
                          <input className="input" value={r.name} onChange={(e) => update(r._key, { name: e.target.value })} placeholder="Nama indikator" aria-label={`Nama indikator ${i + 1}`} />
                          <input className="input md:h-8 text-xs" value={r.rule} onChange={(e) => update(r._key, { rule: e.target.value })} placeholder="Aturan hitung / sumber data" aria-label={`Aturan hitung indikator ${i + 1}`} />
                        </div>
                      ) : (
                        <>
                          <div>{r.name}</div>
                          {r.rule && <div className="text-xs text-muted mt-0.5">{r.rule}</div>}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {editing ? <input type="number" min={0} max={100} className="input text-right w-20" value={r.weight} aria-label={`Bobot indikator ${i + 1}`} onChange={(e) => update(r._key, { weight: Number(e.target.value) })} /> : fmt(r.weight)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {editing ? (
                        <div className="flex gap-1 justify-end items-center">
                          <input type="number" className="input text-right w-24" value={r.target} aria-label={`Target indikator ${i + 1}`} onChange={(e) => update(r._key, { target: Number(e.target.value) })} />
                          <div className="w-16">
                            <CustomDropdown
                              value={r.unit}
                              onChange={(val) => val && update(r._key, { unit: val })}
                              options={[
                                { value: "angka", label: "#" },
                                { value: "%", label: "%" },
                              ]}
                              clearable={false}
                              size="sm"
                              triggerClassName="h-9 px-1.5 text-center font-bold"
                            />
                          </div>
                        </div>
                      ) : (
                        <>{r.direction === "min" && <span className="text-xs text-muted mr-1">maks</span>}{fmt(r.target)}{r.unit === "%" ? "%" : ""}</>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {editing ? (
                        <div className="space-y-1.5 min-w-[160px]">
                          <CustomDropdown
                            value={r.source}
                            onChange={(val) => val && update(r._key, { source: val as KpiSource })}
                            options={Object.entries(SOURCE_LABEL).map(([k, v]) => ({ value: k, label: v }))}
                            clearable={false}
                            size="sm"
                            triggerClassName="h-9 font-semibold"
                          />
                          <CustomDropdown
                            value={r.direction}
                            onChange={(val) => val && update(r._key, { direction: val as "max" | "min" })}
                            options={[
                              { value: "max", label: "Max (makin tinggi makin baik)" },
                              { value: "min", label: "Min (makin rendah makin baik)" },
                            ]}
                            clearable={false}
                            size="sm"
                            triggerClassName="h-8 text-xs font-semibold"
                          />
                        </div>
                      ) : (
                        <span className={clsx("chip", r.source === "dikosongkan" && "opacity-60")}>{SOURCE_LABEL[r.source]}</span>
                      )}
                    </td>
                    {editing && (
                      <td className="py-3 pr-3">
                        <button className="btn-ghost h-9 px-2" aria-label={`Hapus indikator ${i + 1}`} onClick={() => setRows((rs) => rs.filter((x) => x._key !== r._key))}><Trash2 className="size-4" /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line">
                  <td />
                  <td className="py-3 text-xs text-muted">
                    {editing && (
                      <button className="btn-ghost h-8 -ml-2 text-[13px]" onClick={() => setRows((rs) => [...rs, { _key: crypto.randomUUID(), name: "", weight: 0, target: 0, unit: "angka", direction: "max", source: "manual", rule: "", sort_order: rs.length + 1 }])}>
                        <Plus className="size-4" />Tambah indikator
                      </button>
                    )}
                  </td>
                  <td className={clsx("py-3 px-3 text-right font-medium tabular-nums", total !== 100 && "text-merah")}>{fmt(total)}</td>
                  <td colSpan={editing ? 3 : 2} className="py-3 px-3 text-xs text-muted">{total !== 100 ? "Total bobot harus 100" : "Total bobot"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {editing && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-line">
            <StatusMessage message={msg} className="mr-auto" />
            <button className="btn-ghost" disabled={saving} onClick={() => { setRows(initial.map((k) => ({ ...k, _key: k.id }))); setEditing(false); setMsg(""); }}>Batal</button>
            <button className="btn-primary" onClick={save} disabled={saving || total !== 100}>{saving ? "Menyimpan…" : "Simpan"}</button>
          </div>
        )}
      </div>
      {!editing && <StatusMessage message={msg} onClose={() => setMsg("")} className="mt-3" />}
      <p className="text-xs text-muted mt-3">
        Target periode baru disalin otomatis dari periode sebelumnya. {canEdit ? "Sesuaikan bila perlu." : me.role === "leader" && user.role !== "member" ? "Target leader diatur oleh Bayu." : "Hanya leader tim dan Bayu yang bisa mengubah target."}
      </p>
    </div>
  );
}
