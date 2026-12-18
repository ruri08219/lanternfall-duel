// Boot and the one loop: input is taken every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play, help,
// paused, victory and defeat. Sound is a few WebAudio tones, made on the spot —
// the game loads no asset and asks the network for nothing.
//
// ?seed=N fixes the shuffle. ?shot=title|duel|victory|defeat (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { DIFFICULTIES, RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_CLASH, EVENT_OVER, EVENT_PLAYER_HURT, EVENT_SHADE_HURT, PHASE_PICK, createWorld } from './world.js';
import { ACTION_CLICK, ACTION_CONFIRM, ACTION_HELP, ACTION_LEFT, ACTION_MUTE, ACTION_PAUSE, ACTION_PLAY_INDEX, ACTION_RESTART, ACTION_RIGHT, createInput } from './input.js';
import { SCREEN_HELP, SCREEN_LOSS, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer, endButtons, playerCardRect, titleButtons } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? '{}');
    return { wins: parsed.wins | 0, losses: parsed.losses | 0 };
  } catch {
    return { wins: 0, losses: 0 };
  }
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

// --- Sound: tiny synthesized tones, no files. ---
let audio = null;
let muted = false;
function tone(freq, seconds, type = 'sine', gain = 0.08, delay = 0) {
  if (muted) return;
  try {
    audio ??= new window.AudioContext();
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds);
  } catch {
    // No audio device: the duel is silent, never broken.
  }
}
const sfx = {
  select: () => tone(660, 0.06, 'triangle', 0.04),
  play: () => { tone(392, 0.1, 'triangle', 0.06); tone(587, 0.12, 'triangle', 0.05, 0.05); },
  clash: () => { tone(196, 0.16, 'square', 0.05); tone(98, 0.22, 'sawtooth', 0.04, 0.02); },
  hurt: () => tone(147, 0.25, 'sawtooth', 0.06),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.11)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, 'triangle', 0.06, i * 0.13)),
};

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = { selected: scene.selected ?? 0, hover: -1, record: scene.record, muted: false, difficultyIndex: scene.difficultyIndex ?? 1 };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let difficultyIndex = 1;
  let selected = 0;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();
  let counted = false;

  world.reset(DIFFICULTIES[difficultyIndex]);

  function announce(message) {
    status.textContent = message;
  }

  function startDuel() {
    world.reset(DIFFICULTIES[difficultyIndex]);
    selected = 0;
    counted = false;
    screen = SCREEN_PLAY;
    announce(`The duel begins. You have ${world.state.player.light} Light. Choose a card.`);
    sfx.play();
  }

  function endDuel() {
    if (!counted) {
      counted = true;
      if (world.state.winner === 'player') record.wins += 1;
      else record.losses += 1;
      saveRecord(record);
    }
    screen = world.state.winner === 'player' ? SCREEN_WIN : SCREEN_LOSS;
    if (screen === SCREEN_WIN) sfx.win();
    else sfx.lose();
    announce(screen === SCREEN_WIN ? 'Victory. The festival burns bright.' : 'Defeat. Your lantern goes dark.');
  }

  function tryPlay(index) {
    if (screen !== SCREEN_PLAY || world.state.phase !== PHASE_PICK) return;
    const events = world.playCard(index);
    if (events === 0) return;
    sfx.play();
    if (events & EVENT_CLASH) sfx.clash();
    if (events & EVENT_PLAYER_HURT) sfx.hurt();
    if (events & EVENT_SHADE_HURT) tone(880, 0.14, 'triangle', 0.05, 0.08);
    const t = world.state.table;
    announce(`Clash ${world.state.clash}: your ${t.playerCard.name} ${t.playerEff} against ${t.shadeCard.name} ${t.shadeEff}. Your Light ${world.state.player.light}, shade Light ${world.state.shade.light}.`);
    selected = 0;
  }

  function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function handleClick(x, y) {
    if (screen === SCREEN_TITLE) {
      const buttons = titleButtons();
      buttons.difficulties.forEach((rect, i) => {
        if (inside(rect, x, y)) {
          difficultyIndex = i;
          sfx.select();
        }
      });
      if (inside(buttons.start, x, y)) startDuel();
    } else if (screen === SCREEN_PLAY) {
      world.state.player.hand.forEach((_, i) => {
        if (inside(playerCardRect(i, world.state.player.hand.length), x, y)) {
          selected = i;
          tryPlay(i);
        }
      });
    } else if (screen === SCREEN_WIN || screen === SCREEN_LOSS) {
      const buttons = endButtons();
      if (inside(buttons.again, x, y)) startDuel();
      else if (inside(buttons.title, x, y)) screen = SCREEN_TITLE;
    } else if (screen === SCREEN_HELP) {
      screen = SCREEN_PLAY;
    }
  }

  function handleActions() {
    for (const action of input.takeActions()) {
      if (action.type === ACTION_MUTE) {
        muted = !muted;
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (action.type === ACTION_CLICK) {
        handleClick(action.x, action.y);
      } else if (screen === SCREEN_TITLE) {
        if (action.type === ACTION_LEFT) difficultyIndex = (difficultyIndex + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
        else if (action.type === ACTION_RIGHT) difficultyIndex = (difficultyIndex + 1) % DIFFICULTIES.length;
        else if (action.type === ACTION_CONFIRM) startDuel();
        else if (action.type === ACTION_HELP) screen = SCREEN_HELP;
      } else if (screen === SCREEN_PLAY) {
        const count = world.state.player.hand.length;
        if (action.type === ACTION_LEFT) { selected = (selected + count - 1) % count; sfx.select(); }
        else if (action.type === ACTION_RIGHT) { selected = (selected + 1) % count; sfx.select(); }
        else if (action.type === ACTION_CONFIRM) tryPlay(selected);
        else if (action.type === ACTION_PLAY_INDEX) { selected = Math.min(action.index, count - 1); tryPlay(action.index); }
        else if (action.type === ACTION_PAUSE) screen = SCREEN_PAUSED;
        else if (action.type === ACTION_HELP) screen = SCREEN_HELP;
        else if (action.type === ACTION_RESTART) startDuel();
      } else if (screen === SCREEN_PAUSED) {
        if (action.type === ACTION_PAUSE || action.type === ACTION_CONFIRM) screen = SCREEN_PLAY;
        else if (action.type === ACTION_RESTART) startDuel();
      } else if (screen === SCREEN_HELP) {
        if (action.type === ACTION_HELP || action.type === ACTION_PAUSE || action.type === ACTION_CONFIRM) screen = SCREEN_PLAY;
      } else if (screen === SCREEN_WIN || screen === SCREEN_LOSS) {
        if (action.type === ACTION_CONFIRM || action.type === ACTION_RESTART) startDuel();
        else if (action.type === ACTION_PAUSE) screen = SCREEN_TITLE;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      const events = world.step(STEP);
      if (events & EVENT_OVER && screen === SCREEN_PLAY) endDuel();
      accumulator -= STEP;
    }
    const point = input.pointer();
    let hover = -1;
    if (screen === SCREEN_PLAY) {
      world.state.player.hand.forEach((_, i) => {
        if (inside(playerCardRect(i, world.state.player.hand.length), point.x, point.y)) hover = i;
      });
    }
    renderer.draw(world.state, screen, { selected, hover, record, muted, difficultyIndex });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  announce('Lanternfall Duel. Press Enter or click Light the Lanterns to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
