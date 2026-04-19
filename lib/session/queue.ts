import { db, schema } from "@/lib/db/client";
import { and, eq, notInArray, sql } from "drizzle-orm";

export type QueuedQuestion = {
  id: string;
  type: "mcq" | "open" | "case";
  stem: string;
  options: Array<{ id: string; text: string }> | null;
  correctOptionIds: string[] | null;
  explanation: string;
  rubric: { keyPoints: string[]; disqualifiers?: string[] } | null;
  sourceSnippet: string;
  pageHint: number | null;
  topic: string | null;
};

export async function nextQuestion(
  userId: string,
  sessionId: string,
  chapterId: string
): Promise<QueuedQuestion | null> {
  const alreadyAttempted = await db
    .select({ id: schema.attempts.questionId })
    .from(schema.attempts)
    .where(
      and(
        eq(schema.attempts.userId, userId),
        eq(schema.attempts.sessionId, sessionId)
      )
    );

  const excludeIds = alreadyAttempted.map((r) => r.id);

  const where = excludeIds.length
    ? and(
        eq(schema.questions.chapterId, chapterId),
        notInArray(schema.questions.id, excludeIds)
      )
    : eq(schema.questions.chapterId, chapterId);

  const [row] = await db
    .select({
      id: schema.questions.id,
      type: schema.questions.type,
      stem: schema.questions.stem,
      options: schema.questions.options,
      correctOptionIds: schema.questions.correctOptionIds,
      explanation: schema.questions.explanation,
      rubric: schema.questions.rubric,
      sourceSnippet: schema.questions.sourceSnippet,
      pageHint: schema.questions.pageHint,
      topic: schema.questions.topic,
    })
    .from(schema.questions)
    .where(where)
    .orderBy(sql`random()`)
    .limit(1);

  return (row as QueuedQuestion | undefined) ?? null;
}

export async function sessionProgress(sessionId: string, chapterId: string) {
  const [answered] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.attempts)
    .where(eq(schema.attempts.sessionId, sessionId));

  const [total] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.questions)
    .where(eq(schema.questions.chapterId, chapterId));

  return {
    answered: answered?.n ?? 0,
    total: total?.n ?? 0,
  };
}
