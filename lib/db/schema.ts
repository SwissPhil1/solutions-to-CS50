import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  pgEnum,
  doublePrecision,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const questionType = pgEnum("question_type", ["mcq", "open", "case"]);
export const verdictType = pgEnum("verdict", [
  "correct",
  "partial",
  "incorrect",
  "skipped",
]);
export const sessionMode = pgEnum("session_mode", ["chapter", "mixed", "mock"]);

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    title: text("title").notNull(),
    book: text("book").notNull().default("requisites_5e"),
    chapterNumber: integer("chapter_number"),
    domainTags: text("domain_tags").array().notNull().default(sql`'{}'::text[]`),
    pdfStoragePath: text("pdf_storage_path").notNull(),
    rawText: text("raw_text").notNull(),
    sourceHash: text("source_hash").notNull(),
    pageCount: integer("page_count"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    userIdx: index("chapters_user_idx").on(t.userId),
  })
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    type: questionType("type").notNull(),
    difficulty: integer("difficulty").notNull().default(3),
    bloom: text("bloom").notNull().default("understand"),
    topic: text("topic"),
    stem: text("stem").notNull(),
    options: jsonb("options").$type<Array<{ id: string; text: string }>>(),
    correctOptionIds: text("correct_option_ids").array(),
    explanation: text("explanation").notNull(),
    rubric: jsonb("rubric").$type<{
      keyPoints: string[];
      disqualifiers?: string[];
    } | null>(),
    sourceSnippet: text("source_snippet").notNull(),
    pageHint: integer("page_hint"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    chapterIdx: index("questions_chapter_idx").on(t.chapterId),
  })
);

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    sessionId: uuid("session_id"),
    verdict: verdictType("verdict").notNull(),
    confidencePct: integer("confidence_pct"),
    responseText: text("response_text"),
    selectedOptionIds: text("selected_option_ids").array(),
    llmFeedback: text("llm_feedback"),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    userIdx: index("attempts_user_idx").on(t.userId),
    questionIdx: index("attempts_question_idx").on(t.questionId),
  })
);

export const schedules = pgTable("schedules", {
  questionId: uuid("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  stability: doublePrecision("stability").notNull().default(1),
  difficulty: doublePrecision("difficulty").notNull().default(5),
  reps: integer("reps").notNull().default(0),
  lapses: integer("lapses").notNull().default(0),
  lastReview: timestamp("last_review", { withTimezone: true }),
  nextDue: timestamp("next_due", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  chapterId: uuid("chapter_id").references(() => chapters.id, {
    onDelete: "set null",
  }),
  mode: sessionMode("mode").notNull().default("chapter"),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  briefMd: text("brief_md"),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id"),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    kindIdx: index("events_kind_idx").on(t.kind),
  })
);

export type Chapter = typeof chapters.$inferSelect;
export type NewChapter = typeof chapters.$inferInsert;
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type Attempt = typeof attempts.$inferSelect;
export type NewAttempt = typeof attempts.$inferInsert;
export type Schedule = typeof schedules.$inferSelect;
export type Session = typeof sessions.$inferSelect;
