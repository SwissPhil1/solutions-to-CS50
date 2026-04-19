import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db, schema } from "@/lib/db/client";
import { and, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const url = new URL(request.url);
  const chapterId = url.searchParams.get("chapterId");
  if (!chapterId) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const [chapter] = await db
    .select({ id: schema.chapters.id })
    .from(schema.chapters)
    .where(
      and(
        eq(schema.chapters.id, chapterId),
        eq(schema.chapters.userId, user.id)
      )
    )
    .limit(1);

  if (!chapter) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const [session] = await db
    .insert(schema.sessions)
    .values({
      userId: user.id,
      chapterId: chapter.id,
      mode: "chapter",
    })
    .returning();

  await db.insert(schema.events).values({
    userId: user.id,
    kind: "session.started",
    payload: { sessionId: session.id, chapterId: chapter.id, mode: "chapter" },
  });

  return NextResponse.redirect(
    new URL(`/session/${session.id}`, request.url)
  );
}
