// Daftar tampilan 10 akun untuk LOGIN CEPAT (MODE UJI), dari BLUEPRINT bagian 2.
// Hanya data tampilan: TIDAK ADA email di sini. Email asli dipetakan di server lewat env QUICK_LOGIN_ACCOUNTS.

export type QuickRole = "super_admin" | "leader" | "member";
export type QuickTeam = "sosmed" | "marketing" | null;

export type QuickUser = {
  nickname: string;
  fullName: string;
  jobTitle: string;
  team: QuickTeam;
  role: QuickRole;
};

const u = (nickname: string, fullName: string, jobTitle: string, team: QuickTeam, role: QuickRole): QuickUser => ({
  nickname, fullName, jobTitle, team, role,
});

export const QUICK_USERS: readonly QuickUser[] = [
  u("Bayu", "Bayu", "SPV Creative Marketing", null, "super_admin"),
  u("Dewi", "Dewi", "Leader Sosmed", "sosmed", "leader"),
  u("Mario", "Mario", "Social Media Officer", "sosmed", "member"),
  u("Cindy", "Cindy", "Content Creator", "sosmed", "member"),
  u("Sulton", "Sulton", "Video Editor", "sosmed", "member"),
  u("Zakki", "Zakki", "Desain Grafis", "sosmed", "member"),
  u("Ilham", "Ilham", "Leader Marketing", "marketing", "leader"),
  u("Reni", "Desnita Dwireni", "Content Creator Marketing", "marketing", "member"),
  u("Amar", "Amar", "Video Editor", "marketing", "member"),
  u("Alin", "Linda", "Desain Grafis", "marketing", "member"),
];

export const QUICK_GROUPS: readonly { key: string; label: string; match: (x: QuickUser) => boolean }[] = [
  { key: "admin", label: "Super admin", match: (x) => x.role === "super_admin" },
  { key: "sosmed", label: "Tim Sosmed", match: (x) => x.role !== "super_admin" && x.team === "sosmed" },
  { key: "marketing", label: "Tim Marketing", match: (x) => x.role !== "super_admin" && x.team === "marketing" },
];

/** Cari akun dari nickname (huruf besar/kecil diabaikan). Nickname lain = undefined (ditolak). */
export function findQuickUser(nickname: unknown): QuickUser | undefined {
  if (typeof nickname !== "string") return undefined;
  const n = nickname.trim().toLowerCase();
  return QUICK_USERS.find((x) => x.nickname.toLowerCase() === n);
}
