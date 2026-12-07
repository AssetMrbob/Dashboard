// Tipe bersama Performa Sosmed (V3).
import type { Jaringan } from "@/lib/performa";
export interface InboxItem {
  platform: Jaringan;
  kind: "comment" | "dm";
  external_id: string;
  post_url: string | null;
  author_name: string;
  body: string;
  received_at: string;
  reply_status: "pending" | "replied";
  replied_at: string | null;
  fetched_at: string;
}
