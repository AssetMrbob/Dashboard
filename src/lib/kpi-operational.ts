import type { KpiStatus, Period } from "@/lib/types";

export function canWriteKpi(operational: boolean, fixture: boolean, periodStatus: Period["status"] | undefined) {
  return operational && !fixture && periodStatus === "berjalan";
}
export function isSubmittableKpi(stage: KpiStatus | "kosong", dirty: boolean, value: number | null, operational: boolean) {
  if(stage === "valid") return false;
  return dirty || ((stage === "kosong" || stage === "draft" || (operational && stage === "ditolak")) && value !== null);
}
export function canReviewStoredKpi(status: KpiStatus | undefined, version: string | undefined, dirty: boolean) {
  return status === "diajukan" && Boolean(version) && !dirty;
}
