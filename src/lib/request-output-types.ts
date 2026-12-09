import type { Profile } from "@/lib/types";

const SCRIPT_REQUEST_MEMBERS = new Set(["ilham", "reni", "cindy", "dewi"]);
const CONTENT_REQUEST_ROLES = new Set(["video editor", "desain grafis"]);
const normalized = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** Only restrict the two new request outputs; existing output choices are unchanged.
 * The selected task owner's profile (not the viewing manager) determines availability. */
export function allowsRequestOutput(name: string, target: Pick<Profile, "nickname" | "job_title">): boolean {
  const output = normalized(name);
  const script = SCRIPT_REQUEST_MEMBERS.has(normalized(target.nickname));
  if (output === "naskah request") return script;
  if (output === "konten request") return !script && CONTENT_REQUEST_ROLES.has(normalized(target.job_title));
  return true;
}
