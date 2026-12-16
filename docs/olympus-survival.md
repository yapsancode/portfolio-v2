# Olympus · Endless survival

16 December 2026

Play at `/games/olympus` or open **Games → olympus.exe**. Press **Play** to fly immediately. The first flight includes tips you can dismiss. **How to play → Flight School** reopens the illustrated instructions. Choose a public pilot name through the Guest menu before a flight if you want a ranked score.

## The first minute

| Action | Keyboard | Touch in landscape |
| --- | --- | --- |
| Turn | Left and right arrows or A and D | Point the joystick |
| Move | Hold the up arrow or W | Push the joystick |
| Fire | Hold Space | Hold FIRE with a second finger |
| Choose an upgrade | Press 1, 2 or 3, or focus a card and press Enter | Tap the card |
| Pause | P or Escape | Pause |

Endless starts with three lives. Break rocks, desktop icons and windows to fill the anger meter. Keep a chain of hits going to raise your score multiplier. The first upgrade offer appears during play once you have scored and done enough damage. The clock and hazards freeze while you choose.

Shoot the awakened statue, watch the warning patterns and keep moving. Each defeated statue restores the desktop and offers three upgrades. Lives, upgrades and points carry forward until you run out of lives or end the flight yourself. The difficulty rises gradually and then stops rising. There is no final level or play timer. Each six-guardian cycle shuffles the powers. Later cycles mix their final attacks.

Use **Pause → End flight & save** to leave with your earnings. You can also finish at an upgrade choice. Closing or reloading the browser abandons a flight in progress. After a finish you can equip a newly earned ship, replay immediately or return to the main menu.

## Reasons to return

- **Endless** rolls a fresh seed each flight. Eleven upgrades include Eye lock, extra side shots, shields, a spare life and riskier one-guardian bonuses.
- **Daily Challenge** uses a shared seed and a rotating rule. It resets at 00:00 UTC, 08:00 in Kuala Lumpur. Repeat as often as you like. The first positive score of the day earns 50 bonus marble. Returning on three different days and scoring in Daily unlocks Daybreak.
- **Seasonal guardians** appear after the opening fight. The same statue takes on a different palette and rule each quarter. A win earns a matching ship and extra marble. All four seasons recur each year.
- **Collection** has 15 ship palettes, including Classic. The ship and exhaust colours are cosmetic. Every new flight starts with the same powers for its mode. Ten achievements, best chains, survival records and other statistics give each pilot personal targets.
- **Challenge a friend** shares a recorded score for a named pilot. Guests can copy a clearly marked unverified target. Daily challenges expire at reset. Old score cards remain viewable.

## Saved data and rollout

The browser keeps separate guest and named-pilot collections. Clearing local data removes those collections. When storage is blocked or unreadable, the game warns the player and retains changes in memory for the visit. A named pilot’s public identity uses the existing signed cookie. The database stores ranked results separately from local cosmetics.

The new economy uses smaller marble amounts. The initial balance copies one new marble per 100 unspent classic marble, rounded up. For example, 19,901 becomes 200. The old balance, refits and classic scores remain intact. Classic refits give no advantage in survival. The Classic tab keeps the old standings available.

The normal Vercel build applies [migration 007](../db/007-olympus-survival.sql) through the existing migration runner. A local Next build alone leaves the database unchanged. Check the [release and rollback steps](olympus-ranking.md#release) before publishing. Guest play works without a database.

## Verification

Run `npm run test:game`, `npm run test:leaderboard`, `node --test scripts/desktop-icons.test.mjs`, `npm run lint`, and a production build. The ranking tests use disposable PostgreSQL through PGlite. The [balance report](olympus-balance.md) documents the simulations, seeds and observed limits.

For browser checks, use a clean profile and a separate preview database for ranked tests.

1. Start from the Games folder. Check the first-flight tips, early upgrade, pause, resume countdown, and a statue defeat. Check that the next guardian restores the desktop and retains the build.
2. Lose the last life, replay with Enter, then retire from Pause. Confirm exactly two flights in Stats. Equip a new ship on the result screen and verify it after reloading.
3. Score in Daily twice. Confirm one bonus, separate Daily and Endless bests, and the same first offer under the same conditions. Test a guest target on another browser.
4. Reserve a test name. Interrupt the first save, retry, check for a single recorded result, then open the ranking and score card. Open its challenge as a guest. Check that local collections remain separate.
5. On a phone, start in portrait, rotate, use two fingers, and rotate back mid-flight. Test with reduced motion, sound disabled and storage blocked. Check that Pause and End flight remain reachable.

For evidence of actual replay and return, the [optional report](olympus-ranking.md#how-often-do-pilots-return) uses existing published results. It measures immediate replay and returns on days one and seven among named pilots. Guest behaviour still needs playtesting.
