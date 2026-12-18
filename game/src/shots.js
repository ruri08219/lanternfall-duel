// The screenshot scenes behind ?shot=title|duel|victory|defeat. Each one plays the
// real duel forward with a simple autopilot (always answer with the card whose
// effective power beats the shade's strongest affordable reply for the least cost),
// so every frame is a moment a real game reaches, and the same seed always gives
// the same frame. The duel scene stops mid-reveal: both clash cards on the table,
// both open hands readable, both Light totals visible.

import { DIFFICULTIES } from './config.js';
import { PHASE_DONE, PHASE_REVEAL, effectivePower } from './world.js';
import { SCREEN_LOSS, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/**
 * The autopilot's pick, a decent keeper's read: score every affordable card
 * against every card the shade could answer with (wins pay, losses cost, suit
 * counters count), guard or mend when hurt, and keep the 10-power hammer for a
 * finishing blow. It plays the game the way the help screen teaches it.
 */
function autopilotPick(world) {
  const { state } = world;
  const mine = state.player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.cost <= state.player.energy);
  if (mine.length === 0) return -1;
  const foes = state.shade.hand.filter((c) => c.cost <= state.shade.energy);
  let best = mine[0];
  let bestScore = -Infinity;
  for (const { card, index } of mine) {
    let score = 0;
    for (const foe of foes) {
      const mineEff = effectivePower(card, foe);
      const foeEff = effectivePower(foe, card);
      if (mineEff > foeEff) score += 2 + Math.min(5, 1 + Math.ceil((mineEff - foeEff) / 2));
      else if (mineEff === foeEff) score += 0.3;
      else score -= 1 + Math.min(5, 1 + Math.ceil((foeEff - mineEff) / 2)) * 0.7;
    }
    if (card.kind === 'guard' && state.player.light <= 9) score += 5;
    if (card.kind === 'mend' && state.player.light <= 13) score += 4;
    if (card.kind === 'surge') score += 1;
    if (card.power >= 10 && state.shade.light > 7) score -= 3;
    if (card.power >= 10 && state.shade.light <= 7) score += 5;
    score -= card.cost * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = { card, index };
    }
  }
  return best.index;
}

/** Play clashes until `stop(state)` holds or the duel ends; returns clash events seen. */
function playUntil(world, stop, maxClashes = 60) {
  for (let clash = 0; clash < maxClashes; clash += 1) {
    if (stop(world.state)) return;
    const index = autopilotPick(world);
    if (index < 0) return;
    world.playCard(index);
    if (stop(world.state)) return;
    // Let the reveal finish (1.9 s of game time) before the next clash.
    for (let t = 0; t < 2.2; t += 1 / 60) world.step(1 / 60);
    if (world.state.phase === PHASE_DONE) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and the record to
 * show. Unknown names fall back to the title.
 */
export function stageShot(name, world) {
  const record = { wins: 3, losses: 1 };
  world.reset(DIFFICULTIES[1]);
  world.state.time = 4.2; // a fixed lantern sway for every frame

  if (name === 'duel') {
    // A tense mid-game: play until someone is hurt, then freeze on a reveal.
    playUntil(world, (state) => state.clash >= 5 && (state.player.light <= 15 || state.shade.light <= 13));
    if (world.state.phase !== PHASE_DONE && world.state.phase !== PHASE_REVEAL) {
      const index = autopilotPick(world);
      if (index >= 0) world.playCard(index);
    }
    world.state.revealTimer = 1.2; // cards slid in, banner up
    world.state.time = 4.2;
    return { screen: SCREEN_PLAY, record, selected: 0 };
  }

  if (name === 'victory' || name === 'defeat') {
    // Play a whole duel out. For defeat, the autopilot throws its weakest card
    // whenever the shade is healthy, which a real losing game looks like.
    if (name === 'victory') {
      playUntil(world, () => false);
    } else {
      for (let clash = 0; clash < 80 && world.state.phase !== PHASE_DONE; clash += 1) {
        const mine = world.state.player.hand.map((card, index) => ({ card, index })).filter(({ card }) => card.cost <= world.state.player.energy);
        if (mine.length === 0) break;
        mine.sort((a, b) => a.card.power - b.card.power);
        world.playCard(mine[0].index);
        for (let t = 0; t < 2.2; t += 1 / 60) world.step(1 / 60);
      }
    }
    world.state.time = 4.2;
    const won = world.state.winner === 'player';
    return { screen: won ? SCREEN_WIN : SCREEN_LOSS, record: won ? { wins: 4, losses: 1 } : { wins: 3, losses: 2 }, selected: 0 };
  }

  return { screen: SCREEN_TITLE, record, selected: 0, difficultyIndex: 1 };
}
