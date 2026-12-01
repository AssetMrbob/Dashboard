import type { ContentItem, Person } from "@/lib/content";
import type { Profile } from "@/lib/types";

export const fixturePeople: Person[] = [
  { id: "fixture-ayu", nickname: "Ayu", job_title: "Content Creator", avatar_url: null },
  { id: "fixture-dimas", nickname: "Dimas", job_title: "Video Editor", avatar_url: null },
  { id: "fixture-nadia", nickname: "Nadia", job_title: "Social Media Specialist", avatar_url: null },
];

export const fixtureMembers: Profile[] = fixturePeople.map((person) => ({
  ...person, full_name: person.nickname, email: "", role: "member", team_id: null,
  fills_daily: false, active: true,
}));

const text = (value: string) => [{ type: "text", text: value, styles: {} }];
const block = (id: string, type: string, value: string, props = {}) => ({ id, type, props, content: text(value), children: [] });
const content = (key: string, hook: string, detail: string) => [
  block(`${key}-hook`, "heading", "Hook", { level: 2 }),
  block(`${key}-opening`, "paragraph", hook),
  block(`${key}-outline`, "heading", "Alur konten", { level: 2 }),
  block(`${key}-scene1`, "numberedListItem", detail),
  block(`${key}-scene2`, "numberedListItem", "Tampilkan cuplikan kelas, interaksi tutor, dan suasana Pare."),
  block(`${key}-cta`, "paragraph", "Simpan ide ini dan ajak temanmu mulai belajar bareng Mr.BOB."),
];

type Seed = Pick<ContentItem, "id" | "title" | "platform" | "format" | "pic_id" | "created_by" | "pillar" | "script_status" | "production_status" | "thumbnail_status" | "content_status" | "publish_at" | "source"> & { hook: string; detail: string };
const seeds: Seed[] = [
  { id: "fixture-ig-reels", title: "3 Cara Berani Speaking di Kelas", platform: "instagram", format: "reels_video", pic_id: "fixture-ayu", created_by: "fixture-ayu", pillar: "Tips Belajar", script_status: "revisi", production_status: null, thumbnail_status: null, content_status: null, publish_at: "2026-12-03T18:30:00+07:00", source: "mandiri", hook: "Masih takut salah ngomong Inggris? Coba tiga langkah ini di kelas.", detail: "Scene 1: Ayu menyapa kamera dan menyebut masalah utama pemula." },
  { id: "fixture-tiktok-class", title: "Sehari Jadi Murid Kampung Inggris", platform: "tiktok", format: "reels_video", pic_id: "fixture-dimas", created_by: "fixture-nadia", pillar: "Behind the Scenes", script_status: "naskah_acc", production_status: "editing", thumbnail_status: "editing", content_status: null, publish_at: "2026-12-05T19:00:00+07:00", source: "mandiri", hook: "POV: hari pertama kamu belajar di Pare.", detail: "Scene 1: potongan kedatangan, briefing, lalu kelas pagi." },
  { id: "fixture-story-poll", title: "Polling: Tantangan Speaking Kamu", platform: "ig_story", format: "story", pic_id: "fixture-nadia", created_by: "fixture-nadia", pillar: "Engagement", script_status: "naskah_acc", production_status: "drive", thumbnail_status: "ready", content_status: "scheduled", publish_at: "2026-12-08T12:00:00+07:00", source: "mandiri", hook: "Apa yang paling bikin kamu ragu saat speaking?", detail: "Frame 1: polling pilihan kosakata atau percaya diri." },
  { id: "fixture-youtube-tour", title: "Tur Kampung Inggris: Belajar dan Tinggal", platform: "youtube", format: "reels_video", pic_id: "fixture-dimas", created_by: "fixture-ayu", pillar: "Informasi Program", script_status: "naskah_acc", production_status: "drive", thumbnail_status: "ready", content_status: "published", publish_at: "2026-12-01T17:00:00+07:00", source: "mandiri", hook: "Ikuti tur singkat kelas dan tempat tinggal siswa Mr.BOB.", detail: "Bab 1: rute dari asrama ke kelas dan fasilitas belajar." },
  { id: "fixture-ig-carousel", title: "Checklist Persiapan ke Pare", platform: "instagram", format: "carousel", pic_id: "fixture-ayu", created_by: "fixture-nadia", pillar: "Tips Belajar", script_status: "naskah_acc", production_status: "drive", thumbnail_status: "ready", content_status: "scheduled", publish_at: "2026-12-10T18:00:00+07:00", source: "request", hook: "Sebelum berangkat ke Pare, cek lima hal penting ini.", detail: "Slide 1: dokumen, perlengkapan, dan target belajar." },
  { id: "fixture-tiktok-draft", title: "Mitos Belajar Bahasa Inggris", platform: "tiktok", format: "reels_video", pic_id: "fixture-ayu", created_by: "fixture-ayu", pillar: "Edukasi", script_status: "draft", production_status: null, thumbnail_status: null, content_status: null, publish_at: null, source: "mandiri", hook: "Harus jago grammar dulu baru bisa speaking?", detail: "Scene 1: bantah mitos dengan contoh percakapan sederhana." },
  { id: "fixture-ig-unscheduled", title: "Testimoni Alumni Batch November", platform: "instagram", format: "reels_video", pic_id: "fixture-dimas", created_by: "fixture-nadia", pillar: "Testimoni", script_status: "naskah_acc", production_status: "take", thumbnail_status: null, content_status: null, publish_at: null, source: "mandiri", hook: "Dulu malu bicara, sekarang berani presentasi.", detail: "Scene 1: kutipan alumni dan footage kelas November." },
];

export const fixtureItems: ContentItem[] = seeds.map(({ hook, detail, ...seed }) => ({
  ...seed, team_id: "fixture-sosmed", revision_count: seed.script_status === "revisi" ? 1 : 0,
  is_idea: false, post_url: null,
  talent: "Tim Sosmed Mr.BOB", reference: "Referensi visual kelas dan suasana Pare", assets: "Footage kelas, logo Mr.BOB",
  thumbnail_url: null, template: seed.platform === "youtube" ? "youtube" : seed.platform === "ig_story" ? "instastory" : seed.format === "carousel" ? "carousel_edu" : "reels_hook", content: content(seed.id, hook, detail),
  created_at: "2026-11-27T09:00:00+07:00", updated_at: "2026-12-01T10:00:00+07:00",
}));

export function fixtureItem(id: string) { return fixtureItems.find((item) => item.id === id); }
