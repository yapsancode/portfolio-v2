# Olympus survival rankings

The survival board ranks one flight per named pilot. The Classic tab keeps the campaign standings and historical cards accessible. Guests can play, earn local cosmetics and copy an unranked challenge link without a leaderboard connection.

## Where scores go

| Board | Eligible flights | Reset |
| --- | --- | --- |
| All-time | Personal best in Endless under the current rules | A scoring rules change starts a new board |
| Season | Endless flights launched in the current UTC calendar quarter | January, April, July and October at 00:00 UTC on the first day |
| This week | Endless flights finished this week | Monday at 00:00 UTC |
| Daily | Best flight launched for the current UTC daily challenge | Every day at 00:00 UTC |
| Classic | Original campaign totals under `olympus-5` | Historical scoring retained |

The highest score wins. Ties go to the pilot who defeated more statues, then survived longer, then finished earlier. A stable ID breaks an exact tie. Each board shows the top ten and the visitor’s own position if lower. The daily challenge and seasonal guardian lock at launch. Pausing across midnight keeps the same challenge. In Kuala Lumpur, 00:00 UTC is 08:00.

The server binds a private ticket to the player, environment, rules, mode and UTC challenge date at launch. Finishing publishes the reserved name and flight statistics. Repeating the same submission is safe. A changed score on the same ticket is rejected. A new flight can begin while the previous one is saving. Survival has no one-hour session expiry or 100,000-point ceiling. Only positive scores from flights lasting at least one second are submitted.

Player names use the existing signed cookie. Cosmetics, achievements and personal history stay on the device. Survival writes leave the classic campaign and bank intact. The server checks ownership, elapsed wall time, score increments, plausible fire rates and guardian counts. The browser still runs the simulation. These checks cannot establish the authenticity of every input. Stronger verification would require a reproducible input and world-state replay.

## Challenges and privacy

Named players create a public card by choosing **Challenge a friend**. Its link contains a public ID. A medal records the rank of that exact flight when the card was first shared, on the daily or all-time board. A later result cannot transfer its medal to an earlier or lower score. Hiding a result suppresses the row, public card and challenge. Archived cards and past daily cards remain viewable without offering a challenge against different rules.

Guest links contain only a mode, point target and optional UTC day. Anyone can edit this local target. Opening one never posts a result or awards progress. A copied guest message includes the flight statistics. The native share sheet opens only when the player asks.

## How often do pilots return?

[The optional retention report](../scripts/olympus-retention.sql) is a single read-only query for an owner with database access. Run it on demand in a read-only SQL session against the intended database. It uses existing visible production results from both Endless and Daily. It adds no tracking, writes or scheduled jobs. Check the version literal against `SURVIVAL_VERSION` after scoring changes.

A pilot enters a cohort on the UTC date of their first visible, completed flight under these rules. Each row covers 28 fully observed cohort dates, inclusive. The current UTC day is excluded. The report shows the number eligible, the number who returned and the percentage. An empty cohort has a blank percentage.

| Metric | What qualifies | Latest cohort |
| --- | --- | --- |
| `replay_15m` | Started another scored flight within 15 minutes of the first finish, including across midnight | Two UTC dates ago |
| `day_1` | Started another scored flight on the next UTC date | Two UTC dates ago |
| `day_7` | Started another scored flight exactly seven UTC dates later | Eight UTC dates ago |

A pilot counts once per metric even if they replay many times. A late-night replay can qualify for both the first two metrics. Only flights finished before today’s UTC midnight count. A long flight or a delayed submission can appear in a later report. Server timestamps approximate play times, so overlapping tabs or a finish request that arrives after the next launch can undercount immediate replays.

These rates describe named pilots with submitted scores. They omit guests, zero-score exits, abandoned attempts, failed submissions and hidden results. Clearing cookies or switching devices can split one person across player names. The day-seven cohort ends earlier, so compare each metric against its own earlier results and check the sample size before drawing conclusions.

## Verify locally

`npm run test:leaderboard` runs the SQL against disposable PostgreSQL in PGlite. It covers classic compatibility, retry behavior, two simultaneous submissions, long flights, ranking windows, challenge validation, moderation and rendering PNG cards. It uses no live Neon credentials. Run `npm run test:game`, `npm run lint` and `npm run build` to check gameplay, lint and the production bundle. A direct local build skips the database migration.

## Release

1. Use a separate, disposable Neon branch for preview. Check the linked Vercel project and each target’s `DATABASE_URL` before releasing. Keep `OLYMPUS_SECRET` server-only and stable for the existing environment. It must be at least 32 characters. Rotating it invalidates signed player cookies.
2. [Migration 007](../db/007-olympus-survival.sql) adds the survival table, ranking index and standings view. The existing [Vercel build command](../vercel.json) runs `npm run db:migrate && npm run build`. The migration runner records each applied file in `olympus_migrations` and runs its statements in one transaction. A manual migration is only needed when the deployment pipeline does not run this command. Run it once with the intended environment loaded and avoid concurrent migration jobs.
3. On preview, reserve a disposable pilot, finish a scored flight, replay immediately, then confirm one personal row on All-time, Season and This week. Try Daily and confirm separate standings. Open a shared link in a second browser and check the target, image and archive. With database settings absent, verify that Guest still works and the leaderboard explains it is offline.
4. Release the tested revision through the normal production workflow after preview checks pass. Confirm the Classic tab, a previous public link, guest play and survival standings. Production, preview and development are separated by player environment and score version.

## Rollback

Restore the previous application deployment through Vercel. Keep migration 007, its migration record and the original player secret in place. The previous application ignores the new objects and can read its own campaign data. New survival links and standings become available again when the survival build returns. Avoid deleting scores or rolling the entire database back for an application regression.
