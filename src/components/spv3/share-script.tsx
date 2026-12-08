"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, Link2, PencilLine, Share2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type Share = { token: string; access: "view" | "edit"; created_at: string; created_by_name: string | null };
const LABEL = { view: "Hanya lihat", edit: "Bisa edit" } as const;

/** Tombol Bagikan naskah (konten / iklan): buat tautan "hanya lihat" atau "bisa edit", salin, dan cabut. */
export function ShareScriptButton({ kind, id, canShare }: { kind: "content" | "ad"; id: string; canShare: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [shares, setShares] = useState<Share[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const url = (t: string) => `${window.location.origin}/naskah-bersama/${t}`;

  const load = useCallback(async () => {
    const r = await supabase.rpc("list_script_shares", { p_kind: kind, p_id: id });
    if (r.error) { setMsg(`Daftar tautan belum bisa dimuat. ${pesanError(r.error)}`); return; }
    setShares((r.data ?? []) as Share[]);
  }, [supabase, kind, id]);
  useEffect(() => { if (open) void load(); }, [open, load]);

  async function create(access: "view" | "edit") {
    if (busy) return;
    setBusy(true); setMsg("");
    const r = await supabase.rpc("create_script_share", { p_kind: kind, p_id: id, p_access: access });
    setBusy(false);
    if (r.error || typeof r.data !== "string") { setMsg(`Tautan belum dibuat. ${pesanError(r.error)}`); return; }
    await load();
    await copy(r.data as string);
  }
  async function copy(token: string) {
    try { await navigator.clipboard.writeText(url(token)); setCopied(token); setTimeout(() => setCopied(null), 1800); }
    catch { setMsg("Salin manual: " + url(token)); }
  }
  async function revoke(token: string) {
    if (busy) return;
    setBusy(true); setMsg("");
    const r = await supabase.rpc("revoke_script_share", { p_token: token });
    setBusy(false);
    if (r.error) { setMsg(`Tautan belum dicabut. ${pesanError(r.error)}`); return; }
    setShares((s) => s.filter((x) => x.token !== token));
    setMsg("Tautan dicabut. Orang yang memegangnya tidak bisa membuka lagi.");
  }

  return <>
    <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Share2 className="size-4" />Bagikan</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent open={open} title="Bagikan naskah" description="Siapa pun yang memegang tautan bisa membukanya tanpa login." size="lg" className="lg:w-[560px]">
        <div className="space-y-4">
          {canShare ? <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="secondary" disabled={busy} onClick={() => create("view")}><Eye className="size-4" />Tautan hanya lihat</Button>
            <Button variant="secondary" disabled={busy} onClick={() => create("edit")}><PencilLine className="size-4" />Tautan bisa edit</Button>
          </div> : <p className="text-[13px] text-[var(--s3-muted)]">Hanya yang bisa mengedit naskah ini yang dapat membuat tautan.</p>}
          <p className="text-[12px] text-[var(--s3-muted)]">&quot;Bisa edit&quot; hanya mengubah isi naskah; judul, status, dan PIC tetap.</p>
          <ul className="flex flex-col divide-y divide-[var(--s3-border)]">
            {shares.map((s) => <li key={s.token} className="flex items-center gap-2 py-2.5 text-[13px]">
              <Link2 className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
              <span className="min-w-0 flex-1"><strong>{LABEL[s.access]}</strong><span className="block truncate text-[12px] text-[var(--s3-muted)]">dibuat {s.created_by_name ?? "—"} · {new Date(s.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span></span>
              <Button size="sm" variant="ghost" onClick={() => copy(s.token)} aria-label={`Salin tautan ${LABEL[s.access]}`}>{copied === s.token ? <Check className="size-4" /> : <Copy className="size-4" />}{copied === s.token ? "Tersalin" : "Salin"}</Button>
              {canShare && <Button size="sm" variant="ghost" disabled={busy} onClick={() => revoke(s.token)} aria-label={`Cabut tautan ${LABEL[s.access]}`} className="text-[var(--s3-bad)]"><X className="size-4" />Cabut</Button>}
            </li>)}
            {!shares.length && <li className="py-2.5 text-[13px] text-[var(--s3-muted)]">Belum ada tautan aktif.</li>}
          </ul>
          {msg && <p role="status" className="text-[12px]">{msg}</p>}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
