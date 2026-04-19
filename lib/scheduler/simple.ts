type Verdict = "correct" | "partial" | "incorrect" | "skipped";

export type ScheduleState = {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReview: Date | null;
  nextDue: Date;
};

export function initSchedule(now: Date = new Date()): ScheduleState {
  return {
    stability: 1,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    lastReview: null,
    nextDue: now,
  };
}

export function updateSchedule(
  prev: ScheduleState,
  verdict: Verdict,
  now: Date = new Date()
): ScheduleState {
  const reps = prev.reps + (verdict === "skipped" ? 0 : 1);
  let stability = prev.stability;
  let difficulty = prev.difficulty;
  let lapses = prev.lapses;

  switch (verdict) {
    case "correct":
      stability = Math.min(365, prev.stability * 2.5);
      difficulty = Math.max(1, prev.difficulty - 0.5);
      break;
    case "partial":
      stability = prev.stability * 1.2;
      break;
    case "incorrect":
      stability = 1;
      lapses = prev.lapses + 1;
      difficulty = Math.min(10, prev.difficulty + 0.8);
      break;
    case "skipped":
      break;
  }

  const nextDue = new Date(now.getTime() + stability * 86_400_000);

  return {
    stability,
    difficulty,
    reps,
    lapses,
    lastReview: now,
    nextDue,
  };
}
