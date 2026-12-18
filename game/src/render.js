// All painting: the night festival, the table, both open hands, the clash at its
// centre, and the title, help, pause, victory and defeat screens. Cards are drawn
// big and plain — power first, suit second, cost third — because the duel is read
// at a glance. The renderer only reads state; layout helpers are shared with the
// mouse hit-testing in main.js so a click always lands on the card you see.

import { DIFFICULTIES, DISPLAY_FONT, FIELD, FONT, KINDS, PALETTE, START_LIGHT, SUITS } from './config.js';
import { PHASE_PICK, PHASE_REVEAL, effectivePower, suitOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HELP = 'help';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSS = 'loss';

const PLAYER_CARD = { w: 148, h: 206, gap: 14, bottom: 694 };
const SHADE_CARD = { w: 96, h: 134, gap: 10, y: 60 };
const CLASH_CARD = { w: 146, h: 204, y: 224 };

/** Player cards shrink to fit when Surge swells the hand past five. */
export function playerCardRect(index, count) {
  const gap = count > 5 ? 10 : PLAYER_CARD.gap;
  const w = count > 5 ? Math.floor((796 - (count - 1) * gap) / count) : PLAYER_CARD.w;
  const h = Math.round((w * PLAYER_CARD.h) / PLAYER_CARD.w);
  const total = count * w + (count - 1) * gap;
  return { x: (FIELD.width - total) / 2 + index * (w + gap), y: PLAYER_CARD.bottom - h, w, h };
}

export function titleButtons() {
  return {
    start: { x: 490, y: 560, w: 300, h: 58 },
    difficulties: DIFFICULTIES.map((_, i) => ({ x: 340 + i * 208, y: 468, w: 196, h: 64 })),
  };
}

export function endButtons() {
  return {
    again: { x: 420, y: 560, w: 200, h: 54 },
    title: { x: 660, y: 560, w: 200, h: 54 },
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, font, colour, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', fit);
  fit();

  function drawBackdrop(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.nightDeep);
    grad.addColorStop(0.55, PALETTE.night);
    grad.addColorStop(1, '#141033');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 70; i += 1) {
      const x = (i * 173) % FIELD.width;
      const y = (i * 97) % 240;
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 1.3 + i);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Festival lanterns strung across the top
    for (let i = 0; i < 9; i += 1) {
      const x = 90 + i * 140;
      const sway = Math.sin(time * 0.9 + i * 1.7) * 4;
      const y = 26 + Math.sin(i * 2.1) * 6;
      const glow = ctx.createRadialGradient(x + sway, y + 16, 2, x + sway, y + 16, 46);
      glow.addColorStop(0, 'rgba(255,190,80,0.55)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x + sway - 46, y - 30, 92, 92);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + sway, y);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#e4572e' : '#f2a541';
      roundRect(ctx, x + sway - 11, y, 22, 30, 9);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      roundRect(ctx, x + sway - 6, y + 6, 12, 18, 6);
      ctx.fill();
    }
    // The table
    ctx.fillStyle = PALETTE.tableEdge;
    roundRect(ctx, 226, 196, 828, 492, 26);
    ctx.fill();
    const felt = ctx.createLinearGradient(0, 200, 0, 690);
    felt.addColorStop(0, PALETTE.felt);
    felt.addColorStop(1, PALETTE.feltDeep);
    ctx.fillStyle = felt;
    roundRect(ctx, 238, 208, 804, 468, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, 252, 222, 776, 440, 16);
    ctx.stroke();
  }

  function drawCard(card, x, y, w, h, options = {}) {
    const suit = suitOf(card);
    const lift = options.lift ?? 0;
    y -= lift;
    ctx.save();
    if (options.dim) ctx.globalAlpha = 0.55;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, x + 3, y + 6, w, h, 12);
    ctx.fill();
    // face
    ctx.fillStyle = PALETTE.cardFace;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = options.selected ? PALETTE.gold : suit.deep;
    ctx.lineWidth = options.selected ? 4 : 2;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();
    // suit band
    ctx.fillStyle = suit.colour;
    ctx.beginPath();
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + w - 12, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + 12);
    ctx.lineTo(x + w, y + h * 0.24);
    ctx.lineTo(x, y + h * 0.24);
    ctx.lineTo(x, y + 12);
    ctx.quadraticCurveTo(x, y, x + 12, y);
    ctx.fill();
    const small = w < 120;
    text(ctx, suit.glyph, x + w * 0.16, y + h * 0.12, `${small ? 20 : 28}px ${FONT}`, '#ffffff');
    text(ctx, suit.name.toUpperCase(), x + w * 0.47, y + h * 0.12, `bold ${small ? 11 : 15}px ${FONT}`, '#ffffff');
    // cost pips
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < card.cost ? '#2a1c10' : 'rgba(42,28,16,0.25)';
      ctx.beginPath();
      ctx.arc(x + w - 14 - i * 13, y + h * 0.12, small ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // power
    text(ctx, String(card.power), x + w / 2, y + h * 0.47, `bold ${small ? 44 : 64}px ${DISPLAY_FONT}`, suit.deep);
    text(ctx, 'POWER', x + w / 2, y + h * 0.62, `bold ${small ? 8 : 10}px ${FONT}`, '#8a6d3b');
    // name + kind
    text(ctx, card.name, x + w / 2, y + h * 0.74, `bold ${small ? 10 : 13}px ${FONT}`, PALETTE.cardInk);
    ctx.fillStyle = suit.deep;
    roundRect(ctx, x + w / 2 - (small ? 28 : 38), y + h * 0.8, small ? 56 : 76, small ? 16 : 20, 8);
    ctx.fill();
    text(ctx, KINDS[card.kind].label.toUpperCase(), x + w / 2, y + h * 0.8 + (small ? 8 : 10), `bold ${small ? 9 : 11}px ${FONT}`, '#ffffff');
    if (!small) {
      const beats = suit.beats ? SUITS.find((s) => s.id === suit.beats).name : 'any suit';
      text(ctx, `beats ${beats}  ·  cost ${card.cost}`, x + w / 2, y + h * 0.93, `11px ${FONT}`, '#6b543a');
    }
    // effective-power badge during a reveal
    if (options.effective !== undefined) {
      ctx.fillStyle = options.won ? PALETTE.gold : '#3a3f5e';
      ctx.beginPath();
      ctx.arc(x + w - 8, y + 8, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, String(options.effective), x + w - 8, y + 8, `bold 22px ${FONT}`, options.won ? '#3a2a00' : '#ffffff');
    }
    ctx.restore();
  }

  function drawKeeperPanel(x, y, w, title, side, colour, alignRight = false) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, 118, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 118, 14);
    ctx.stroke();
    const tx = alignRight ? x + w - 16 : x + 16;
    const align = alignRight ? 'right' : 'left';
    text(ctx, title, tx, y + 22, `bold 16px ${FONT}`, colour, align);
    // Light bar
    const barX = x + 16;
    const barW = w - 32;
    ctx.fillStyle = '#0a0c1e';
    roundRect(ctx, barX, y + 38, barW, 20, 10);
    ctx.fill();
    const frac = Math.max(0, side.light / START_LIGHT);
    ctx.fillStyle = frac > 0.35 ? PALETTE.gold : PALETTE.hurt;
    if (frac > 0) {
      roundRect(ctx, barX, y + 38, Math.max(18, barW * frac), 20, 10);
      ctx.fill();
    }
    text(ctx, `LIGHT ${side.light} / ${START_LIGHT}`, x + w / 2, y + 48, `bold 13px ${FONT}`, frac > 0.42 ? '#1c1408' : PALETTE.text);
    // energy + clashes won + deck
    let pips = '';
    for (let i = 0; i < 5; i += 1) pips += i < side.energy ? '●' : '○';
    text(ctx, `Energy ${pips}`, tx, y + 76, `13px ${FONT}`, PALETTE.text, align);
    text(ctx, `Clashes won ${side.clashesWon}   ·   Deck ${side.deck.length}`, tx, y + 98, `13px ${FONT}`, PALETTE.muted, align);
  }

  function drawTable(state, ui) {
    drawBackdrop(state.time);
    // Top strip
    text(ctx, 'LANTERNFALL DUEL', FIELD.width / 2, 22, `bold 19px ${DISPLAY_FONT}`, PALETTE.gold);
    // Shade panel + hand (open, face-up; mini cards shrink if the hand swells)
    drawKeeperPanel(20, 48, 300, 'SHADE KEEPER', state.shade, '#b9a7ff');
    text(ctx, "THE SHADE'S OPEN HAND", FIELD.width / 2, 47, `bold 12px ${FONT}`, PALETTE.muted);
    const shadeCount = state.shade.hand.length;
    const shadeW = shadeCount > 5 ? Math.floor((620 - (shadeCount - 1) * SHADE_CARD.gap) / shadeCount) : SHADE_CARD.w;
    const shadeH = Math.round((shadeW * SHADE_CARD.h) / SHADE_CARD.w);
    const shadeTotal = shadeCount * shadeW + (shadeCount - 1) * SHADE_CARD.gap;
    state.shade.hand.forEach((card, i) => {
      drawCard(card, (FIELD.width - shadeTotal) / 2 + i * (shadeW + SHADE_CARD.gap), SHADE_CARD.y, shadeW, shadeH, { dim: card.cost > state.shade.energy });
    });
    // Player panel
    drawKeeperPanel(20, 470, 300, 'YOU · LANTERN KEEPER', state.player, PALETTE.gold);
    // Clash banner
    text(ctx, `CLASH ${state.clash}`, FIELD.width / 2, 197, `bold 15px ${FONT}`, PALETTE.text);
    // Centre: clash cards or the invitation to pick
    if (state.table) {
      const t = state.table;
      const slide = Math.min(1, (1.9 - state.revealTimer) * 4);
      const shadeX = 462 - (1 - slide) * 120;
      const playerX = 672 + (1 - slide) * 120;
      drawCard(t.shadeCard, shadeX, CLASH_CARD.y, CLASH_CARD.w, CLASH_CARD.h, { effective: t.shadeEff, won: t.outcome === 'shade' });
      drawCard(t.playerCard, playerX, CLASH_CARD.y, CLASH_CARD.w, CLASH_CARD.h, { effective: t.playerEff, won: t.outcome === 'player' });
      ctx.fillStyle = PALETTE.panel;
      ctx.beginPath();
      ctx.arc(FIELD.width / 2, CLASH_CARD.y + 109, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, 'VS', FIELD.width / 2, CLASH_CARD.y + 109, `bold 19px ${FONT}`, PALETTE.gold);
      const banner = t.outcome === 'player' ? `YOUR ${t.playerCard.name.toUpperCase()} WINS — THE SHADE LOSES ${t.damage} LIGHT`
        : t.outcome === 'shade' ? `${t.shadeCard.name.toUpperCase()} WINS — YOU LOSE ${t.damage} LIGHT`
          : 'A DEAD-HEAT CLASH — SPARKS BOTH WAYS';
      text(ctx, banner, FIELD.width / 2, CLASH_CARD.y + CLASH_CARD.h + 20, `bold 17px ${FONT}`, t.outcome === 'player' ? PALETTE.heal : t.outcome === 'shade' ? PALETTE.hurt : PALETTE.gold);
      t.notes.forEach((note, i) => text(ctx, note, FIELD.width / 2, CLASH_CARD.y + CLASH_CARD.h + 40 + i * 17, `12px ${FONT}`, PALETTE.muted));
    } else if (state.phase === PHASE_PICK) {
      text(ctx, 'Both hands lie open. Read the shade, then play your card.', FIELD.width / 2, 268, `17px ${FONT}`, PALETTE.text);
      text(ctx, 'Higher effective power wins the clash. Suit bonus +3 · Star +2 vs any suit.', FIELD.width / 2, 294, `13px ${FONT}`, PALETTE.muted);
      // suit cycle
      const cycle = 'EMBER ▲ burns GROVE ◆  ·  GROVE ◆ drinks TIDE ●  ·  TIDE ● douses EMBER ▲  ·  STAR ★ outshines all';
      text(ctx, cycle, FIELD.width / 2, 330, `bold 13px ${FONT}`, PALETTE.gold);
      if (state.log.length > 0) text(ctx, state.log[0], FIELD.width / 2, 368, `italic 14px ${FONT}`, PALETTE.muted);
      const sel = state.player.hand[ui.selected];
      if (sel) {
        const vsBest = Math.max(...state.shade.hand.map((c) => effectivePower(c, sel)), 0);
        text(ctx, `Selected: ${sel.name} — power ${sel.power}, cost ${sel.cost}. ${KINDS[sel.kind].note}`, FIELD.width / 2, 404, `14px ${FONT}`, PALETTE.text);
        text(ctx, `Against the shade's strongest reply it would strike at ${effectivePower(sel, state.shade.hand[0] ?? sel)} vs ${vsBest}.`, FIELD.width / 2, 428, `12px ${FONT}`, PALETTE.muted);
      }
    }
    // Player hand (the label yields to the clash banner during a reveal)
    if (state.phase === PHASE_PICK) {
      text(ctx, 'YOUR HAND — click a card, or ← → and Enter · keys 1–5 play at once', FIELD.width / 2, 472, `bold 12px ${FONT}`, PALETTE.muted);
    }
    state.player.hand.forEach((card, i) => {
      const rect = playerCardRect(i, state.player.hand.length);
      const affordableCard = card.cost <= state.player.energy;
      const picking = state.phase === PHASE_PICK;
      drawCard(card, rect.x, rect.y, rect.w, rect.h, {
        selected: picking && i === ui.selected,
        lift: picking ? (i === ui.selected ? 16 : i === ui.hover ? 8 : 0) : 0,
        dim: !affordableCard,
      });
      text(ctx, String(i + 1), rect.x + 14, rect.y + rect.h - 12, `bold 12px ${FONT}`, '#6b543a', 'left');
    });
    // Right rail: log + controls
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 960, 470, 300, 118, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 960, 470, 300, 118, 14);
    ctx.stroke();
    text(ctx, 'DUEL LOG', 976, 492, `bold 13px ${FONT}`, PALETTE.gold, 'left');
    state.log.slice(0, 3).forEach((line, i) => {
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'left';
      ctx.fillText(line.length > 46 ? `${line.slice(0, 46)}…` : line, 976, 514 + i * 17);
    });
    text(ctx, 'H help · P pause · R restart · M sound', 976, 572, `11px ${FONT}`, PALETTE.muted, 'left');
    // Right top: record
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 960, 48, 300, 118, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 960, 48, 300, 118, 14);
    ctx.stroke();
    text(ctx, 'YOUR RECORD', 1244, 70, `bold 13px ${FONT}`, PALETTE.gold, 'right');
    text(ctx, `Duels won ${ui.record.wins} · lost ${ui.record.losses}`, 1244, 94, `13px ${FONT}`, PALETTE.text, 'right');
    text(ctx, `Difficulty: ${state.difficulty.label}`, 1244, 116, `13px ${FONT}`, PALETTE.muted, 'right');
    text(ctx, ui.muted ? 'Sound off (M)' : 'Sound on (M)', 1244, 138, `12px ${FONT}`, PALETTE.muted, 'right');
  }

  function drawButton(rect, label, active) {
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.panel;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffffff' : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.stroke();
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, `bold 18px ${FONT}`, active ? '#2a1c10' : PALETTE.text);
  }

  function drawTitle(state, ui) {
    drawBackdrop(state.time);
    text(ctx, 'LANTERNFALL', FIELD.width / 2, 120, `bold 76px ${DISPLAY_FONT}`, PALETTE.gold);
    text(ctx, 'D U E L', FIELD.width / 2, 176, `bold 30px ${DISPLAY_FONT}`, PALETTE.text);
    text(ctx, 'Outshine the Shade Keeper, one clash at a time.', FIELD.width / 2, 214, `italic 17px ${FONT}`, PALETTE.muted);
    // A fanned hand of the four suits
    const sample = [
      { suit: 'ember', power: 8, cost: 2, kind: 'strike', name: 'Bonfire Roar' },
      { suit: 'tide', power: 6, cost: 1, kind: 'guard', name: 'Tide Ward' },
      { suit: 'grove', power: 10, cost: 2, kind: 'strike', name: 'Old Oak' },
      { suit: 'star', power: 5, cost: 1, kind: 'mend', name: 'Star Bloom' },
    ];
    sample.forEach((card, i) => {
      ctx.save();
      ctx.translate(430 + i * 140, 330);
      ctx.rotate((i - 1.5) * 0.09);
      drawCard(card, -66, -92, 132, 184, {});
      ctx.restore();
    });
    text(ctx, 'Open hands. Suit counters. Energy gambles. First lantern dark loses.', FIELD.width / 2, 452, `14px ${FONT}`, PALETTE.text);
    const buttons = titleButtons();
    DIFFICULTIES.forEach((difficulty, i) => {
      const rect = buttons.difficulties[i];
      drawButton(rect, difficulty.label, i === ui.difficultyIndex);
      text(ctx, difficulty.blurb, rect.x + rect.w / 2, rect.y + rect.h + 16, `11px ${FONT}`, PALETTE.muted);
    });
    drawButton(buttons.start, '▶  LIGHT THE LANTERNS', true);
    text(ctx, 'Mouse or keyboard: click a card · ← → select · Enter play · 1–5 instant · H help', FIELD.width / 2, 640, `13px ${FONT}`, PALETTE.muted);
    text(ctx, `Duels won ${ui.record.wins} · lost ${ui.record.losses} — press Enter to begin`, FIELD.width / 2, 660, `12px ${FONT}`, PALETTE.muted);
  }

  function drawHelp(state) {
    drawTable(state, { selected: 0, hover: -1, record: { wins: 0, losses: 0 }, muted: false });
    ctx.fillStyle = 'rgba(5,6,18,0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 290, 90, 700, 540, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, 290, 90, 700, 540, 18);
    ctx.stroke();
    text(ctx, 'HOW TO DUEL', FIELD.width / 2, 130, `bold 28px ${DISPLAY_FONT}`, PALETTE.gold);
    const lines = [
      'You and the Shade Keeper each guard a lantern of 20 Light.',
      'Both hands lie open — read the shade before you commit.',
      '',
      'Each clash: pick one card you can afford (energy 3, +1 if you won last clash).',
      'The shade picks at the same moment. Higher effective power wins:',
      'printed power, +3 when your suit beats theirs, Star +2 against any suit.',
      'EMBER ▲ burns GROVE ◆ · GROVE ◆ drinks TIDE ● · TIDE ● douses EMBER ▲',
      '',
      'The loser loses Light (1–5, by the winning margin). A tie sparks both for 1.',
      'Guard halves a loss (rounded down) and banks energy · Mend restores 3 · Surge draws extra.',
      'Win clashes to bank energy — but a 10-power hammer costs 2 and begs a counter.',
      'Cards you do not play stay in hand: holding a counter for the shade\'s hammer is a plan.',
      '',
      'Controls: click a card · ← → + Enter · number keys 1–5 · H help · P pause',
      'R restart · M sound. First lantern to reach 0 Light goes dark.',
    ];
    lines.forEach((line, i) => text(ctx, line, FIELD.width / 2, 172 + i * 27, `15px ${FONT}`, PALETTE.text));
    text(ctx, 'Press H or Esc to return to the table', FIELD.width / 2, 600, `bold 14px ${FONT}`, PALETTE.gold);
  }

  function drawEnd(state, ui, won) {
    drawBackdrop(state.time);
    // The final table, dimmed at the edges: both keepers' Light, frozen.
    drawKeeperPanel(20, 48, 300, 'SHADE KEEPER', state.shade, '#b9a7ff');
    drawKeeperPanel(20, 470, 300, 'YOU · LANTERN KEEPER', state.player, PALETTE.gold);
    ctx.fillStyle = won ? 'rgba(30,22,2,0.35)' : 'rgba(4,4,14,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The verdict panel
    const cx = FIELD.width / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 340, 96, 600, 548, 20);
    ctx.fill();
    ctx.strokeStyle = won ? PALETTE.gold : '#5a608a';
    ctx.lineWidth = 2;
    roundRect(ctx, 340, 96, 600, 548, 20);
    ctx.stroke();
    // The lantern itself
    if (won) {
      const glow = ctx.createRadialGradient(cx, 196, 10, cx, 196, 200);
      glow.addColorStop(0, 'rgba(255,205,90,0.8)');
      glow.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 200, -4, 400, 400);
    }
    ctx.fillStyle = won ? '#f2a541' : '#3a3f5e';
    roundRect(ctx, cx - 36, 128, 72, 112, 30);
    ctx.fill();
    ctx.fillStyle = won ? '#ffe9b0' : '#14162b';
    roundRect(ctx, cx - 20, 146, 40, 76, 19);
    ctx.fill();
    text(ctx, won ? '✦' : '✕', cx, 184, `bold 30px ${FONT}`, won ? '#b96a00' : '#5a608a');
    text(ctx, won ? 'VICTORY' : 'DEFEAT', cx, 284, `bold 44px ${DISPLAY_FONT}`, won ? PALETTE.gold : '#b9a7ff');
    text(ctx, won ? 'THE FESTIVAL BURNS BRIGHT' : 'YOUR LANTERN GOES DARK', cx, 322, `bold 17px ${FONT}`, PALETTE.text);
    text(ctx, won ? 'The Shade Keeper bows and vanishes into the river mist.' : 'The shade snuffs your flame — but lanterns can always be relit.', cx, 352, `italic 14px ${FONT}`, PALETTE.muted);
    const stats = `Clashes fought ${state.clash}  ·  Clashes won ${state.player.clashesWon}–${state.shade.clashesWon}`;
    text(ctx, stats, cx, 392, `bold 16px ${FONT}`, PALETTE.text);
    text(ctx, `Your Light ${state.player.light} / ${START_LIGHT}  ·  Shade Light ${state.shade.light} / ${START_LIGHT}`, cx, 420, `bold 16px ${FONT}`, won ? PALETTE.heal : PALETTE.hurt);
    text(ctx, `Lifetime record: ${ui.record.wins} won · ${ui.record.losses} lost  ·  Difficulty: ${state.difficulty.label}`, cx, 450, `13px ${FONT}`, PALETTE.muted);
    if (state.log.length > 0) text(ctx, state.log[0], cx, 482, `italic 13px ${FONT}`, PALETTE.muted);
    const buttons = endButtons();
    drawButton(buttons.again, '↻  DUEL AGAIN', true);
    drawButton(buttons.title, 'TITLE SCREEN', false);
    text(ctx, 'Enter duels again · Esc returns to the title', cx, 630, `12px ${FONT}`, PALETTE.muted);
  }

  function draw(state, screen, ui) {
    if (screen === SCREEN_TITLE) drawTitle(state, ui);
    else if (screen === SCREEN_HELP) drawHelp(state);
    else if (screen === SCREEN_WIN) drawEnd(state, ui, true);
    else if (screen === SCREEN_LOSS) drawEnd(state, ui, false);
    else {
      drawTable(state, ui);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(5,6,18,0.7)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        text(ctx, 'PAUSED', FIELD.width / 2, 330, `bold 40px ${DISPLAY_FONT}`, PALETTE.gold);
        text(ctx, 'Press P or Esc to return to the duel', FIELD.width / 2, 380, `16px ${FONT}`, PALETTE.text);
      }
    }
  }

  return { draw };
}
