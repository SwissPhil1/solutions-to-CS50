import { z } from "zod";

export const mcqQuestionSchema = z.object({
  type: z.literal("mcq"),
  topic: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  bloom: z.enum(["remember", "understand", "apply", "analyze"]),
  stem: z.string().min(10),
  options: z
    .array(
      z.object({
        id: z.string().min(1).max(2),
        text: z.string().min(1),
      })
    )
    .min(3)
    .max(6),
  correctOptionIds: z.array(z.string()).min(1),
  explanation: z.string().min(10),
  sourceSnippet: z.string().min(10),
  pageHint: z.number().int().positive().nullable().optional(),
});

export const openQuestionSchema = z.object({
  type: z.literal("open"),
  topic: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  bloom: z.enum(["remember", "understand", "apply", "analyze"]),
  stem: z.string().min(10),
  rubric: z.object({
    keyPoints: z.array(z.string().min(3)).min(2),
    disqualifiers: z.array(z.string()).optional(),
  }),
  explanation: z.string().min(10),
  sourceSnippet: z.string().min(10),
  pageHint: z.number().int().positive().nullable().optional(),
});

export const caseQuestionSchema = z.object({
  type: z.literal("case"),
  topic: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  bloom: z.enum(["apply", "analyze"]),
  stem: z.string().min(30),
  options: z
    .array(
      z.object({
        id: z.string().min(1).max(2),
        text: z.string().min(1),
      })
    )
    .min(3)
    .max(6),
  correctOptionIds: z.array(z.string()).min(1),
  explanation: z.string().min(10),
  sourceSnippet: z.string().min(10),
  pageHint: z.number().int().positive().nullable().optional(),
});

export const anyQuestionSchema = z.discriminatedUnion("type", [
  mcqQuestionSchema,
  openQuestionSchema,
  caseQuestionSchema,
]);

export const questionBatchSchema = z.object({
  questions: z.array(anyQuestionSchema).min(1),
});

export type GeneratedQuestion = z.infer<typeof anyQuestionSchema>;
export type QuestionBatch = z.infer<typeof questionBatchSchema>;
