// Keyboard and pointer input. One-shot presses are queued as action objects and
// taken once by the loop, so a press between two frames is never lost and never
// counted twice. Pointer positions are reported in the table's 1280x720 space.

import { FIELD } from './config.js';

export const ACTION_LEFT = 'left';
export const ACTION_RIGHT = 'right';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_HELP = 'help';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_PLAY_INDEX = 'play-index'; // carries .index
export const ACTION_CLICK = 'click';           // carries .x/.y in table space

const KEYS = new Map([
  ['ArrowLeft', ACTION_LEFT], ['KeyA', ACTION_LEFT],
  ['ArrowRight', ACTION_RIGHT], ['KeyD', ACTION_RIGHT],
  ['Enter', ACTION_CONFIRM], ['Space', ACTION_CONFIRM],
  ['KeyP', ACTION_PAUSE], ['Escape', ACTION_PAUSE],
  ['KeyH', ACTION_HELP],
  ['KeyR', ACTION_RESTART],
  ['KeyM', ACTION_MUTE],
]);

export function createInput(canvas) {
  const queue = [];
  let pointer = { x: -1, y: -1 };

  function toTable(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (/^Digit[1-9]$/.test(event.code)) {
      queue.push({ type: ACTION_PLAY_INDEX, index: Number(event.code.slice(5)) - 1 });
      event.preventDefault();
      return;
    }
    const action = KEYS.get(event.code);
    if (!action) return;
    queue.push({ type: action });
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    pointer = toTable(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toTable(event);
    pointer = point;
    queue.push({ type: ACTION_CLICK, x: point.x, y: point.y });
  });

  return {
    /** Every queued press since the last call, in order. */
    takeActions() {
      return queue.splice(0);
    },
    /** The pointer's current table-space position (-1 when off the table). */
    pointer() {
      return pointer;
    },
  };
}
