# Tinsel Rush: design

## Purpose

A holiday incremental game for the family to play on their phones. Short runs in the workshop earn currency, which is spent in a holiday tech tree, building to a final node that wins the game. It is an original game with its own name, tree and balance.

Phase 1 (this spec) delivers the full gameplay and tech tree using simple shapes, colours and text. Graphics are phase 2, after review.

## Constraints

- Static site on GitHub Pages, no backend. Progress saves to local storage.
- React, with the play field on a canvas.
- Phone first: portrait, touch input, one-handed. Also works with a mouse.
- A full playthrough takes 1 to 2 hours.
- Fun-grade quality: no code comments, a minimal README, commits straight to `main`.
- Build time target is about 4 hours, with work split across parallel agents.

## Stack

Vite, React, TypeScript, Zustand for app state, Vitest for logic tests, a GitHub Actions workflow that builds and publishes to Pages. Vite `base` is `./` so the site works under any repo path.

## Game loop

1. **Title** → start or continue.
2. **Shift** (one run) on the canvas.
3. **Summary** showing presents wrapped, Cheer and Candy Canes earned.
4. **Tree** to spend earnings, then start the next shift.
5. Buying the final node shows the **win screen** with total stats. Play can continue afterwards.

## The shift

- The field is a logical 360 × 560 area scaled to fit the screen.
- Presents appear at random spots, drift slowly and bounce off the edges. There is a cap on how many are on the field.
- Each present has `wrapNeeded` and `wrap`. It shows its remaining wrap as a fill level and a number.
- Tapping moves the square wrapping zone so it is centred on the tap, then applies one burst of wrap power to every present overlapping the zone. Nothing wraps between taps.
- Cocoa energy starts full, drains at a steady rate, and each tap costs a little more. The shift ends when it reaches zero.
- When `wrap >= wrapNeeded` the present pops, pays its Cheer, and may trigger upgrade effects.
- A rush builds during the shift: `rush = 1 + time / 15`. Energy drain is multiplied by it, and each new present's wrap needed and Cheer are multiplied by the rush at the moment it appears. Every shift therefore ends, and lasting longer pays more.
- The HUD shows the energy bar, the rush, Cheer earned this shift and presents wrapped.

Base values before upgrades, all tunable in data:

| Stat | Base |
|---|---|
| Wrap per tap | 1 |
| Zone side | 70 |
| Max energy | 100 |
| Drain | 5 per second |
| Tap cost | 1 |
| Spawn interval | 1.2 s |
| Field cap | 8 presents |

## Presents

| Kind | Wrap needed | Pays | Available |
|---|---|---|---|
| Small box | 3 | 1 Cheer | From the start |
| Medium box | 36 | 13 Cheer | Tree unlock |
| Large box | 240 | 100 Cheer | Tree unlock |
| Golden present | 500 | 500 Cheer | Tree unlock, rare |
| Cocoa present | 20 | Restores 15 energy | Tree unlock, rare |
| Awkward gift | 1500 | 680 Cheer | Tree unlock, rare |

Each kind has its own colour and size. Any present can drop a Candy Cane once the Candy Cane node is owned, with the chance set by its level.

## Currencies

- **Cheer**: from every wrapped present. Pays for most nodes.
- **Candy Canes**: rare drops. Pay for the Helpers branch and a few strong nodes.

## Tech tree

A map the player pans with a finger. Each node has a grid position, a prerequisite node, a maximum level, a cost that grows per level, and an effect. A node is visible once its prerequisite is owned. Selecting a node opens a panel with its name, effect, level and cost, and a Buy button.

The root node, Workshop Key, is owned from the start.

| Branch | Node | Levels | Effect |
|---|---|---|---|
| Wrapping | Sharper Scissors | 10 | +1 wrap per tap |
| Wrapping | Sticky Tape | 5 | +20% wrap per tap |
| Wrapping | Perfect Fold | 5 | +5% chance of a critical tap |
| Wrapping | Crisp Corners | 4 | Critical taps do +0.5× more (base 2×) |
| Wrapping | Double Tap | 4 | +8% chance a burst hits twice |
| Wrapping | Paper Spill | 3 | Presents just outside the zone get 20/35/50% of the burst |
| Zone | Wider Table | 6 | +12% zone size |
| Zone | Long Arms | 4 | +20% zone size (Candy Canes) |
| Zone | Echo Wrap | 3 | The previous zone spot bursts again at 30/50/70% power |
| Cocoa | Bigger Mug | 8 | +20 max energy |
| Cocoa | Marshmallows | 6 | −8% energy drain |
| Cocoa | Light Touch | 4 | −15% tap cost |
| Cocoa | Sugar Rush | 5 | Wrapping a present restores 0.5 energy per level |
| Cocoa | Second Wind | 2 | Once per shift, hitting zero refills 25/50% |
| Cocoa | Cocoa Presents | 1 | Unlocks cocoa presents |
| Workshop | Faster Conveyor | 8 | −10% spawn interval |
| Workshop | Bigger Floor | 5 | +3 field cap |
| Workshop | Gift Tags | 10 | +15% Cheer from presents |
| Workshop | Medium Boxes | 1 | Unlocks medium boxes |
| Workshop | Large Boxes | 1 | Unlocks large boxes |
| Workshop | Golden Presents | 3 | Unlocks golden presents, then raises their chance |
| Workshop | Awkward Gifts | 1 | Unlocks awkward gifts |
| Workshop | Candy Cane Stripes | 5 | +2% Candy Cane drop chance per level |
| Workshop | Bulk Order | 5 | +1% Cheer per present already wrapped this shift, up to +20% per level |
| Helpers | Helper Elf | 3 | Adds a helper that bursts a random present every 2 s |
| Helpers | Quick Hands | 5 | −12% helper interval |
| Helpers | Strong Helpers | 5 | Helpers wrap at +20% of your wrap power (base 50%) |
| Helpers | Ribbon Burst | 4 | A popped present wraps neighbours by 15/25/35/45% of its wrap needed |
| Helpers | Chain Ribbons | 3 | +25% Ribbon Burst radius |
| Helpers | Night Shift | 3 | Shifts start with 3/6/9 presents already on the field |
| Finale | Reindeer Ready | 1 | Expensive gate; needs one node from each other branch |
| Finale | Load the Sleigh | 1 | Wins the game |

