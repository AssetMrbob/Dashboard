"use client";

import { useState } from "react";
import { Plus, Ruler, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { PROJECT_PRESETS, newOutput, validOutputs, uniqueOutputs, qcLabels, aspectRatio, type ProjectOutput, type ProjectPreset, type OutputUnit } from "@/lib/project-brief";

export function ProjectBriefFields({ value, onChange, disabled = false, allowOther = true }: { value: ProjectOutput[]; onChange: (outputs: ProjectOutput[]) => void; disabled?: boolean; allowOther?: boolean }) {
  function patch(i: number, data: Partial<ProjectOutput>) {
    onChange(value.map((o, j) => i === j ? { ...o, ...data, qc: [false, false, false, false] } : o));
  }
  return <div className="space-y-2">
    <label className="block text-sm font-medium">Kebutuhan project</label>
    {!value.length && <Select value="other" onValueChange={v => { if (v !== "other") onChange([newOutput(v as ProjectPreset)]); }} disabled={disabled}><SelectTrigger aria-label="Kebutuhan project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="other">Lainnya / nonteknis</SelectItem>{Object.entries(PROJECT_PRESETS).map(([id,p]) => <SelectItem key={id} value={id}>{p.label}</SelectItem>)}</SelectContent></Select>}
    {value.map((o,i) => {
      const custom = PROJECT_PRESETS[o.preset].width === 0;
      return <div key={i} className="min-w-0 space-y-2 rounded-xl border border-[var(--s3-border)] p-3">
        <div className="flex min-w-0 items-center gap-2"><div className="min-w-0 flex-1"><Select value={o.preset} disabled={disabled} onValueChange={v => onChange(value.map((x,j)=>j===i?newOutput(v as ProjectPreset):x))}><SelectTrigger aria-label={"Kebutuhan output " + (i+1)} className="w-full min-w-0"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PROJECT_PRESETS).map(([id,p]) => <SelectItem key={id} value={id}>{p.label}</SelectItem>)}</SelectContent></Select></div>
          {(allowOther || value.length > 1) && <Button type="button" size="sm" variant="ghost" disabled={disabled} aria-label={"Hapus output " + (i+1)} onClick={()=>onChange(value.filter((_,j)=>j!==i).map((x,j)=>j>=i?{...x,qc:[false,false,false,false]}:x))}><Trash2 className="size-4" /></Button>}</div>
        {custom && <div className="flex flex-wrap items-end gap-2"><label className="min-w-[85px] flex-1 text-xs">Lebar<Input type="number" min="0" step="any" value={o.width || ""} disabled={disabled} onChange={e=>patch(i,{width:Number(e.target.value)})}/></label><label className="min-w-[85px] flex-1 text-xs">Tinggi<Input type="number" min="0" step="any" value={o.height || ""} disabled={disabled} onChange={e=>patch(i,{height:Number(e.target.value)})}/></label>{o.preset==="print" ? <Select value={o.unit} disabled={disabled} onValueChange={v=>patch(i,{unit:v as OutputUnit})}><SelectTrigger aria-label="Satuan ukuran" className="min-w-0"><SelectValue/></SelectTrigger><SelectContent>{["mm","cm","m"].map(u=><SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent></Select>:<span className="pb-2 text-sm">px</span>}</div>}
        <OutputSummary output={o}/>
      </div>;
    })}
    {value.length>0 && value.length<20 && <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={()=>{const preset=(["story",...Object.keys(PROJECT_PRESETS)] as ProjectPreset[]).find(p=>!value.some(o=>o.preset===p))??"story";onChange([...value,newOutput(preset)]);}}><Plus className="size-4"/> Tambah output</Button>}
  </div>;
}
function OutputSummary({output:o}:{output:ProjectOutput}) {
  return <div className="space-y-1 text-[13px]"><p className="font-medium">{o.width>0&&o.height>0 ? o.width+" × "+o.height+" "+o.unit+" · "+aspectRatio(o.width,o.height) : "Ukuran belum diisi"}</p><p className="text-[var(--s3-muted)]">{[o.color,o.format].filter(Boolean).join(" · ")}</p>{o.preset==="print" && <p className="text-xs text-[var(--s3-muted)]">Konfirmasi profil warna, resolusi, bleed dan proof dengan vendor.</p>}</div>;
}
export function ProjectBriefDetail({ outputs, editable, saving, onSave }: { outputs: ProjectOutput[]; editable: boolean; saving: boolean; onSave: (outputs: ProjectOutput[])=>void }) {
  const [draft,setDraft]=useState<ProjectOutput[]|null>(null);
  const [error,setError]=useState("");
  const current=draft??uniqueOutputs(outputs);
  if (!outputs.length && !editable) return null;
  return <section className="mt-4 space-y-3 border-t border-[var(--s3-border)] pt-4" aria-label="Spesifikasi teknis">
    <div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><Ruler className="size-4"/> Spesifikasi teknis</h3>{editable && draft===null && <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={()=>{setDraft(outputs.length?uniqueOutputs(outputs):[newOutput("print")]);setError("");}}>{outputs.length?"Edit":"Tambah spesifikasi"}</Button>}</div>
    {draft!==null ? <><ProjectBriefFields value={draft} onChange={setDraft} disabled={saving} allowOther={false}/><div className="flex gap-2"><Button type="button" size="sm" disabled={saving} onClick={()=>{if(!validOutputs(draft)){setError("Lengkapi ukuran setiap output.");return;}setError("");onSave(uniqueOutputs(draft));setDraft(null);}}>Simpan</Button><Button type="button" size="sm" variant="ghost" onClick={()=>setDraft(null)}>Batal</Button></div>{error&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{error}</p>}</> :
      current.map((o,i)=><div key={i} className="space-y-2 rounded-xl border border-[var(--s3-border)] p-3"><p className="text-sm font-semibold">{o.label}</p><OutputSummary output={o}/><p className="text-xs font-medium text-[var(--s3-muted)]">Technical QC · {o.qc.filter(Boolean).length}/4</p>{qcLabels(o).map((label,j)=><label key={j} className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4 accent-[var(--s3-action)]" checked={o.qc[j]} disabled={!editable||saving} onChange={e=>onSave(current.map((x,k)=>k===i?{...x,qc:x.qc.map((v,l)=>l===j?e.target.checked:v)}:x))}/><span>{label}</span></label>)}</div>)}
  </section>;
}
