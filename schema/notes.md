# Data model notes

PostgreSQL is the backbone of the bot. The design idea is to keep the "moving
parts" in **data**, not in workflow code, so the product stays manageable as the
number of artifacts grows.

## Tables

| Table | Role |
|---|---|
| `bigfiveoracle_users` | identity, premium flag, menu state, the Big Five result (JSON), all artifacts (one JSON), credits, language |
| `bigfiveoracle_work_request` | the generation queue with a status model |
| `bigfiveoracle_promo_codes` | promo codes with a usage limit |
| `bigfiveoracle_credit_events` | log of how access was gained (payment / promo) |
| `public.prompt_library` *(shared)* | agent prompts as data — **structure only**, rows not published |

## Generation queue — status model

After a result is parsed, the system creates one request per artifact:

```
Created  ──▶  Processing  ──▶  Done
                  │
                  └──▶  Error  ──▶ (retry) ──▶ Processing
```

- **Created** — a fresh request, waiting to be picked up.
- **Processing** — picked up by the Work workflow; generation is running.
- **Done** — artifact generated; delivery happens separately, by status.
- **Error** — generation failed; the request is retried.

Processing is triggered two ways: on a timer and on a direct sub-workflow call.

## Prompts as data (Prompt Library)

Agent prompts are stored in `public.prompt_library`, not inside AI nodes. To
change a prompt, the current version is marked `deprecated` and a new version is
inserted, keeping history. Agents read the active prompt by `artifact_key` at run
time (`systemMessage = {{ $json.prompt_text }}`). The prompt texts are the
product's content and are not part of this repository.

## Artifact storage (known trade-off)

Today all artifacts are stored in one JSON on the user row, to avoid one row per
artifact. A cleaner option is to store finished artifacts next to the requests
and serve them by name and `Done` status. See the README "Possible next steps".
