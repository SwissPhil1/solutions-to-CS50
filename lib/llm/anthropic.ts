import Anthropic from "@anthropic-ai/sdk";

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  throw new Error("ANTHROPIC_API_KEY is not set");
}

export const anthropic = new Anthropic({ apiKey });

export const GENERATION_MODEL =
  process.env.ANTHROPIC_GENERATION_MODEL ?? "claude-sonnet-4-6";
export const GRADING_MODEL =
  process.env.ANTHROPIC_GRADING_MODEL ?? "claude-haiku-4-5-20251001";
