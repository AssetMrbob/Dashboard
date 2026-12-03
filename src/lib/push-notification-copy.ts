/** Two-block notification copy. Actor must be recorded by trusted event producer. */
export type PushCopyInput={kind:string;title:string;body:string|null;actor?:string|null};
const clean=(value:string|null|undefined,max:number)=>String(value??"").replace(/\s+/g," ").trim().slice(0,max);
const subject=(title:string)=>clean(title.includes(":")?title.slice(title.indexOf(":")+1):title,100);
export function pushNotificationCopy(n:PushCopyInput,showDetails=true):{title:string;body:string}{
 const kind=n.kind.toLowerCase(), name=clean(n.actor,45), item=subject(n.title);
 let title="Notifikasi",body="Ada aktivitas baru. Buka dashboard untuk melihat detail.";
 if(kind==="qc_revisi"){title="Revisi Konten";body=showDetails?`Konten ${item||"kamu"}${item?"-mu":""} direvisi${name?" oleh "+name:""}. Cek revisi kontenmu.`:"Kontenmu membutuhkan revisi. Cek revisinya.";}
 else if(kind==="qc_submission"){title="QC Baru";body=showDetails?(name?`${name} mengirim konten ${item||"baru"}. Review kontennya.`:clean(n.body,150)||"Ada konten baru yang menunggu review."):"Ada konten baru yang menunggu review.";}
 else if(kind==="qc_resubmit"){title="Revisi Dikirim Ulang";body=showDetails?`Konten ${item||"baru"} dikirim ulang. Review hasil revisinya.`:"Ada revisi yang menunggu review.";}
 else if(kind==="qc_acc"){title="Konten Disetujui";body=showDetails?`Konten ${item||"kamu"} disetujui${name?" oleh "+name:""}.`:"Kontenmu sudah disetujui.";}
 else if(kind==="qc_ditolak"){title="Konten Ditolak";body=showDetails?`Konten ${item||"kamu"} ditolak${name?" oleh "+name:""}. Cek keterangannya.`:"Kontenmu ditolak. Cek keterangannya.";}
 else if(kind==="qc_forward"){title="Review SPV";body="Konten diteruskan ke SPV untuk review.";}
 else if(kind.includes("booking")){title="Jadwal Take";body=showDetails?[clean(n.title,70),clean(n.body,90)].filter(Boolean).join(" · ")||"Cek jadwal take terbaru.":"Ada perubahan jadwal take. Cek jadwalmu.";}
 else if(kind.includes("laporan")){title="Laporan Harian";body=showDetails?clean(n.body,180)||"Cek laporan harian.":"Ada pembaruan laporan harian.";}
 else if(kind.includes("request")){title="Request";body=showDetails?clean(n.body,180)||"Cek request terbaru.":"Ada pembaruan request.";}
 else if(kind.includes("kpi")){title="KPI";body=showDetails?[clean(n.title,70),clean(n.body,100)].filter(Boolean).join(" · "):"Ada pembaruan KPI.";}
 else if(kind.includes("todo")||kind==="approval"){title="To-do";body=showDetails?[clean(n.title,70),clean(n.body,100)].filter(Boolean).join(" · "):"Ada pembaruan tugasmu.";}
 else if(kind==="konten"){title="Konten";body=showDetails?clean(n.body,180)||"Cek konten terbaru.":"Ada pembaruan konten.";}
 else if(showDetails){title=clean(n.title,70)||title;body=clean(n.body,180)||body;}
 return {title:clean(title,70),body:clean(body,200)};
}
