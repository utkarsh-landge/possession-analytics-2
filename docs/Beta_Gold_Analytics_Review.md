# Hypothesized Issues from Feedback (Gold)

Analytics rubric companion: actual Beta-window graphs (6 points) and four issues with the required six-point structure (24 points). Content coverage is checked; course staff award points.

## Cohort

November 10 00:00 PST to November 18 00:00 PST, end exclusive. 363 session summaries, 658 timing attempts and 664 typed ended possessions. Survey: 53 non-team responses; S1/S2/S3 n=50/50/51. Mixed builds and possible automation remain; no clean human-only or causal Gold improvement is claimed.

## Graphs

![B1 — Ended-possession duration by host and ending](beta-assets/B1-possession-duration.png)
B1 — Ended-possession duration by host and ending

![B2 — Forced flags / typed ended possessions](beta-assets/B2-forced-ejection.png)
B2 — Forced flags / typed ended possessions

![B3 — Actual timing outcomes, n=658](beta-assets/B3-attempt-outcomes.png)
B3 — Actual timing outcomes, n=658

![B4 — Positive completed times, n=200; 28 below 1 second](beta-assets/B4-completion-time.png)
B4 — Positive completed times, n=200; 28 below 1 second

![S1–S3 — Original Beta survey results; n=50/50/51](beta-assets/S1-S3-beta-survey.png)
S1–S3 — Original Beta survey results; n=50/50/51

## I1 — First possession is hard to learn

**Issue (0.5):** Players miss possession eligibility or the first ability while blocking cards hide the action.

**Significance (1):** Failure at the first encounter blocks access to every later puzzle.

![Before · Beta tutorial charge lesson](beta-assets/tutorial-before.jpg)
Before · Beta tutorial charge lesson

![After · Gold ready-to-possess prompt](beta-assets/tutorial-after.jpg)
After · Gold ready-to-possess prompt

Actual gameplay captures of different lesson states, not a matched timing experiment.

**Analytics + survey (2):** B3: Tutorial has 57 abandoned and 40 died outcomes in 155 attempts. S1: 20/50 clarity ratings are 1–3. These patterns support investigating onboarding; they do not prove its cause.

Graph references: B3, S1.

> I initially missed the “How to Play” option and clicked “Play,” which started the game without a tutorial.

Original Beta CSV row 46 · 2026/11/16 8:47:27 PM PST · Describe any unclear or frustrating parts of the game.

> The Guard tutorial card covers part of the play area, and the possession instruction appears both on the screen and in the objective

Original Beta CSV row 33 · 2026/11/16 2:04:26 AM PST · Describe any unclear or frustrating parts of the game.

**Two viable solutions (1):**

- **A. Contextual, non-blocking practice:** Keep three rooms; put valid-action hints near the relevant object. Small scope; mastery gates still need work.
- **B. Teach inside the first campaign route:** Avoid menu skipping with a protected first encounter; requires route restructuring.

**Implemented choice / reason (1.5):** A. Non-blocking tutorial guide and possession-selector-matched E / approach / ability prompts. Keeps enemies and targets visible while explaining the action at the moment it is useful.

Merged source verified reachable at integration `5285f07`: [8d8576c](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/8d8576c), [0a8cb91](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/0a8cb91).

**Remaining check:** Exit mastery does not require every tracked skill; no measured human learning gain is claimed.

**Chronology:** Some survey comments follow the first guide changes and corroborate further tuning.

## I2 — Body changes and expiry are easy to miss

**Issue (0.5):** Players lose track of the controlled body, remaining possession time or recovery state.

**Significance (1):** An unexpected eject interrupts planning and can make nearby attacks feel unfair.

![Before · overhead diamond, Hunted](beta-assets/body-before.png)
Before · overhead diamond, Hunted

![After · same room, body-centered identity](beta-assets/body-after.png)
After · same room, body-centered identity

Matched actual-scene stills show diamond removal. Use the linked native motion clip to inspect the blink.

**Analytics + survey (2):** B1 separates short manual uses from longer forced endings. B2 varies by scene. S2: 25/50 report an old-host attack after ejecting; the question combines manual and forced eject.

Graph references: B1, B2, S2.

> Getting kicked out and dying right away felt kind of unfair when I didn’t see the timer running out.

Original Beta CSV row 55 · 2026/11/17 4:45:05 PM PST · Describe any unclear or frustrating parts of the game.

> making the possession timer and remaining charges more noticeable during gameplay

Original Beta CSV row 42 · 2026/11/16 6:40:31 PM PST · What improvements would you like to see made for the game?

**Two viable solutions (1):**

- **A. Central status strip:** Distinct HP, timer and charge labels; adds HUD work and draws gaze away from the body.
- **B. Body-centered identity and warnings:** Collar, transfer pulse, fixed rim and progressive blink; needs motion visibility checks.

**Implemented choice / reason (1.5):** B. Removed the diamond; added a 0.55-second transfer pulse, fixed countdown rim and progressive warning from 65% time remaining. Keeps warning and identity information where the player already watches the host.

Merged source verified reachable at integration `5285f07`: [3157656](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/3157656), [104dabc](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/104dabc), [a90387d](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/a90387d), [0a8cb91](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/0a8cb91).

**Remaining check:** S2 does not isolate damage inside the two-second shield. A survival improvement is not established.

**Chronology:** November 17 feedback corroborates earlier warning work; it is not credited as causing the earlier commit.

