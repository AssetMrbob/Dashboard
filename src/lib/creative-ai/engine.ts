import "server-only";
import { callResponses, streamResponses, type StreamResult, type StreamUsage } from "@/lib/ai/openai";
import { admin, loadQuota, MESSAGE_FIELDS, type MessageRow, type Session } from "./server";
import { bersih, loadViewer, resolveContext } from "./context";
import { fetchData, type DataResult } from "./data";
import { isSimple, planData } from "./planner";
import { pageData } from "./pages";
import { acceptMemory, explicitMemory, relevantMemories } from "./memory";
import { cleanTitle, createMarkerParser, fallbackTitle, parseSuggestions } from "./markers";
import { buildInstructions, dataTool, estimateTokens, SUMMARY_INSTRUCTIONS, tokensForLength } from "./prompt";
import { creativeAiMessage, dataCallSchema, snapshotSchema, type ChatMessage, type DataCall, type Memory, type StreamEvent } from "./types";

/**
 * Orkestrasi satu pertanyaan: sesi → kepemilikan → izin → konteks → riwayat → memory → data live →
 * reservasi kuota → generation → simpan → rekonsiliasi. Semua panggilan berbayar dalam satu reservasi.
 */
export type ChatInput = {
  requestId: string; conversationId: string | null; message: string; path: string | null; useContext: boolean;
  temporary: boolean; history: { role: "user" | "assistant"; content: string }[]; regenerate: string | null;
};
type Detail = { model: string; input: number; cached: number; output: number; estimated?: boolean };
type Reserve = { status: string; id?: string; grant_tokens?: number; max_output_tokens?: number; scope?: string };
type Emit = (e: StreamEvent) => void;

const RECENT = 6, SUMMARIZE_AT = 12, STOP_POLL_MS = 1200;
const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max) + " …" : s);
const stripVisual = (s: string) => s.replace(/\n*\[\[visual:[^\]]*\]\]\n*/g, "\n").trim();

export type Prepared = { run: (emit: Emit) => Promise<void> } | { error: string; status: number };

