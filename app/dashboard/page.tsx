import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db, schema } from "@/lib/db/client";
import { and, desc, eq, sql } from "drizzle-orm";
import { formatDate } from "@/lib/utils";
import { UploadChapterForm } from "./upload-form";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const rows = await db
    .select({
      id: schema.chapters.id,
      title: schema.chapters.title,
      chapterNumber: schema.chapters.chapterNumber,
      pageCount: schema.chapters.pageCount,
      createdAt: schema.chapters.createdAt,
      questionCount: sql<number>`count(${schema.questions.id})::int`,
    })
    .from(schema.chapters)
    .leftJoin(
      schema.questions,
      eq(schema.questions.chapterId, schema.chapters.id)
    )
    .where(eq(schema.chapters.userId, user.id))
    .groupBy(schema.chapters.id)
    .orderBy(desc(schema.chapters.createdAt));

  const dueCount = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.schedules)
    .where(
      and(
        eq(schema.schedules.userId, user.id),
        sql`${schema.schedules.nextDue} <= now()`
      )
    );

  return (
    <main className="space-y-10">
      <header className="flex items-end justify-between gap-6">
        <div>
          <p className="text-sm uppercase tracking-wide text-neutral-500">
            NucRecall
          </p>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {dueCount[0]?.n ?? 0} carte(s) due(s) aujourd&apos;hui.
          </p>
        </div>
        <SignOutButton />
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Ajouter un chapitre</h2>
        <UploadChapterForm />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Chapitres ingérés</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Aucun chapitre. Upload ton premier PDF pour commencer.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center gap-4 p-4">
                <div className="flex-1">
                  <p className="font-medium">
                    {c.chapterNumber ? `Ch. ${c.chapterNumber} — ` : ""}
                    {c.title}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {c.questionCount} questions · {c.pageCount ?? "?"} pages ·
                    {" "}
                    {formatDate(c.createdAt)}
                  </p>
                </div>
                <Link
                  href={`/session/new?chapterId=${c.id}`}
                  className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-neutral-900"
                >
                  Démarrer
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function SignOutButton() {
  return (
    <form action="/api/auth/signout" method="post">
      <button className="text-sm text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200">
        Déconnexion
      </button>
    </form>
  );
}
