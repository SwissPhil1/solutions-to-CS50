import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db, schema } from "@/lib/db/client";
import { and, eq } from "drizzle-orm";
import { nextQuestion, sessionProgress } from "@/lib/session/queue";
import { SessionRunner } from "./runner";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: sessionId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.userId, user.id)
      )
    )
    .limit(1);

  if (!session || !session.chapterId) notFound();

  const [chapter] = await db
    .select()
    .from(schema.chapters)
    .where(eq(schema.chapters.id, session.chapterId))
    .limit(1);

  const question = await nextQuestion(user.id, sessionId, session.chapterId);
  const progress = await sessionProgress(sessionId, session.chapterId);

  return (
    <main className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-neutral-500">
            Session · {chapter?.title ?? "Chapitre"}
          </p>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {progress.answered} / {progress.total} répondues
          </p>
        </div>
        <a href="/dashboard" className="text-sm text-neutral-500">
          Quitter
        </a>
      </header>

      {question ? (
        <SessionRunner sessionId={sessionId} question={question} />
      ) : (
        <SessionDone sessionId={sessionId} />
      )}
    </main>
  );
}

function SessionDone({ sessionId }: { sessionId: string }) {
  return (
    <section className="space-y-3 rounded-md border border-neutral-200 p-6 text-center dark:border-neutral-800">
      <h2 className="text-lg font-medium">Session terminée 🎯</h2>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Le brief détaillé arrive à la prochaine itération (M2).
      </p>
      <form
        action={`/api/session/${sessionId}/end`}
        method="post"
        className="inline"
      >
        <button className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white dark:bg-white dark:text-neutral-900">
          Clore la session
        </button>
      </form>
    </section>
  );
}
