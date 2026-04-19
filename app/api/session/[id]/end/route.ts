import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db, schema } from "@/lib/db/client";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  await db
    .update(schema.sessions)
    .set({ endedAt: new Date() })
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.userId, user.id)
      )
    );

  await db.insert(schema.events).values({
    userId: user.id,
    kind: "session.ended",
    payload: { sessionId },
  });

  return NextResponse.redirect(new URL("/dashboard", request.url));
}
