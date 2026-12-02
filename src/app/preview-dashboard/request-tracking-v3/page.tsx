import { createClient } from "@/lib/supabase/server";
import { todayWib } from "@/lib/date";
import type { RequestTracking } from "@/lib/requests";
import { RequestPreview } from "../request-v3/preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Tracking Request — Preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Same sanitized public tracking view and row cap as existing public page. */
export default async function TrackingV3({searchParams}: {searchParams: Promise<{r?:string;tema?:string}>}) {
  const sp=await searchParams;
  const supabase=await createClient();
  const {data,error}=await supabase.from("marketing_request_tracking").select("*").order("created_at",{ascending:false}).limit(1000).returns<RequestTracking[]>();
  if(error)return <main className="p-6">Tracking belum bisa dimuat. Coba lagi sebentar lagi.</main>;
  return <RequestPreview publicView isMarketing={false} canManage={false} initialRequestId={sp.r??null} today={todayWib()} requests={[]} tracking={data??[]} members={[]} initialTheme={sp.tema==="gelap"?"dark":"light"}/>;
}
