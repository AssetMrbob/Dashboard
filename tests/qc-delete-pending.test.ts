import { describe, expect, it } from "vitest";
import { canDeletePendingQc, hitungNilaiRevisi, tallyDariItems, type QcItem, type QcRound } from "@/lib/qc";
const round: QcRound={id:"round",item_id:"item",round_no:1,layer:1,file_url:"https://example.invalid",note:"",submitted_at:"2026-12-18",decision:null,jenis:null,kategori:[],keterangan:"",annotations:[],reviewed_at:null,reviewed_by:null};
const pending: QcItem={id:"item",title:"Pending",type:"video",format:"Request",creator_id:"owner",creator_name:"Owner",team_id:"team",target_leader_id:"leader",target_leader_name:"Leader",status:"menunggu",jenis:null,total_revisi:0,acc_at:null,layer:1,forwarded_at:null,spv_jenis:null,spv_total_revisi:0,spv_acc_at:null,created_at:"2026-12-18",updated_at:"2026-12-18",rounds:[round]};
const owner={id:"owner",role:"member" as const,team_id:"team",active:true};
const teamLeader={id:"leader",role:"leader" as const,team_id:"team",active:true};
const otherLeader={id:"otherLeader",role:"leader" as const,team_id:"other",active:true};
const spv={id:"spv",role:"super_admin" as const,team_id:null,active:true};
describe("delete pending QC",()=>{
  it("allows owner, same-team leader and SPV only",()=>{
    expect(canDeletePendingQc(pending,owner)).toBe(true);
    expect(canDeletePendingQc(pending,teamLeader)).toBe(true);
    expect(canDeletePendingQc(pending,spv)).toBe(true);
    expect(canDeletePendingQc(pending,otherLeader)).toBe(false);
    expect(canDeletePendingQc(pending,{...owner,id:"other"})).toBe(false);
    expect(canDeletePendingQc(pending,{...teamLeader,team_id:null})).toBe(false);
    expect(canDeletePendingQc({...pending,team_id:null},teamLeader)).toBe(false);
    expect(canDeletePendingQc(pending,{...spv,qa_only:true})).toBe(false);
    expect(canDeletePendingQc(pending,{...spv,active:false})).toBe(false);
  });
  it("denies non-pending and any history including resubmission and SPV",()=>{
    for(const change of [{status:"acc"},{status:"revisi"},{status:"ditolak"},{acc_at:"date"},{spv_acc_at:"date"},{forwarded_at:"date"},{total_revisi:1},{spv_total_revisi:1},{layer:2},{qa_only:true},{rounds:[]},{rounds:[{...round,reviewed_by:"leader"}]},{rounds:[{...round,decision:"ditolak"}]},{rounds:[round,{...round,round_no:2}]}]){
      for(const actor of [owner,teamLeader,spv])expect(canDeletePendingQc({...pending,...change} as QcItem,actor)).toBe(false);
    }
  });
  it("does not contribute to revision score",()=>{
    const scored={...pending,acc_at:"2026-12-18",jenis:"minor" as const};
    expect(hitungNilaiRevisi(tallyDariItems([scored,pending]))).toEqual(hitungNilaiRevisi(tallyDariItems([scored])));
  });
});
