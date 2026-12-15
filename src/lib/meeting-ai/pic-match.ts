import { linkedMemberId, type DirectoryMember } from "./member-resolution";

export type MeetingMember = DirectoryMember;

/** Member ID only for an exact, unique match against the scoped directory. Kept for existing imports. */
export const confirmedPicId = linkedMemberId;
