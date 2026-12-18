# lanternfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ruri08219/lanternfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ruri08219/lanternfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Lanternfall Duel** — an open-hand card duel against the Shade Keeper, built for the make.fun bounty "Make the best card game". Both hands lie face-up on the table: read the shade's cards, counter its suits, spend energy wisely, and snuff its lantern before it snuffs yours.

## The duel

- Each keeper guards a lantern of **20 Light**. First lantern to reach 0 goes dark.
- Every clash, both keepers secretly commit one card; the higher **effective power** wins and the loser loses 1–5 Light by the margin. A tie sparks both for 1.
- **Suits counter each other:** Ember ▲ burns Grove ◆, Grove ◆ drinks Tide ●, Tide ● douses Ember ▲ (+3 effective power), and Star ★ outshines any suit (+2).
- Cards cost **energy** (3 per clash, +1 for winning the last one), so the 10-power hammer is a gamble, not a habit.
- **Guard** halves a loss and banks energy, **Mend** restores 3 Light, **Surge** draws an extra card.
- The Shade Keeper reads your habits and saves its hammer for a finishing blow — three difficulties (Story, Duel, Brave) set how often it plays carelessly.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no assets — every card, lantern and tone is drawn or synthesized by the game's own code.

**Controls:** click a card, or ← → to select and Enter to play; number keys 1–5 play at once; H help, P pause, R restart, M sound.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

## Source map

- `game/src/config.js` — suits, card names, tuning, colours
- `game/src/world.js` — decks, clash rules, and the Shade Keeper's brain
- `game/src/render.js` — the festival, the table, both hands, every screen
- `game/src/input.js` — keyboard and pointer, queued once per press
- `game/src/shots.js` — the four screenshot scenes, played forward by an autopilot
- `game/src/main.js` — the loop, screens, and synthesized sound

---

<sub>Entered on [make.fun](https://make.fun/?ref=e2sxs7f4&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
