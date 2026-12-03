#!/usr/bin/env bash
# Phase 13: disposable local-only Supabase Auth QA, never use the working .env.
set -euo pipefail
umask 077
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
[ "$(git rev-parse HEAD)" = "3597d39cf3743611e1b1baaad7ecb3b9fdc53580" ] || { echo "Wrong base commit"; exit 1; }
command -v docker >/dev/null && docker info >/dev/null 2>&1 || { echo "Start Docker Desktop first"; exit 1; }
# Refuse a remote Docker context or an inherited Docker endpoint.
[ -z "${DOCKER_HOST:-}" ] && [ -z "${DOCKER_CONTEXT:-}" ] || { echo "Unset Docker endpoint overrides first"; exit 1; }
case "$(docker context inspect --format '{{.Endpoints.docker.Host}}' "$(docker context show)")" in unix://*) ;; *) echo "Local Unix-socket Docker context required"; exit 1;; esac
QA="$(mktemp -d /tmp/mrbob-auth-qa.XXXXXX)"
PROJECT="mrbob-qa-$(basename "$QA" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')"
echo "QA directory: $QA"
git archive HEAD | tar -xf - -C "$QA"
# The accepted local changes are deliberately not committed. Overlay only source/test
# paths from this worktree; never copy .env files, linked state, or credentials.
for file in src/app/preview-dashboard/booking-v3/page.tsx src/app/preview-dashboard/booking-v3/preview.tsx src/app/preview-dashboard/booking-v3/actions.ts src/components/spv3/notification-center.tsx src/lib/booking-demo-v3.ts src/lib/booking-local-safety.ts supabase/migrations/20261203015944_v3_booking_notifications.sql tests/booking-demo-v3.test.ts tests/booking-local-safety.test.ts; do
  mkdir -p "$QA/$(dirname "$file")"
  cp "$ROOT/$file" "$QA/$file"
done
cd "$QA"
# Never inherit checked-in credentials or linked project metadata.
if find . -type f \( -name ".env" -o -name ".env.local" -o -name ".env.development" -o -name ".env.development.local" -o -name ".env.test.local" \) | grep -q .; then echo "Unexpected tracked environment file; STOP"; exit 1; fi
[ ! -d supabase/.temp ] && [ ! -d supabase/.branches ] || { echo "Unexpected Supabase link metadata; STOP"; exit 1; }
mkdir -p "$QA/home"
# Preserve the Docker client home only for CLI/Docker; Next receives a fresh HOME.
clean() { env -i PATH="$PATH" HOME="$HOME" LANG=C "$@"; }
node --input-type=module - "$PROJECT" <<'NODE'
import {readFileSync, writeFileSync} from "node:fs";
import {createServer} from "node:net";
const path = "supabase/config.toml";
const config = readFileSync(path, "utf8");
if (!/^project_id = "creative-dashboard"$/m.test(config)) throw new Error("Unexpected config project ID");
writeFileSync(path, config.replace(/^project_id = "creative-dashboard"$/m, `project_id = "${process.argv[2]}"`));
for (const port of [54320,54321,54322,54323,54324,54325,54326,54327,54329,8083,3314]) {
  await new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", () => reject(new Error(`Port ${port} unavailable; stop the conflicting local service yourself`)));
    s.listen(port, "127.0.0.1", () => s.close(resolve));
  });
}
NODE
clean npm ci
CLI="$QA/node_modules/.bin/supabase"
clean "$CLI" --version
clean "$CLI" start --help >/dev/null
clean "$CLI" status --help >/dev/null
# The reviewed release migration is overlaid above and applied once by local start.

