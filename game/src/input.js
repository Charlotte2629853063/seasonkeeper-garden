// Mouse + touch clicks routed through the shared layout, plus number-key tool shortcuts.
// Clicks queue as intents the main loop drains; hover is read every frame for button glow.
import { CROP_KEYS, KEEP_RECT, LAYOUT, SELL_RECT, TOOLS, bedRect, buyRect, inRect, toolRect } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_END_DAY = 2;
export const ACTION_MUTE = 4;
export const ACTION_KEEP = 8;

export function createInput(canvas, toLogical) {
  const clicks = [];
  let actions = 0;
  let hoverPoint = null;

  function hitTest(x, y, screen) {
    if (screen === 2) return inRect(x, y, KEEP_RECT) ? 'keep' : null; // year overlay
    if (screen !== 1) return null;
    for (let i = 0; i < TOOLS.length; i++) {
      if (CROP_KEYS.includes(TOOLS[i]) && inRect(x, y, buyRect(i))) return `buy:${TOOLS[i]}`;
      if (inRect(x, y, toolRect(i))) return `tool:${TOOLS[i]}`;
    }
    if (inRect(x, y, SELL_RECT)) return 'sell';
    if (inRect(x, y, LAYOUT.endDay)) return 'endday';
    for (let i = 0; i < 12; i++) {
      if (inRect(x, y, bedRect(i))) return `bed:${i}`;
    }
    return null;
  }

  function press(clientX, clientY) {
    const p = toLogical(clientX, clientY);
    clicks.push(p);
    actions |= ACTION_CONFIRM;
  }

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) press(e.clientX, e.clientY);
  });
  canvas.addEventListener('mousemove', (e) => {
    hoverPoint = toLogical(e.clientX, e.clientY);
  });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    press(t.clientX, t.clientY);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.repeat) return;
    if (k === 'enter' || k === ' ') {
      actions |= ACTION_CONFIRM | ACTION_END_DAY;
      e.preventDefault();
    }
    if (k === 'm') actions |= ACTION_MUTE;
    const idx = ['1', '2', '3', '4', '5'].indexOf(k);
    if (idx >= 0) clicks.push({ toolKey: TOOLS[idx] });
  });

  return {
    /** Drain queued clicks as hit names ('tool:can', 'buy:sunberry', 'bed:3', 'sell', ...). */
    takeClicks(screen) {
      const out = [];
      for (const c of clicks.splice(0)) {
        if (c.toolKey) out.push(`tool:${c.toolKey}`);
        else {
          const hit = hitTest(c.x, c.y, screen);
          if (hit) out.push(hit);
        }
      }
      return out;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    hover(screen) {
      if (!hoverPoint) return null;
      return hitTest(hoverPoint.x, hoverPoint.y, screen);
    },
  };
}
