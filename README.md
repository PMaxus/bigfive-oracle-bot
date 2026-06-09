# Big Five Oracle — a commercial Telegram bot (n8n)

**Stack:** n8n (self-hosted) · PostgreSQL · Telegram Bot API · Telegram Stars · OpenRouter / OpenAI

A Telegram bot that turns a Big Five personality result into a set of personal
text artifacts (career, relationships, a "D&D class", and more), with payments
via Telegram Stars and two-person ("pairing") mechanics. Built and shipped to
production solo — from idea to paying users.

> **Published for portfolio review, not for reuse.**
>
> All screenshots use synthetic data. The Big Five source is referred to
> generically as "the Big Five test site"; the real domain is not included.
> Prompt texts live in a database table and are not published.

**Product:** @bigfiveoraclebot (in production).

## Problem

A Big Five test gives you dry numeric scales. The value is "locked" in the data
and is hard to read or act on. The product turns those scores into useful,
engaging artifacts.

It was also an engineering problem: build a system that generates many different
artifacts with different agents, keeps working as the number of artifacts grows,
supports payments and two-person scenarios — all on self-hosted n8n. A naive
build (one big workflow, prompts hard-coded in AI nodes, each artifact written
"in place") becomes unmanageable fast.

## Architecture

![Architecture](assets/architecture.svg)

The logic is split into **five isolated workflows** that call each other through
`execute another workflow` nodes:

1. **Main** — the core. Receives the user's result and parses it two ways: from a
   PDF exported from the Big Five test site, or by an ID the site issues (the
   system then visits the site and reads the data). Both paths are normalized to a
   single JSON. Also handles payment, creating artifact requests, delivering
   results, support, feedback, and promo codes.
2. **Send Menu** — sends the current menu to the user. Light workflow.
3. **Work** — processes requests: writes to the database and generates the
   artifact with AI. Holds the request status model and the generation itself
   (each artifact is its own agent with its own output parser and a model matched
   to the task — a stronger model for narrative, a cheaper one for simple steps).
4. **Premium Work Start** — on upgrade, creates a pack of **4 extra requests**.
5. **Pairing** — handles two-person requests. Branches by the type of ID:
   an external ID from the Big Five test site, or an internal bot-user ID.

### Key decisions

- **Prompts are data, not code (Prompt Library).** Agent prompts live in a
  dedicated PostgreSQL table, not in AI nodes. Prompts can be edited in real time
  without opening each workflow: the current prompt is marked deprecated, a new
  version is created (e.g. from feedback), and history is kept. *(The prompt texts
  themselves are not published in this repo.)*
- **Generation queue with a status model.** After a successful parse the system
  creates requests in a separate table with status `Created`. Processing runs two
  ways — on a timer and on a direct sub-workflow call. Requests move to
  `Processing`, then `Done`; on failure `Error` with a retry.
- **Generation is separate from delivery.** The finished artifact is delivered to
  the user by a separate part of the workflow on status `Done`, not at the same
  time as generation.
- **Monetization and access.** Telegram Stars payments (currency XTR); promo codes
  with a usage limit; a log of payment / promo events. Premium unlocks extra
  artifacts.
- **Pairing with an hourly state reset.** Two scenarios: relationship
  compatibility (attach another person's Big Five ID) and an "arena battle" (by
  another bot user's internal ID, based on the D&D artifact). The pairing state is
  not one-shot: for the first hour the button returns the last result; from the
  second hour the state resets and asks for an ID again.
- **Support via a shared issue tracker.** Support messages land in one issue
  tracker shared with my other production systems.

### The point worth noticing

The "moving parts" are pushed out of workflow code into data: prompts into the
Prompt Library, access rules into Credits / Events, generation state into a
request status model. Changing behavior (a new prompt, a new artifact, handling a
failure) is done through data and statuses, not by rewriting workflows. That is
the core engineering idea: a product with many generated entities stays
manageable as it grows.

## Data model

- **users** — Telegram id / username, internal id, premium flag, menu state, the
  Big Five result (JSON), all artifacts (one JSON), credits (1 free / 2 premium),
  language.
- **work_request** — the generation queue: user, artifact type, status, payload,
  attached input, error message, time.
- **promo_codes** — code, max uses, uses left.
- **credit_events** — log of payment / promo usage.
- **prompt_library** *(shared, structure only)* — artifact key, version, status,
  prompt text (not published).

See [`/schema`](schema) for the sanitized DDL and notes.

## Code (selected code-node logic)

- `main_pdf_normalizer.js` — parses the exported PDF into a unified Big Five JSON
  (5 domains × 6 facets, scores and levels).
- `main_html_normalizer.js` — parses the result page fetched by ID into the same
  JSON shape (used by Main and Pairing).
- `main_telegram_html_splitter.js` — splits a long HTML message into Telegram-sized
  chunks without breaking tags.
- `main_artifact_lookup_by_key.js` — returns a stored artifact by its callback key.
- `work_merge_artifacts_into_user.js` — merges finished artifacts into the user's
  artifacts JSON.

Screenshots: see [`assets/SCREENSHOTS.md`](assets/SCREENSHOTS.md) (placeholders).

## Results

- A commercial AI product designed and shipped to production solo, with real
  Telegram Stars payments.
- **~350 artifacts** generated; **~2–3 months** in production.
- **~50 users** — entirely by word of mouth, no marketing.
- New artifacts can be added without rewriting workflows; prompts and rules are
  edited live without stopping the bot.

## Possible next steps

- **Artifact storage.** Today all artifacts sit in one big JSON on the user row (a
  scaling compromise). Cleaner: store finished artifacts next to the requests and
  serve them by name and `Done` status.
- **Credits.** Designed as multi-level, in practice a binary flag (1/2) — either
  simplify to a boolean premium, or make the levels meaningful.
- **Pairing reset.** The hourly reset works but is not obvious to the user — make
  it explicit in the UI.
- **Text-only artifacts.** Visual artifacts (cards, images) would add value and
  shareability.
- **Quality metrics.** Add proxy metrics on top of the issue-tracker feedback
  (generation error rate, repeat requests, parse success rate).

## Repository structure

| Path | What |
|---|---|
| [`/workflows`](workflows) | sanitized, importable n8n workflow JSON (5 workflows) |
| [`/code`](code) | code-node logic (parsers, splitter, merge) |
| [`/schema`](schema) | sanitized PostgreSQL DDL + notes |
| [`/assets`](assets) | architecture diagram + screenshots |
| [`.env.example`](.env.example) | names of the secrets to configure |

## Note on secrets

Secrets live in n8n's encrypted credential store, separated from workflow logic.
Exported JSON references credentials by name only. One hard-coded Telegram bot
token (in two payment HTTP calls) was replaced with `TELEGRAM_BOT_TOKEN`, and the
Big Five domain was replaced with a placeholder.
