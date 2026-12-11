"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { CustomDropdown } from "@/components/custom-dropdown";
import { BrandDatePicker } from "@/components/brand-date-picker";

const field = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-main outline-none focus:border-kobalt";
const divisions = ["Academic", "Creative Dept.", "Curriculum Dept.", "Finance Dept.", "Front Office Dept.", "HRGA", "Mr.BOB Juniors", "Sales & Marketing Dept.", "Tutor Dept.", "Lainnya"];
const types = ["Desain grafis", "Video", "Video Rombongan", "Foto / dokumentasi", "Copywriting / naskah", "Campaign / event", "Lainnya"];

export function PublicRequestForm({ email = "" }: { email?: string }) {
  const [data, setData] = useState({ requester_name: "", requester_email: email, requester_phone: "", division: "", title: "", brief: "", request_type: "", priority: "normal", quantity: "", deliverable: "", purpose: "", reference_url: "", reference_file_url: "", requested_deadline: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [trackingId, setTrackingId] = useState("");
  const set = (key: keyof typeof data, value: string) => setData((x) => ({ ...x, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    const missing = [
      [data.requester_name.trim().length < 2, "nama lengkap"],
      [!data.division.trim(), "divisi"],
      [!data.requester_email.trim(), "email"],
      [data.requester_phone.trim().length < 8, "nomor WhatsApp"],
      [data.title.trim().length < 3, "judul"],
      [!data.request_type, "jenis request"],
      [data.deliverable.trim().length < 2, "output"],
      [data.purpose.trim().length < 2, "tujuan"],
      [data.brief.trim().length < 15, "brief (minimal 15 karakter)"],
    ] as const;
    const firstMissing = missing.find(([invalid]) => invalid);
    if (firstMissing) {
      setError(`Lengkapi ${firstMissing[1]} sebelum mengirim request.`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.requester_email)) {
      setError("Format email belum benar.");
      return;
    }
    if ([data.reference_url, data.reference_file_url].some((link) => link && !/^https?:\/\//i.test(link))) {
      setError("Link referensi dan bahan harus diawali https:// atau http://.");
      return;
    }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/public-request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Request gagal dikirim."); return; }
      setTrackingId(result.id); setSent(true);
    } catch { setError("Koneksi terputus. Coba lagi."); }
    finally { setBusy(false); }
  }

  if (sent) return <div className="card p-8 sm:p-12 text-center"><CheckCircle2 className="size-12 text-hijau mx-auto" /><h2 className="text-xl font-black mt-4">Request terkirim</h2><p className="text-sm text-muted mt-2">Request masuk Waiting List tim Marketing. Simpan link tracking untuk melihat progres dan jadwalnya.</p><div className="flex justify-center gap-3 mt-6"><Link className="btn-primary" href={`/tracking-request?r=${trackingId}`}>Buka tracking</Link><button className="btn-outline" onClick={() => { setSent(false); setData((x) => ({ ...x, title: "", brief: "", requested_deadline: "", reference_url: "", reference_file_url: "" })); }}>Buat request lain</button></div></div>;

  return <form onSubmit={submit} noValidate className="card p-5 sm:p-8 space-y-7">
    <section className="space-y-4"><div><h2 className="font-black text-lg">1. Kontak pemohon</h2><p className="text-xs text-muted">Agar tim bisa menghubungi kamu jika brief perlu dilengkapi.</p></div>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Nama lengkap" required><input className={field} required maxLength={120} value={data.requester_name} onChange={(e) => set("requester_name", e.target.value)} /></Field><Field label="Divisi / departemen" required><CustomDropdown ariaLabel="Divisi / departemen" value={data.division} onChange={(v) => set("division", (v ?? "").slice(0, 80))} options={divisions.map((d) => ({ value: d, label: d }))} allowCustom customLabelPrefix="Gunakan divisi" placeholder="Pilih atau ketik divisi" clearable={false} triggerClassName="!h-10 !rounded-xl !px-3.5" /></Field></div>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Email" required><input type="email" className={field} required value={data.requester_email} readOnly={!!email} aria-readonly={!!email} onChange={(e) => set("requester_email", e.target.value)} /></Field><Field label="Nomor WhatsApp" required><input type="tel" className={field} required minLength={8} maxLength={30} value={data.requester_phone} onChange={(e) => set("requester_phone", e.target.value)} /></Field></div>
    </section>
    <section className="space-y-4 border-t border-line pt-6"><div><h2 className="font-black text-lg">2. Kebutuhan pekerjaan</h2><p className="text-xs text-muted">Semakin jelas output dan tujuannya, semakin mudah request dijadwalkan.</p></div>
      <Field label="Judul singkat" required><input className={field} required maxLength={200} placeholder="Contoh: Flyer kelas IELTS bulan Desember" value={data.title} onChange={(e) => set("title", e.target.value)} /></Field>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Jenis request" required><CustomDropdown ariaLabel="Jenis request" value={data.request_type} onChange={(v) => set("request_type", v ?? "")} options={types.map((t) => ({ value: t, label: t }))} placeholder="Pilih jenis" clearable={false} triggerClassName="!h-10 !rounded-xl !px-3.5" /></Field><Field label="Output yang diharapkan" required><input className={field} required maxLength={300} placeholder="Contoh: 1 flyer Instagram 1080 × 1350" value={data.deliverable} onChange={(e) => set("deliverable", e.target.value)} /></Field></div>
      <Field label="Tujuan / penggunaan" required><input className={field} required maxLength={500} placeholder="Contoh: promosi kelas di Instagram dan WhatsApp" value={data.purpose} onChange={(e) => set("purpose", e.target.value)} /></Field>
      <Field label="Brief lengkap" required><textarea className={field} required rows={7} minLength={15} maxLength={10000} placeholder="Tuliskan isi/copy, ukuran, warna, audiens, materi wajib, dan detail lain yang penting." value={data.brief} onChange={(e) => set("brief", e.target.value)} /></Field>
      <Field label="Jumlah produk / variasi"><input className={field} maxLength={100} placeholder="Contoh: 2 versi desain" value={data.quantity} onChange={(e) => set("quantity", e.target.value)} /></Field>
    </section>
    <section className="space-y-4 border-t border-line pt-6"><div><h2 className="font-black text-lg">3. Waktu dan referensi</h2><p className="text-xs text-muted">Deadline yang diminta akan diperiksa leader sebelum masuk jadwal tim.</p></div>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Deadline yang diminta"><BrandDatePicker ariaLabel="Deadline yang diminta" value={data.requested_deadline} onChange={(v) => set("requested_deadline", v)} /></Field><Field label="Prioritas"><CustomDropdown ariaLabel="Prioritas" value={data.priority} onChange={(v) => set("priority", v ?? "normal")} options={[{ value: "normal", label: "Normal" }, { value: "tinggi", label: "Tinggi" }, { value: "mendesak", label: "Mendesak" }]} clearable={false} triggerClassName="!h-10 !rounded-xl !px-3.5" /></Field></div>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Link contoh / referensi"><input type="url" className={field} placeholder="https://..." value={data.reference_url} onChange={(e) => set("reference_url", e.target.value)} /></Field><Field label="Link file bahan"><input type="url" className={field} placeholder="Google Drive atau folder bahan" value={data.reference_file_url} onChange={(e) => set("reference_file_url", e.target.value)} /></Field></div>
    </section>
    <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={data.website} onChange={(e) => set("website", e.target.value)} /></label>
    {error && <div role="alert" className="rounded-lg bg-merah-soft p-3 text-sm text-merah">{error}</div>}
    <button className="btn-primary w-full justify-center py-3" disabled={busy}>{busy ? "Mengirim…" : "Kirim request"}</button>
    <p className="text-xs text-muted text-center">Setelah dikirim, request masuk Waiting List tim Marketing.</p>
  </form>;
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-muted space-y-1.5"><span>{label}{required && <span className="text-merah"> *</span>}</span>{children}</label>;
}
