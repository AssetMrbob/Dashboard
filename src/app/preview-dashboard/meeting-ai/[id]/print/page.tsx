import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { PrintButton } from "./print-button";
export const metadata={title:"Cetak Meeting AI"};
export default async function MeetingPrint({params}:{params:Promise<{id:string}>}){
  const {supabase}=await getMe();const {id}=await params;
  const {data:meeting}=await supabase.from('meetings').select('title,starts_at,agenda,notes,links,transcript,analysis').eq('id',id).maybeSingle();
  if(!meeting)notFound();
  const {data:actions}=await supabase.from('meeting_actions').select('title,description,deadline,priority').eq('meeting_id',id).order('created_at');
  const parsed=AnalysisSchema.safeParse(meeting.analysis);const analysis=parsed.success?parsed.data:null;
  return <main className="mx-auto max-w-3xl p-6 text-zinc-900 print:p-0"><div className="mb-6 print:hidden"><PrintButton/></div><h1 className="text-2xl font-bold">{meeting.title}</h1><p className="text-sm text-zinc-600">{new Date(meeting.starts_at).toLocaleString('id-ID')}</p>
    {meeting.agenda&&<section className="mt-5"><h2 className="font-semibold">Agenda</h2><p className="whitespace-pre-wrap">{meeting.agenda}</p></section>}
    {analysis&&<><section className="mt-5"><h2 className="font-semibold">Ringkasan</h2><p className="whitespace-pre-wrap">{analysis.executive_summary}</p></section><section className="mt-5"><h2 className="font-semibold">Pembahasan</h2><p className="whitespace-pre-wrap">{analysis.detailed_summary}</p></section>{([['Keputusan',analysis.decisions],['Keputusan tertunda',analysis.pending_decisions],['Risiko',analysis.risks],['Agenda berikutnya',analysis.next_agenda]] as const).map(([title,items])=>items.length>0&&<section key={title} className="mt-5"><h2 className="font-semibold">{title}</h2><ul className="list-disc pl-5">{items.map((x,i)=><li key={i}>{x}</li>)}</ul></section>)}</>}
    {!!actions?.length&&<section className="mt-5"><h2 className="font-semibold">Action plan</h2><ul className="list-disc pl-5">{actions.map((x,i)=><li key={i}><strong>{x.title}</strong>{x.deadline?` · ${x.deadline}`:''}{x.description?` — ${x.description}`:''}</li>)}</ul></section>}
    {!!meeting.links?.length&&<section className="mt-5"><h2 className="font-semibold">Tautan</h2><ul className="list-disc pl-5">{meeting.links.map((link:string,i:number)=><li key={i}>{link}</li>)}</ul></section>}
    {meeting.notes&&<section className="mt-5"><h2 className="font-semibold">Catatan</h2><p className="whitespace-pre-wrap">{meeting.notes}</p></section>}
    {meeting.transcript&&<section className="mt-5"><h2 className="font-semibold">Transkrip</h2><p className="whitespace-pre-wrap">{meeting.transcript}</p></section>}
  </main>
}
