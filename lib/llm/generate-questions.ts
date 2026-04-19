import { anthropic, GENERATION_MODEL } from "./anthropic";
import { questionBatchSchema, type QuestionBatch } from "./schemas";

const SYSTEM_PROMPT = `Tu es un examinateur suisse FMH2 en médecine nucléaire (SGNM/SSMN).
Tu génères des questions d'active recall à partir d'un chapitre du manuel de référence
"Ziessman & O'Malley — Nuclear Medicine: The Requisites, 5e édition".

RÈGLES IMPÉRATIVES :
- Toutes les questions doivent être en français.
- Chaque question doit être ancrée dans un extrait VERBATIM du chapitre fourni (champ sourceSnippet, 1-3 phrases copiées depuis le chapitre — pas de paraphrase).
- Interdit d'inventer des faits absents du chapitre.
- Vise le niveau FMH2 : vignettes cliniques, pièges, dosimétrie, protection, radiopharmacie, interprétation PET/SPECT, thérapies.
- Diversifie topics, bloom levels et difficulté.
- QCM : 4 options courtes (A-D), 1 seule bonne réponse sauf si spécifié.
- Cas cliniques : vignette ≥ 2 phrases (âge, contexte, question précise).
- Ouvertes : rubric avec 3-5 keyPoints concrets.
- Explication : 2-4 phrases, cite la raison clinique.

Renvoie uniquement l'outil "save_questions" avec le batch.`;

const QUESTION_TOOL = {
  name: "save_questions",
  description:
    "Enregistre un batch de questions d'active recall générées depuis le chapitre.",
  input_schema: {
    type: "object" as const,
    properties: {
      questions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["mcq", "open", "case"] },
            topic: { type: "string" },
            difficulty: { type: "integer", minimum: 1, maximum: 5 },
            bloom: {
              type: "string",
              enum: ["remember", "understand", "apply", "analyze"],
            },
            stem: { type: "string" },
            options: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  text: { type: "string" },
                },
                required: ["id", "text"],
              },
            },
            correctOptionIds: { type: "array", items: { type: "string" } },
            rubric: {
              type: "object",
              properties: {
                keyPoints: { type: "array", items: { type: "string" } },
                disqualifiers: { type: "array", items: { type: "string" } },
              },
            },
            explanation: { type: "string" },
            sourceSnippet: { type: "string" },
            pageHint: { type: ["integer", "null"] },
          },
          required: [
            "type",
            "topic",
            "difficulty",
            "bloom",
            "stem",
            "explanation",
            "sourceSnippet",
          ],
        },
      },
    },
    required: ["questions"],
  },
};

export type GenerationOptions = {
  chapterTitle: string;
  chapterText: string;
  targetCount?: number;
  mcqRatio?: number;
  openRatio?: number;
  caseRatio?: number;
};

export async function generateQuestions(
  opts: GenerationOptions
): Promise<QuestionBatch> {
  const target = opts.targetCount ?? 30;
  const mcq = Math.round(target * (opts.mcqRatio ?? 0.6));
  const open = Math.round(target * (opts.openRatio ?? 0.2));
  const cases = target - mcq - open;

  const userPrompt = `Chapitre : "${opts.chapterTitle}".

Génère ${target} questions au total, répartition :
- ${mcq} QCM (type: "mcq")
- ${open} questions ouvertes (type: "open")
- ${cases} vignettes cliniques (type: "case")

Couvre tout le chapitre, pas seulement le début. Pense examinateur FMH2.`;

  const response = await anthropic.messages.create({
    model: GENERATION_MODEL,
    max_tokens: 8192,
    system: [
      { type: "text", text: SYSTEM_PROMPT },
      {
        type: "text",
        text: `=== CHAPITRE SOURCE (Requisites 5e éd.) ===\n${opts.chapterText}`,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [QUESTION_TOOL],
    tool_choice: { type: "tool", name: "save_questions" },
    messages: [{ role: "user", content: userPrompt }],
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Le modèle n'a pas utilisé save_questions.");
  }

  const parsed = questionBatchSchema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new Error(
      `Sortie LLM invalide : ${parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  return parsed.data;
}
