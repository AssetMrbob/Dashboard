import { getRoleNavItems } from "@/lib/role-nav";
import type { Role } from "@/lib/types";

type Feature = { id:string; label:string; href?:string; children?: readonly {id:string;label:string}[] };
const children = (...items: [string,string][]) => items.map(([id,label])=>({id,label}));
/** Initial V3 inventory; subfeatures are draft candidates until backend mappings are audited. */
export const accessFeatures: readonly Feature[] = [
 {id:"dashboard",label:"Dashboard",href:"/",children:children(["spv","Dashboard SPV"],["leader","Dashboard Leader"],["staff","Dashboard Saya"])},
 {id:"todo",label:"To-do",href:"/todo"},
 {id:"project",label:"Project",href:"/project"},
 {id:"meeting",label:"Meeting AI",href:"/meeting-ai",children:children(["record","Mulai Meeting"],["upload","Upload Audio"],["history","Riwayat Meeting"],["transcript","Transkrip"],["actions","Action Items"],["print","Cetak Laporan"])},
 {id:"daily-report",label:"Laporan Harian",href:"/laporan-harian"},
 {id:"team-report",label:"Laporan Tim",href:"/laporan",children:children(["sosmed","Sosmed"],["marketing","Marketing"])},
 {id:"attendance",label:"Absen",href:"/absen"},
 {id:"kpi-target",label:"Target KPI",href:"/target-kpi",children:children(["target","Pengaturan Target"],["validation","Validasi KPI"])},
 {id:"scorecard",label:"KPI Scorecard",href:"/scorecard"},
 {id:"weekly",label:"Target Mingguan",href:"/target-mingguan"},
 {id:"calendar",label:"Kalender Konten",href:"/kalender",children:children(["calendar","Kalender"],["table","Tabel"])},
 {id:"qc",label:"Quality Control",href:"/qc",children:children(["design","Desain"],["video","Video"],["script","Naskah"])},
 {id:"instagram",label:"Performa Instagram",href:"/performa-clean?platform=instagram",children:children(["overview","Ringkasan Utama"],["content","Konten & Reels"],["followers","Followers & Akun"],["team","Tim & Jam Tayang"],["audience","Audiens & Hashtag"],["inbox","Interaksi & Inbox"])},
 {id:"tiktok",label:"Performa TikTok",href:"/performa-clean?platform=tiktok",children:children(["overview","Ringkasan Utama"],["content","Konten & Video"],["likes","Likes & Akun"],["team","Tim & Jam Tayang"],["audience","Audiens & Hashtag"],["inbox","Interaksi & Inbox"])},
 {id:"trends",label:"Trend Radar",href:"/preview-dashboard/trend-radar",children:children(["viral","Viral Content"],["news","Trending News"],["phenomenon","Phenomenon"],["saved","Disimpan"])},
 {id:"marketing-calendar",label:"Marketing Calendar",href:"/marketing-calendar",children:children(["overview","Overview"],["planning","Planning"],["production","Production"],["publishing","Publishing"])},
 {id:"creative",label:"Creative Iklan",href:"/performa/creative",children:children(["meta","Meta"],["google","Google Ads"],["tiktok","TikTok Ads"])},
 {id:"youtube",label:"YouTube",href:"/performa/youtube",children:children(["views","Views per Hari"],["top","Video Teratas"])},
 {id:"request",label:"Request",href:"/request",children:children(["request","Request"],["calendar","Kalender"],["detail","Detail Request"],["tracking","Tracking Request"])},
 {id:"booking",label:"Jadwal Take & Booking",href:"/booking"},
 {id:"scripts",label:"Buat Naskah",href:"/naskah",children:children(["ads","Naskah Iklan"],["new","Buat Naskah Baru"],["detail","Detail Naskah"])},
 {id:"members",label:"Anggota",href:"/anggota"},
 {id:"leaderboard",label:"Leaderboard",href:"/leaderboard"},
 {id:"guide",label:"Panduan KPI",href:"/panduan"},
 {id:"ai",label:"AI Control Center",href:"/ai-usage"},
 {id:"notifications",label:"Notifikasi"},
 {id:"settings",label:"Pengaturan",href:"/pengaturan",children:children(["profile","Profil Pengguna"],["security","Keamanan Akun"],["theme","Tema Tampilan"])},
 {id:"meta-sync",label:"Meta Sync"},
 {id:"access-management",label:"Access Management",href:"/access-management"},
];
export type AccessSubject = {id:string; label:string; role?:Role; team?:string; teamId?:string};
export type AccessScope = "division" | "role" | "member";
export type AccessMode = "view" | "edit";
export type DraftPermissions = Record<string,boolean>;
export function permissionKey(scope:AccessScope,subject:string,mode:AccessMode,feature:string,child="") {
 return JSON.stringify([scope,subject,mode,feature,child]);
}
/** Navigation visibility is a draft seed, never evidence of API/row authorization. */
export function draftSeed(f:Feature,subject:AccessSubject,mode:AccessMode,child="") {
 if(f.id==="access-management")return subject.role==="super_admin";
 if(mode==="edit")return false;
 if(f.id==="leaderboard")return true;
 const roles:Role[]=subject.role?[subject.role]:["leader","member"];
 const teams=subject.team?[subject.team]:["sosmed","marketing"];
 if(f.id==="dashboard"&&child) return roles.some(r=>child===(r==="super_admin"?"spv":r==="leader"?"leader":"staff"));
 if(f.id==="notifications")return true;
 if(f.id==="daily-report"&&roles.includes("member"))return true;
 if(f.id==="team-report"&&roles.every(r=>r==="member"))return false;
 if(f.id==="team-report"&&child&&subject.role!=="super_admin"&&subject.team)return subject.team===child;
 return roles.some(role=>teams.some(team=>{
   const nav=getRoleNavItems(role,team,true);
   return [...nav.mainItems,...nav.moreItems].some(n=>n.href===f.href);
 }));
}
/** Explicit member overrides role, role overrides team, then member-specific navigation seed.
 * A missing rule inherits; false is a real denial, not a missing rule.
 */
