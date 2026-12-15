import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prepareChat } from "@/lib/creative-ai/engine";
import { configured, fail, guard, loadQuota } from "@/lib/creative-ai/server";
import { createLimiter } from "@/lib/rate-limit";
import type { StreamEvent } from "@/lib/creative-ai/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Lapisan tambahan per instance; batas sebenarnya ada di creative_ai_reserve (database).
const burst = createLimiter({ max: 60, windowMs: 60_000 });
const schema = z.object({
  requestId: z.uuid(), conversationId: z.uuid().nullable().default(null), message: z.string().max(12_000).default(""), path: z.string().max(600).nullable().default(null),
  useContext: z.boolean().default(true), temporary: z.boolean().default(false), regenerate: z.uuid().nullable().default(null),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(12_000) })).max(12).default([]),
}).strict();

export async function POST(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  if (!configured()) return fail("not_configured", 503);
  if (burst.blocked(s.profile.id)) return fail("hourly", 429);
  burst.fail(s.profile.id);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("invalid", 400);
  const prepared = await prepareChat(s, parsed.data).catch(() => ({ error: "server", status: 503 }));
  if ("error" in prepared) return fail(prepared.error, prepared.status, { quota: await loadQuota(s.db) });

  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Koneksi browser yang putus tidak menghentikan penyimpanan & rekonsiliasi; Stop eksplisit lewat /stop.
      const emit = (e: StreamEvent) => { if (!open) return; try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`)); } catch { open = false; } };
      await prepared.run(emit);
      if (open) { open = false; try { controller.close(); } catch { /* sudah ditutup */ } }
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no" } });
}
