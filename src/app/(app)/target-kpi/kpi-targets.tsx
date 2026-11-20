"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Plus, Trash2, Copy, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiSource, Period, Profile, Team } from "@/lib/types";
import { formatDate } from "@/lib/date";

const SOURCE_LABEL: Record<KpiSource, string> = {
  otomatis: "Otomatis",
  semi_otomatis: "Semi-otomatis",
  manual: "Manual",
  dikosongkan: "Dikosongkan",
};

type Row = Omit<KpiIndicator, "id" | "user_id" | "period_id"> & { id?: string; _key: string };

const periodLabel = (p: Period) =>
  `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n);

export function KpiTargets({ me, members, teams, user, periods, period, initial, canEdit }: {
  me: Profile; members: Profile[]; teams: Team[]; user: Profile; periods: Period[]; period: Period | null;
  initial: KpiIndicator[]; canEdit: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(initial.map((k) => ({ ...k, _key: k.id })));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const total = rows.reduce((s, r) => s + Number(r.weight || 0), 0);
  const nav = (u: string, p: string) => startTransition(() => router.push(`/target-kpi?u=${u}&p=${p}`));

  function update(key: string, c: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r._key === key ? { ...r, ...c } : r)));
  }

  async function save() {
    if (!period) return;
    setSaving(true);
    setMsg("");
    const keep = rows.filter((r) => r.id).map((r) => r.id!);
    const removed = initial.filter((k) => !keep.includes(k.id)).map((k) => k.id);
    const payload = rows.map((r, i) => ({
      ...(r.id ? { id: r.id } : {}),
      user_id: user.id, period_id: period.id, sort_order: i + 1,
      name: r.name.trim(), weight: Number(r.weight) || 0, target: Number(r.target) || 0,
      unit: r.unit, direction: r.direction, source: r.source, rule: r.rule,
    }));
    if (payload.some((p) => !p.name)) { setSaving(false); return setMsg("Nama indikator tidak boleh kosong."); }
    if (removed.length) {
      const { error } = await supabase.from("kpi_indicators").delete().in("id", removed);
      if (error) { setSaving(false); return setMsg("Gagal menghapus indikator."); }
    }
    const withId = payload.filter((p) => "id" in p);
    const fresh = payload.filter((p) => !("id" in p));
    const r1 = withId.length ? await supabase.from("kpi_indicators").upsert(withId) : { error: null };
    const r2 = fresh.length ? await supabase.from("kpi_indicators").insert(fresh) : { error: null };
    setSaving(false);
    if (r1.error || r2.error) return setMsg("Gagal menyimpan. Pastikan nama indikator tidak dobel.");
    setEditing(false);
    router.refresh();
  }

  async function copyPrev() {
    if (!period) return;
    const prev = periods.find((p) => p.end_date < period.start_date);
    if (!prev) return;
    const { data } = await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", prev.id).order("sort_order");
    if (!data?.length) return setMsg("Periode sebelumnya juga belum punya target.");
    setRows(data.map((k: KpiIndicator) => ({ ...k, id: undefined, _key: crypto.randomUUID() })));
    setEditing(true);
  }

  const grouped = teams.map((t) => ({ team: t, people: members.filter((m) => m.team_id === t.id) })).filter((g) => g.people.length);
  const noTeam = members.filter((m) => !m.team_id);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Target KPI</h1>
          <p className="text-sm text-muted mt-0.5">Indikator, bobot, dan target per orang per periode.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {members.length > 1 && (
            <select className="input w-auto" value={user.id} onChange={(e) => nav(e.target.value, period?.id ?? "")}>
              {noTeam.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
              {grouped.map((g) => (
                <optgroup key={g.team.id} label={g.team.name}>
                  {g.people.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
                </optgroup>
              ))}
            </select>
          )}
          <select className="input w-auto" value={period?.id ?? ""} onChange={(e) => nav(user.id, e.target.value)}>
            {periods.map((p) => <option key={p.id} value={p.id}>{periodLabel(p)}</option>)}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-line">
          <div className="min-w-0">
            <div className="font-medium truncate">{user.nickname} <span className="text-muted font-normal">· {user.job_title}</span></div>
          </div>
          {canEdit && !editing && (
            <button className="btn-outline h-8 text-[13px]" onClick={() => setEditing(true)}><Pencil className="size-3.5" />Ubah</button>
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
                          <input className="input" value={r.name} onChange={(e) => update(r._key, { name: e.target.value })} placeholder="Nama indikator" />
                          <input className="input h-8 text-xs" value={r.rule} onChange={(e) => update(r._key, { rule: e.target.value })} placeholder="Aturan hitung / sumber data" />
                        </div>
                      ) : (
                        <>
                          <div>{r.name}</div>
                          {r.rule && <div className="text-xs text-muted mt-0.5">{r.rule}</div>}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {editing ? <input type="number" min={0} max={100} className="input text-right w-20" value={r.weight} onChange={(e) => update(r._key, { weight: Number(e.target.value) })} /> : fmt(r.weight)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {editing ? (
                        <div className="flex gap-1 justify-end">
                          <input type="number" className="input text-right w-24" value={r.target} onChange={(e) => update(r._key, { target: Number(e.target.value) })} />
                          <select className="input w-16 px-1.5" value={r.unit} onChange={(e) => update(r._key, { unit: e.target.value })}>
                            <option value="angka">#</option><option value="%">%</option>
                          </select>
                        </div>
                      ) : (
                        <>{r.direction === "min" && <span className="text-xs text-muted mr-1">maks</span>}{fmt(r.target)}{r.unit === "%" ? "%" : ""}</>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {editing ? (
                        <div className="space-y-1.5">
                          <select className="input" value={r.source} onChange={(e) => update(r._key, { source: e.target.value as KpiSource })}>
                            {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <select className="input h-8 text-xs" value={r.direction} onChange={(e) => update(r._key, { direction: e.target.value as "max" | "min" })}>
                            <option value="max">Max (makin tinggi makin baik)</option>
                            <option value="min">Min (makin rendah makin baik)</option>
                          </select>
                        </div>
                      ) : (
                        <span className={clsx("chip", r.source === "dikosongkan" && "opacity-60")}>{SOURCE_LABEL[r.source]}</span>
                      )}
                    </td>
                    {editing && (
                      <td className="py-3 pr-3">
                        <button className="btn-ghost h-9 px-2" aria-label="Hapus" onClick={() => setRows((rs) => rs.filter((x) => x._key !== r._key))}><Trash2 className="size-4" /></button>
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
                  <td className={clsx("py-3 px-3 text-right font-medium tabular-nums", total !== 100 && "text-red-600")}>{fmt(total)}</td>
                  <td colSpan={editing ? 3 : 2} className="py-3 px-3 text-xs text-muted">{total !== 100 ? "Total bobot harus 100" : "Total bobot"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {editing && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-line">
            {msg && <span className="text-sm text-red-600 mr-auto">{msg}</span>}
            <button className="btn-ghost" onClick={() => { setRows(initial.map((k) => ({ ...k, _key: k.id }))); setEditing(false); setMsg(""); }}>Batal</button>
            <button className="btn-primary" onClick={save} disabled={saving || total !== 100}>{saving ? "Menyimpan…" : "Simpan"}</button>
          </div>
        )}
      </div>
      {!editing && msg && <p className="text-sm text-red-600 mt-3">{msg}</p>}
      <p className="text-xs text-muted mt-3">
        Target periode baru disalin otomatis dari periode sebelumnya. {canEdit ? "Sesuaikan bila perlu." : "Hanya leader dan Bayu yang bisa mengubah target."}
      </p>
    </div>
  );
}
