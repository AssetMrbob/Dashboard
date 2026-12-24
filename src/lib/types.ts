import type { ProjectOutput } from "@/lib/project-brief";

export type Role = "member" | "leader" | "super_admin";
export type ApprovalStatus = "tidak_perlu" | "menunggu" | "disetujui" | "ditolak";
export type KpiSource = "otomatis" | "semi_otomatis" | "manual" | "dikosongkan";

export interface Team { id: string; slug: string; name: string; leader_id: string | null }

export interface Profile {
  id: string;
  full_name: string;
  nickname: string;
  email: string;
  job_title: string;
  role: Role;
  team_id: string | null;
  fills_daily: boolean;
  active: boolean;
  qa_only?: boolean;
  avatar_url: string | null;
}

export interface Todo {
  id: string;
  user_id: string;
  team_id: string | null;
  date: string;
  title: string;
  notes: string;
  progress: number;
  done: boolean;
  done_at: string | null;
  deadline: string | null;
  output_type: string | null;
  category: string | null;
  is_idea: boolean;
  approval: ApprovalStatus;
  approved_by: string | null;
  work_url?: string | null;
  publication_content_id?: string | null;
  qc_activity_type?: 'naskah'|'video'|'desain'|null;
  qc_activity_items?: {id:string;title:string;decision:'acc'|'revisi'|'ditolak';link:string}[]|null;
  carried_from: string | null;
  start_time: string | null;
  sort_order: number;
}

export interface OutputType { id: string; team_id: string; name: string; needs_approval: boolean; sort_order: number }

export interface Period { id: string; start_date: string; end_date: string; status: "akan_datang" | "berjalan" | "arsip" }

export interface KpiIndicator {
  id: string;
  user_id: string;
  period_id: string;
  sort_order: number;
  name: string;
  weight: number;
  target: number;
  unit: string;
  direction: "max" | "min";
  source: KpiSource;
  rule: string;
}

export interface DailyReport {
  id: string;
  user_id: string;
  date: string;
  submitted_at: string;
  on_time: boolean;
  notes: string;
  problems: string;
  todo_summary: { title: string; done: boolean; progress: number; output_type: string | null; todo_id?: string; publication_content_id?: string; publication_status_at_report?: string }[];
  extras: Record<string, unknown>;
}

export interface Notification {
  id: string; kind: string; title: string; body: string; link: string | null;
  read_at: string | null; created_at: string;
}

export type ProjectStatus = "belum_mulai" | "berjalan" | "revisi" | "selesai";
export type ProjectKind = "campaign" | "ide" | "iklan" | "lainnya";

export interface Project {
  technical_outputs?: ProjectOutput[] | null;
  id: string;
  request_id?: string | null;
  user_id: string;
  team_id: string | null;
  title: string;
  status: ProjectStatus;
  progress: number;
  kind: ProjectKind;
  deadline: string | null;
  started_at: string | null;
  completed_at: string | null;
  target_value: number | null;
  actual_value: number | null;
  target_unit: string;
  approval: ApprovalStatus;
  approved_by: string | null;
  approved_at: string | null;
  icon: string;
  content: unknown[];
  source: string;
  archived: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  belum_mulai: "Belum mulai",
  berjalan: "Berjalan",
  revisi: "Revisi",
  selesai: "Selesai",
};
export const KIND_LABEL: Record<ProjectKind, string> = {
  campaign: "Campaign",
  ide: "Ide",
  iklan: "Iklan",
  lainnya: "Lainnya",
};
export const PROJECT_FIELDS = "id,request_id,user_id,team_id,title,status,progress,kind,deadline,completed_at,target_value,actual_value,target_unit,approval,icon,archived,sort_order,updated_at,technical_outputs";

export type KpiStatus = "draft" | "diajukan" | "valid" | "ditolak";

export interface KpiRealisasi {
  id: string;
  indicator_id: string;
  user_id: string;
  nilai: number;
  bukti_url: string | null;
  catatan: string;
  status: KpiStatus;
  catatan_validasi: string;
  divalidasi_at: string | null;
  source_stale?: boolean;
}

export interface ContentMetrics {
  id: string;
  content_item_id: string;
  team_id: string | null;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  watch_time_seconds: number;
  retention_rate_3s: number;
  engagement_rate: number;
  is_viral: boolean;
  sumber: "api" | "manual";
  fetched_at: string;
  created_at: string;
  updated_at: string;
}

export interface FollowerMetric {
  id: string;
  platform: "instagram" | "tiktok" | "youtube";
  recorded_date: string;
  followers_count: number;
  net_growth: number;
  stories_count?: number | null;
  /** Total likes akun (TikTok), semua video. */
  likes_count?: number | null;
  sumber: "api" | "manual";
  catatan: string;
  created_at: string;
}

/** REV-005: tugas mingguan/subtugas project lintas divisi. */
export const PROJECT_TASK_FIELDS = "id,project_id,parent_id,title,pic_id,deadline,week_start,status,progress,sort_order,updated_at";
export type ProjectTask = {
  id: string; project_id: string; parent_id: string | null; title: string; pic_id: string | null;
  deadline: string | null; week_start: string | null; status: ProjectStatus; progress: number; sort_order: number; updated_at: string;
};
export type ProjectRosterRow = { project_id: string; user_id: string; nickname: string; team_id: string | null; team_name: string | null; member_role: "pemilik" | "anggota" | "pengelola" };
