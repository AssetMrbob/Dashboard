"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDashboardSync } from "@/lib/use-dashboard-sync";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Mic, Upload, Pause, Square, Sparkles, RotateCcw, MoreHorizontal, FileText, ChevronDown, ChevronRight, Check, Folder, X } from "lucide-react";
import dynamic from "next/dynamic";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { MeetingAnalysis } from "@/lib/meeting-ai/schema";
import { meetingAudioAccept, prepareAudioUpload } from "@/lib/meeting-ai/audio-chunks";
import { readChunks, saveChunk } from "@/lib/meeting-ai/recording-recovery";
import { reportBlockRows } from "@/lib/meeting-ai/report-blocks";
import { buildMeetingTimeline } from "@/lib/meeting-ai/timeline";
import { meetingReportView } from "@/lib/meeting-ai/report-view";
import { pendingExactLinks } from "@/lib/meeting-ai/action-sync";
import { MemberSelect, SearchableSelect } from "@/components/meeting-ai/pickers";
import { SelectField } from "@/components/spv3/select-field";
import { TimelineActionPlan } from "@/components/meeting-ai/timeline-section";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { meetingReportExport } from "@/lib/meeting-ai/report-export";
import { formatMeetingDateTime, meetingDateTimeInput, meetingInputToIso } from "@/lib/meeting-ai/datetime";
import { meetingProcessingProgress, type ProcessingJob } from "@/lib/meeting-ai/processing-progress";
import { microphoneHelpSteps, microphonePlatform, type MicrophonePlatform } from "@/lib/meeting-ai/microphone-permission";

