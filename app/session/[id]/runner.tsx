"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { QueuedQuestion } from "@/lib/session/queue";

type Phase = "answering" | "revealed" | "submitting";
type Verdict = "correct" | "partial" | "incorrect";

export function SessionRunner({
  sessionId,
  question,
}: {
  sessionId: string;
  question: QueuedQuestion;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("answering");
  const [confidence, setConfidence] = useState(60);
  const [selected, setSelected] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");
  const [startedAt] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  const isChoice = question.type !== "open";

  const autoVerdict: Verdict | null = useMemo(() => {
    if (!isChoice || !question.correctOptionIds || !selected) return null;
    return question.correctOptionIds.includes(selected) ? "correct" : "incorrect";
  }, [isChoice, question.correctOptionIds, selected]);

  function reveal() {
    if (isChoice && !selected) return;
    if (!isChoice && responseText.trim().length < 3) return;
    setPhase("revealed");
  }

  async function rate(verdict: Verdict) {
    setPhase("submitting");
    setError(null);
    const res = await fetch(`/api/session/${sessionId}/attempt`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        questionId: question.id,
        verdict,
        confidencePct: confidence,
        responseText: isChoice ? null : responseText,
        selectedOptionIds: selected ? [selected] : null,
        latencyMs: Date.now() - startedAt,
      }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error ?? "Erreur lors de l'enregistrement");
      setPhase("revealed");
      return;
    }
    router.refresh();
  }

  return (
    <article className="space-y-6">
      {question.topic && (
        <p className="text-xs uppercase tracking-wide text-neutral-500">
          {question.topic}
        </p>
      )}
      <h2 className="whitespace-pre-wrap text-lg font-medium leading-relaxed">
        {question.stem}
      </h2>

      {isChoice && question.options && (
        <ul className="space-y-2">
          {question.options.map((opt) => {
            const isSelected = selected === opt.id;
            const isCorrect =
              phase === "revealed" &&
              question.correctOptionIds?.includes(opt.id);
            const wasPickedWrong =
              phase === "revealed" && isSelected && !isCorrect;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  disabled={phase !== "answering"}
                  onClick={() => setSelected(opt.id)}
                  className={cn(
                    "w-full rounded-md border px-4 py-3 text-left text-sm transition",
                    "disabled:cursor-default",
                    isSelected
                      ? "border-neutral-900 bg-neutral-50 dark:border-white dark:bg-neutral-900"
                      : "border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600",
                    isCorrect && "border-verdict-correct bg-green-50 dark:bg-green-950/30",
                    wasPickedWrong &&
                      "border-verdict-incorrect bg-red-50 dark:bg-red-950/30"
                  )}
                >
                  <span className="mr-2 font-mono text-xs text-neutral-500">
                    {opt.id}
                  </span>
                  {opt.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!isChoice && (
        <textarea
          value={responseText}
          onChange={(e) => setResponseText(e.target.value)}
          disabled={phase !== "answering"}
          rows={5}
          placeholder="Écris ta réponse en français, structurée."
          className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
      )}

      <div className="space-y-2">
        <label className="flex items-center justify-between text-xs text-neutral-500">
          <span>Confiance dans ta réponse</span>
          <span className="font-mono">{confidence}%</span>
        </label>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={confidence}
          onChange={(e) => setConfidence(Number(e.target.value))}
          disabled={phase !== "answering"}
          className="w-full"
        />
      </div>

      {phase === "answering" && (
        <button
          type="button"
          onClick={reveal}
          disabled={isChoice ? !selected : responseText.trim().length < 3}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          Révéler la correction
        </button>
      )}

      {phase !== "answering" && (
        <section className="space-y-4 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
          {isChoice && autoVerdict && (
            <p
              className={cn(
                "text-sm font-medium",
                autoVerdict === "correct"
                  ? "text-verdict-correct"
                  : "text-verdict-incorrect"
              )}
            >
              {autoVerdict === "correct"
                ? "✓ Bonne réponse détectée"
                : "✗ Mauvaise réponse détectée"}
            </p>
          )}
          {question.rubric && (
            <div>
              <p className="mb-1 text-xs uppercase text-neutral-500">
                Points clés attendus
              </p>
              <ul className="list-disc pl-5 text-sm">
                {question.rubric.keyPoints.map((k, i) => (
                  <li key={i}>{k}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="mb-1 text-xs uppercase text-neutral-500">
              Explication
            </p>
            <p className="whitespace-pre-wrap text-sm">
              {question.explanation}
            </p>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-500">
              Extrait source
              {question.pageHint ? ` (p. ${question.pageHint})` : ""}
            </summary>
            <blockquote className="mt-2 border-l-2 border-neutral-300 pl-3 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300">
              {question.sourceSnippet}
            </blockquote>
          </details>

          <div className="space-y-2">
            <p className="text-xs uppercase text-neutral-500">
              Auto-évaluation
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => rate("correct")}
                disabled={phase === "submitting"}
                className="rounded-md bg-verdict-correct py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                Correct
              </button>
              <button
                onClick={() => rate("partial")}
                disabled={phase === "submitting"}
                className="rounded-md bg-verdict-partial py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                Partiel
              </button>
              <button
                onClick={() => rate("incorrect")}
                disabled={phase === "submitting"}
                className="rounded-md bg-verdict-incorrect py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                Incorrect
              </button>
            </div>
            {error && (
              <p className="text-sm text-verdict-incorrect">{error}</p>
            )}
          </div>
        </section>
      )}
    </article>
  );
}