Costs are set in data and tuned with the simulation so the finale lands at 1 to 2 hours.

## Architecture

```
src/
  game/
    types.ts          shared types: stats, present, shift state, upgrade node, save
    data/upgrades.ts  tree nodes, costs, positions
    data/presents.ts  present kinds
    stats.ts          owned levels → shift stats
    economy.ts        cost for next level, can buy, buy
    engine.ts         create shift, step(dt), tap(x, y), emits events
    rng.ts            seedable random
    save.ts           load, save, reset in local storage
  render/renderer.ts  draws shift state to a canvas
  state/store.ts      Zustand store: save data, current screen, actions
  ui/                 Title, ShiftScreen, Hud, Summary, TreeScreen, NodePanel, WinScreen, Settings
  App.tsx, main.tsx
scripts/simulate.ts   bot that plays shifts and buys nodes, reports time to win
.github/workflows/deploy.yml
```

Boundaries:

- `game/` has no React or DOM code except `save.ts`. The engine takes stats and a random source, so it runs in tests and in the simulation.
- `engine.ts` owns shift state. The shift screen runs the frame loop, calls `step`, passes taps in, and hands state to the renderer.
- `renderer.ts` only reads shift state. Phase 2 graphics replace this file without touching the engine.
- `stats.ts` is the only place upgrade effects turn into numbers.
- The store calls `economy.ts` for purchases and `save.ts` after every purchase and shift.

## Saving

One versioned JSON object in local storage: currencies, node levels, lifetime stats (shifts, presents wrapped, Cheer earned, play time), and whether the game is won. A bad or missing save starts a new game. Settings has a reset button with a confirm step.

## Score code and check page

- Buying Load the Sleigh freezes a win record in the save: shifts, presents wrapped and wrapping seconds at that moment. Playing on does not change it.
- The score is the wrapping time. Lower is better.
- The win screen shows the score, a 15-character code, the number to text, and a button that opens a pre-filled text message. The title screen's "Sleigh loaded" badge reopens the win screen.
- The code packs the win record with a keyed checksum. `src/game/winCode.ts` encodes, decodes and checks it.
- `check/` is a separate unlinked page. It takes a score and a code and reports legit, mismatch or invalid, shows the record inside the code, warns about implausibly fast runs, and remembers codes already checked on that device.
- The checksum key ships in the client, so this stops made-up scores but not someone who reads the source.

## Phase 2: look, sound and story

The game is now named Wrapping Rush and is hosted at santaisreallysorry.com.

- **Paths:** the build goes to `dist/2026/` with relative asset paths, plus a redirect at `dist/index.html`. `/`, `/2026` and `/2026/` all reach the game; the check page is `/2026/check/`. The dev server serves under `/2026/` too.
- **Opening card:** a letter from Santa, shown on first launch and reachable again from the title screen. The save remembers it was seen.
- **Presents:** each starts as an item emoji and is visibly wrapped in stages as its wrap rises: box, closed box, paper, pattern, vertical ribbon, horizontal ribbon, bow. The remaining wrap stays on it as a number.
- **Playfield:** everything is an emoji or a vector shape on the canvas. Presents wobble, pops throw confetti and sparkles, bright things glow, and the background is a festive workshop floor. Visual-only state lives in `src/render/`, not the engine.
- **Sound:** synthesised with Web Audio in `src/audio/sfx.ts`, with no audio files. Settings has a sound switch.
- **Theme:** a brighter palette across menus, HUD, tree and check page. The shift-over heading reads "You're too exhausted!".
- **Tree:** pinch, wheel and button zoom, with a one-time hint once the tree outgrows the screen.

## Testing

- Vitest for `stats`, `economy`, `engine` (taps, bursts, energy, pops, upgrade effects) and `save`.
- `scripts/simulate.ts` to check pacing.
- A manual pass at phone size through Chrome DevTools: play a shift, buy nodes, reload to confirm the save, and reach the win screen with a boosted save.

## Out of scope for phase 1

Art, animation polish, sound, offline progress, cloud saves and leaderboards.
