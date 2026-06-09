-- Big Five Oracle - sanitized PostgreSQL schema.
-- Table and column names are derived from the workflow nodes and the case notes;
-- types are representative. The point of the design is that the "moving parts"
-- live in DATA (prompts, access, generation state), not in workflow code.
--
-- NOTE: prompt_library ships as STRUCTURE ONLY. The prompt texts (rows) are the
-- product's content and are intentionally not published in this repository.

CREATE SCHEMA IF NOT EXISTS bigfiveoracle;

-- Users: identity, premium flag, menu state, the Big Five result and all
-- generated artifacts (kept as JSON), credits and language.
CREATE TABLE bigfiveoracle.bigfiveoracle_users (
    id                SERIAL        PRIMARY KEY,
    telegram_id       BIGINT        UNIQUE NOT NULL,
    telegram_username TEXT,
    user_internal_id  TEXT          UNIQUE,            -- internal id used for pairing
    is_premium        BOOLEAN       DEFAULT false,
    menu_state        TEXT,
    bigfive_result    JSONB,                           -- normalized Big Five (domains/facets/scores)
    oracle_artifacts  JSONB,                           -- all generated artifacts in one JSON
    credits           INTEGER       DEFAULT 1,         -- 1 = free, 2 = premium
    language          TEXT          DEFAULT 'ru',
    created_at        TIMESTAMPTZ   DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   DEFAULT NOW()
);

-- WorkRequest: the generation queue with a status model.
-- Status flow: Created -> Processing -> Done, or -> Error (with retry).
CREATE TABLE bigfiveoracle.bigfiveoracle_work_request (
    id                SERIAL        PRIMARY KEY,
    user_internal_id  TEXT,                            -- -> bigfiveoracle_users.user_internal_id
    work_type         TEXT,                            -- artifact key / name
    status            TEXT          DEFAULT 'Created', -- Created | Processing | Done | Error
    payload           JSONB,                           -- generated artifact / data
    attached_input    JSONB,                           -- what the user attached (e.g. a paired id)
    error_message     TEXT,
    created_at        TIMESTAMPTZ   DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   DEFAULT NOW()
);

-- PromoCodes: codes with a usage limit.
CREATE TABLE bigfiveoracle.bigfiveoracle_promo_codes (
    id        SERIAL  PRIMARY KEY,
    code      TEXT    UNIQUE NOT NULL,
    max_uses  INTEGER NOT NULL,
    uses_left INTEGER NOT NULL
);

-- CreditEvents: a log of how a user gained access (payment or which promo code).
CREATE TABLE bigfiveoracle.bigfiveoracle_credit_events (
    id               SERIAL      PRIMARY KEY,
    user_internal_id TEXT,
    event_type       TEXT,                             -- 'payment' | 'promo'
    promo_code       TEXT,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Prompt Library (shared across products, in the public schema).
-- STRUCTURE ONLY - the prompt_text rows are not published.
-- Agents read the active prompt by artifact_key at run time; editing a prompt
-- means deprecating the current version and inserting a new one (history kept).
CREATE TABLE public.prompt_library (
    id           SERIAL      PRIMARY KEY,
    artifact_key TEXT,                                 -- which artifact this prompt powers
    version      INTEGER,
    status       TEXT,                                 -- 'active' | 'deprecated'
    prompt_text  TEXT,                                 -- NOT included in this repository
    created_at   TIMESTAMPTZ DEFAULT NOW()
);
