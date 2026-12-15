"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveCreditBalance } from "./actions";
import { ExternalLink, Pencil } from "lucide-react";

export function CreditEditor({ available, existing }: {available:boolean;existing:boolean}) {
  const [open,setOpen]=useState(false);
  const [amount,setAmount]=useState("");
  const [message,setMessage]=useState("");
  const [pending,start]=useTransition();
  return <div className="w-full max-w-xs space-y-2">
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button size="sm" variant="secondary" type="button" disabled={!available} onClick={()=>{setOpen(v=>!v);setMessage("");}}><Pencil size={14}/>{existing?"Update saldo":"Isi saldo"}</Button>
      <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--s3-action-text)]">Billing / top-up <ExternalLink size={13}/></a>
    </div>
    {open&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();const value=Number(amount);if(!amount.trim()||!Number.isFinite(value)||value<0){setMessage("Masukkan saldo yang valid.");return;}start(async()=>{try{const r=await saveCreditBalance(value);setMessage(r.message);if(r.ok){setOpen(false);setAmount("");}}catch{setMessage("Gagal menyimpan saldo. Coba lagi.");}});}}>
      <label className="block space-y-1 text-xs text-[var(--s3-muted)]"><span>Saldo kredit saat ini di Billing (USD)</span><Input type="number" min="0" max="100000" step="0.000001" placeholder="Contoh: 5.00" value={amount} onChange={e=>setAmount(e.target.value)} required className="text-center"/></label>
      <p className="text-xs text-[var(--s3-muted)]">Isi total saldo setelah top-up, bukan hanya nominal top-up.</p>
      <Button type="submit" size="sm" disabled={pending} className="w-full">{pending?"Menyimpan…":"Simpan saldo"}</Button>
    </form>}
    {message&&<p role="status" className="text-xs text-[var(--s3-muted)]">{message}</p>}
  </div>;
}
