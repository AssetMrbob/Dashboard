import type { Notification, Role } from "@/lib/types";
export type NotificationCategory = "QC" | "To-do" | "Laporan" | "Request" | "Konten" | "Booking" | "KPI" | "Lainnya";
export function notificationCategory(n:Pick<Notification,"kind"|"link">):NotificationCategory {
  const k=n.kind.toLowerCase(), l=n.link??"";
  if(k.startsWith("qc_")||l.startsWith("/qc"))return "QC";
  if(k.includes("booking")||l.startsWith("/booking"))return "Booking";
  if(k.includes("request")||l.startsWith("/request"))return "Request";
  if(k.includes("laporan")||l.startsWith("/laporan"))return "Laporan";
  if(k==="approval"||k.includes("todo")||l.startsWith("/todo"))return "To-do";
  if(k==="konten"||l.startsWith("/kalender")||l.startsWith("/naskah"))return "Konten";
  if(k.includes("kpi")||l.startsWith("/target-kpi")||l.startsWith("/validasi"))return "KPI";
  return "Lainnya";
}
/** Allowlist internal destinations only; never navigate to arbitrary stored URLs. */
export function notificationV3Href(link:string|null,role:Role,theme:"light"|"dark"):string|null{
  if(!link||!link.startsWith("/")||link.startsWith("//")||link.includes("\\"))return null;
  let u:URL;try{u=new URL(link,"https://dashboard.invalid");}catch{return null;}
  if(u.origin!=="https://dashboard.invalid")return null;
  const p=u.pathname;let dest:string|null=null;const q=new URLSearchParams();
  if(p==="/qc")dest="qc-v3";
  else if(p==="/todo"){dest="todo-v3";if(u.searchParams.get("approval")==="1")q.set("approval","1");}
  else if(p==="/laporan")dest=role!=="member"&&u.searchParams.get("scope")==="team"?"laporan-v3":"reporting-v3";
  else if(p==="/request"){dest="request-v3";const id=u.searchParams.get("r");if(id&&/^[0-9a-f-]{36}$/i.test(id))q.set("r",id);}
  else if(p==="/kalender"||p.startsWith("/kalender/"))dest="calendar-v3";
  else if(p==="/naskah/ads")dest="scripts-v3/ads";
  else if(/^\/naskah\/ads\/[0-9a-f-]{36}$/i.test(p))dest="scripts-v3/ads/"+p.split("/").at(-1);
  else if(/^\/naskah\/[0-9a-f-]{36}$/i.test(p))dest="scripts-v3/"+p.split("/").at(-1);
  else if(p==="/naskah"||p.startsWith("/naskah/"))dest="scripts-v3";
  else if(p==="/absen")dest="absen-v3";
  else if(p==="/project")dest="project-v3";
  else if(p==="/target-mingguan"||p.startsWith("/target-mingguan/"))dest="weekly-target-v3";
  else if(p==="/target-kpi"||p==="/validasi"){dest=role==="member"?"kpi-v3":"kpi-management-v3";if(p==="/target-kpi"&&role!=="member")q.set("tab","target");}
  else if(p==="/booking"){dest="booking-v3";const id=u.searchParams.get("b"),month=u.searchParams.get("m");if(id&&/^[0-9a-f-]{36}$/i.test(id))q.set("b",id);if(month&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month))q.set("m",month);}
  if(!dest)return null;
  if(theme==="dark")q.set("tema","gelap");
  return "/preview-dashboard/"+dest+(q.size?"?"+q.toString():"");
}
