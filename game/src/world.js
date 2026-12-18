// The duel itself: decks, hands, clashes and the Shade Keeper's brain.
// Both keepers lay their hands open on the table — you can see every card the shade
// could play, and it can see yours. Each clash both pick one card at the same moment;
// the higher effective power (printed power plus a suit bonus) wins, and the loser
// loses Light. First lantern to go dark loses the duel.
//
// Events returned by step()/playCard() are bit flags the loop turns into sound and
// screen changes; the renderer only reads state.

import { BASE_ENERGY, HAND_SIZE, MAX_DAMAGE, NAMES, STAR_BONUS, START_LIGHT, SUITS, SUIT_BONUS } from './config.js';

export const EVENT_CLASH = 1;
export const EVENT_PLAYER_HURT = 2;
export const EVENT_SHADE_HURT = 4;
export const EVENT_OVER = 8;

export const PHASE_PICK = 'pick';       // waiting for the player to choose a card
export const PHASE_REVEAL = 'reveal';   // both cards on the table, clash resolving
export const PHASE_DONE = 'done';       // a lantern is dark

const REVEAL_SECONDS = 1.9;

const suitById = new Map(SUITS.map((suit) => [suit.id, suit]));
export function suitOf(card) {
  return suitById.get(card.suit);
}

/** Effective power of `card` against `foeCard`: printed power plus the suit bonus. */
export function effectivePower(card, foeCard) {
  let power = card.power;
  if (card.suit === 'star' && foeCard.suit !== 'star') power += STAR_BONUS;
  else if (suitOf(card).beats === foeCard.suit) power += SUIT_BONUS;
  return power;
}

/** Damage the loser of a clash takes: grows with the winning margin, capped. */
export function clashDamage(winnerCard, loserCard) {
  const margin = effectivePower(winnerCard, loserCard) - effectivePower(loserCard, winnerCard);
  return Math.min(MAX_DAMAGE, 1 + Math.ceil(Math.max(0, margin) / 2));
}

function buildDeck() {
  const deck = [];
  let id = 0;
  for (const suit of SUITS) {
    const powers = suit.id === 'star' ? [2, 3, 4, 5, 6] : [3, 5, 6, 8, 10];
    powers.forEach((power, index) => {
      deck.push({ id: id++, suit: suit.id, power, cost: Math.max(0, Math.floor((power - 2) / 3)), kind: 'strike', name: NAMES[suit.id][index] });
    });
    deck.push({ id: id++, suit: suit.id, power: 4, cost: 1, kind: 'guard', name: `${suit.name} Ward` });
    deck.push({ id: id++, suit: suit.id, power: 2, cost: 1, kind: 'mend', name: `${suit.name} Bloom` });
    deck.push({ id: id++, suit: suit.id, power: 3, cost: 0, kind: 'surge', name: `${suit.name} Current` });
  }
  return deck;
}

