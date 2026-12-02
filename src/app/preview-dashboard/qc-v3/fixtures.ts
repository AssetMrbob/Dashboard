import type { QcItem, QcRound, QcStatus, QcType, QcJenis } from "@/lib/qc";
import type { LeaderOption } from "./preview";

const created = "2026-12-01T09:00:00+07:00";
const reviewed = "2026-12-01T11:00:00+07:00";
export const fixtureLeaders: LeaderOption[] = [
  { id: "fixture-dewi", nickname: "Dewi", job_title: "Leader Sosmed", role: "leader", team_name: "Sosmed" },
  { id: "fixture-ilham", nickname: "Ilham", job_title: "Leader Marketing", role: "leader", team_name: "Marketing" },
];
const seeds: { title: string; type: QcType; format: string; creator: string; leader: number; status: QcStatus; jenis: QcJenis | null; revisions: number; kategori: string[] }[] = [
  { title:"Holiday Program – Feed Promo",type:"desain",format:"Instagram",creator:"Zakki",leader:0,status:"menunggu",jenis:null,revisions:0,kategori:[] },
  { title:"Career Clinic – Video Ads",type:"video",format:"Iklan",creator:"Amar",leader:1,status:"revisi",jenis:null,revisions:2,kategori:["Hook awal","Durasi & pacing"] },
  { title:"3 Tips Lancar Speaking",type:"naskah",format:"Instagram",creator:"Cindy",leader:0,status:"acc",jenis:"no_revisi",revisions:0,kategori:[] },
  { title:"Holiday – Merchandise",type:"desain",format:"Request",creator:"Alim",leader:1,status:"acc",jenis:"minor",revisions:1,kategori:["Layout & komposisi"] },
  { title:"Member in Action",type:"video",format:"TikTok",creator:"Sulton",leader:0,status:"acc",jenis:"no_revisi",revisions:0,kategori:[] },
  { title:"Naskah Ads Desember",type:"naskah",format:"Iklan",creator:"Reni",leader:1,status:"ditolak",jenis:null,revisions:1,kategori:["Brief tidak sesuai"] },
];
export const fixtureItems: QcItem[] = seeds.map((seed,index) => {
  const id = `fixture-qc-${index+1}`;
  const leader = fixtureLeaders[seed.leader];
  const rounds: QcRound[] = Array.from({length: seed.revisions + (seed.status === "revisi" ? 0 : 1)}, (_,n): QcRound => {
    const priorRevision = n < seed.revisions;
    const decision = priorRevision ? "revisi" : seed.status === "menunggu" ? null : seed.status === "acc" ? "acc" : "ditolak";
    return { id:`${id}-round-${n+1}`,item_id:id,layer:1,round_no:n+1,file_url:"https://example.invalid/fixture-qc",note:"Data simulasi QC; tidak ada file asli.",submitted_at:created,decision,jenis:priorRevision?"minor":null,kategori:priorRevision || decision === "ditolak"?seed.kategori:[],keterangan:priorRevision?"Contoh catatan revisi.":"",annotations:[],reviewed_at:decision?reviewed:null };
  });
  return { id,title:seed.title,type:seed.type,format:seed.format,creator_id:`fixture-${seed.creator.toLowerCase()}`,creator_name:seed.creator,team_id:null,target_leader_id:leader.id,target_leader_name:leader.nickname,status:seed.status,jenis:seed.jenis,total_revisi:seed.revisions,acc_at:seed.status==="acc"?reviewed:null,layer:1,forwarded_at:null,spv_jenis:null,spv_total_revisi:0,spv_acc_at:null,created_at:created,updated_at:reviewed,rounds };
});
