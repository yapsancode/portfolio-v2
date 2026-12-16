# Olympus survival balance

Local verification on 16 December 2026.

The first decision in a flight comes before the first guardian. A pilot who scores, then breaks three objects or fills 55% of the anger meter, gets a choice after at least eight seconds. A recent loss delays the choice until the ship has returned and the pilot has had time to steer. An idle ship never opens the picker.

The first offer always includes Eye lock. It helps a shot already aimed roughly at the statue curve toward the eye. The other two choices vary. The starter cannot increase shot count or fire rate. It preserves the damaged desktop, current hazards, position and score, then grants two seconds of protection. Later picks follow a statue defeat and restore the desktop. The simulation clock stops while a choice is open.

## How a flight changes

| Mechanic | Current tuning |
| --- | --- |
| Launch | Three lives in Endless, three seconds of protection, ship 36% down the playfield |
| Recovery | 1.4 seconds to respawn, then two seconds of protection. A shield absorbs a hit and gives 1.5 seconds of protection. |
| First guardian | 24 health. The desktop wakes it in roughly 8–35 seconds, followed by a three-second rise. |
| Later guardians | Pressure increases with statues defeated and time in flight. At its cap, guardians have 64 health, desktop rocks move 25% faster and selected guardian attacks move 15% faster. Warning times stay intact. |
| Variety | Each set of six guardians uses all six powers once. The last power of a set cannot start the next one. After six defeats, the five guardians with a Last Stand borrow a different final attack. The original guardian retains its three stages. |
| Close encounters | New split pieces are translucent, shootable and harmless for 350 ms. Short phones cap speed between 210 and 270 CSS pixels per second according to screen height. |
| Scoring | Five consecutive hits pay double points, twelve pay triple. The chain expires after 2.5 seconds without another hit. Losing a life breaks it. A shield block preserves it. |
| Rewards | A defeat pays 5,000 points and 50 marble. Gold rocks grant 20 extra marble. The score multiplier never multiplies marble. Marble Rush doubles the flight's marble awards. |

The first guardian is always ordinary. Each subsequent eligible encounter has a 20% chance of a seasonal visitor. Visitors never arrive back to back. A visitor is guaranteed five encounters after the previous one, or at the sixth encounter if none has appeared yet. All four visitors bring gold rocks and 100 bonus marble on defeat.

| UTC quarter | Visitor | Difference during desktop play |
| --- | --- | --- |
| Jan–Mar | Frost | Split pieces hang in place for 750 ms before moving. Their warning period starts when they move. |
| Apr–Jun | Nova | A large rock splits into three medium pieces. Medium rocks still split in two. |
| Jul–Sep | Prism | Rocks bounce off screen edges. The ship still wraps. |
| Oct–Dec | Eclipse | The passive anger clock runs twice as fast. This does not stack with Storm Warning. |

## Repeat the checks

From the project root in PowerShell, run the unit checks and then the deterministic flight trials.

```powershell
node --test scripts/olympus-survival.test.mjs
$env:GAMES = "20"
$env:TRIAL_SECONDS = "180"
node scripts/olympus-sim.mjs --survival --all-seasons
```

The short diagnostic uses `node scripts/olympus-sim.mjs --survival` with five seeds and a 90-second limit when the environment variables are unset. The isolated campaign-era power comparison remains available without the flag.

The pilot makes six decisions per second, holds fire, steers toward nearby rocks and targets and attempts to dodge. On a phone it uses a 16-direction joystick at 40% or full strength. It always takes Eye lock first and generally prefers protection or additional shots afterward. The trials sample the wallpaper alpha, approximate six desktop icons and omit other open windows. Every scored flight is checked against the [ranking bounds](olympus-ranking.md) at one-second intervals and at the end, including voluntary retirement points.

## Observations

The extended run covered 1,920 simulated flights across four seasons, eight rule sets, three viewport sizes and 20 seeds. Every sampled score satisfied the applicable bounds. The pilot defeated 1,993 seasonal guardians and triggered 2,339 borrowed finales. The longest sequence in 180 seconds was 11 defeats.

| Endless playfield | Flights | First pick | At least one defeat | At least two defeats |
| --- | ---: | ---: | ---: | ---: |
| 1366 × 732 keyboard | 80 | 80 | 56 | 48 |
| 844 × 390 phone | 80 | 80 | 80 | 72 |
| 568 × 320 phone | 80 | 80 | 80 | 49 |

The same seeds repeat in each season. The pilot has precise access to object positions and no human reaction delay beyond its fixed decision interval. These counts show reachable outcomes, including the early choice and repeated guardian fights. They cannot establish how often people will return.

A separate endurance check ran the first seed in each of the eight rule sets and three viewports during Eclipse. Twelve of the 24 flights were still active at the 3,700-second simulation limit, including the 844 × 390 Endless flight. One pilot defeated 234 guardians. All sampled scores passed the ranking checks. To repeat, set `GAMES` to 1 and `TRIAL_SECONDS` to 3700, then run `node scripts/olympus-sim.mjs --survival`. This limit applies only to the diagnostic.

The unit checks cover all 20 pairs of borrowed finales, including clearing previous hazards, a visible warning, a consistent voice and recovery after a hit. They also cover all four visitors, daily seed reproducibility across particle settings, a full build, blocked or repeated picks, combo expiry, mobile respawns and the single terminal loss.

## Canvas checks

Standalone Chrome previews at 1366 × 732 and 844 × 390 showed the collision grid over the visible statue at 24, 12 and 1 health. Using the rendered fade for the collision mask removed 12 nearly transparent cells along the bottom. The opening statue had 135 solid cells, 74 at half health and 8 around the eye at its last hit. The grid deliberately approximates the irregular outline. Thin edges can remain visible without stopping a shot.

The seasonal sky symbols now sit above the ship’s starting position. The gold bonus rock has a pale border and a glint, while hot marble has a red rim. New splinters go from translucent to opaque when they become dangerous. Reduced motion keeps the protected ship at a steady opacity and removes drift from reward labels. A new combo multiplier replaces the previous label during a rapid volley. Four simultaneous reward labels fit in a screen corner without overlapping. Their positions account for the joystick and fire button on touchscreens.

## Next human playtest

Ask first-time keyboard and phone players to try one flight without coaching. Watch whether they can steer, see where their shots land, recognize the first pick and understand how a shield differs from an extra life. Record which warning preceded each loss and whether the player immediately starts again. For people who agree to a follow-up, ask after one and seven days whether they returned and which goal brought them back.