export async function prepareChat(s: Session, input: ChatInput): Promise<Prepared> {
  const { db, profile, teams } = s;
  const svc = admin();
  const [{ data: cfg, error: cfgError }, { data: prefs }] = await Promise.all([
    svc.from("ai_creative_settings").select("main_model,light_model,max_input_chars").maybeSingle<{ main_model: string; light_model: string; max_input_chars: number }>(),
    db.from("ai_user_settings").select("memory_enabled").maybeSingle<{ memory_enabled: boolean }>(),
  ]);
  if (cfgError || !cfg) return { error: "not_configured", status: 503 };

  // 1. Riwayat. Dibaca lewat sesi user: RLS memastikan kepemilikan dan menyembunyikan jawaban di luar akses terkini.
  let rows: MessageRow[] = [], title: string | null = null, question = input.message.trim(), replaced: string | null = null, userMessageId: string | null = null;
  if (!input.temporary && input.conversationId) {
    const [conv, msgs] = await Promise.all([
      db.from("ai_conversations").select("id,title").eq("id", input.conversationId).maybeSingle<{ id: string; title: string }>(),
      db.from("ai_messages").select(MESSAGE_FIELDS).eq("conversation_id", input.conversationId).neq("generation_status", "superseded").order("created_at", { ascending: false }).limit(40).returns<MessageRow[]>(),
    ]);
    if (conv.error || msgs.error) return { error: "ledger", status: 503 };
    if (!conv.data) return { error: "not_found", status: 404 };
    rows = (msgs.data ?? []).reverse(); title = conv.data.title;
  } else if (input.regenerate && !input.temporary) return { error: "not_found", status: 404 };

  if (input.regenerate && !input.temporary) {
    const last = rows[rows.length - 1], at = rows.length - 1;
    if (!last || last.id !== input.regenerate || last.role !== "assistant" || rows[at - 1]?.role !== "user") return { error: "not_found", status: 404 };
    question = rows[at - 1].content; userMessageId = rows[at - 1].id; replaced = last.id; rows = rows.slice(0, at - 1);
  }
  if (!question) return { error: "invalid", status: 400 };
  if (question.length > cfg.max_input_chars) return { error: "too_long", status: 400 };

  // 2. Reservasi atomik: berhenti di sini bila kuota/anggaran/kunci bersamaan menolak. Gagal mencatat = tidak ada generation.
  const usable = rows.filter((m) => m.content && (m.generation_status === "complete" || m.generation_status === "cancelled"));
  const viewer = await loadViewer(db, profile, teams);
  const ctx = await resolveContext(viewer, input.useContext ? input.path : null);
  const lastAnswer = [...usable].reverse().find((m) => m.role === "assistant");
  const snap = snapshotSchema.safeParse(lastAnswer?.context_snapshot);
  const lastCalls = snap.success ? snap.data.calls : [];
  const history = input.temporary ? input.history : usable.map((m) => ({ role: m.role, content: m.content }));
  const calls = planData({
    question, role: profile.role, allowed: viewer.sources, pageSources: input.useContext ? pageData(ctx.page, profile.role) : [], pagePlatform: ctx.platform,
    pageMember: ctx.member?.nickname ?? null, members: viewer.members.filter((m) => m.id !== profile.id).map((m) => m.nickname), lastCalls, hasHistory: history.length > 0,
    pageItem: input.useContext && !!ctx.item,
  });
  const model = isSimple(question, calls, lastCalls.length > 0 || (input.temporary && history.length > 0)) ? cfg.light_model : cfg.main_model;
  const { data: reservedRaw, error: reserveError } = await svc.rpc("creative_ai_reserve", {
    p_user: profile.id, p_request: input.requestId, p_conversation: input.temporary ? null : input.conversationId, p_model: model, p_operation: input.regenerate ? "regenerate" : "chat",
  });
  const reserved = reservedRaw as Reserve | null;
  if (reserveError || !reserved) return { error: "ledger", status: 503 };
  if (reserved.status !== "reserved" || !reserved.id) return { error: reserved.status, status: reserved.status === "forbidden" ? 404 : reserved.status === "in_progress" || reserved.status === "duplicate" ? 409 : 429 };
  const usageId = reserved.id, grant = reserved.grant_tokens ?? 4000, maxOut = reserved.max_output_tokens ?? 900, scope = reserved.scope ?? "member:-";
  const started = Date.now();

  const run = async (emit: Emit) => {
    const details: Detail[] = [];
    const used = () => details.reduce((n, d) => n + d.input + d.output, 0);
    const stop = new AbortController();
    let finished = false, conversationId = input.temporary ? null : input.conversationId, assistantId = crypto.randomUUID() as string;
    const finish = async (ok: boolean, code: string | null) => {
      if (finished) return; finished = true;
      const { error } = await svc.rpc("creative_ai_finish", { p_id: usageId, p_success: ok, p_error_code: code, p_detail: details, p_latency_ms: Date.now() - started });
      // Bila rekonsiliasi gagal, reservasi tetap terhitung penuh dan ditutup otomatis sebagai 'stale'.
      if (error) console.error("[creative-ai] rekonsiliasi gagal", error.code);
    };
    const record = (m: string, r: StreamResult, body: string) => {
      if (!r.ok && !r.billable) return;
      const u: StreamUsage | null = r.usage;
      details.push(u ? { model: m, ...u } : { model: m, input: estimateTokens(body), cached: 0, output: r.text ? estimateTokens(r.text) : !r.ok && r.code === "timeout" ? maxOut : 0, estimated: true });
    };
    // Tombol Stop bekerja lintas instance server lewat penanda di database.
    const poll = setInterval(() => {
      void svc.from("ai_usage_events").select("cancel_requested_at").eq("id", usageId).maybeSingle<{ cancel_requested_at: string | null }>().then(({ data }) => { if (data?.cancel_requested_at) stop.abort(); });
    }, STOP_POLL_MS);

    try {
      // 3. Simpan pesan (kecuali Temporary Chat) atas nama pemilik sesi.
      const isNew = !input.temporary && !conversationId;
      if (!input.temporary) {
        if (isNew) {
          const c = await svc.from("ai_conversations").insert({ user_id: profile.id, title: fallbackTitle(question) }).select("id,title").single<{ id: string; title: string }>();
          if (c.error) throw new Error("persist");
          conversationId = c.data.id; title = c.data.title;
          await svc.from("ai_usage_events").update({ conversation_id: conversationId }).eq("id", usageId);
        }
        if (!userMessageId) {
          const u = await svc.from("ai_messages").insert({ conversation_id: conversationId, user_id: profile.id, role: "user", content: question, context_snapshot: { page: ctx.page.id, label: input.useContext ? ctx.label : null, calls: [] }, request_id: input.requestId }).select("id").single<{ id: string }>();
          if (u.error) throw new Error("persist");
          userMessageId = u.data.id;
        }
        const a = await svc.from("ai_messages").insert({ conversation_id: conversationId, user_id: profile.id, role: "assistant", access_scope: scope, model, request_id: input.requestId, generation_status: "streaming" }).select("id").single<{ id: string }>();
        if (a.error) throw new Error("persist");
        assistantId = a.data.id;
        await svc.from("ai_conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conversationId).eq("user_id", profile.id);
      }
      emit({ type: "meta", conversationId, userMessageId: userMessageId ?? crypto.randomUUID(), assistantMessageId: assistantId, title, context: input.useContext ? ctx.label : null });

      // 4. Memory pribadi yang relevan + ringkasan thread (keduanya lewat RLS pemilik).
      const memoryOn = !input.temporary && (prefs?.memory_enabled ?? true);
      const [mem, sum] = await Promise.all([
        memoryOn ? db.from("ai_user_memories").select("id,category,content,relevance").eq("status", "active").limit(100).returns<(Pick<Memory, "id" | "category" | "content"> & { relevance: number })[]>() : null,
        conversationId && !isNew ? db.from("ai_conversation_summaries").select("summary,summarized_until").eq("conversation_id", conversationId).maybeSingle<{ summary: string; summarized_until: string }>() : null,
      ]);
      const memories = mem?.data ?? [];

      // 5. Data live.
      const results: DataResult[] = [];
      const load = async (list: DataCall[], room: number) => {
        if (!list.length) return [];
        emit({ type: "status", label: "Membaca data dashboard" });
        const got = await Promise.all(list.map((c) => fetchData(viewer, ctx, c, Math.max(800, Math.floor(room / list.length)))));
        // Id visual dibuat unik antarsumber; model hanya dapat menunjuk id yang benar-benar ada.
        got.forEach((r) => { const k = results.length + 1; results.push({ ...r, blocks: r.blocks.map((b) => ({ ...b, id: `${b.id}_${k}` })) }); });
        return results.slice(-got.length);
      };
      const roomTokens = () => grant - used() - maxOut;
      const asText = (r: DataResult) => `[${r.call.sumber}] ${r.text}${r.blocks.length ? `\nvisual: ${r.blocks.map((b) => `${b.id} (${b.title})`).join(", ")}` : ""}`;
      await load(calls, Math.min(9000, Math.floor((roomTokens() - 1600) * 2.8 * 0.6)));

      // 6. Request aman: riwayat terbaru saja, dipotong sesuai jatah token.
      const recent = history.slice(-RECENT).map((m) => ({ role: m.role, content: clip(stripVisual(m.content), m.role === "user" ? 900 : 1100) }));
      const compose = (hist: typeof recent) => ({
        instructions: buildInstructions({
          name: bersih(profile.nickname || profile.full_name, 40), role: profile.role, job: bersih(profile.job_title, 60), team: viewer.team?.name ?? null, today: viewer.today,
          context: input.useContext ? ctx.label : "tidak dipakai", data: results.map(asText), memories: relevantMemories(memories, question).map((m) => bersih(m.content, 300)),
          summary: sum?.data ? bersih(sum.data.summary, 1400) : null, wantTitle: isNew, wantMemory: memoryOn,
        }),
        input: [...hist, { role: "user", content: question }] as Record<string, unknown>[],
      });
      const tools = [dataTool(viewer.sources)];
      let hist = recent, req = compose(hist);
      const size = (r: typeof req) => JSON.stringify(r).length + JSON.stringify(tools).length;
      while (hist.length && tokensForLength(size(req)) > roomTokens()) { hist = hist.slice(2); req = compose(hist); }

      const visuals = () => results.flatMap((r) => r.blocks);
      const parser = createMarkerParser((id) => visuals().some((b) => b.id === id));
      let content = "", rounds = 0, error: string | null = null, truncated = false;
      const onDelta = (t: string) => { const out = parser.push(t); if (out) { content += out; emit({ type: "delta", text: out }); } };
      emit({ type: "status", label: "Menyusun jawaban" });
      for (;;) {
        const canTool = rounds === 0 && roomTokens() > 2500 + maxOut;
        const body = { model, instructions: req.instructions, input: req.input, max_output_tokens: Math.max(200, Math.min(maxOut, grant - used() - tokensForLength(size(req)))),
          reasoning: { effort: "none" }, ...(canTool ? { tools, tool_choice: "auto", parallel_tool_calls: true } : {}) };
        const r = await streamResponses(body, { signal: stop.signal, onDelta, timeoutMs: Math.max(5000, 50_000 - (Date.now() - started)) });
        record(model, r, JSON.stringify(body)); rounds++;
        if (!r.ok) { error = r.code; break; }
        truncated = r.truncated;
        const wanted = r.toolCalls.filter((t) => t.name === "ambil_data").slice(0, 3);
        if (!wanted.length || !canTool) break;
        // Argumen model divalidasi skema; izin diperiksa lagi di fetchData.
        const parsed = wanted.map((t) => { let v: unknown = null; try { v = JSON.parse(t.arguments); } catch { /* ditolak skema */ } const p = dataCallSchema.safeParse(v); return { t, call: p.success ? p.data : null }; });
        const good = parsed.filter((x): x is { t: typeof x.t; call: DataCall } => !!x.call);
        const before = results.length;
        const got = await load(good.map((x) => x.call), Math.min(7000, Math.floor(Math.max(0, roomTokens() - tokensForLength(size(req)) - 400) * 2.8)));
        if (tokensForLength(size(req)) + estimateTokens(got.map(asText).join("")) > roomTokens()) { results.length = before; error = "budget_request"; break; }
        for (const { t } of parsed) req.input.push({ type: "function_call", call_id: t.callId, name: t.name, arguments: t.arguments });
        for (const { t, call } of parsed) { const i = good.findIndex((g) => g.call === call); req.input.push({ type: "function_call_output", call_id: t.callId, output: i >= 0 ? asText(got[i]) : "Parameter tidak valid." }); }
        emit({ type: "status", label: "Menyusun jawaban" });
      }
      const tail = parser.end(); if (tail) { content += tail; emit({ type: "delta", text: tail }); }
      clearInterval(poll);
      content = content.replace(/\n{3,}/g, "\n\n").trim().slice(0, 39_000);
      if (truncated && content) content += "\n\n_Jawaban dipotong karena batas panjang. Tulis “lanjutkan” bila perlu._";

      const cancelled = error === "cancelled";
      const ok = !!content && (!error || error === "budget_request");
      const status = ok ? "complete" : cancelled ? "cancelled" : "error";
      const code = ok || cancelled ? (cancelled ? "cancelled" : null) : error ?? "invalid_output";
      const shown = new Set(parser.markers.filter((m) => m.kind === "visual").map((m) => m.value));
      const message: ChatMessage = {
        id: assistantId, role: "assistant", content, blocks: visuals().filter((b) => shown.has(b.id)), suggestions: ok ? parseSuggestions(parser.markers) : [],
        sources: results.filter((r) => r.source).map((r) => r.source!), context: input.useContext ? ctx.label : null, status, error: code && !cancelled ? creativeAiMessage(code) : null, createdAt: new Date().toISOString(),
      };

      let savedMemory: string | null = null;
      if (!input.temporary && conversationId) {
        const w = await svc.from("ai_messages").update({ content: message.content, blocks: message.blocks, suggestions: message.suggestions, source_references: message.sources, generation_status: status, error_code: cancelled ? null : code,
          context_snapshot: { page: ctx.page.id, label: message.context, calls: results.filter((r) => r.ok).map((r) => r.call).slice(0, 4) } }).eq("id", assistantId).eq("user_id", profile.id);
        if (w.error) throw new Error("persist");
        if (replaced && content) await svc.from("ai_messages").update({ generation_status: "superseded" }).eq("id", replaced).eq("user_id", profile.id);
        const named = cleanTitle(parser.markers.find((m) => m.kind === "judul")?.value ?? "");
        if (isNew && ok && named) { title = named; await svc.from("ai_conversations").update({ title }).eq("id", conversationId).eq("user_id", profile.id); }
        if (ok && memoryOn && !input.regenerate) {
          const draft = acceptMemory([...explicitMemory(question), ...parser.markers], question, memories) /* kalimat user didahulukan: penanda model bisa kehilangan konteks */;
          if (draft) {
            const m = await svc.rpc("creative_ai_memory_save", { p_user: profile.id, p_conversation: conversationId, p_category: draft.category, p_content: draft.content, p_replace: draft.replace });
            const st = m.data as { status?: string; content?: string } | null;
            if (st?.status === "saved" || st?.status === "updated") savedMemory = st.content ?? null;
          }
        }
        if (ok) await summarize(conversationId, sum?.data ?? null);
      }
      await finish(ok, code);
      const quota = await loadQuota(db);
      if (status === "error" && !content) emit({ type: "error", code: code!, message: creativeAiMessage(code!), quota });
      else emit({ type: "done", message, title, memory: savedMemory, quota });
    } catch (e) {
      // Hanya jenis galat; isi chat tidak pernah masuk log.
      console.error("[creative-ai] gagal", e instanceof Error ? e.name : "unknown");
      if (!input.temporary && conversationId) await svc.from("ai_messages").update({ generation_status: "error", error_code: "server" }).eq("id", assistantId).eq("user_id", profile.id).eq("generation_status", "streaming");
      await finish(false, "server");
      emit({ type: "error", code: "server", message: creativeAiMessage("server"), quota: await loadQuota(db) });
    } finally { clearInterval(poll); }

    /** Ringkas bagian thread yang sudah keluar dari jendela riwayat, dengan model ringan dan jatah request yang sama. */
    async function summarize(convId: string, old: { summary: string; summarized_until: string } | null) {
      const pending = usable.slice(0, -RECENT).filter((m) => !old || m.created_at > old.summarized_until);
      if (usable.length + 2 < SUMMARIZE_AT || pending.length < 4) return;
      const text = `${old ? `Ringkasan lama: ${old.summary}\n` : ""}${pending.map((m) => `${m.role === "user" ? "User" : "AI"}: ${clip(stripVisual(m.content), 500)}`).join("\n")}`.slice(-6000);
      if (grant - used() < estimateTokens(text + SUMMARY_INSTRUCTIONS) + 260) return;
      const r = await callResponses({ model: cfg!.light_model, instructions: SUMMARY_INSTRUCTIONS, input: text, max_output_tokens: 260, reasoning: { effort: "none" } }, 8000);
      if (r.ok) details.push({ model: cfg!.light_model, input: r.usage.input_tokens ?? estimateTokens(text), cached: 0, output: r.usage.output_tokens ?? 260 });
      else if (["timeout", "network", "incomplete", "invalid_output"].includes(r.code)) details.push({ model: cfg!.light_model, input: estimateTokens(text + SUMMARY_INSTRUCTIONS), cached: 0, output: 260, estimated: true });
      if (r.ok) await svc.from("ai_conversation_summaries").upsert({ conversation_id: convId, user_id: profile.id, summary: bersih(r.text, 1600), summarized_until: pending[pending.length - 1].created_at, access_scope: scope, updated_at: new Date().toISOString() }, { onConflict: "conversation_id" });
    }
  };
  return { run };
}
