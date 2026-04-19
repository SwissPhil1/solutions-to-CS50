import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db, schema } from "@/lib/db/client";
import { updateSchedule } from "@/lib/scheduler/simple";

const bodySchema = z.object({
  questionId: z.string().uuid(),
  verdict: z.enum(["correct", "partial", "incorrect", "skipped"]),
  confidencePct: z.number().int().min(0).max(100).nullable().optional(),
  responseText: z.string().nullable().optional(),
  selectedOptionIds: z.array(z.string()).nullable().optional(),
  latencyMs: z.number().int().nonnegative().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const raw = await request.json();
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "invalid body" },
      { status: 400 }
    );
  }
  const body = parsed.data;

  const [session] = await db
    .select({ id: schema.sessions.id })
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.userId, user.id)
      )
    )
    .limit(1);
  if (!session) {
    return NextResponse.json({ error: "session not found" }, { status: 404 });
  }

  await db.insert(schema.attempts).values({
    questionId: body.questionId,
    userId: user.id,
    sessionId,
    verdict: body.verdict,
    confidencePct: body.confidencePct ?? null,
    responseText: body.responseText ?? null,
    selectedOptionIds: body.selectedOptionIds ?? null,
    latencyMs: body.latencyMs ?? null,
  });

  const [existing] = await db
    .select()
    .from(schema.schedules)
    .where(
      and(
        eq(schema.schedules.questionId, body.questionId),
        eq(schema.schedules.userId, user.id)
      )
    )
    .limit(1);

  if (existing) {
    const updated = updateSchedule(
      {
        stability: existing.stability,
        difficulty: existing.difficulty,
        reps: existing.reps,
        lapses: existing.lapses,
        lastReview: existing.lastReview,
        nextDue: existing.nextDue,
      },
      body.verdict
    );
    await db
      .update(schema.schedules)
      .set({
        stability: updated.stability,
        difficulty: updated.difficulty,
        reps: updated.reps,
        lapses: updated.lapses,
        lastReview: updated.lastReview,
        nextDue: updated.nextDue,
      })
      .where(
        and(
          eq(schema.schedules.questionId, body.questionId),
          eq(schema.schedules.userId, user.id)
        )
      );
  }

  await db.insert(schema.events).values({
    userId: user.id,
    kind: "attempt.recorded",
    payload: {
      sessionId,
      questionId: body.questionId,
      verdict: body.verdict,
      confidencePct: body.confidencePct ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}
