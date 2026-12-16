-- A survival score is one complete flight. Keep classic results, links and wallets intact.
-- No client-supplied date, player name, or public session token is stored here.
CREATE TABLE IF NOT EXISTS olympus_survival (
  token_hash text PRIMARY KEY,
  id uuid NOT NULL UNIQUE,
  game_version text NOT NULL,
  player_id uuid NOT NULL REFERENCES olympus_players(id),
  player_epoch uuid NOT NULL,
  mode text NOT NULL CHECK (mode IN ('endless', 'daily')),
  challenge_day date,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  score bigint CHECK (score BETWEEN 1 AND 9007199254740991 AND score % 10 = 0),
  duration_ms bigint CHECK (duration_ms BETWEEN 1000 AND 9007199254740991),
  statues integer CHECK (statues >= 0),
  hidden boolean NOT NULL DEFAULT false,
  shared_at timestamptz,
  share_rank integer CHECK (share_rank BETWEEN 1 AND 3),
  CHECK ((mode = 'daily') = (challenge_day IS NOT NULL)),
  CHECK ((finished_at IS NULL AND score IS NULL AND duration_ms IS NULL AND statues IS NULL)
      OR (finished_at IS NOT NULL AND score IS NOT NULL AND duration_ms IS NOT NULL AND statues IS NOT NULL)),
  CHECK (shared_at IS NULL OR finished_at IS NOT NULL),
  CHECK (share_rank IS NULL OR shared_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS olympus_survival_ranking
  ON olympus_survival (game_version, mode, challenge_day, player_id, score DESC, statues DESC, duration_ms DESC, finished_at, id)
  WHERE finished_at IS NOT NULL AND hidden = false;

-- The same order decides medals and table positions. Daily modifiers never affect endless.
-- Weekly standings use the UTC finish date. Seasonal and daily rules lock at launch.
CREATE OR REPLACE VIEW olympus_survival_standings AS
WITH visible AS NOT MATERIALIZED (
  SELECT game_version, mode, challenge_day, player_id, id, score, statues, duration_ms, finished_at, started_at
  FROM olympus_survival WHERE finished_at IS NOT NULL AND hidden = false
), candidates AS (
  SELECT 'all' AS board, * FROM visible WHERE mode = 'endless'
  UNION ALL
  SELECT 'week', * FROM visible WHERE mode = 'endless'
    AND finished_at >= (date_trunc('week', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
  UNION ALL
  SELECT 'season', * FROM visible WHERE mode = 'endless'
    AND started_at >= (date_trunc('quarter', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
  UNION ALL
  SELECT 'daily', * FROM visible WHERE mode = 'daily'
), personal AS (
  SELECT DISTINCT ON (game_version, board, challenge_day, player_id) * FROM candidates
  ORDER BY game_version, board, challenge_day, player_id, score DESC, statues DESC, duration_ms DESC, finished_at, id
)
SELECT *, row_number() OVER (
  PARTITION BY game_version, board, challenge_day
  ORDER BY score DESC, statues DESC, duration_ms DESC, finished_at, id
)::integer AS rank
FROM personal;