function shuffle(deck, random) {
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createWorld(random) {
  const state = {
    player: { light: START_LIGHT, hand: [], deck: [], discard: [], energy: BASE_ENERGY, clashesWon: 0, bonusEnergy: 0 },
    shade: { light: START_LIGHT, hand: [], deck: [], discard: [], energy: BASE_ENERGY, clashesWon: 0, bonusEnergy: 0 },
    clash: 1,
    phase: PHASE_PICK,
    revealTimer: 0,
    table: null,          // { playerCard, shadeCard, playerEff, shadeEff, outcome, damage, notes[] }
    log: [],              // recent clash stories, newest first
    winner: null,         // 'player' | 'shade'
    playerSuitHistory: [], // suits the player has played, for the shade's read
    time: 0,
  };

  function draw(side, count) {
    for (let n = 0; n < count; n += 1) {
      if (side.deck.length === 0) {
        side.deck = shuffle(side.discard.splice(0), random);
        if (side.deck.length === 0) return;
      }
      if (side.hand.length < 7) side.hand.push(side.deck.pop());
    }
  }

  function reset(difficulty) {
    state.difficulty = difficulty;
    for (const side of [state.player, state.shade]) {
      side.light = START_LIGHT;
      side.hand = [];
      side.discard = [];
      side.deck = shuffle(buildDeck(), random);
      side.clashesWon = 0;
      side.bonusEnergy = 0;
      draw(side, HAND_SIZE);
    }
    state.clash = 1;
    state.phase = PHASE_PICK;
    state.table = null;
    state.log = [];
    state.winner = null;
    state.playerSuitHistory = [];
    refreshEnergy();
  }

  function refreshEnergy() {
    for (const side of [state.player, state.shade]) {
      side.energy = BASE_ENERGY + side.bonusEnergy;
      side.bonusEnergy = 0;
    }
  }

  function affordable(side) {
    return side.hand.filter((card) => card.cost <= side.energy);
  }

  /**
   * The Shade Keeper's read: score every affordable card against what it expects the
   * player to play (the suits in the player's open hand, weighted by habit), keep the
   * big strikes for a finishing blow, guard when its light runs low — then, with the
   * difficulty's blunder chance, play carelessly instead.
   */
  function shadePick() {
    const options = affordable(state.shade);
    if (options.length === 0) return null;
    const playerOptions = affordable(state.player);
    const expected = playerOptions.length > 0 ? playerOptions : state.player.hand;
    const habit = {};
    for (const suit of state.playerSuitHistory) habit[suit] = (habit[suit] ?? 0) + 0.6;

    let best = null;
    let bestScore = -Infinity;
    for (const card of options) {
      let score = 0;
      for (const foe of expected) {
        const mine = effectivePower(card, foe);
        const theirs = effectivePower(foe, card);
        const weight = 1 + (habit[foe.suit] ?? 0);
        if (mine > theirs) score += weight * (2 + clashDamage(card, foe));
        else if (mine === theirs) score += weight * 0.4;
        else score -= weight * (1 + clashDamage(foe, card) * 0.7);
      }
      if (card.kind === 'guard' && state.shade.light <= 8) score += 6;
      if (card.kind === 'mend' && state.shade.light <= 12) score += 5;
      if (card.kind === 'surge') score += 1.5;
      if (card.power >= 9 && state.player.light > 7 && state.shade.light > 6) score -= 4; // save the hammer
      if (card.power >= 9 && state.player.light <= 7) score += 6;                          // finish it
      score -= card.cost * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = card;
      }
    }
    if (random() < state.difficulty.blunder) {
      return options[Math.floor(random() * options.length)];
    }
    return best;
  }

  /** The player commits hand[index]; the shade answers at the same moment. */
  function playCard(index) {
    if (state.phase !== PHASE_PICK) return 0;
    const playerCard = state.player.hand[index];
    if (!playerCard || playerCard.cost > state.player.energy) return 0;
    const shadeCard = shadePick();
    if (!shadeCard) return 0;

    state.player.hand.splice(index, 1);
    state.shade.hand.splice(state.shade.hand.indexOf(shadeCard), 1);
    state.player.energy -= playerCard.cost;
    state.shade.energy -= shadeCard.cost;
    state.playerSuitHistory.push(playerCard.suit);

    const playerEff = effectivePower(playerCard, shadeCard);
    const shadeEff = effectivePower(shadeCard, playerCard);
    const notes = [];
    let outcome = 'tie';
    let damage = 1;
    let events = EVENT_CLASH;

    if (playerEff > shadeEff) {
      outcome = 'player';
      damage = clashDamage(playerCard, shadeCard);
      if (shadeCard.kind === 'guard') {
        damage = Math.floor(damage / 2);
        state.shade.bonusEnergy = 1;
        notes.push('The shade\'s ward halves the blow.');
      }
      state.shade.light = Math.max(0, state.shade.light - damage);
      state.player.clashesWon += 1;
      state.player.bonusEnergy = 1;
      events |= EVENT_SHADE_HURT;
    } else if (shadeEff > playerEff) {
      outcome = 'shade';
      damage = clashDamage(shadeCard, playerCard);
      if (playerCard.kind === 'guard') {
        damage = Math.floor(damage / 2);
        state.player.bonusEnergy = 1;
        notes.push('Your ward halves the blow.');
      }
      state.player.light = Math.max(0, state.player.light - damage);
      state.shade.clashesWon += 1;
      state.shade.bonusEnergy = 1;
      events |= EVENT_PLAYER_HURT;
    } else {
      state.player.light = Math.max(0, state.player.light - 1);
      state.shade.light = Math.max(0, state.shade.light - 1);
      notes.push('Sparks fly both ways — each lantern loses 1 Light.');
      events |= EVENT_PLAYER_HURT | EVENT_SHADE_HURT;
    }

    for (const [side, card, who] of [[state.player, playerCard, 'You'], [state.shade, shadeCard, 'The shade']]) {
      if (card.kind === 'mend' && side.light > 0) {
        side.light = Math.min(START_LIGHT, side.light + 3);
        notes.push(`${who} mend${who === 'You' ? '' : 's'} 3 Light.`);
      }
      if (card.kind === 'surge') notes.push(`${who} draw${who === 'You' ? '' : 's'} an extra card.`);
    }

    state.table = { playerCard, shadeCard, playerEff, shadeEff, outcome, damage, notes };
    state.phase = PHASE_REVEAL;
    state.revealTimer = REVEAL_SECONDS;
    return events;
  }

  function finishClash() {
    const { playerCard, shadeCard, outcome } = state.table;
    state.player.discard.push(playerCard);
    state.shade.discard.push(shadeCard);
    draw(state.player, 1 + (playerCard.kind === 'surge' ? 1 : 0));
    draw(state.shade, 1 + (shadeCard.kind === 'surge' ? 1 : 0));
    const story = outcome === 'player'
      ? `Clash ${state.clash}: your ${playerCard.name} outshone ${shadeCard.name}.`
      : outcome === 'shade'
        ? `Clash ${state.clash}: ${shadeCard.name} dimmed your ${playerCard.name}.`
        : `Clash ${state.clash}: ${playerCard.name} met ${shadeCard.name} in a shower of sparks.`;
    state.log.unshift(story);
    state.log = state.log.slice(0, 4);
    state.table = null;

    if (state.player.light <= 0 || state.shade.light <= 0) {
      state.winner = state.shade.light <= 0 && state.player.light > 0 ? 'player'
        : state.player.light <= 0 && state.shade.light > 0 ? 'shade'
          : state.player.clashesWon >= state.shade.clashesWon ? 'player' : 'shade';
      state.phase = PHASE_DONE;
      return EVENT_OVER;
    }
    state.clash += 1;
    refreshEnergy();
    state.phase = PHASE_PICK;
    return 0;
  }

  /** Advance timers; returns events (EVENT_OVER when the reveal ends the duel). */
  function step(dt) {
    state.time += dt;
    if (state.phase === PHASE_REVEAL) {
      state.revealTimer -= dt;
      if (state.revealTimer <= 0) return finishClash();
    }
    return 0;
  }

  return { state, reset, playCard, step, affordable };
}
