import { linkedMemberId, normalizeName, type DirectoryMember } from "./member-resolution";

export type ExistingAction = { id: string; title: string; pic_id: string | null; project_task_id: string | null; todo_id: string | null; created_at: string; updated_at: string };
export type AnalysisAction = { title: string; description: string; pic: string | null; deadline: string | null; priority: "low" | "normal" | "high"; source_reference: string | null };

/** A row the user touched (edited, assigned, converted) is never replaced by a new analysis. */
export function isUserTouched(action: ExistingAction) {
  return !!(action.project_task_id || action.todo_id) || Date.parse(action.updated_at) - Date.parse(action.created_at) > 2000;
}

/**
 * Plan for applying a (re)analysis to meeting_actions:
 * - untouched AI drafts are replaced by the new actions,
 * - touched rows stay; an empty PIC on them is filled only by an exact, unique member match,
 * - new actions get pic_id only for an exact, unique match; fuzzy results stay suggestions in the UI.
 */
export function planActionSync(existing: ExistingAction[], actions: AnalysisAction[], members: DirectoryMember[]) {
  const kept = existing.filter(isUserTouched);
  const keptTitles = new Set(kept.map(action => normalizeName(action.title)));
  const remove = existing.filter(action => !isUserTouched(action)).map(action => action.id);
  const insert = actions
    .filter(action => action.title.trim() && !keptTitles.has(normalizeName(action.title)))
    .map(action => ({
      title: action.title.trim().slice(0, 300),
      description: action.description,
      priority: action.priority,
      source_reference: action.source_reference,
      pic_id: linkedMemberId(action.pic, members),
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(action.deadline ?? "") ? action.deadline : null,
    }));
  const byTitle = new Map(actions.map(action => [normalizeName(action.title), action]));
  const link = kept
    .filter(action => !action.pic_id && !action.project_task_id && !action.todo_id)
    .map(action => ({ id: action.id, pic_id: linkedMemberId(byTitle.get(normalizeName(action.title))?.pic, members) }))
    .filter((row): row is { id: string; pic_id: string } => !!row.pic_id);
  return { remove, insert, link };
}
