export type RequestStatus = "antrian" | "dijadwalkan" | "dikerjakan" | "revisi" | "selesai";
export type ReviewStatus = "menunggu" | "disetujui" | "perlu_info" | "ditolak";

export interface MarketingRequest {
  id: string;
  requester_id: string | null;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
  division: string;
  title: string;
  brief: string;
  request_type: string;
  priority: "normal" | "tinggi" | "mendesak";
  quantity: string;
  deliverable: string;
  purpose: string;
  reference_url: string;
  reference_file_url: string;
  result_url: string;
  legacy_pic_name: string;
  external_source: string | null;
  external_id: string | null;
  requested_deadline: string | null;
  scheduled_date: string | null;
  pic_id: string | null;
  status: RequestStatus;
  review_status: ReviewStatus;
  review_note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  received_on: string | null;
}

export interface RequestTracking {
  id: string;
  division: string;
  title: string;
  requested_deadline: string | null;
  scheduled_date: string | null;
  status: RequestStatus;
  review_status: ReviewStatus;
  pic_name: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  received_on: string | null;
}

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  antrian: "Antrean",
  dijadwalkan: "Dijadwalkan",
  dikerjakan: "Sedang dikerjakan",
  revisi: "Revisi",
  selesai: "Selesai",
};

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  menunggu: "Menunggu crosscheck",
  disetujui: "Lolos crosscheck",
  perlu_info: "Perlu informasi",
  ditolak: "Ditolak",
};

/**
 * Satu alur status request (board & tracking publik): Waiting List → On Progress → Revision → Dealdone, atau Canceled.
 * Diturunkan dari kolom database `status` + `review_status` (crosscheck lama dan "dijadwalkan" masuk Waiting List).
 */
export type RequestStage = "waiting" | "progress" | "revision" | "dealdone" | "canceled";
export const REQUEST_STAGES: { id: RequestStage; label: string }[] = [
  { id: "waiting", label: "Waiting List" },
  { id: "progress", label: "On Progress" },
  { id: "revision", label: "Revision" },
  { id: "dealdone", label: "Dealdone" },
  { id: "canceled", label: "Canceled" },
];
export const REQUEST_STAGE_LABEL: Record<RequestStage, string> = Object.fromEntries(REQUEST_STAGES.map((s) => [s.id, s.label])) as Record<RequestStage, string>;
export function requestStage(r: { status: RequestStatus | string; review_status: ReviewStatus | string }): RequestStage {
  if (r.review_status === "ditolak") return "canceled";
  if (r.status === "dikerjakan") return "progress";
  if (r.status === "revisi") return "revision";
  if (r.status === "selesai") return "dealdone";
  return "waiting";
}
/** Stage yang butuh PIC dan tanggal pengerjaan. */
export const stageNeedsPic = (s: RequestStage) => s === "progress" || s === "revision" || s === "dealdone";
