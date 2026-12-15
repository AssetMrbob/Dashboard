import {redirect} from "next/navigation";
export default async function OldAccessPage({searchParams}:{searchParams:Promise<{tema?:string}>}){const {tema}=await searchParams;redirect("/preview-dashboard/access-management-v3"+(tema==="gelap"?"?tema=gelap":""));}