export function inheritedDraft(draft:DraftPermissions,scope:AccessScope,subject:AccessSubject,mode:AccessMode,f:Feature,child="") {
 const roleRule=scope==="member"&&subject.role?draft[permissionKey("role",subject.role,mode,f.id,child)]:undefined;
 const teamRule=scope==="member"&&subject.teamId?draft[permissionKey("division",subject.teamId,mode,f.id,child)]:undefined;
 return roleRule??teamRule??draftSeed(f,subject,mode,child);
}
/** A role/team denial cannot be overridden by a member on the enforced Leaderboard module. */
export function leaderboardCeiling(draft:DraftPermissions,scope:AccessScope,subject:AccessSubject,mode:AccessMode,f:Feature) {
 if(scope!=="member"||f.id!=="leaderboard"||mode!=="view"||subject.role==="super_admin")return false;
 return (!!subject.role&&draft[permissionKey("role",subject.role,mode,f.id)]===false)||
  (!!subject.teamId&&draft[permissionKey("division",subject.teamId,mode,f.id)]===false);
}
export function draftValue(draft:DraftPermissions,scope:AccessScope,subject:AccessSubject,mode:AccessMode,f:Feature,child="") {
 if(f.id==="access-management")return subject.role==="super_admin";
 if(leaderboardCeiling(draft,scope,subject,mode,f))return false;
 return draft[permissionKey(scope,subject.id,mode,f.id,child)]??inheritedDraft(draft,scope,subject,mode,f,child);
}
export function effectiveDraft(draft:DraftPermissions,scope:AccessScope,subject:AccessSubject,mode:AccessMode,f:Feature,child="") {
 if(subject.role==="super_admin")return true;
 return draftValue(draft,scope,subject,mode,f,child)&&
  (!child||draftValue(draft,scope,subject,mode,f))&&
  (mode==="view"||(draftValue(draft,scope,subject,"view",f,child)&&draftValue(draft,scope,subject,"view",f)));
}
export type DraftChanges = Record<string,boolean|null>;
export function mergeDraft(saved:DraftPermissions,edits:DraftChanges):DraftPermissions {
 const next={...saved};
 for(const [key,value] of Object.entries(edits)){if(value===null)delete next[key];else next[key]=value;}
 return next;
}
export function toggleDraft(saved:DraftPermissions,edits:DraftChanges,scope:AccessScope,subject:AccessSubject,mode:AccessMode,f:Feature,child=""):DraftChanges {
 const merged=mergeDraft(saved,edits);
 if(subject.role==="super_admin"||f.id==="access-management"||leaderboardCeiling(merged,scope,subject,mode,f)||(child&&!effectiveDraft(merged,scope,subject,mode,f))||(mode==="edit"&&!effectiveDraft(merged,scope,subject,"view",f,child)))return edits;
 const key=permissionKey(scope,subject.id,mode,f.id,child);
 const next=!draftValue(merged,scope,subject,mode,f,child);
 const desired=next===inheritedDraft(merged,scope,subject,mode,f,child)?undefined:next;
 const copy={...edits};
 if(desired===saved[key])delete copy[key];else copy[key]=desired??null;
 return copy;
}
