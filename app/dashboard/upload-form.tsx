"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function UploadChapterForm() {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">(
    "idle"
  );
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("uploading");
    setMessage(null);

    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/chapters", { method: "POST", body: form });
    const json = await res.json();

    if (!res.ok) {
      setStatus("error");
      setMessage(json.error ?? "Erreur inconnue");
      return;
    }
    setStatus("done");
    setMessage(`${json.questionCount} questions générées.`);
    router.refresh();
    (e.target as HTMLFormElement).reset();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-md border border-neutral-200 p-4 dark:border-neutral-800"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <input
          name="title"
          required
          placeholder="Titre du chapitre (p.ex. Thyroid Imaging and Therapy)"
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <input
          name="chapter_number"
          type="number"
          min={1}
          placeholder="N°"
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>
      <input
        name="pdf"
        type="file"
        accept="application/pdf"
        required
        className="block w-full text-sm"
      />
      <button
        type="submit"
        disabled={status === "uploading"}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
      >
        {status === "uploading"
          ? "Extraction & génération…"
          : "Uploader et générer"}
      </button>
      {message && (
        <p
          className={
            status === "error"
              ? "text-sm text-verdict-incorrect"
              : "text-sm text-verdict-correct"
          }
        >
          {message}
        </p>
      )}
    </form>
  );
}
