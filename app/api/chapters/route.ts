import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { db, schema } from "@/lib/db/client";
import { extractPdf } from "@/lib/pdf/extract";
import { generateQuestions } from "@/lib/llm/generate-questions";
import { initSchedule } from "@/lib/scheduler/simple";

export const runtime = "nodejs";
export const maxDuration = 300;

const BUCKET = "chapters";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("pdf");
  const title = String(form.get("title") ?? "").trim();
  const chapterNumberRaw = form.get("chapter_number");
  const chapterNumber = chapterNumberRaw
    ? Number(chapterNumberRaw)
    : undefined;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "pdf file missing" }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }

  const buf = await file.arrayBuffer();
  const hash = createHash("sha256").update(Buffer.from(buf)).digest("hex");

  const extracted = await extractPdf(buf);

  const storagePath = `${user.id}/${hash}.pdf`;
  const admin = createSupabaseAdminClient();
  const upload = await admin.storage
    .from(BUCKET)
    .upload(storagePath, Buffer.from(buf), {
      contentType: "application/pdf",
      upsert: true,
    });
  if (upload.error) {
    return NextResponse.json(
      { error: `storage: ${upload.error.message}` },
      { status: 500 }
    );
  }

  const [chapter] = await db
    .insert(schema.chapters)
    .values({
      userId: user.id,
      title,
      chapterNumber: Number.isFinite(chapterNumber as number)
        ? (chapterNumber as number)
        : null,
      pdfStoragePath: storagePath,
      rawText: extracted.text,
      sourceHash: hash,
      pageCount: extracted.pageCount,
    })
    .returning();

  await db.insert(schema.events).values({
    userId: user.id,
    kind: "chapter.uploaded",
    payload: {
      chapterId: chapter.id,
      pageCount: extracted.pageCount,
      textChars: extracted.text.length,
    },
  });

  let generated: Awaited<ReturnType<typeof generateQuestions>>;
  try {
    generated = await generateQuestions({
      chapterTitle: title,
      chapterText: extracted.text,
      targetCount: 30,
    });
  } catch (err) {
    await db.insert(schema.events).values({
      userId: user.id,
      kind: "chapter.generation_failed",
      payload: { chapterId: chapter.id, error: String(err) },
    });
    return NextResponse.json(
      { chapterId: chapter.id, error: String(err) },
      { status: 502 }
    );
  }

  const initial = initSchedule();
  const rows = generated.questions.map((q) => ({
    chapterId: chapter.id,
    type: q.type,
    difficulty: q.difficulty,
    bloom: q.bloom,
    topic: q.topic,
    stem: q.stem,
    options: "options" in q && q.options ? q.options : null,
    correctOptionIds:
      "correctOptionIds" in q && q.correctOptionIds ? q.correctOptionIds : null,
    explanation: q.explanation,
    rubric: q.type === "open" ? q.rubric : null,
    sourceSnippet: q.sourceSnippet,
    pageHint: q.pageHint ?? null,
  }));

  const insertedQuestions = await db
    .insert(schema.questions)
    .values(rows)
    .returning({ id: schema.questions.id });

  if (insertedQuestions.length) {
    await db.insert(schema.schedules).values(
      insertedQuestions.map((q) => ({
        questionId: q.id,
        userId: user.id,
        stability: initial.stability,
        difficulty: initial.difficulty,
        reps: 0,
        lapses: 0,
        nextDue: initial.nextDue,
      }))
    );
  }

  await db.insert(schema.events).values({
    userId: user.id,
    kind: "chapter.questions_generated",
    payload: {
      chapterId: chapter.id,
      count: insertedQuestions.length,
    },
  });

  return NextResponse.json({
    chapterId: chapter.id,
    questionCount: insertedQuestions.length,
  });
}
