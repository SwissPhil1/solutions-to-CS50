import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm uppercase tracking-wide text-neutral-500">
          NucRecall
        </p>
        <h1 className="text-3xl font-semibold">
          Active recall pour l&apos;examen FMH2 médecine nucléaire
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400">
          Upload un chapitre des <em>Requisites</em>, réponds, reçois un brief
          ciblé sur tes points faibles.
        </p>
      </header>
      <div className="flex gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          Entrer dans le dashboard
        </Link>
      </div>
    </main>
  );
}
