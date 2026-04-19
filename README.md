# NucRecall

Application d'**active recall** pour la préparation de la **2ᵉ partie de l'examen FMH** en médecine nucléaire (SGNM/SSMN). Chaque chapitre du manuel *Ziessman & O'Malley — Nuclear Medicine: The Requisites* (5ᵉ éd.) est uploadé en PDF, transformé en banque de questions (QCM / ouvertes / cas cliniques) par Claude, puis joué en sessions d'active recall avec auto-évaluation 3 couleurs et jauge de confiance.

Le repo remplace l'ancien projet CS50 — historique conservé dans `git log`.

## Stack

- **Next.js 15** (App Router) + TypeScript + Tailwind
- **Supabase** (Auth magic-link, Postgres, Storage)
- **Drizzle ORM** (migrations versionnées)
- **Anthropic SDK** (Claude Sonnet pour la génération, Haiku pour les jugements rapides, prompt caching actif)
- **unpdf** pour l'extraction de texte des PDF

## Prérequis

- Node ≥ 22
- pnpm ≥ 10
- Un projet Supabase (projet dédié recommandé)
- Une clé API Anthropic

## Setup

```bash
pnpm install
cp .env.example .env.local
# renseigne les valeurs Supabase + Anthropic + DATABASE_URL
```

### Supabase

1. Crée un projet Supabase → copie `Project URL`, `anon key`, `service_role key`.
2. Récupère la chaîne de connexion Postgres (Session pooler, port 5432) dans `Settings → Database → Connection string` → `DATABASE_URL`.
3. Lance les migrations :
   ```bash
   pnpm db:migrate
   ```
4. Exécute `supabase/storage.sql` dans l'éditeur SQL pour créer le bucket `chapters` et les policies RLS.

### Auth

Active le provider *Email* dans Supabase Auth et configure l'URL de redirection `http://localhost:3000/api/auth/callback` (+ l'URL de prod).

## Lancer

```bash
pnpm dev          # http://localhost:3000
pnpm typecheck
pnpm build
```

## Parcours M1 (MVP)

1. `/login` → lien magique par email.
2. `/dashboard` → upload d'un PDF de chapitre.
3. Le serveur extrait le texte, stocke le PDF dans Supabase Storage, demande à Claude de générer ~30 questions ancrées sur des snippets **verbatim** du chapitre.
4. Clique *Démarrer* → session d'active recall : QCM plein écran, jauge de confiance 0-100 %, révélation + explication + snippet source, auto-évaluation **Correct / Partiel / Incorrect** (verdict 3 couleurs).
5. Chaque tentative persiste `attempts` + met à jour `schedules` (scheduler simplifié en M1, FSRS prévu en M3).

## Roadmap

- **M1** (livré) : upload → QCM/ouverte/cas générés → loop 3 couleurs + confidence → persistance.
- **M2** : grading LLM des réponses ouvertes + génération du brief fin de chapitre ancré sur les snippets.
- **M3** : scheduler FSRS + interleaving inter-chapitres + dashboard calibration (Brier).
- **M4** : examen blanc (60 cas, 3 h).
- **M5** (optionnel) : partage de decks avec camarades SGNM.

## Arborescence

```
app/
  (auth & UI routes)
  api/          routes serveur (upload, attempt, session end, auth callback)
  session/[id]  runner d'active recall
lib/
  db/           schema Drizzle + client Postgres
  llm/          client Anthropic + prompts + zod schémas
  pdf/          extraction unpdf
  scheduler/    scheduler simplifié (à remplacer par FSRS)
  session/      file de questions
  supabase/     clients server / browser / admin
drizzle/        migrations SQL générées
supabase/       scripts SQL manuels (storage/RLS)
```

## Notes examinateur / mémoire / Linear

- **Ancrage strict** : chaque question porte un `source_snippet` verbatim extrait du chapitre — pas d'hallucination non-traçable.
- **Active recall > relecture** : pas de mode "lecture", seulement retrieval + feedback.
- **Confidence calibration** : priorité future aux *high-confidence wrongs* (danger clinique).
- **Boring stack, typé de bout en bout** : toutes les sorties LLM validées par Zod avant persistance, event log exhaustif (`events`).