echo "Starting isolated local project $PROJECT; logs are private."
echo "Cleanup from this QA directory: ./node_modules/.bin/supabase stop --no-backup (never --all)"
# Edge Functions not needed for CRUD QA. No remote push, reset or provider jobs.
clean "$CLI" start -x edge-runtime > "$QA/start.private.log" 2>&1 || { echo "Local start failed; inspect $QA/start.private.log privately"; exit 1; }
clean "$CLI" status -o env > "$QA/status.private.env" 2> "$QA/status.private.log" || { echo "Local status failed; inspect private log"; exit 1; }
env -i PATH="$PATH" HOME="$QA/home" LANG=C node --input-type=module <<'NODE'
import {readFileSync, writeFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
const status = readFileSync("status.private.env", "utf8");
function get(name) {
  const line = status.split(/\r?\n/).find(l => l.startsWith(`${name}=`));
  const value = line?.slice(name.length + 1).replace(/^"(.*)"$/, "$1");
  if (!value || /[\r\n]/.test(value)) throw new Error(`Missing local status field: ${name}`);
  return value;
}
const url = get("API_URL");
if (!["http://127.0.0.1:54321", "http://localhost:54321"].includes(url)) throw new Error("Refusing non-local API URL");
const anon = get("ANON_KEY");
const service = get("SERVICE_ROLE_KEY");
const options = {auth:{persistSession:false,autoRefreshToken:false}};
const admin = createClient(url, service, options);
function check(result, label) { if (result.error) throw new Error(`${label}: ${result.error.code ?? "failed"}`); return result.data; }
const users = check(await admin.auth.admin.listUsers({page:1,perPage:1}), "Auth empty check");
const profiles = await admin.from("profiles").select("id", {count:"exact",head:true});
if (profiles.error || profiles.count !== 0 || users.users.length !== 0) throw new Error("Not a fresh empty QA database; STOP");
const teams = check(await admin.from("teams").select("id,slug"), "Read teams");
const team = slug => { const id = teams.find(t=>t.slug===slug)?.id; if (!id) throw new Error("Required team missing"); return id; };
const specs = [
  ["spv","super_admin",null,false],
  ["sosmed-leader","leader","sosmed",true], ["marketing-leader","leader","marketing",true],
  ["sosmed-staff","member","sosmed",true], ["sosmed-peer","member","sosmed",true],
  ["marketing-staff","member","marketing",true], ["marketing-peer","member","marketing",true]
];
const accounts = [];
for (const [nick,role,slug,fills] of specs) {
  const email = `qa-${nick}@example.invalid`;
  const password = randomBytes(24).toString("base64url");
  const {user} = check(await admin.auth.admin.createUser({email,password,email_confirm:true}), "Create synthetic Auth user");
  const team_id = slug ? team(slug) : null;
  check(await admin.from("profiles").upsert({id:user.id,email,full_name:`QA ${nick}`,nickname:`QA ${nick}`,job_title:"Synthetic QA",role,team_id,fills_daily:fills,active:true}), "Create QA profile");
  if (role === "leader") check(await admin.from("teams").update({leader_id:user.id}).eq("id",team_id).select("id").single(), "Set QA leader");
  accounts.push({nick,email,password,id:user.id,role,team_id});
}
writeFileSync("accounts.private.json", JSON.stringify(accounts,null,2), {mode:0o600,flag:"wx"});
for (const account of accounts) {
  const client = createClient(url,anon,options);
  const auth = check(await client.auth.signInWithPassword({email:account.email,password:account.password}), "Password login");
  if (auth.user.id !== account.id) throw new Error("Wrong signed-in identity");
  const p = check(await client.from("profiles").select("id,role,team_id").eq("id",account.id).single(), "Read own profile");
  if (p.role !== account.role || p.team_id !== account.team_id) throw new Error("Role or team mismatch");
  check(await client.auth.signOut(), "Sign out");
}
// Do not make the service-role key available to the application.
writeFileSync(".env.local", `NEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${anon}\nENABLE_QUICK_LOGIN=false\nQUICK_LOGIN_ALLOW_PRODUCTION=false\nMRBOB_DEEP_INSIGHT_LOCAL=0\nMRBOB_TREND_AI_LOCAL=0\nMRBOB_TIKTOK_PROBE=0\n`, {mode:0o600,flag:"wx"});
console.log("PASS: seven synthetic password logins and own profile role/team readbacks. Browser and CRUD NOT RUN.");
NODE
echo "Open http://127.0.0.1:3314/login — use accounts.private.json privately, do not share credentials."
echo "Then http://127.0.0.1:3314/preview-dashboard/booking-v3?mode=operasional"
echo "QA path: $QA"
echo "No production credentials loaded. Keep outbound notifications/providers untouched; use synthetic content only."
env -i PATH="$PATH" HOME="$QA/home" LANG=C npm run dev -- --hostname 127.0.0.1 --port 3314
