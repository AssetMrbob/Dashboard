import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Person } from "@/lib/content";

/** Only hydrate the already-authorized list, using the caller's existing profile RLS. */
export async function adPeopleWithAvatars(db: SupabaseClient, rows: {id:string;nickname:string}[], me: Pick<Person,"id"|"avatar_url">): Promise<Person[]> {
  const ids = [...new Set(rows.map(p=>p.id))];
  const result = ids.length ? await db.from("profiles").select("id,avatar_url").in("id",ids).returns<Pick<Person,"id"|"avatar_url">[]>() : {data:[]};
  const photos = new Map((result.data??[]).map(p=>[p.id,p.avatar_url]));
  return rows.map(p=>({...p,job_title:"",avatar_url:p.id===me.id ? me.avatar_url : photos.get(p.id)??null}));
}