![Native staged warning](beta-assets/blink-guard.gif)
Native QA capture; enemies held still. First warning was measured at 3.27 → 6.47 seconds remaining on the same 10-second timer. Not a human survival result.

## I3 — Puzzle actions and room changes are unclear

**Issue (0.5):** Players cannot reliably read wall range, the affected gate, or room boundaries.

**Significance (1):** A correct host choice can still feel like failure when the result is hard to see.

![Before · emblemmed sci-fi gate](beta-assets/door-before.png)
Before · emblemmed sci-fi gate

![After · handles and room labels](beta-assets/door-after.png)
After · handles and room labels

Matched actual-scene captures. Before already had sliding panels; images demonstrate presentation, not a new unlock mechanic.

**Analytics + survey (2):** B3: Warehouse has 87 abandoned attempts out of 135. B4 shows variable and contaminated clear times. Survey descriptions identify the readability problem that timing alone cannot diagnose.

Graph references: B3, B4.

> I couldn’t tell whether I was close enough or facing the right way.

Original Beta CSV row 21 · 2026/11/14 10:00:06 AM PST · Describe any unclear or frustrating parts of the game.

> The gray walls and floors blend together, so rooms are hard to tell apart.

Original Beta CSV row 50 · 2026/11/17 12:10:00 AM PST · Describe any unclear or frustrating parts of the game.

**Two viable solutions (1):**

- **A. Brief target-to-door reveal:** Highlight the gate or show a camera reveal after a hit; explicit causality, but interrupts control.
- **B. Persistent environment cues:** Clear gate handles, room boards, floor contrast and range cues; visible during ordinary traversal.

**Implemented choice / reason (1.5):** B. Wooden gate faces/handles and room boards, disjoint floors, body shadows and solid sight-blocking cover. Existing targets and unlock rules remain. Persistent cues improve readability during movement without taking control away from the player.

Merged source verified reachable at integration `5285f07`: [3157656](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/3157656), [104dabc](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/104dabc).

**Remaining check:** Still images cannot prove target-hit causality or reliable aiming. Do not count unverified aiming/hammer candidate work as completed.

**Chronology:** Later survey comments corroborate the earlier presentation work; source history establishes implementation.

## I4 — Borrowed powers need more meaningful uses

**Issue (0.5):** Repeated shoot / smash interactions and easy refill can weaken route decisions.

**Significance (1):** A larger map needs a new decision, not only more walking between familiar obstacles.

![Before · Beta Warehouse gameplay](beta-assets/warehouse-beta.png)
Before · Beta Warehouse gameplay

![After · Gold Engineer vault interface](beta-assets/vault-gold.jpg)
After · Gold Engineer vault interface

Different stages demonstrate added mechanic scope. Before: supplied Beta GDD PDF p18, image X68. After: staged native UI capture, not a completed human run.

**Analytics + survey (2):** S3: 18/51 did not notice the possession limit, while 29/51 planned or explored around pickups. B2 is below the initial 15% design hypothesis in four scene groups; that does not prove mastery.

Graph references: B2, S3.

> there wasn't really any kind of engaging challenge.

Original Beta CSV row 38 · 2026/11/16 5:23:04 PM PST · What improvements would you like to see made for the game?

> such as passcode on the wall.

Original Beta CSV row 31 · 2026/11/15 10:00:09 PM PST · What are some of the enjoyable aspect(s) of the game so far? (What would you like to see more of)

> The shards keep respawning, so the possession limit never creates any real challenge.

Original Beta CSV row 30 · 2026/11/15 6:09:51 PM PST · Describe any unclear or frustrating parts of the game.

**Two viable solutions (1):**

- **A. Richer branches with existing hosts:** Vary host order, optional barriers and pickup detours; reuses learned controls.
- **B. Engineer access / cipher / vault sequence:** Adds a distinct non-combat job and persistent mechanism decisions; increases teaching cost.

**Implemented choice / reason (1.5):** B. Gold Split Vault: Engineer-only access and vault operation, recovered cipher, persistent bolts and alternate Guard/Heavy service access. Introduces an interaction that cannot be replaced by shooting or smashing, while retaining older host roles.

Merged source verified reachable at integration `5285f07`: [6faf51d](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/6faf51d), [c822d20](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/c822d20), [5b01094](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/5b01094), [1838ce2](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/1838ce2).

**Remaining check:** Global charge scarcity and a compulsory protected Engineer lesson are not established as fixed.

**Chronology:** Engineer prototype began November 15. November 15–17 replies support later evaluation, not the origin of that prototype.

## Source audit

405 sessions / 675 timings in the window before exclusions. Exclude 35 named cleanup/init sessions and Gold prototype 7 sessions / 17 timings. Keep subsecond records and raw legacy scenes; exclude 33 untyped possessions from B1/B2. Zero exact duplicates or conflicting attempt IDs detected. Do not substitute the live/history default >=1-second cohort for this fixed baseline.

Beta Warehouse screenshot: supplied Beta GDD PDF page18, second image object68/X68, extracted unchanged. Body/door image pairs: original actual-scene reference captures from Docs/GoldPart1. Tutorial pair: actual gameplay, different lesson states. Gold vault panel: staged native UI capture. No gameplay screenshot is AI-generated.

Sources: data/beta-source.json, data/beta-survey.json, data/beta-review.json. CSV header counts as row1; known internal row2 is excluded.

## Preparation note

AI assisted source organization, dashboard/code/chart implementation, calculation checks and review drafting. Values and quotes were checked against original records; gameplay screenshots are original captures.
