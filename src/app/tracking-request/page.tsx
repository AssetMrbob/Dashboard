import { PemohonTracking } from "./pemohon-tracking";

export const metadata = { title: "Tracking Request Creative" };
export const dynamic = "force-dynamic";

/** Tracking external: pemohon masuk cukup dengan email (tanpa password) dan hanya melihat request miliknya. */
export default async function TrackingRequestPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const sp = await searchParams;
  return <PemohonTracking initialRequestId={sp.r ?? null} />;
}
