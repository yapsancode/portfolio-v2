-- Run on demand with read-only access. Update the version literal when ranking rules change.
-- A pilot enters once, at their first visible finish. Ignore the partial current UTC day.
WITH clock AS (
  SELECT (now() AT TIME ZONE 'UTC')::date AS today
), completed AS (
  SELECT s.player_id, s.id, s.started_at, s.finished_at,
         (s.started_at AT TIME ZONE 'UTC')::date AS launch_day
  FROM olympus_survival s JOIN olympus_players p ON p.id = s.player_id
  CROSS JOIN clock
  WHERE s.game_version = 'olympus-survival-1:production' AND p.environment = 'production'
    AND s.hidden = false AND s.finished_at < (today::timestamp AT TIME ZONE 'UTC')
), firsts AS (
  SELECT DISTINCT ON (player_id) player_id, id, finished_at,
         (finished_at AT TIME ZONE 'UTC')::date AS cohort_day
  FROM completed ORDER BY player_id, finished_at, id
), pilots AS (
  SELECT f.player_id, f.cohort_day,
         bool_or(r.started_at <= f.finished_at + interval '15 minutes') AS replay,
         bool_or(r.launch_day = f.cohort_day + 1) AS day_one,
         bool_or(r.launch_day = f.cohort_day + 7) AS day_seven
  FROM firsts f LEFT JOIN completed r
    ON r.player_id = f.player_id AND r.id <> f.id AND r.started_at >= f.finished_at
  GROUP BY f.player_id, f.cohort_day
), metrics(metric, wait_days) AS (
  -- A late-night replay can cross midnight. Allow the entire next day to close.
  VALUES ('replay_15m', 1), ('day_1', 1), ('day_7', 7)
), counts AS (
  SELECT metric, today - wait_days - 28 AS cohort_start, today - wait_days - 1 AS cohort_end,
         count(player_id) AS eligible,
         count(*) FILTER (WHERE CASE metric WHEN 'replay_15m' THEN replay
                                           WHEN 'day_1' THEN day_one ELSE day_seven END) AS returned
  FROM metrics CROSS JOIN clock LEFT JOIN pilots
    ON cohort_day >= today - wait_days - 28 AND cohort_day < today - wait_days
  GROUP BY metric, today, wait_days
)
SELECT metric, cohort_start, cohort_end, eligible, returned,
       round(100.0 * returned / nullif(eligible, 0), 1) AS rate_pct
FROM counts ORDER BY cohort_end DESC, metric DESC;