type Meeting = { id:string;title:string;kind:string;starts_at:string;duration_seconds:number|null;organizer_id:string|null;owner_id:string;team_id:string|null;project_id:string|null;agenda:string;notes:string;links:string[];transcript:string;transcript_normalized:string|null;transcript_segments:{speaker:string|null;start:number;end:number;text:string}[];speaker_map:Record<string,{name:string;participant_id:string|null}>;analysis:MeetingAnalysis|null;status:string;process_status:string;process_error:string|null;recording_path:string|null;recording_parts:{path:string;offset_seconds:number;duration_seconds:number}[];recording_consent:boolean;private:boolean;updated_at:string };
type MeetingListItem=Pick<Meeting,'id'|'title'|'kind'|'starts_at'|'process_status'|'owner_id'|'team_id'|'private'|'updated_at'>&{duration_seconds?:number|null;meeting_actions?:{count:number}[]|null};
type Action = { id:string;created_at:string;updated_at:string;title:string;description:string;pic_id:string|null;deadline:string|null;priority:"low"|"normal"|"high";source_reference:string|null;review_status:string;project_task_id:string|null;todo_id:string|null;project_tasks?:{status:string;progress:number;deadline:string|null;parent_id:string|null}|null;todos?:{done:boolean;progress:number;deadline:string|null}|null };
type Member = {id:string;nickname:string;full_name:string|null;job_title:string|null;avatar_url:string|null;team_id:string|null;role:string;active:boolean};
type Project = {id:string;title:string;team_id:string|null;user_id:string};
const kinds=[['general','General Meeting'],['weekly','Weekly Meeting'],['monthly','Monthly Evaluation'],['campaign','Campaign Planning'],['brainstorm','Brainstorming'],['project','Project Meeting'],['one_on_one','One-on-One Meeting'],['custom','Custom Meeting']];
const db=createClient();
const label="block text-xs font-semibold text-[var(--s3-muted)] mb-1";
const field="w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2.5 text-sm text-[var(--s3-text)] s3-focus";
const BlockEditor=dynamic(()=>import("@/components/block-editor"),{ssr:false});
type ReportAnalysis=MeetingAnalysis&{report_blocks?:unknown[]};
async function audioDuration(file:File){
  const url=URL.createObjectURL(file);
  try{return await new Promise<number>(resolve=>{const player=new Audio();const done=(duration:number)=>{clearTimeout(timer);player.onloadedmetadata=null;player.onerror=null;player.removeAttribute('src');resolve(duration)};const timer=setTimeout(()=>done(0),5000);player.onloadedmetadata=()=>done(Number.isFinite(player.duration)?player.duration:0);player.onerror=()=>done(0);player.src=url})}
  finally{URL.revokeObjectURL(url)}
}
export function MeetingWorkspace({initialMeetings,members,projects,me,initialId}:{initialMeetings:MeetingListItem[];members:Member[];projects:Project[];me:{id:string;team_id:string|null;role:string};initialId?:string}){
  const [meetings,setMeetings]=useState(initialMeetings);
  const latestMembers=useRef(members);
  useEffect(()=>{latestMembers.current=members;},[members]);
  useEffect(()=>{setMeetings(initialMeetings);},[initialMeetings]);
  const [selectedId,setSelectedId]=useState(initialId||'');
  const [surface,setSurface]=useState<'home'|'recording'|'upload'|'notes'>(initialId?'home':'home');
  const [peekOpen,setPeekOpen]=useState(!!initialId);
  const [consentOpen,setConsentOpen]=useState(false);
  const [micHelpOpen,setMicHelpOpen]=useState(false);
  const [micPlatform,setMicPlatform]=useState<MicrophonePlatform>('browser');
  const [desktopMicSettings,setDesktopMicSettings]=useState(false);
  const [recoveryAvailable,setRecoveryAvailable]=useState(false);
  const [detailsOpen,setDetailsOpen]=useState(false);
  const [convertOpen,setConvertOpen]=useState(false);
  const [editReport,setEditReport]=useState(false);
  const [editingActionId,setEditingActionId]=useState<string|null>(null);
  const [askOpen,setAskOpen]=useState(false);
  const [transcriptEditOpen,setTranscriptEditOpen]=useState(false);
  const [showTranscript,setShowTranscript]=useState(false);
  const [menuOpen,setMenuOpen]=useState(false);
  const [meeting,setMeeting]=useState<Meeting|null>(null);
  const [actions,setActions]=useState<Action[]>([]);
  const [jobs,setJobs]=useState<ProcessingJob[]>([]);
  const [participants,setParticipants]=useState<string[]>([]);
  const [search,setSearch]=useState('');const [filter,setFilter]=useState('all');const [searchResults,setSearchResults]=useState<MeetingListItem[]|null>(null);
  const [draftsOpen,setDraftsOpen]=useState(false);
  const [busy,setBusy]=useState('');const [error,setError]=useState('');const [notice,setNotice]=useState('');const [uploadProgress,setUploadProgress]=useState(0);
  useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),5000);return()=>window.clearTimeout(timer)},[notice]);
  const [consent,setConsent]=useState(false);const [audio,setAudio]=useState<File|null>(null);const [audioUrl,setAudioUrl]=useState('');
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]);const [device,setDevice]=useState('');
  const [recording,setRecording]=useState<'idle'|'recording'|'paused'>('idle');const [seconds,setSeconds]=useState(0);const [level,setLevel]=useState(0);
  const audioRef=useRef<HTMLAudioElement|null>(null);const pendingSeek=useRef<number|null>(null);const recorder=useRef<MediaRecorder|null>(null);const stream=useRef<MediaStream|null>(null);const started=useRef(0);const elapsed=useRef(0);const chunkWrites=useRef<Promise<void>>(Promise.resolve());const audioContext=useRef<AudioContext|null>(null);const analyser=useRef<AnalyserNode|null>(null);
  const finishRequested=useRef(false);
  const [question,setQuestion]=useState('');const [answer,setAnswer]=useState('');const [usage,setUsage]=useState<{operation:string;model:string;estimated_usd:number|null;status:string;created_at:string}[]>([]);const [monthlyUsage,setMonthlyUsage]=useState<{requests:number;estimatedUsd:number}>({requests:0,estimatedUsd:0});
  const [chosen,setChosen]=useState<string[]>([]);const [workload,setWorkload]=useState<Record<string,{open:number;deadlineCollision:number}>>({});const [candidateWorkload,setCandidateWorkload]=useState<Record<string,number>>({});const [parentStatus,setParentStatus]=useState<Record<string,string>>({});const [projectId,setProjectId]=useState('');const [projectMode,setProjectMode]=useState<'new'|'existing'>('new');const [projectTitle,setProjectTitle]=useState('');const [projectDescription,setProjectDescription]=useState('');
  const canEdit=!!meeting&&(meeting.owner_id===me.id||(!meeting.private&&me.role!=='member'&&(me.role==='super_admin'||meeting.team_id===me.team_id)));
  useEffect(()=>{const bridge=(window as Window & {mrbobDesktop?:{openMicrophoneSettings?:()=>Promise<boolean>}}).mrbobDesktop;setMicPlatform(microphonePlatform(navigator.userAgent,!!bridge,navigator.maxTouchPoints));setDesktopMicSettings(typeof bridge?.openMicrophoneSettings==='function')},[]);
  const reload=useCallback(async(id:string,silent=false)=>{const {data,error}=await db.from('meetings').select('*').eq('id',id).single<Meeting>();if(error){setError(error.message);return}setMeeting(data);setMeetings(x=>[{...data,meeting_actions:x.find(m=>m.id===id)?.meeting_actions},...x.filter(m=>m.id!==id)]);const [a,p,u,j]=await Promise.all([db.from('meeting_actions').select('*,project_tasks(status,progress,deadline,parent_id),todos(done,progress,deadline)').eq('meeting_id',id).order('created_at'),db.from('meeting_participants').select('user_id').eq('meeting_id',id),db.from('ai_usage_events').select('operation,model,estimated_usd,status,created_at').eq('feature','meeting_ai').eq('meeting_id',id).order('created_at',{ascending:false}).limit(50),db.from('meeting_ai_jobs').select('operation,status,progress_completed,progress_total,error').eq('meeting_id',id).order('created_at',{ascending:false}).limit(5)]);setUsage(u.data||[]);setJobs((j.data||[]) as ProcessingJob[]);
    let loaded=(a.data||[]) as Action[];
    const editable=data.owner_id===me.id||(!data.private&&me.role!=='member'&&(me.role==='super_admin'||data.team_id===me.team_id));
    const links=editable?pendingExactLinks(loaded,data.analysis?.actions,latestMembers.current):[];
    if(links.length){
      const saved=await Promise.all(links.map(async link=>{const {data:row}=await db.from('meeting_actions').update({pic_id:link.pic_id}).eq('id',link.id).is('pic_id',null).select('id,pic_id,updated_at').maybeSingle();return row}));
      const byId=new Map(saved.filter((row):row is {id:string;pic_id:string;updated_at:string}=>!!row).map(row=>[row.id,row]));
      loaded=loaded.map(action=>byId.has(action.id)?{...action,...byId.get(action.id)}:action);
    }
    setActions(loaded);if(!a.error)setMeetings(x=>x.map(m=>m.id===id?{...m,meeting_actions:[{count:loaded.length}]}:m));setParticipants((p.data||[]).map(v=>v.user_id));if(!silent)setConsent(data.recording_consent);if(data.recording_path&&!silent){void db.storage.from('meeting-audio').createSignedUrl(data.recording_path,600).then(({data:url})=>{if(url?.signedUrl)setAudioUrl(url.signedUrl)})}else if(!data.recording_path)setAudioUrl('');if(!silent){setChosen([]);setAnswer('');setProjectTitle(data.title);setProjectDescription(data.analysis?.executive_summary||data.notes||'')}},[me.id,me.role,me.team_id]);
  useEffect(()=>{if(selectedId)queueMicrotask(()=>void reload(selectedId))},[selectedId,reload]);
  useDashboardSync(['meetings','work'],()=>{if(selectedId&&!busy&&!editReport&&!editingActionId&&!convertOpen&&!transcriptEditOpen&&!askOpen&&recording==='idle'&&surface==='home')void reload(selectedId,true);});
  useEffect(()=>{const monthParts=Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit'}).formatToParts(new Date());const monthStart=`${monthParts.find(part=>part.type==='year')?.value}-${monthParts.find(part=>part.type==='month')?.value}-01`;let active=true;void db.from('ai_usage_events').select('estimated_usd').eq('feature','meeting_ai').eq('user_id',me.id).eq('month_start',monthStart).limit(1000).then(({data})=>{if(active)setMonthlyUsage({requests:data?.length||0,estimatedUsd:(data||[]).reduce((n,row)=>n+Number(row.estimated_usd||0),0)})});return()=>{active=false}},[me.id,usage]);
  const activeMeetingId=meeting?.id;const activeProcessStatus=meeting?.process_status;
  useEffect(()=>{if(!activeMeetingId||!activeProcessStatus||!['queued','transcribing','analyzing'].includes(activeProcessStatus))return;const id=activeMeetingId;const timer=setInterval(async()=>{const [{data},{data:jobRows}]=await Promise.all([db.from('meetings').select('process_status,process_error').eq('id',id).single(),db.from('meeting_ai_jobs').select('operation,status,progress_completed,progress_total,error').eq('meeting_id',id).order('created_at',{ascending:false}).limit(5)]);if(jobRows)setJobs(jobRows as ProcessingJob[]);if(!data)return;if(['completed','transcribed','failed'].includes(data.process_status)){await reload(id);if(data.process_status==='failed')setError(data.process_error||'Proses AI gagal. Coba lagi.');else if(data.process_status==='completed')setNotice('Laporan meeting siap dibaca.')}else setMeeting(current=>current?.id===id?{...current,...data}:current)},5000);return()=>clearInterval(timer)},[activeMeetingId,activeProcessStatus,reload]);
  useEffect(()=>{if(search.trim().length<2){queueMicrotask(()=>setSearchResults(null));return}const timer=setTimeout(async()=>{const {data}=await db.rpc('meeting_search',{p_query:search.trim(),p_limit:50});setSearchResults((data||[]) as MeetingListItem[])},250);return()=>clearTimeout(timer)},[search]);
  useEffect(()=>{const selected=actions.filter(a=>chosen.includes(a.id)&&a.pic_id);if(!selected.length){queueMicrotask(()=>setWorkload({}));return}let active=true;void Promise.all(selected.map(async a=>{const [project,todo]=await Promise.all([db.from('project_tasks').select('id,deadline,status').eq('pic_id',a.pic_id!).neq('status','selesai').limit(500),db.from('todos').select('id,deadline,done').eq('user_id',a.pic_id!).eq('done',false).limit(500)]);const rows=[...(project.data||[]),...(todo.data||[])];return [a.id,{open:rows.length,deadlineCollision:rows.filter(t=>a.deadline&&t.deadline===a.deadline).length}] as const})).then(rows=>{if(active)setWorkload(Object.fromEntries(rows))});return()=>{active=false}},[chosen,actions]);
  const candidateTeamId=meeting?.team_id;const candidateMeetingId=meeting?.id;
  useEffect(()=>{if(!candidateMeetingId)return;const ids=members.filter(m=>m.active&&m.team_id===candidateTeamId).map(m=>m.id);if(!ids.length)return;let active=true;void Promise.all([db.from('project_tasks').select('pic_id').in('pic_id',ids).neq('status','selesai').limit(1000),db.from('todos').select('user_id').in('user_id',ids).eq('done',false).limit(1000)]).then(([projects,todos])=>{if(!active)return;const counts:Record<string,number>=Object.fromEntries(ids.map(id=>[id,0]));for(const task of projects.data||[])if(task.pic_id)counts[task.pic_id]=(counts[task.pic_id]||0)+1;for(const task of todos.data||[])counts[task.user_id]=(counts[task.user_id]||0)+1;setCandidateWorkload(counts)});return()=>{active=false}},[candidateMeetingId,candidateTeamId,members]);
  useEffect(()=>{const ids=[...new Set(actions.map(a=>a.project_tasks?.parent_id).filter((id):id is string=>!!id))];if(!ids.length){queueMicrotask(()=>setParentStatus({}));return}let active=true;void db.from('project_tasks').select('id,status').in('id',ids).then(({data})=>{if(active)setParentStatus(Object.fromEntries((data||[]).map(row=>[row.id,row.status])))});return()=>{active=false}},[actions]);
  useEffect(()=>{if(recording!=='recording')return;const t=setInterval(()=>setSeconds(Math.floor((elapsed.current+Date.now()-started.current)/1000)),1000);return()=>clearInterval(t)},[recording]);
  useEffect(()=>{if(recording!=='recording'||!analyser.current)return;let frame=0;const data=new Uint8Array(analyser.current.frequencyBinCount);const sample=()=>{analyser.current?.getByteTimeDomainData(data);let sum=0;for(const v of data){const n=(v-128)/128;sum+=n*n}setLevel(Math.min(100,Math.round(Math.sqrt(sum/data.length)*300)));frame=requestAnimationFrame(sample)};frame=requestAnimationFrame(sample);return()=>cancelAnimationFrame(frame)},[recording]);
  useEffect(()=>()=>{if(recorder.current?.state && recorder.current.state!=='inactive')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());void audioContext.current?.close()},[]);
  useEffect(()=>{if(selectedId)void readChunks(selectedId).then(chunks=>{setRecoveryAvailable(chunks.length>0);if(chunks.length)setNotice('Draf rekaman tersimpan di perangkat ini. Pulihkan rekaman untuk melanjutkan.')} ).catch(()=>{})},[selectedId]);
  async function create(recordingConsent=consent){setBusy('create');setError('');const title='Meeting baru';const {data,error}=await db.from('meetings').insert({title,owner_id:me.id,organizer_id:me.id,team_id:me.team_id,recording_consent:recordingConsent}).select('*').single<Meeting>();setBusy('');if(error){setError(error.message);return null}setSelectedId(data.id);setMeeting(data);setMeetings(x=>[data,...x]);history.replaceState(null,'',`?id=${data.id}`);return data}
  async function save(patch:Partial<Meeting>={}){if(!meeting||!canEdit)return;if((meeting.links||[]).some(link=>!/^https?:\/\//i.test(link))){setError('Tautan harus diawali http:// atau https://.');return}setBusy('save');setError('');const update={title:meeting.title,kind:meeting.kind,starts_at:meeting.starts_at,agenda:meeting.agenda,project_id:meeting.project_id,notes:meeting.notes,links:meeting.links,transcript:meeting.transcript,transcript_normalized:meeting.transcript_normalized,transcript_segments:meeting.transcript_segments,speaker_map:meeting.speaker_map,organizer_id:meeting.organizer_id,status:meeting.status,private:meeting.private,recording_consent:consent,analysis:meeting.analysis,...patch};const {error}=await db.from('meetings').update(update).eq('id',meeting.id);setBusy('');if(error)setError(error.message);else{setNotice('Perubahan tersimpan.');await reload(meeting.id)}}
  async function upload(file:File,targetMeeting:Meeting|null=meeting,duration=0,approved=consent){
    if(!targetMeeting||!approved){setError('Konfirmasi persetujuan perekaman lebih dulu.');return}
    if(targetMeeting.transcript||targetMeeting.analysis||actions.length&&targetMeeting.id===meeting?.id){setError('Meeting ini sudah memiliki hasil atau action item. Buat meeting baru untuk audio berbeda.');return}
    if(targetMeeting.recording_path&&!confirm('Ganti rekaman lama dengan file baru?'))return;
    setBusy('upload');setUploadProgress(0);setError('');
    try{
      const measuredDuration=duration||await audioDuration(file);
      const chunks=await prepareAudioUpload(file,measuredDuration);
      const totalBytes=chunks.reduce((n,part)=>n+part.file.size,0);
      if(chunks.some(part=>part.file.size>25_000_000))throw new Error('Potongan audio masih melebihi batas provider.');
      const {data:{session}}=await db.auth.getSession();
      if(!session)throw new Error('Sesi login berakhir. Masuk lagi untuk mengunggah.');
      const base=process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const endpoint=base.replace(/\.supabase\.co$/i,'.storage.supabase.co')+'/storage/v1/upload/resumable';
      const {Upload:TusUpload}=await import("tus-js-client");
      let uploadedBytes=0;
      const manifest:Meeting['recording_parts']=[];
      const keys:string[]=[];
      for(let index=0;index<chunks.length;index++){
        const part=chunks[index];
        const ext=part.file.name.split('.').at(-1)?.replace(/[^a-z0-9]/gi,'')||'webm';
        const uploadKey=`meeting-ai-upload:${targetMeeting.id}:${file.name}:${file.size}:${file.lastModified}:${index}`;
        const uploadedMarker=uploadKey+':uploaded';keys.push(uploadKey,uploadedMarker);
        const path=localStorage.getItem(uploadKey)||`${targetMeeting.id}/${crypto.randomUUID()}.${ext}`;
        localStorage.setItem(uploadKey,path);
        let alreadyUploaded=localStorage.getItem(uploadedMarker)==='1';
        if(alreadyUploaded){const {error:infoError}=await db.storage.from('meeting-audio').info(path);if(infoError){alreadyUploaded=false;localStorage.removeItem(uploadedMarker)}}
        if(!alreadyUploaded){
          if(part.file.size<=6_000_000){
            const {error:uploadError}=await db.storage.from('meeting-audio').upload(path,part.file,{contentType:part.file.type,cacheControl:'0',upsert:false});
            if(uploadError)throw uploadError;
          }else{
            await new Promise<void>((resolve,reject)=>{
              const task=new TusUpload(part.file,{endpoint,uploadDataDuringCreation:true,chunkSize:6*1024*1024,retryDelays:[0,1000,3000,5000],removeFingerprintOnSuccess:true,headers:{authorization:`Bearer ${session.access_token}`},metadata:{bucketName:'meeting-audio',objectName:path,contentType:part.file.type,cacheControl:'0'},onProgress:(done)=>setUploadProgress(Math.round((uploadedBytes+done)/totalBytes*100)),onSuccess:()=>resolve(),onError:reject});
              void task.findPreviousUploads().then(previous=>{if(previous.length)task.resumeFromPreviousUpload(previous[0]);task.start()}).catch(reject);
            });
          }
          localStorage.setItem(uploadedMarker,'1');
        }
        uploadedBytes+=part.file.size;setUploadProgress(Math.round(uploadedBytes/totalBytes*100));
        manifest.push({path,offset_seconds:part.offsetSeconds,duration_seconds:part.durationSeconds});
      }
      const {error:saveError}=await db.from('meetings').update({recording_path:manifest[0].path,recording_parts:manifest,recording_mime:chunks[0].file.type,recording_bytes:totalBytes,recording_consent:true,process_status:'uploaded',status:'recorded',duration_seconds:Math.min(86400,Math.ceil(chunks.at(-1)!.offsetSeconds+chunks.at(-1)!.durationSeconds))||null}).eq('id',targetMeeting.id);
      if(saveError)throw saveError;
      const oldPaths=(targetMeeting.recording_parts?.length?targetMeeting.recording_parts.map(part=>part.path):targetMeeting.recording_path?[targetMeeting.recording_path]:[]).filter(path=>!manifest.some(part=>part.path===path));
      if(oldPaths.length)await db.storage.from('meeting-audio').remove(oldPaths);
      keys.forEach(key=>localStorage.removeItem(key));setAudio(null);await readChunks(targetMeeting.id,true);setRecoveryAvailable(false);await reload(targetMeeting.id);
      const response=await fetch(`/api/meeting-ai/${targetMeeting.id}/jobs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'transcribe'})});
      if(!response.ok){const result=await response.json().catch(()=>({}));setError(result.error||'Audio tersimpan, tetapi pemrosesan otomatis belum dimulai. Gunakan Coba lagi.')}else{setNotice(`${manifest.length} potongan audio tersimpan privat. Transkripsi dan analisis berjalan di background.`);await reload(targetMeeting.id)}
      setSurface('home');setPeekOpen(true);
    }catch(e){setError(e instanceof Error?e.message:'Upload gagal. Pilih Ulang untuk mencoba lagi.');void readChunks(targetMeeting.id).then(chunks=>setRecoveryAvailable(chunks.length>0)).catch(()=>{});}
    finally{setBusy('')}
  }
  async function startRecord(targetMeeting:Meeting|null=meeting,approved=consent){setError('');try{const id=targetMeeting?.id;if(!id)throw new Error('Meeting belum tersimpan.');if(!approved)throw new Error('Konfirmasi persetujuan perekaman lebih dulu.');if((await readChunks(id)).length)throw new Error('Draf rekaman lama masih tersimpan. Pulihkan dan unggah sebelum merekam lagi.');const media=await navigator.mediaDevices.getUserMedia({audio:device?{deviceId:{ideal:device}}:true});stream.current=media;const ctx=new AudioContext();audioContext.current=ctx;const source=ctx.createMediaStreamSource(media);const meter=ctx.createAnalyser();meter.fftSize=256;source.connect(meter);analyser.current=meter;const supported=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(MediaRecorder.isTypeSupported);const rec=new MediaRecorder(media,supported?{mimeType:supported}:undefined);recorder.current=rec;rec.ondataavailable=e=>{if(e.data.size)chunkWrites.current=chunkWrites.current.then(()=>saveChunk(id,e.data)).catch(()=>setError('Penyimpanan lokal rekaman gagal. Segera hentikan dan simpan.'))};rec.onstop=async()=>{
        setBusy('saving-audio');
        const duration=Math.ceil(elapsed.current/1000);
        try{
          await chunkWrites.current;
          const chunks=await readChunks(id);
          if(!chunks.length)throw new Error('Rekaman lokal belum tersimpan. Coba pulihkan draf.');
          const blob=new Blob(chunks,{type:rec.mimeType});
          const file=new File([blob],`meeting-${Date.now()}.${rec.mimeType.includes('mp4')?'mp4':'webm'}`,{type:rec.mimeType});
          setAudio(file);setAudioUrl(URL.createObjectURL(file));
          if(finishRequested.current){finishRequested.current=false;void upload(file,targetMeeting,duration,approved)}
          else{setRecoveryAvailable(true);setBusy('')}
        }catch(error){setRecoveryAvailable(true);setBusy('');setError(error instanceof Error?error.message:'Rekaman lokal gagal disimpan.')}
        finally{media.getTracks().forEach(track=>track.stop());void ctx.close();audioContext.current=null;analyser.current=null;setLevel(0);setRecording('idle')}
      };finishRequested.current=false;rec.start(2000);elapsed.current=0;started.current=Date.now();setSeconds(0);setRecording('recording');setSurface('recording');const devices=await navigator.mediaDevices.enumerateDevices();setDevices(devices.filter(d=>d.kind==='audioinput'))}catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;void audioContext.current?.close();audioContext.current=null;setRecording('idle');setError(e instanceof DOMException&&e.name==='NotAllowedError'||e instanceof Error&&/permission denied/i.test(e.message)?'Izin mikrofon ditolak. Atur izin untuk aplikasi atau browser ini, lalu coba lagi.':e instanceof Error?e.message:'Mikrofon tidak tersedia.')}}
  async function recover(){if(!meeting)return;const chunks=await readChunks(meeting.id);if(!chunks.length)return;const type=chunks[0].type||'audio/webm';const file=new File(chunks,`recovered-meeting.${type.includes('mp4')?'mp4':'webm'}`,{type});setAudio(file);setAudioUrl(URL.createObjectURL(file));setNotice('Rekaman lokal dipulihkan. Unggah audio untuk melanjutkan.')}
  async function playAt(time:number){if(!meeting?.recording_path||!audioRef.current)return;const parts=meeting.recording_parts?.length?meeting.recording_parts:[{path:meeting.recording_path,offset_seconds:0,duration_seconds:meeting.duration_seconds||0}];const part=[...parts].reverse().find(item=>item.offset_seconds<=time)||parts[0];const {data,error}=await db.storage.from('meeting-audio').createSignedUrl(part.path,600);if(error||!data){setError('Audio privat tidak dapat diputar.');return}pendingSeek.current=Math.max(0,time-part.offset_seconds);setAudioUrl(data.signedUrl)}
  async function ai(operation:'transcribe'|'analyze'|'ask'|'brief'|'regenerate_section'|'project_suggestion',section?:string){
    if(!meeting)return;
    if(operation==='analyze'&&meeting.analysis&&!confirm('Perbarui laporan dari transkrip tersimpan? Audio tidak ditranskripsi ulang. Edit laporan manual akan diganti; tugas dan PIC yang sudah diubah tetap tersimpan.'))return;
    setError('');
    try{
      if(operation==='analyze'&&canEdit)await save();
      setBusy(operation);
      const background=operation==='transcribe'||operation==='analyze';
      const response=await fetch(background?`/api/meeting-ai/${meeting.id}/jobs`:`/api/meeting-ai/${meeting.id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation,question,section})});
      const result=await response.json();
      if(!response.ok){setError(result.error||'AI gagal.');if(operation!=='project_suggestion')await reload(meeting.id);return}
      if(response.status===202){setNotice('Pekerjaan AI masuk antrean. Progres tetap tersimpan saat halaman ditutup.');await reload(meeting.id);return}
      if(result.project){setProjectTitle(result.project.title);setProjectDescription(result.project.description);setNotice('Saran project siap ditinjau.');}
      else if(result.answer)setAnswer(result.answer);
      else{setNotice('Proses selesai.');await reload(meeting.id)}
    }catch{setError('Jaringan terputus. Coba lagi dari checkpoint terakhir.');}
    finally{setBusy('')}
  }
  async function saveAction(a:Action){const {error}=await db.from('meeting_actions').update({title:a.title,description:a.description,pic_id:a.pic_id,deadline:a.deadline,priority:a.priority,review_status:a.review_status}).eq('id',a.id);if(error)setError(error.message);else{setNotice('Action item tersimpan.');if(meeting)await reload(meeting.id)}}
  async function addAction(){if(!meeting)return;const {error}=await db.from('meeting_actions').insert({meeting_id:meeting.id,title:'Action item baru'});if(error)setError(error.message);else await reload(meeting.id)}
  async function persistSelected(){for(const a of actions.filter(a=>chosen.includes(a.id))){const {error}=await db.from('meeting_actions').update({title:a.title,description:a.description,pic_id:a.pic_id,deadline:a.deadline,priority:a.priority}).eq('id',a.id);if(error){setError(error.message);return false}}return true}
  async function convertTodo(){if(!meeting||!chosen.length)return;if(!confirm(`Buat ${chosen.length} To-do aktual?`))return;setBusy('convert');if(!await persistSelected()){setBusy('');return}const {error}=await db.rpc('meeting_convert_todos',{p_meeting:meeting.id,p_action_ids:chosen});setBusy('');if(error)setError(error.message);else{setNotice('To-do berhasil dibuat.');setConvertOpen(false);await reload(meeting.id)}}
  async function convert(){
    if(!meeting||!chosen.length)return;
    setBusy('convert');setError('');
    const selected=actions.filter(a=>chosen.includes(a.id));
    const normalize=(title:string)=>title.trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
    const names=new Set<string>();
    if(projectId){const {data,error}=await db.from('project_tasks').select('title').eq('project_id',projectId).limit(500);if(error){setError(error.message);setBusy('');return}for(const task of data||[])names.add(normalize(task.title))}
    const duplicates=selected.filter(a=>{const name=normalize(a.title);if(names.has(name))return true;names.add(name);return false});
    if(duplicates.length){setError(`Task serupa sudah ada: ${duplicates.map(a=>a.title).join(', ')}. Ubah judul sebelum konversi.`);setBusy('');return}
    if(!confirm(`Buat ${chosen.length} task aktual di ${projectId?'project terpilih':'project baru'}?`)){setBusy('');return}
    if(!await persistSelected()){setBusy('');return}
    const {data,error}=await db.rpc('meeting_convert_actions',{p_meeting:meeting.id,p_action_ids:chosen,p_project:projectId||null,p_project_title:projectId?null:projectTitle,p_project_description:projectId?null:projectDescription});
    setBusy('');if(error)setError(error.message);else{setNotice('Project dan task berhasil dibuat.');setConvertOpen(false);await reload(meeting.id);setProjectId(data);setProjectMode('existing')}
  }
  function downloadText(text:string,extension:string){
    if(!meeting)return;
    const blob=new Blob([text],{type:extension==='md'?'text/markdown;charset=utf-8':'text/plain;charset=utf-8'});
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`meeting-${meeting.id}.${extension}`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function exportText(markdown:boolean,detail=false){
    if(!meeting)return;
    const names=Object.fromEntries(members.map(member=>[member.id,member.nickname]));
    const groups=buildMeetingTimeline(actions,meeting.analysis?.timeline_events||[],{members,analysisActions:meeting.analysis?.actions});
    downloadText(meetingReportExport(meeting,groups,names,{markdown,detail,participantNames:participants.map(id=>names[id]).filter(Boolean)}),markdown?'md':'txt');
  }
  async function savePic(actionId:string,memberId:string|null){
    setActions(v=>v.map(x=>x.id===actionId?{...x,pic_id:memberId}:x));
    const {error}=await db.from('meeting_actions').update({pic_id:memberId}).eq('id',actionId).is('project_task_id',null).is('todo_id',null);
    if(error)setError(error.message);
  }
  async function assignPic(actionId:string,memberId:string|null){
    const {error}=await db.from('meeting_actions').update({pic_id:memberId}).eq('id',actionId).is('project_task_id',null).is('todo_id',null);
    if(error)setError(error.message);else if(meeting)await reload(meeting.id);
  }
  function exportTranscript(){
    if(!meeting?.transcript)return;
    downloadText(`${meeting.title}\n${formatMeetingDateTime(meeting.starts_at)}\n\n${meeting.transcript_normalized||meeting.transcript}\n`,'txt');
  }
  const filtered=(searchResults??meetings).filter(m=>(searchResults!==null||m.title.toLowerCase().includes(search.toLowerCase()))&&(filter==='all'||m.kind===filter)).map(m=>({...meetings.find(local=>local.id===m.id),...m})).sort((a,b)=>new Date(b.starts_at).getTime()-new Date(a.starts_at).getTime());
  const recentMeetings=filtered.filter(m=>m.process_status!=='idle');
  const draftMeetings=filtered.filter(m=>m.process_status==='idle');
  const historyRow=(m:MeetingListItem)=>{
    const duration=m.duration_seconds;
    const count=m.meeting_actions?.[0]?.count;
    const metadata=[new Date(m.starts_at).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}),...(duration&&duration>0?[duration<60?`${Math.ceil(duration)} detik`:`${Math.ceil(duration/60)} menit`]:[]),...(typeof count==='number'&&m.process_status==='completed'?[ `${count} tugas` ]:[])].join(' · ');
    const status=m.process_status==='completed'?'Siap dibaca':m.process_status==='failed'?'Perlu tindakan':m.process_status==='idle'?'Draf':'Diproses';
    return <button key={m.id} type="button" onClick={()=>openMeeting(m.id)} className="s3-focus flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[var(--s3-nested)] sm:px-5">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--s3-nested)] text-[var(--s3-action-text)]"><FileText size={19} strokeWidth={1.8}/></span>
      <span className="min-w-0 flex-1"><strong className="block break-words text-sm font-semibold">{m.title}</strong><span className="mt-1 block text-xs leading-5 text-[var(--s3-muted)]">{metadata}</span></span>
      <span className={`shrink-0 text-right text-xs ${m.process_status==='failed'?'text-[var(--s3-bad)]':m.process_status==='completed'||m.process_status==='idle'?'text-[var(--s3-muted)]':'text-[var(--s3-action-text)]'}`}>{status}</span>
      <ChevronRight aria-hidden size={16} className="hidden shrink-0 text-[var(--s3-muted)] sm:block"/>
    </button>
  };
  const todayWib=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const isDone=(a:Action)=>a.project_tasks?.status==='selesai'||!!a.todos?.done;
  const isOverdue=(a:Action)=>!isDone(a)&&!!(a.project_tasks?.deadline||a.todos?.deadline||a.deadline)&&((a.project_tasks?.deadline||a.todos?.deadline||a.deadline)!.slice(0,10)<todayWib);
  const dependencyOpen=(a:Action)=>!!a.project_tasks?.parent_id&&!!parentStatus[a.project_tasks.parent_id]&&parentStatus[a.project_tasks.parent_id]!=='selesai';
  const actionStatus=(a:Action)=>isDone(a)?'Selesai':dependencyOpen(a)?'Menunggu dependensi':a.project_tasks?.status==='revisi'?'Perlu revisi':isOverdue(a)?'Lewat deadline':a.project_task_id||a.todo_id?'Dalam tugas':'Belum dikonversi';
  const candidateFor=()=>members.filter(m=>m.active&&m.team_id===meeting?.team_id&&(participants.length===0||participants.includes(m.id))).sort((x,y)=>(candidateWorkload[x.id]??999)-(candidateWorkload[y.id]??999))[0];
  const followUps={unconverted:actions.filter(a=>!a.project_task_id&&!a.todo_id).length,active:actions.filter(a=>(a.project_task_id||a.todo_id)&&!isDone(a)).length,done:actions.filter(isDone).length,overdue:actions.filter(isOverdue).length,attention:actions.filter(a=>dependencyOpen(a)||a.project_tasks?.status==='revisi').length};
  async function begin(mode:'recording'|'upload'|'notes'){
    if(mode!=='notes'){setSurface(mode);setConsent(false);setConsentOpen(true);return}
    const created=await create();if(!created)return;
    setSurface(mode);setPeekOpen(mode==='notes');setConsentOpen(false);
  }
  async function confirmStart(){
    const mode=surface==='recording'?'recording':'upload';
    setConsent(true);setConsentOpen(false);
    const created=await create(true);if(!created)return;
    setSurface(mode);setPeekOpen(false);
    if(mode==='recording')await startRecord(created,true);
  }
  async function processNotes(){
    if(!meeting?.notes.trim()){setError('Tulis catatan meeting lebih dulu.');return}
    setBusy('save');setError('');
    try{
      const {error:saveError}=await db.from('meetings').update({notes:meeting.notes,title:meeting.title,process_status:'idle'}).eq('id',meeting.id);
      if(saveError)throw new Error(saveError.message);
      const response=await fetch(`/api/meeting-ai/${meeting.id}/jobs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'analyze'})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||'Analisis belum dimulai. Coba lagi.');
      setNotice('Analisis berjalan di background. Anda dapat meninggalkan halaman.');setSurface('home');
      await reload(meeting.id);
    }catch(e){setError(e instanceof Error?e.message:'Jaringan terputus. Coba lagi.');}
    finally{setBusy('')}
  }
  function openMeeting(id:string){if(id===selectedId)void reload(id);setSelectedId(id);setPeekOpen(true);setSurface('home');setDetailsOpen(false);setEditReport(false);history.replaceState(null,'',`?id=${id}`)}
  const report=meeting?.analysis as ReportAnalysis|null;
  const timeline=buildMeetingTimeline(actions,report?.timeline_events,{members,analysisActions:report?.actions});
  const timelinePic=new Map(timeline.flatMap(group=>group.items).filter(item=>item.actionId).map(item=>[item.actionId!,item.pic]));
  const progress=meeting?busy==='saving-audio'?{...meetingProcessingProgress(meeting,jobs),percent:5,current:'Menyimpan audio di perangkat',next:'Upload audio',done:[]}:meetingProcessingProgress(meeting,jobs,busy==='upload'?uploadProgress:undefined):null;
  const transferringAudio=busy==='upload'||busy==='saving-audio';
  const processing=!!meeting&&!!progress&&(transferringAudio||['uploaded','queued','transcribing','transcribed','analyzing'].includes(meeting.process_status));
  const micDenied=error.startsWith('Izin mikrofon ditolak.');
  const reportView=meetingReportView(report);
  const blockSplit=report?.report_blocks?.findIndex((block,index)=>index>0&&reportBlockRows([block]).some(row=>row.kind==='heading'))??-1;
  const summaryBlocks=report?.report_blocks?.slice(0,blockSplit>0?blockSplit:undefined)||[];
  const remainingBlocks=blockSplit>0?report?.report_blocks?.slice(blockSplit)||[]:[];
  const summaryText=reportView.summary||(report?'':meeting?.notes||'');
  const reportBlocks=report?.report_blocks?.length?report.report_blocks:[{type:'heading',props:{level:2},content:'Ringkasan'},{type:'paragraph',content:reportView.summary},...(reportView.notes.length?[{type:'heading',props:{level:2},content:'Catatan Penting'},...reportView.notes.map(note=>({type:'bulletListItem',content:note}))]:[])];
  const openConvert=actions.some(a=>!a.project_task_id&&!a.todo_id)?()=>{setChosen(actions.filter(a=>!a.project_task_id&&!a.todo_id).map(a=>a.id));setConvertOpen(true)}:undefined;
  return <div className="mx-auto w-full max-w-4xl min-w-0 space-y-7 text-[var(--s3-text)]">
    {error&&<div role="alert" className="s3-surface border border-[var(--s3-bad)] p-3 text-sm text-[var(--s3-bad)]"><p>{error}</p>{micDenied&&<div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={()=>setMicHelpOpen(true)}>Atur izin mikrofon</Button><Button size="sm" variant="ghost" disabled={!meeting||!!busy} onClick={()=>void startRecord(meeting,consent)}>Coba lagi</Button></div>}</div>}
    {notice&&!peekOpen&&<div role="status" className="s3-surface fixed right-4 top-4 z-40 flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 p-3 text-sm shadow-lg sm:right-6 sm:top-6"><Check size={18} aria-hidden className="shrink-0 text-[var(--s3-action-text)]"/><span className="min-w-0 flex-1">{notice}</span><button type="button" aria-label="Tutup notifikasi" onClick={()=>setNotice('')} className="s3-focus grid size-8 shrink-0 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"><X size={16}/></button></div>}

    {surface==='recording'&&recording!=='idle'?<section className="s3-surface mx-auto max-w-2xl space-y-5 p-5 sm:p-8" aria-label="Perekaman meeting">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--s3-bad)]"><span className="size-2 rounded-full bg-[var(--s3-bad)]" aria-hidden/>{recording==='paused'?'Rekaman dijeda':'Sedang merekam'}</div>
      <div className="text-center"><p className="s3-tnum text-5xl font-semibold tracking-tight" aria-label={`Durasi ${Math.floor(seconds/60)} menit ${seconds%60} detik`}>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</p><div role="meter" aria-label="Level audio" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} className="mx-auto mt-5 h-12 max-w-sm overflow-hidden rounded-xl bg-[var(--s3-nested)]"><div className="h-full rounded-xl bg-[var(--s3-action)] transition-[width]" style={{width:`${Math.max(4,level)}%`}}/></div></div>
      <div className="flex justify-center gap-2"><Button variant="secondary" onClick={()=>{if(recording==='recording'){elapsed.current+=Date.now()-started.current;setSeconds(Math.floor(elapsed.current/1000));recorder.current?.pause();setRecording('paused')}else{started.current=Date.now();recorder.current?.resume();setRecording('recording')}}}><Pause size={16}/>{recording==='paused'?'Lanjut':'Jeda'}</Button><Button variant="danger" onClick={()=>{if(recording==='recording')elapsed.current+=Date.now()-started.current;finishRequested.current=true;recorder.current?.stop();setSurface('home');setPeekOpen(true)}}><Square size={16}/>Selesai</Button></div>
      <details className="text-sm"><summary className="cursor-pointer text-[var(--s3-muted)]">Mikrofon dan catatan cepat</summary><div className="mt-3 space-y-3"><SelectField ariaLabel="Mikrofon" disabled value={device} options={[{value:'',label:'Mikrofon default'},...devices.map(d=>({value:d.deviceId,label:d.label||'Mikrofon'}))]}/><textarea className={`${field} min-h-24`} placeholder="Catatan selama meeting (opsional)" value={meeting?.notes||''} onChange={e=>meeting&&setMeeting({...meeting,notes:e.target.value})}/><Button size="sm" variant="secondary" onClick={()=>save()} disabled={!canEdit||!!busy}>Simpan catatan</Button></div></details>
      <p className="text-xs text-[var(--s3-muted)]">Rekaman disimpan sementara di perangkat ini. Setelah selesai, audio diunggah privat dan diproses otomatis.</p>
    </section>:<>
      <section className="s3-surface w-full px-5 py-6 text-center sm:px-8 sm:py-7" aria-labelledby="meeting-start-title">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--s3-nested)] text-[var(--s3-action-text)]"><Mic size={32} strokeWidth={1.8} aria-hidden /></div>
        <h2 id="meeting-start-title" className="mt-3 text-2xl font-semibold tracking-tight">Mulai Meeting</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--s3-muted)]">Rekam meeting, AI siapkan ringkasan dan action plan.</p>
        <Button onClick={()=>void begin('recording')} disabled={!!busy} className="mx-auto mt-5 h-12 w-full max-w-sm text-base"><Mic size={19} aria-hidden />Mulai Rekam</Button>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <Button variant="link" size="sm" onClick={()=>void begin('upload')} disabled={!!busy}><Upload size={15} aria-hidden />Upload Audio</Button>
          <Button variant="link" size="sm" onClick={()=>void begin('notes')} disabled={!!busy}><FileText size={15} aria-hidden />Input Catatan</Button>
        </div>
      </section>
      {surface==='upload'&&meeting&&<section className="s3-surface mx-auto max-w-4xl space-y-3 p-4"><h2 className="font-semibold">Upload audio</h2><p className="text-sm text-[var(--s3-muted)]">Pilih file audio. Upload, transkripsi, dan analisis dimulai otomatis; progres tersimpan saat halaman ditutup.</p><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--s3-border)] px-3 py-2 text-sm s3-focus"><Upload size={16}/>Pilih file<input type="file" accept={meetingAudioAccept} className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(f){setAudio(f);setAudioUrl(URL.createObjectURL(f));void upload(f,meeting)}}}/></label>{audio&&<p className="text-xs text-[var(--s3-muted)]">{audio.name} {busy!=='upload'&&<Button size="sm" variant="secondary" onClick={()=>void upload(audio,meeting)}>Coba upload lagi</Button>}</p>}{busy==='upload'&&<><div role="progressbar" aria-label="Progres unggah audio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress} className="h-2 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] motion-reduce:transition-none" style={{width:`${Math.min(100,Math.max(0,uploadProgress))}%`}}/></div><p role="status" className="text-sm">Mengunggah {uploadProgress}%</p></>}<Button size="sm" variant="ghost" onClick={()=>setSurface('home')}>Kembali</Button></section>}
      <section className="w-full min-w-0 space-y-3" aria-labelledby="meeting-history-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="meeting-history-title" className="text-base font-semibold">Riwayat Meeting</h2>
          <div className="flex min-w-0 gap-2">
            <div className="relative min-w-0 flex-1"><Search size={15} aria-hidden className="absolute left-3 top-3 text-[var(--s3-muted)]"/><Input aria-label="Cari meeting" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari meeting" className="w-full pl-9 sm:w-56"/></div>
            <SelectField ariaLabel="Filter meeting" className="w-32 shrink-0 sm:w-36" value={filter} onChange={setFilter} options={[{value:'all',label:'Semua'},...kinds.map(([v,n])=>({value:v,label:n}))]}/>
          </div>
        </div>
        <div className="s3-surface divide-y divide-[var(--s3-border)] overflow-hidden">
          {recentMeetings.map(historyRow)}
          {!recentMeetings.length&&<p className="p-5 text-sm text-[var(--s3-muted)]">{search.trim()||filter!=='all'?'Tidak ada riwayat yang cocok.':'Belum ada meeting yang diproses.'}</p>}
        </div>
        {draftMeetings.length>0&&<div className="s3-surface overflow-hidden">
          <button type="button" aria-expanded={draftsOpen} aria-controls="meeting-drafts" onClick={()=>setDraftsOpen(v=>!v)} className="s3-focus flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[var(--s3-nested)] sm:px-5">
            <Folder size={19} aria-hidden className="shrink-0 text-[var(--s3-muted)]"/><span className="min-w-0 flex-1 text-sm font-medium">Draf meeting ({draftMeetings.length})</span><ChevronDown size={16} aria-hidden className={`shrink-0 text-[var(--s3-muted)] transition-transform ${draftsOpen?'rotate-180':''}`}/>
          </button>
          {draftsOpen&&<div id="meeting-drafts" className="divide-y divide-[var(--s3-border)] border-t border-[var(--s3-border)]">{draftMeetings.map(historyRow)}</div>}
        </div>}
      </section>
    </>}

    <Dialog open={consentOpen} onOpenChange={setConsentOpen}><DialogContent open={consentOpen} title="Izin merekam" description="Pastikan semua peserta mengetahui bahwa audio disimpan privat dan diproses AI." size="lg" className="lg:max-w-[520px]">
      <label className="flex items-start gap-3 rounded-xl bg-[var(--s3-soft)] p-3 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1"/><span>Saya telah memperoleh persetujuan peserta.</span></label>
      {surface==='recording'&&<details className="mt-4 text-sm"><summary className="cursor-pointer text-[var(--s3-muted)]">Pilih mikrofon</summary><div className="mt-2"><SelectField ariaLabel="Mikrofon" value={device} onChange={setDevice} options={[{value:'',label:'Mikrofon default'},...devices.map(d=>({value:d.deviceId,label:d.label||'Mikrofon'}))]}/></div></details>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={()=>setConsentOpen(false)}>Batal</Button><Button disabled={!consent||!!busy} onClick={()=>void confirmStart()}>{surface==='recording'?'Mulai Rekam':'Pilih Audio'}</Button></div>
    </DialogContent></Dialog>

    <Dialog open={micHelpOpen} onOpenChange={setMicHelpOpen}><DialogContent open={micHelpOpen} title="Izin mikrofon" description="Cara mengizinkan mikrofon untuk Meeting AI" size="lg" className="lg:max-w-[520px]"><p className="text-sm text-[var(--s3-muted)]">Izin mikrofon harus Anda aktifkan di perangkat atau browser.</p><ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">{microphoneHelpSteps(micPlatform).map(step=><li key={step}>{step}</li>)}</ol><div className="mt-5 flex flex-wrap justify-end gap-2">{desktopMicSettings&&<Button variant="secondary" onClick={()=>{const bridge=(window as Window & {mrbobDesktop?:{openMicrophoneSettings?:()=>Promise<boolean>}}).mrbobDesktop;void bridge?.openMicrophoneSettings?.()}}>Buka Pengaturan</Button>}<Button disabled={!meeting||!!busy} onClick={()=>{setMicHelpOpen(false);void startRecord(meeting,consent)}}>Coba lagi</Button></div></DialogContent></Dialog>

    <Dialog open={peekOpen} onOpenChange={setPeekOpen}><DialogContent open={peekOpen} bare title="Laporan meeting" description="Hasil meeting dan rencana aksi" size="lg" className="lg:w-[960px] lg:max-w-[960px] md:h-[90dvh]">
      {!meeting?<p className="py-8 text-sm text-[var(--s3-muted)]">Memuat meeting…</p>:<article className="script-document script-document-canvas mx-auto max-w-[780px] min-w-0 space-y-6 py-3">
        {error&&<p role="alert" className="rounded-xl bg-[var(--s3-bad-soft)] p-3 text-sm text-[var(--s3-bad)]">{error}</p>}
        {processing&&progress ? <section aria-label="Pemrosesan meeting" className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 px-2 py-8 text-center sm:py-14">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">Menyiapkan laporan</h2>
            {meeting.title!=='Meeting baru'&&<p className="break-words text-sm text-[var(--s3-muted)]">{meeting.title}</p>}
          </div>
          <CircularProgress value={progress.percent} total={100} size={132} stroke={9} hint={false} color="var(--s3-brand)" label="Estimasi progres pemrosesan" center={<><span className="s3-tnum text-3xl font-semibold tracking-tight">{progress.percent}%</span><span className="mt-1 text-xs text-[var(--s3-muted)]">Estimasi</span></>}/>
          <div role="status" aria-live="polite" className="space-y-2">
            <p className="text-base font-semibold">{progress.current}</p>
            {progress.next&&<p className="text-sm text-[var(--s3-muted)]">Berikutnya: {progress.next}</p>}
          </div>
          {!transferringAudio&&progress.done.length>0&&<div className="w-full space-y-2 text-left">{progress.done.map(step=><div key={step} className="flex items-center gap-2 text-sm text-[var(--s3-muted)]"><span aria-hidden className="text-[var(--s3-ok)]">✓</span><span>{step}</span></div>)}</div>}
          {(meeting.process_status==='uploaded'||meeting.process_status==='transcribed')&&canEdit&&!transferringAudio&&<Button size="sm" variant="secondary" disabled={!!busy} onClick={()=>void ai(meeting.process_status==='uploaded'?'transcribe':'analyze')}><Sparkles size={14}/>Lanjutkan proses</Button>}
          <p className="border-t border-[var(--s3-border)] pt-4 text-xs leading-5 text-[var(--s3-muted)]">{transferringAudio?'Biarkan halaman terbuka sampai audio tersimpan.':['uploaded','transcribed'].includes(meeting.process_status)?'Progres tersimpan. Lanjutkan proses bila diperlukan.':'Progres tersimpan. Kamu boleh menutup halaman.'}</p>
        </section> : <>
        {notice&&<p role="status" className="text-sm text-[var(--s3-action-text)]">{notice}</p>}
        <header className="border-b border-[var(--s3-border)] pb-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{meeting.title}</h2><p className="mt-2 text-sm text-[var(--s3-muted)]">{formatMeetingDateTime(meeting.starts_at)} {meeting.duration_seconds?`· ${Math.ceil(meeting.duration_seconds/60)} menit`:''} {participants.length?`· ${participants.map(id=>members.find(m=>m.id===id)?.nickname).filter(Boolean).join(', ')}`:''}</p></div><div className="relative shrink-0"><button type="button" aria-label="Opsi meeting" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)} className="s3-focus grid size-10 place-items-center rounded-xl hover:bg-[var(--s3-soft)]"><MoreHorizontal size={20}/></button>{menuOpen&&<div className="absolute right-0 z-20 max-h-72 w-48 space-y-1 overflow-y-auto rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-1 shadow-lg"><button className="s3-focus w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{setAskOpen(true);setMenuOpen(false)}}>Ask AI</button>
{canEdit&&<button className="s3-focus w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{setEditReport(true);setMenuOpen(false)}}>Edit laporan</button>}
{canEdit&&(meeting.transcript||meeting.notes)&&<button className="s3-focus w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{setTranscriptEditOpen(true);setMenuOpen(false)}}>Edit transkrip</button>}
<button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{setDetailsOpen(true);setMenuOpen(false)}}>Edit detail</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{void ai('brief');setMenuOpen(false)}}>Pre-meeting brief</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{exportText(true);setMenuOpen(false)}}>Export Markdown</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{exportText(false);setMenuOpen(false)}}>Export Text</button>{report&&<button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{exportText(true,true);setMenuOpen(false)}}>Export analisis detail</button>}{meeting.transcript&&<button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{exportTranscript();setMenuOpen(false)}}>Export Transkrip</button>}<button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{window.open(`/preview-dashboard/meeting-ai/${meeting.id}/print`,'_blank','noopener,noreferrer');setMenuOpen(false)}}>Cetak / PDF</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{void navigator.clipboard.writeText(meeting.analysis?.executive_summary||meeting.notes||meeting.transcript);setMenuOpen(false)}}>Salin ringkasan</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{void navigator.clipboard.writeText(actions.map(a=>`${a.title} — ${a.deadline||'deadline belum ditentukan'}`).join('\n'));setMenuOpen(false)}}>Salin action plan</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{void navigator.clipboard.writeText(`*${meeting.title}*\n${meeting.analysis?.executive_summary||meeting.notes||''}\n\n*Tindak lanjut*\n${actions.map(a=>`• ${a.title}${a.deadline?` (${a.deadline})`:''}`).join('\n')}`);setMenuOpen(false)}}>Recap WhatsApp</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{setMenuOpen(false);void ai('analyze')}}>Regenerasi analisis</button><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-[var(--s3-soft)]" onClick={()=>{void navigator.clipboard.writeText(location.href);setMenuOpen(false)}}>Salin link</button></div>}</div></div>
          {meeting.process_status==='failed' ? <div role="alert" className="mt-4 space-y-3 text-sm">
            <p className="font-semibold text-[var(--s3-bad)]">Pemrosesan belum selesai</p>
            {progress?.error&&progress.error!==error&&<p className="text-[var(--s3-muted)]">{progress.error}</p>}
            {canEdit&&<Button size="sm" variant="secondary" disabled={!!busy} onClick={()=>void ai(meeting.recording_path&&!meeting.transcript?'transcribe':'analyze')}><RotateCcw size={14}/>Coba lagi</Button>}
          </div> : <div className="mt-4 text-xs text-[var(--s3-muted)]">{meeting.process_status==='completed'?'Laporan siap dibaca':'Draf meeting'}</div>}
          {recoveryAvailable&&!meeting.recording_path&&<div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--s3-soft)] p-3 text-sm"><span>Draf rekaman tersedia di perangkat ini.</span><Button size="sm" variant="secondary" onClick={()=>void recover()}><RotateCcw size={14}/>Pulihkan</Button>{audio&&<Button size="sm" onClick={()=>void upload(audio,meeting)}>Unggah rekaman pulih</Button>}</div>}{audioUrl&&<audio ref={audioRef} controls src={audioUrl} className="mt-4 h-9 max-w-full" onLoadedMetadata={e=>{const duration=e.currentTarget.duration;if(Number.isFinite(duration))setSeconds(Math.min(Math.ceil(duration),86400));if(pendingSeek.current!==null){e.currentTarget.currentTime=pendingSeek.current;pendingSeek.current=null;void e.currentTarget.play()}}}/>}
        </header>
        {surface==='notes'&&canEdit&&<section className="space-y-3"><h3 className="text-lg font-semibold">Catatan meeting</h3><textarea className={`${field} min-h-44`} value={meeting.notes} onChange={e=>setMeeting({...meeting,notes:e.target.value})} placeholder="Tulis pembahasan, keputusan, dan tindak lanjut…"/><Button disabled={!!busy||!meeting.notes.trim()} onClick={()=>void processNotes()}><Sparkles size={16}/>Proses catatan</Button></section>}
        {report&&canEdit&&!editReport&&meeting.process_status==='completed'&&!('key_notes' in report)&&<div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--s3-soft)] p-3 text-sm"><span>Laporan ini dibuat dengan versi AI sebelumnya.</span><Button size="sm" variant="secondary" disabled={!!busy} onClick={()=>void ai('analyze')}><Sparkles size={14} aria-hidden/>Perbarui laporan</Button></div>}
        {report ? <>
          {editReport ? <div className="space-y-3"><BlockEditor key={`${meeting.id}-${meeting.updated_at}`} initial={reportBlocks} userId={me.id} editable allowUpload={false} useSpvTheme onChange={blocks=>setMeeting(current=>current?.id===meeting.id&&current.analysis?{...current,analysis:{...current.analysis,report_blocks:blocks} as MeetingAnalysis}:current)}/><div className="flex flex-wrap gap-2"><Button onClick={()=>void save()} disabled={!!busy}>Simpan laporan</Button><Button variant="secondary" onClick={()=>setEditReport(false)}>Batal</Button></div><p className="text-xs text-[var(--s3-muted)]">Action plan tersimpan terpisah agar hubungan tugas tetap aman.</p></div> : <div className="space-y-6">
            {report.report_blocks?.length ? <BlockEditor key={`${meeting.id}-summary`} initial={summaryBlocks} userId={me.id} editable={false} allowUpload={false} useSpvTheme/> : summaryText&&<section className="space-y-2"><h3 className="text-lg font-semibold">Ringkasan</h3><p className="whitespace-pre-wrap text-[15px] leading-7">{summaryText}</p></section>}
            <TimelineActionPlan groups={timeline} members={members} canEdit={canEdit} onOpenTask={setEditingActionId} onAssign={(id,memberId)=>void assignPic(id,memberId)} onAdd={()=>void addAction()} onConvert={openConvert}/>
            {report.report_blocks?.length ? remainingBlocks.length>0&&<BlockEditor key={`${meeting.id}-remaining`} initial={remainingBlocks} userId={me.id} editable={false} allowUpload={false} useSpvTheme/> : reportView.notes.length>0&&<section className="space-y-2"><h3 className="text-lg font-semibold">Catatan Penting</h3><ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-7">{reportView.notes.map((note,index)=><li key={index}>{note}</li>)}</ul></section>}
          </div>}
        </> : <>{!['queued','transcribing','analyzing'].includes(meeting.process_status)&&surface!=='notes'&&!actions.length&&<p className="text-sm text-[var(--s3-muted)]">Laporan belum tersedia. Tambahkan audio atau catatan untuk memulai.</p>}{actions.length>0&&<TimelineActionPlan groups={timeline} members={members} canEdit={canEdit} onOpenTask={setEditingActionId} onAssign={(id,memberId)=>void assignPic(id,memberId)} onAdd={()=>void addAction()} onConvert={openConvert}/>}</>}
        {(meeting.transcript||meeting.notes)&&<details open={showTranscript} onToggle={e=>setShowTranscript(e.currentTarget.open)} className="border-t border-[var(--s3-border)] pt-5"><summary className="cursor-pointer text-base font-semibold">Transkrip lengkap <ChevronDown size={16} className="inline"/></summary><div className="mt-3 space-y-3">{meeting.transcript_normalized?<><p className="whitespace-pre-wrap text-sm leading-6">{meeting.transcript_normalized}</p><details className="text-xs text-[var(--s3-muted)]"><summary className="cursor-pointer">Transkrip asli dan timestamp</summary><div className="mt-2 max-h-80 overflow-auto">{meeting.transcript_segments?.length?meeting.transcript_segments.map((segment,i)=><p key={i}>{Math.floor(segment.start/60)}:{String(Math.floor(segment.start%60)).padStart(2,'0')} · {segment.text}</p>):meeting.transcript}</div></details></>:meeting.transcript_segments?.length?<div className="max-h-80 space-y-2 overflow-auto">{meeting.transcript_segments.map((segment,i)=><p key={i} className="text-sm leading-6"><strong>{segment.speaker?(meeting.speaker_map?.[segment.speaker!]?.name||members.find(m=>m.id===meeting.speaker_map?.[segment.speaker!]?.participant_id)?.nickname||`Pembicara ${segment.speaker.replace(/[^a-z0-9_-]/gi,'').slice(0,20)}`):'Pembicara tidak diketahui'}</strong> · <button type="button" className="s3-focus text-[var(--s3-action-text)] underline" onClick={()=>void playAt(segment.start)}>{Math.floor(segment.start/60)}:{String(Math.floor(segment.start%60)).padStart(2,'0')}</button> · {segment.text}</p>)}</div>:<p className="whitespace-pre-wrap text-sm leading-6">{meeting.transcript||meeting.notes}</p>}</div></details>}
        </>}
      </article>}
    </DialogContent></Dialog>

    <Dialog open={askOpen} onOpenChange={setAskOpen}><DialogContent open={askOpen} title="Ask AI" description="Tanyakan isi meeting ini" size="lg" className="lg:max-w-[560px]"><div className="space-y-3"><div className="flex flex-col gap-2 sm:flex-row"><Input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Tanyakan isi meeting" aria-label="Pertanyaan untuk AI"/><Button onClick={()=>void ai('ask')} disabled={!!busy||!question.trim()}>Tanya</Button></div>{answer&&<p className="whitespace-pre-wrap rounded-xl bg-[var(--s3-nested)] p-3 text-sm leading-6">{answer}</p>}</div></DialogContent></Dialog>

    <Dialog open={transcriptEditOpen} onOpenChange={setTranscriptEditOpen}><DialogContent open={transcriptEditOpen} title="Edit transkrip" description="Perbaiki teks atau label pembicara" size="lg" className="lg:max-w-[680px]">{meeting&&<div className="space-y-3"><textarea aria-label="Transkrip" className={`${field} mt-2 min-h-44`} value={meeting.transcript_normalized??meeting.transcript} onChange={e=>setMeeting({...meeting,transcript_normalized:e.target.value})}/><p className="text-xs text-[var(--s3-muted)]">Perbaikan tersimpan terpisah. Transkrip asli dari provider tetap ada.</p><details className="text-xs"><summary className="cursor-pointer">Lihat transkrip asli</summary><p className="mt-2 whitespace-pre-wrap">{meeting.transcript}</p></details>{[...new Set((meeting.transcript_segments||[]).map(s=>s.speaker).filter((s):s is string=>!!s))].map(speaker=><div key={speaker} className="mt-2 grid gap-2 sm:grid-cols-2"><Input aria-label={`Nama ${speaker}`} value={meeting.speaker_map?.[speaker]?.name||''} placeholder={`Nama ${speaker}`} onChange={e=>setMeeting({...meeting,speaker_map:{...(meeting.speaker_map||{}),[speaker]:{name:e.target.value,participant_id:meeting.speaker_map?.[speaker]?.participant_id||null}}})}/><SelectField ariaLabel={`Peserta ${speaker}`} value={meeting.speaker_map?.[speaker]?.participant_id||''} onChange={value=>setMeeting({...meeting,speaker_map:{...(meeting.speaker_map||{}),[speaker]:{name:meeting.speaker_map?.[speaker]?.name||'',participant_id:value||null}}})} options={[{value:'',label:'Belum diketahui'},...members.filter(m=>participants.includes(m.id)).map(m=>({value:m.id,label:m.nickname}))]}/></div>)}<Button size="sm" onClick={()=>void save()} disabled={!!busy} className="mt-2">Simpan transkrip</Button></div>}</DialogContent></Dialog>

    <Dialog open={!!editingActionId} onOpenChange={open=>{if(!open)setEditingActionId(null)}}><DialogContent open={!!editingActionId} title="Edit tugas" description="Perbarui rincian action item" size="lg" className="lg:max-w-[560px]">{actions.filter(a=>a.id===editingActionId).map(a=><div key={a.id} className="space-y-3"><label><span className={label}>Tugas</span><Input value={a.title} onChange={e=>setActions(v=>v.map(x=>x.id===a.id?{...x,title:e.target.value}:x))}/></label><label><span className={label}>Deskripsi</span><textarea className={field} value={a.description} onChange={e=>setActions(v=>v.map(x=>x.id===a.id?{...x,description:e.target.value}:x))}/></label><div className="grid gap-3 sm:grid-cols-2"><div><span className={label}>PIC</span><MemberSelect value={a.pic_id} onChange={id=>setActions(v=>v.map(x=>x.id===a.id?{...x,pic_id:id}:x))} members={members} suggestedIds={(()=>{const pic=timelinePic.get(a.id);return pic?.state==='candidate'?[pic.memberId]:pic?.state==='ambiguous'?pic.candidateIds:[]})()} confirm={!a.pic_id&&['candidate','ambiguous'].includes(timelinePic.get(a.id)?.state||'')} ariaLabel="PIC"/></div><label><span className={label}>Deadline</span><Input type="date" value={a.deadline||''} onChange={e=>setActions(v=>v.map(x=>x.id===a.id?{...x,deadline:e.target.value||null}:x))}/></label></div><div><span className={label}>Prioritas</span><SelectField ariaLabel="Prioritas" value={a.priority} onChange={value=>setActions(v=>v.map(x=>x.id===a.id?{...x,priority:value as Action['priority']}:x))} options={[{value:'low',label:'Rendah'},{value:'normal',label:'Normal'},{value:'high',label:'Tinggi'}]}/></div>{!a.pic_id&&candidateFor()&&<p className="text-xs text-[var(--s3-muted)]">Saran PIC: {candidateFor()!.nickname} · {candidateFor()!.job_title||candidateFor()!.role} · {candidateWorkload[candidateFor()!.id]??0} pekerjaan aktif yang terlihat</p>}<div className="flex gap-2"><Button onClick={async()=>{await saveAction(a);setEditingActionId(null)}} disabled={!!busy}>Simpan tugas</Button><Button variant="secondary" onClick={()=>setEditingActionId(null)}>Batal</Button><Button variant="ghost" className="ml-auto text-[var(--s3-bad)]" disabled={!!busy} onClick={async()=>{if(!confirm('Hapus tugas ini?'))return;const {error}=await db.from('meeting_actions').delete().eq('id',a.id);if(error){setError(error.message);return}setEditingActionId(null);if(meeting)await reload(meeting.id)}}>Hapus</Button></div></div>)}</DialogContent></Dialog>

    <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}><DialogContent open={detailsOpen} title="Edit detail" description="Lengkapi informasi meeting setelah perekaman" size="lg" className="lg:max-w-[620px]">{meeting&&<div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><label><span className={label}>Judul</span><Input disabled={!canEdit} value={meeting.title} onChange={e=>setMeeting({...meeting,title:e.target.value})}/></label><div><span className={label}>Jenis meeting</span><SelectField ariaLabel="Jenis meeting" disabled={!canEdit} value={meeting.kind} onChange={value=>setMeeting({...meeting,kind:value})} options={kinds.map(([v,n])=>({value:v,label:n}))}/></div><label><span className={label}>Tanggal dan waktu</span><Input type="datetime-local" disabled={!canEdit} value={meetingDateTimeInput(meeting.starts_at)} onChange={e=>setMeeting({...meeting,starts_at:meetingInputToIso(e.target.value)})}/></label><div><span className={label}>Project terkait</span><SearchableSelect ariaLabel="Project terkait" disabled={!canEdit} value={meeting.project_id||'none'} onChange={value=>setMeeting({...meeting,project_id:value==='none'?null:value})} options={[{value:'none',label:'Belum ada'},...projects.map(p=>({value:p.id,label:p.title}))]} searchPlaceholder="Cari project…"/></div></div><label><span className={label}>Agenda</span><textarea className={field} disabled={!canEdit} value={meeting.agenda} onChange={e=>setMeeting({...meeting,agenda:e.target.value})}/></label><label><span className={label}>Catatan manual</span><textarea className={`${field} min-h-24`} disabled={!canEdit} value={meeting.notes} onChange={e=>setMeeting({...meeting,notes:e.target.value})}/></label><label><span className={label}>Tautan terkait (satu URL per baris)</span><textarea className={field} disabled={!canEdit} value={(meeting.links||[]).join('\n')} onChange={e=>setMeeting({...meeting,links:e.target.value.split('\n').map(x=>x.trim()).filter(Boolean)})}/></label><label className="flex gap-2 text-sm"><input type="checkbox" disabled={!canEdit} checked={meeting.private} onChange={e=>setMeeting({...meeting,private:e.target.checked})}/>Private</label><div><p className="mb-2 text-xs font-semibold text-[var(--s3-muted)]">Peserta</p><div className="flex flex-wrap gap-2">{members.filter(m=>m.team_id===meeting.team_id||me.role==='super_admin').map(m=><label key={m.id} className="s3-nested px-3 py-2 text-xs"><input type="checkbox" disabled={!canEdit} checked={participants.includes(m.id)} onChange={async e=>{const result=e.target.checked?await db.from('meeting_participants').insert({meeting_id:meeting.id,user_id:m.id}):await db.from('meeting_participants').delete().eq('meeting_id',meeting.id).eq('user_id',m.id);if(result.error)setError(result.error.message);else setParticipants(v=>e.target.checked?[...v,m.id]:v.filter(x=>x!==m.id))}}/> {m.nickname}</label>)}</div></div><div className="flex flex-wrap gap-2"><Button onClick={()=>void save()} disabled={!canEdit||!!busy}>Simpan detail</Button>{meeting.recording_path&&<Button size="sm" variant="secondary" onClick={()=>void ai('transcribe')} disabled={!!busy}>Transkrip ulang</Button>}{(meeting.transcript||meeting.notes)&&<Button size="sm" variant="secondary" onClick={()=>void ai('analyze')} disabled={!!busy}>Analisis ulang</Button>}</div><details className="text-sm"><summary className="cursor-pointer">Penggunaan AI dan audio</summary><p className="mt-2 text-xs text-[var(--s3-muted)]">Meeting ini: {usage.length} request · estimasi USD {usage.reduce((n,u)=>n+Number(u.estimated_usd||0),0).toFixed(4)}. Bulan ini (akun Anda): {monthlyUsage.requests} request · estimasi USD {monthlyUsage.estimatedUsd.toFixed(4)}. Biaya aktual mengikuti tagihan provider.</p>{meeting.recording_path&&<Button size="sm" variant="danger" className="mt-3" onClick={async()=>{if(!confirm('Hapus audio privat meeting ini?'))return;const old=meeting.recording_path;const {error}=await db.from('meetings').update({recording_path:null,recording_parts:[],recording_mime:null,recording_bytes:null}).eq('id',meeting.id);if(error){setError(error.message);return}if(old)await db.storage.from('meeting-audio').remove(meeting.recording_parts?.length?meeting.recording_parts.map(part=>part.path):[old]);await reload(meeting.id)}}>Hapus rekaman</Button>}</details></div>}</DialogContent></Dialog>

    <Dialog open={convertOpen} onOpenChange={setConvertOpen}><DialogContent open={convertOpen} title="Convert to Project" description="Pilih tugas yang akan dibuat menjadi task project." size="lg" className="lg:max-w-[720px]">{meeting&&(()=>{
      const open=actions.filter(a=>!a.project_task_id&&!a.todo_id);
      const picked=open.filter(a=>chosen.includes(a.id));
      const noPic=picked.filter(a=>!a.pic_id).length;const noDeadline=picked.filter(a=>!a.deadline).length;const clash=picked.filter(a=>workload[a.id]?.deadlineCollision).length;
      const warning=[noPic&&`${noPic} tugas belum memiliki PIC`,noDeadline&&`${noDeadline} tugas belum memiliki deadline`,clash&&`${clash} PIC punya pekerjaan lain dengan deadline sama`].filter(Boolean).join(' · ');
      const ready=canEdit&&picked.length>0&&!busy&&(projectMode==='existing'?!!projectId:!!projectTitle.trim());
      return <div className="space-y-5">
        <div role="radiogroup" aria-label="Tujuan project" className="inline-flex rounded-xl bg-[var(--s3-nested)] p-1">{(['new','existing'] as const).map(mode=><button key={mode} type="button" role="radio" aria-checked={projectMode===mode} onClick={()=>{setProjectMode(mode);if(mode==='new')setProjectId('')}} className={`s3-focus rounded-lg px-3 py-1.5 text-sm font-medium ${projectMode===mode?'bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm':'text-[var(--s3-muted)]'}`}>{mode==='new'?'Project baru':'Project existing'}</button>)}</div>
        {projectMode==='new'?<label className="block"><span className={label}>Nama project</span><Input aria-label="Nama project baru" value={projectTitle} onChange={e=>setProjectTitle(e.target.value)}/></label>:<div><span className={label}>Project</span><SearchableSelect value={projectId} onChange={setProjectId} options={projects.map(p=>({value:p.id,label:p.title}))} placeholder="Pilih project" searchPlaceholder="Cari project…" ariaLabel="Pilih project existing"/></div>}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2"><span className={label}>Tugas ({picked.length}/{open.length})</span><Button size="sm" variant="ghost" onClick={()=>setChosen(picked.length===open.length?[]:open.map(a=>a.id))}>{picked.length===open.length?'Batalkan semua':'Pilih semua'}</Button></div>
          <ul className="divide-y divide-[var(--s3-border)] rounded-xl border border-[var(--s3-border)]">{open.map(a=>{const pic=timelinePic.get(a.id);return <li key={a.id} className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3 sm:grid-cols-[20px_minmax(0,1fr)_168px_148px]">
            <input type="checkbox" className="size-4" aria-label={`Pilih ${a.title}`} checked={chosen.includes(a.id)} onChange={e=>setChosen(v=>e.target.checked?[...v,a.id]:v.filter(id=>id!==a.id))}/>
            <Input aria-label="Nama tugas" value={a.title} onChange={e=>setActions(v=>v.map(x=>x.id===a.id?{...x,title:e.target.value}:x))} className="h-10"/>
            <div className="col-start-2 sm:col-auto"><MemberSelect value={a.pic_id} onChange={id=>void savePic(a.id,id)} members={members} suggestedIds={pic?.state==='candidate'?[pic.memberId]:pic?.state==='ambiguous'?pic.candidateIds:[]} confirm={!a.pic_id&&(pic?.state==='candidate'||pic?.state==='ambiguous')} ariaLabel={`PIC ${a.title}`}/></div>
            <Input type="date" aria-label={`Deadline ${a.title}`} value={a.deadline||''} onChange={e=>setActions(v=>v.map(x=>x.id===a.id?{...x,deadline:e.target.value||null}:x))} className="col-start-2 h-10 sm:col-auto"/>
          </li>})}</ul>
        </div>
        {warning&&<p role="status" className="text-xs text-[var(--s3-warn)]">{warning}</p>}
        {projectMode==='new'&&<details className="text-sm"><summary className="cursor-pointer text-[var(--s3-muted)]">Opsi lanjutan</summary><label className="mt-3 block"><span className={label}>Deskripsi project</span><textarea className={`${field} min-h-24`} aria-label="Deskripsi project baru" value={projectDescription} onChange={e=>setProjectDescription(e.target.value)}/></label></details>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--s3-border)] pt-4"><Button variant="ghost" disabled={!canEdit||!picked.length||!!busy} onClick={()=>void convertTodo()}>Buat sebagai To-do</Button><Button disabled={!ready} onClick={()=>void convert()}>Buat {picked.length} task</Button></div>
      </div>})()}</DialogContent></Dialog>
  </div>;
}
