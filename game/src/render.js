// Canvas renderer: paints the garden state, nothing else. Logical field 1024x640,
// letterboxed to fit the window; layout rects come from config so drawing and clicking agree.
import { CROPS, CROP_KEYS, DAYS_PER_SEASON, FIELD, KEEP_RECT, LAYOUT, SEASONS, SELL_RECT, bedRect, buyRect, toolRect } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_YEAR = 2;

const FONT = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const INK = '#43351f';
const PAPER = '#fff8ec';
const AMBER = '#e8a33d';

const SKIES = [
  ['#bfe8ff', '#eaf7df'], // spring
  ['#8fd3ff', '#dff5d2'], // summer
  ['#ffd9a0', '#f7e8c8'], // autumn
  ['#dfe9f5', '#f4f8fc'], // winter
];
const GRASS = ['#8fd07a', '#6fbf5e', '#c9a35c', '#e8eef2'];
const HILLS = ['#a8dc92', '#8fd07a', '#dbb96e', '#f2f6f9'];

function font(weight, px) {
  return `${weight} ${px}px ${FONT}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { w: 0, h: 0, scale: 1, ox: 0, oy: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = window.innerWidth;
    view.h = window.innerHeight;
    canvas.width = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.scale = Math.min(view.w / FIELD.width, view.h / FIELD.height);
    view.ox = (view.w - FIELD.width * view.scale) / 2;
    view.oy = (view.h - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toLogical(clientX, clientY) {
    return { x: (clientX - view.ox) / view.scale, y: (clientY - view.oy) / view.scale };
  }

  function text(str, x, y, { weight = 600, px = 14, color = INK, align = 'center', spacing = 0, alpha = 1 } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = font(weight, px);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    try {
      ctx.letterSpacing = `${spacing}px`;
    } catch {
      /* decorative only */
    }
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function card(x, y, w, h, r = 14) {
    ctx.save();
    ctx.shadowColor = 'rgba(67,53,31,0.18)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(139,94,52,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
  }

  function drawBackdrop(state) {
    const season = state.seasonIdx;
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, SKIES[season][0]);
    g.addColorStop(1, SKIES[season][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    // Sun / moon
    ctx.beginPath();
    ctx.arc(948, 44, 22, 0, 6.2832);
    ctx.fillStyle = season === 3 ? '#f4f8ff' : '#ffd166';
    ctx.fill();
    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const cl of state.clouds) {
      ctx.beginPath();
      ctx.ellipse(cl.x, cl.y, 34 * cl.s, 12 * cl.s, 0, 0, 6.2832);
      ctx.ellipse(cl.x + 22 * cl.s, cl.y + 3, 24 * cl.s, 9 * cl.s, 0, 0, 6.2832);
      ctx.fill();
    }
    // Hills + ground
    ctx.fillStyle = HILLS[season];
    ctx.beginPath();
    ctx.ellipse(220, 640, 420, 560, 0, Math.PI, 0);
    ctx.ellipse(820, 640, 460, 590, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = GRASS[season];
    ctx.fillRect(0, 520, FIELD.width, 120);
    ctx.beginPath();
    ctx.ellipse(512, 520, 640, 60, 0, 0, 6.2832);
    ctx.fill();
    // Fence along the garden's top edge
    ctx.fillStyle = '#a9805a';
    for (let x = 168; x < 852; x += 34) {
      ctx.fillRect(x, 92, 6, 26);
    }
    ctx.fillRect(164, 100, 692, 5);
    ctx.fillRect(164, 110, 692, 5);
    // Tree, top-left of the garden
    drawTree(196, 124, season, state.time);
    ctx.restore();
  }

  function drawTree(x, y, season, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-4, -26, 8, 28);
    const sway = Math.sin(t * 0.9) * 1.5;
    ctx.translate(sway, 0);
    if (season === 3) {
      // Bare winter branches with snow
      ctx.strokeStyle = '#6b4a2c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-16, -44);
      ctx.moveTo(0, -28);
      ctx.lineTo(14, -48);
      ctx.moveTo(0, -30);
      ctx.lineTo(0, -54);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -56, 10, 4, 0, 0, 6.2832);
      ctx.fill();
    } else {
      const canopy = ['#f2a7c3', '#4e9e4e', '#e07a3f'][season];
      ctx.fillStyle = canopy;
      for (const [cx, cy, r] of [[0, -44, 22], [-18, -34, 15], [18, -34, 15], [0, -30, 16]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, 6.2832);
        ctx.fill();
      }
      if (season === 0) {
        ctx.fillStyle = '#ffd7e8';
        for (const [cx, cy] of [[-10, -48], [8, -40], [0, -30], [14, -50], [-16, -36]]) {
          ctx.beginPath();
          ctx.arc(cx, cy, 3.4, 0, 6.2832);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawCrop(cx, cy, bed, t) {
    const cfg = CROPS[bed.crop];
    const f = bed.stage / cfg.days;
    const pop = 1 + (bed.popT > 0 ? Math.sin((0.4 - bed.popT) / 0.4 * Math.PI) * 0.12 : 0);
    const wilt = bed.wilted;
    const leaf = wilt ? '#8a9a7a' : cfg.leaf;
    const dark = wilt ? '#6f7f63' : cfg.dark;
    const droop = wilt ? 7 : 0;
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.scale(pop, pop);
    // Soil mound
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 7, 0, 0, 6.2832);
    ctx.fill();
    if (f === 0) {
      ctx.fillStyle = dark;
      for (const dx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.arc(dx, -2, 2.6, 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    const sway = Math.sin(t * 1.6 + bed.seed) * (wilt ? 0.4 : 1.6);
    ctx.translate(sway, 0);
    // Stem
    const h = 14 + f * 30;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(wilt ? 5 : 0, -h * 0.6, wilt ? 9 : 0, -h + droop);
    ctx.stroke();
    // Leaves
    const leafCount = f < 0.4 ? 2 : f < 0.75 ? 4 : 6;
    for (let i = 0; i < leafCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ly = -h * (0.35 + (i / leafCount) * 0.55) + droop * (i / leafCount);
      const lx = side * (8 + (i % 3) * 4);
      ctx.fillStyle = i % 2 ? leaf : dark;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 9, 5, side * (wilt ? 0.9 : 0.5), 0, 6.2832);
      ctx.fill();
    }
    // Buds, then fruit
    if (f >= 0.75 && f < 1) {
      ctx.fillStyle = cfg.fruit;
      for (const [dx, dy] of [[-10, -h - 2], [8, -h - 6], [0, -h - 12]]) {
        ctx.beginPath();
        ctx.arc(dx, dy + droop, 3.2, 0, 6.2832);
        ctx.fill();
      }
    }
    if (f >= 1) {
      if (bed.crop === 'sunberry') {
        ctx.fillStyle = cfg.fruit;
        for (const [dx, dy] of [[-13, -h + 2], [-5, -h - 6], [6, -h - 4], [13, -h + 3], [0, -h + 6], [-9, -h - 12], [10, -h - 12]]) {
          ctx.beginPath();
          ctx.arc(dx, dy, 4.6, 0, 6.2832);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(dx - 1.4, dy - 1.4, 1.4, 0, 6.2832);
          ctx.fill();
          ctx.fillStyle = cfg.fruit;
        }
      } else if (bed.crop === 'emberpepper') {
        for (const [dx, dy, rot] of [[-11, -h + 4, 0.4], [4, -h - 8, -0.3], [12, -h + 6, 0.7]]) {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(rot);
          ctx.fillStyle = cfg.fruit;
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.6, 10, 0, 0, 6.2832);
          ctx.fill();
          ctx.fillStyle = dark;
          ctx.fillRect(-2, -13, 4, 4);
          ctx.restore();
        }
      } else {
        // Moonmelon: a pale melon resting beside the vine
        ctx.fillStyle = cfg.fruit;
        ctx.beginPath();
        ctx.ellipse(16, 0, 15, 11, 0, 0, 6.2832);
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(16, 0, 15, 11, 0, 0, 6.2832);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4, -6);
        ctx.quadraticCurveTo(16, -2, 28, -6);
        ctx.stroke();
        ctx.fillStyle = cfg.fruit;
        ctx.beginPath();
        ctx.arc(-8, -h - 4, 4.6, 0, 6.2832);
        ctx.fill();
      }
      // Ripe sparkle
      const sp = 0.5 + 0.5 * Math.sin(t * 4 + bed.seed);
      ctx.fillStyle = `rgba(255,240,170,${0.5 + sp * 0.5})`;
      ctx.beginPath();
      ctx.arc(14, -h - 14, 2.2, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBed(state, i) {
    const bed = state.beds[i];
    const r = bedRect(i);
    ctx.save();
    // Wooden frame
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
    ctx.fill();
    // Soil
    const soil = bed.watered ? '#6e4a2c' : state.seasonIdx === 3 ? '#a98a68' : '#b08968';
    ctx.fillStyle = soil;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    // Furrows
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 3;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + (r.h / 4) * k);
      ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 4) * k);
      ctx.stroke();
    }
    if (state.seasonIdx === 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.roundRect(r.x - 4, r.y - 7, r.w + 8, 8, 4);
      ctx.fill();
    }
    if (bed.crop) {
      drawCrop(r.x + r.w / 2, r.y + r.h / 2 + 8, bed, state.time);
      const cfg = CROPS[bed.crop];
      // Stage pips
      for (let s = 0; s < cfg.days; s++) {
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2 + (s - (cfg.days - 1) / 2) * 12, r.y + r.h - 9, 3, 0, 6.2832);
        ctx.fillStyle = s < bed.stage ? '#8affd1' : 'rgba(255,255,255,0.35)';
        ctx.fill();
      }
      if (bed.stage >= cfg.days) {
        text('RIPE', r.x + r.w - 30, r.y + 14, { weight: 800, px: 11, color: '#fff3b0', spacing: 1 });
      } else if (bed.wilted) {
        text('THIRSTY', r.x + r.w - 38, r.y + 14, { weight: 800, px: 11, color: '#ffd9d9', spacing: 1 });
      } else if (!bed.watered) {
        text('DRY', r.x + r.w - 24, r.y + 14, { weight: 700, px: 11, color: 'rgba(255,243,214,0.85)', spacing: 1 });
      }
    } else {
      text('empty', r.x + r.w / 2, r.y + r.h / 2, { weight: 500, px: 12, color: 'rgba(255,248,236,0.5)' });
    }
    ctx.restore();
  }

  function drawGardener(state) {
    const g = state.gardener;
    const bob = g.mode === 'walk' ? Math.abs(Math.sin(g.walkPhase)) * 3 : Math.sin(state.time * 2) * 0.8;
    ctx.save();
    ctx.translate(g.x, g.y - bob);
    ctx.scale(g.facing, 1);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 4 + bob, 13, 4, 0, 0, 6.2832);
    ctx.fill();
    // Legs + boots
    ctx.fillStyle = '#3a6ea5';
    ctx.fillRect(-7, -14, 6, 12);
    ctx.fillRect(2, -14, 6, 12);
    ctx.fillStyle = '#5b4a2f';
    ctx.fillRect(-8, -3, 8, 3);
    ctx.fillRect(1, -3, 8, 3);
    // Body (overalls + shirt)
    ctx.fillStyle = '#3a6ea5';
    ctx.beginPath();
    ctx.roundRect(-9, -30, 18, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#f2a65a';
    ctx.beginPath();
    ctx.roundRect(-9, -38, 18, 10, 4);
    ctx.fill();
    // Head + straw hat
    ctx.fillStyle = '#f6c89f';
    ctx.beginPath();
    ctx.arc(0, -44, 8, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = '#e8c766';
    ctx.beginPath();
    ctx.ellipse(0, -49, 14, 4, 0, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -50, 7, Math.PI, 0);
    ctx.fill();
    // Tool in hand
    const tool = g.mode === 'act' ? g.actKind : state.tool;
    ctx.save();
    ctx.translate(11, -26);
    if (tool === 'can') {
      const tilt = g.mode === 'act' ? -0.55 : -0.1;
      ctx.rotate(tilt);
      ctx.fillStyle = '#5aa7e8';
      ctx.beginPath();
      ctx.roundRect(-7, -6, 14, 11, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(-15, -7);
      ctx.lineTo(-13, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3d7ab5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -8, 5, Math.PI, 0);
      ctx.stroke();
    } else if (tool === 'basket') {
      ctx.fillStyle = '#c9973f';
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(9, -4);
      ctx.lineTo(6, 6);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a97a2c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -4, 7, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#e84855';
      ctx.beginPath();
      ctx.arc(-3, -6, 3, 0, 6.2832);
      ctx.arc(3, -6, 3, 0, 6.2832);
      ctx.fill();
    } else if (CROP_KEYS.includes(tool)) {
      // Seed packet
      ctx.fillStyle = CROPS[tool].fruit;
      ctx.beginPath();
      ctx.roundRect(-5, -8, 10, 13, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -2, 2.6, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawToolIcon(kind, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'can') {
      ctx.fillStyle = '#5aa7e8';
      ctx.beginPath();
      ctx.roundRect(-9, -6, 18, 13, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-19, -9);
      ctx.lineTo(-16, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3d7ab5';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -8, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5aa7e8';
      ctx.beginPath();
      ctx.arc(-17, 2, 1.8, 0, 6.2832);
      ctx.arc(-13, 5, 1.5, 0, 6.2832);
      ctx.fill();
    } else if (kind === 'basket') {
      ctx.fillStyle = '#c9973f';
      ctx.beginPath();
      ctx.moveTo(-13, -4);
      ctx.lineTo(13, -4);
      ctx.lineTo(9, 9);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a97a2c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -4, 9, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#e84855';
      ctx.beginPath();
      ctx.arc(-4, -7, 3.6, 0, 6.2832);
      ctx.arc(4, -7, 3.6, 0, 6.2832);
      ctx.fill();
    } else {
      const cfg = CROPS[kind];
      ctx.fillStyle = cfg.fruit;
      ctx.beginPath();
      ctx.roundRect(-9, -12, 18, 24, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.roundRect(-9, -12, 18, 7, 3);
      ctx.fill();
      ctx.fillStyle = cfg.dark;
      ctx.beginPath();
      ctx.arc(0, 3, 4, 0, 6.2832);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.2, 1.8, 1.4, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPanels(state, hover) {
    const season = SEASONS[state.seasonIdx];
    // Top bar: calendar + coins
    card(14, 10, 700, 52, 12);
    SEASONS.forEach((s, i) => {
      const x = 30 + i * 118;
      const active = i === state.seasonIdx;
      ctx.save();
      if (active) {
        ctx.fillStyle = s.dot;
        ctx.beginPath();
        ctx.roundRect(x - 8, 18, 104, 36, 9);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x + 8, 36, 6, 0, 6.2832);
      ctx.fillStyle = active ? '#ffffff' : s.dot;
      ctx.fill();
      text(s.name, x + 22, 30, { weight: 700, px: 13, color: active ? '#43351f' : INK, align: 'left' });
      // Day pips on the active season
      if (active) {
        for (let d = 0; d < DAYS_PER_SEASON; d++) {
          ctx.beginPath();
          ctx.arc(x + 24 + d * 11, 46, 3, 0, 6.2832);
          ctx.fillStyle = d < state.day ? '#43351f' : 'rgba(67,53,31,0.3)';
          ctx.fill();
        }
      }
      ctx.restore();
    });
    text(`Year ${state.year}`, 560, 36, { weight: 600, px: 13, color: 'rgba(67,53,31,0.7)', align: 'left' });
    // Coins
    card(728, 10, 282, 52, 12);
    ctx.beginPath();
    ctx.arc(756, 36, 11, 0, 6.2832);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = 2;
    ctx.stroke();
    text('c', 756, 37, { weight: 800, px: 12, color: '#8a5a12' });
    text(`${state.coins}`, 776, 36, { weight: 800, px: 22, align: 'left' });
    text(`earned ${state.earned}`, 990, 36, { weight: 500, px: 12, color: 'rgba(67,53,31,0.6)', align: 'right' });

    // Left panel: tools
    const lp = LAYOUT.leftPanel;
    card(lp.x, lp.y, lp.w, lp.h);
    text('TOOLS', lp.x + lp.w / 2, lp.y + 22, { weight: 800, px: 13, spacing: 3 });
    const toolNames = { sunberry: 'Sunberry', emberpepper: 'Emberpepper', moonmelon: 'Moonmelon', can: 'Water can', basket: 'Basket' };
    ['sunberry', 'emberpepper', 'moonmelon', 'can', 'basket'].forEach((tool, i) => {
      const r = toolRect(i);
      const selected = state.tool === tool;
      ctx.save();
      ctx.fillStyle = selected ? '#ffe9b8' : hover === `tool:${tool}` ? '#fdf3dd' : '#ffffff';
      ctx.strokeStyle = selected ? AMBER : 'rgba(139,94,52,0.3)';
      ctx.lineWidth = selected ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawToolIcon(tool, r.x + 25, r.y + 26);
      text(toolNames[tool], r.x + 45, r.y + 20, { weight: 700, px: 10.5, align: 'left' });
      if (CROP_KEYS.includes(tool)) {
        const cfg = CROPS[tool];
        text(`${cfg.days}d · sells ${cfg.sell}c`, r.x + 45, r.y + 36, { weight: 500, px: 10, color: 'rgba(67,53,31,0.65)', align: 'left' });
        text(`seeds: ${state.seeds[tool]}`, r.x + 45, r.y + 50, { weight: 600, px: 10, align: 'left' });
        const b = buyRect(i);
        ctx.save();
        ctx.fillStyle = state.coins >= cfg.seedCost ? '#eaf6df' : '#f3e9e9';
        ctx.beginPath();
        ctx.roundRect(b.x + 2, b.y + 1, b.w - 4, b.h - 2, 5);
        ctx.fill();
        ctx.restore();
        text(`Buy 1 seed · ${cfg.seedCost}c`, b.x + b.w / 2, b.y + b.h / 2 + 0.5, { weight: 600, px: 10.5, color: state.coins >= cfg.seedCost ? '#2c7a3a' : 'rgba(67,53,31,0.45)' });
      } else {
        text(tool === 'can' ? 'water daily' : 'pick ripe', r.x + 45, r.y + 36, { weight: 500, px: 10, color: 'rgba(67,53,31,0.65)', align: 'left' });
      }
    });

    // Right panel: goal + inventory + sell
    const rp = LAYOUT.rightPanel;
    card(rp.x, rp.y, rp.w, rp.h);
    text('SEASON GOAL', rp.x + rp.w / 2, rp.y + 22, { weight: 800, px: 12, spacing: 2 });
    text(`${season.name}: harvest ${season.goal}`, rp.x + rp.w / 2, rp.y + 44, { weight: 600, px: 12 });
    const gw = rp.w - 24;
    ctx.fillStyle = 'rgba(139,94,52,0.18)';
    ctx.beginPath();
    ctx.roundRect(rp.x + 12, rp.y + 56, gw, 10, 5);
    ctx.fill();
    ctx.fillStyle = state.goalDone ? '#5cb85c' : AMBER;
    ctx.beginPath();
    ctx.roundRect(rp.x + 12, rp.y + 56, gw * Math.min(1, state.goalProgress / season.goal), 10, 5);
    ctx.fill();
    text(state.goalDone ? `done! +${season.bonus}c banked` : `${Math.min(state.goalProgress, season.goal)}/${season.goal} · bonus ${season.bonus}c`, rp.x + rp.w / 2, rp.y + 80, { weight: 500, px: 11, color: 'rgba(67,53,31,0.7)' });

    text('SEED INVENTORY', rp.x + rp.w / 2, rp.y + 112, { weight: 800, px: 11, spacing: 1 });
    CROP_KEYS.forEach((k, i) => {
      const y = rp.y + 134 + i * 24;
      ctx.beginPath();
      ctx.arc(rp.x + 22, y, 6, 0, 6.2832);
      ctx.fillStyle = CROPS[k].fruit;
      ctx.fill();
      text(CROPS[k].name, rp.x + 34, y, { weight: 600, px: 12, align: 'left' });
      text(`${state.seeds[k]}`, rp.x + rp.w - 16, y, { weight: 800, px: 13, align: 'right' });
    });
    text('HARVEST INVENTORY', rp.x + rp.w / 2, rp.y + 220, { weight: 800, px: 11, spacing: 1 });
    CROP_KEYS.forEach((k, i) => {
      const y = rp.y + 242 + i * 24;
      ctx.beginPath();
      ctx.arc(rp.x + 22, y, 6, 0, 6.2832);
      ctx.fillStyle = CROPS[k].fruit;
      ctx.fill();
      text(CROPS[k].name, rp.x + 34, y, { weight: 600, px: 12, align: 'left' });
      text(`${state.harvest[k]}`, rp.x + rp.w - 16, y, { weight: 800, px: 13, align: 'right' });
    });
    const sellTotal = CROP_KEYS.reduce((n, k) => n + state.harvest[k] * CROPS[k].sell, 0);
    ctx.save();
    ctx.fillStyle = sellTotal > 0 ? '#5cb85c' : 'rgba(139,94,52,0.25)';
    ctx.beginPath();
    ctx.roundRect(SELL_RECT.x, SELL_RECT.y, SELL_RECT.w, SELL_RECT.h, 10);
    ctx.fill();
    ctx.restore();
    text(sellTotal > 0 ? `Sell harvest · ${sellTotal}c` : 'Sell harvest', SELL_RECT.x + SELL_RECT.w / 2, SELL_RECT.y + SELL_RECT.h / 2, { weight: 800, px: 13.5, color: sellTotal > 0 ? '#ffffff' : 'rgba(67,53,31,0.5)' });

    text(`harvested ${state.harvestedTotal} all-time`, rp.x + rp.w / 2, rp.y + 380, { weight: 500, px: 11, color: 'rgba(67,53,31,0.6)' });
    text('keys 1-5 tools · Enter ends day', rp.x + rp.w / 2, rp.y + 402, { weight: 500, px: 10, color: 'rgba(67,53,31,0.5)' });

    // Message pill + End Day
    card(LAYOUT.message.x, LAYOUT.message.y, LAYOUT.message.w, LAYOUT.message.h, 12);
    text(state.message, LAYOUT.message.x + 16, LAYOUT.message.y + LAYOUT.message.h / 2, { weight: 600, px: 13.5, align: 'left' });
    ctx.save();
    ctx.fillStyle = hover === 'endday' ? '#f2b04d' : AMBER;
    ctx.beginPath();
    ctx.roundRect(LAYOUT.endDay.x, LAYOUT.endDay.y, LAYOUT.endDay.w, LAYOUT.endDay.h, 12);
    ctx.fill();
    ctx.restore();
    text(`End Day ${state.day} →`, LAYOUT.endDay.x + LAYOUT.endDay.w / 2, LAYOUT.endDay.y + LAYOUT.endDay.h / 2, { weight: 800, px: 16, color: '#ffffff' });
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      if (pt.kind === 'drop') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.size * 0.7, pt.size * 1.3, 0, 0, 6.2832);
        ctx.fill();
      } else if (pt.kind === 'butterfly') {
        const flap = Math.sin(state.time * 18 + pt.phase) * 0.7;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(pt.x - 3, pt.y, 4, 2.4, -flap, 0, 6.2832);
        ctx.ellipse(pt.x + 3, pt.y, 4, 2.4, flap, 0, 6.2832);
        ctx.fill();
      } else if (pt.kind === 'snow') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, 6.2832);
        ctx.fill();
      } else if (pt.kind === 'leaf' || pt.kind === 'petal') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(state.time * 2 + pt.phase);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.6, pt.size * 0.8, 0, 0, 6.2832);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    ctx.fillStyle = 'rgba(255,248,236,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cx = FIELD.width / 2;
    card(cx - 300, 92, 600, 430, 20);
    text('SEASONKEEPER', cx, 152, { weight: 800, px: 52, spacing: 4 });
    text('Twelve beds. Four seasons. One careful gardener.', cx, 192, { weight: 500, px: 16, color: 'rgba(67,53,31,0.75)' });
    const rows = [
      ['Plant', 'pick a seed packet (left), click an empty bed'],
      ['Water', 'the can, every day — watered crops grow overnight'],
      ['Harvest', 'the basket, once a crop shows RIPE'],
      ['Sell', 'the market panel turns harvest into coins'],
      ['Seasons', '7 days each; meet the goal for bonus coins'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 238 + i * 36;
      text(k, cx - 258, y, { weight: 800, px: 14.5, color: '#2c7a3a', align: 'left' });
      text(v, cx - 150, y, { weight: 500, px: 14.5, align: 'left' });
    });
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
    text('CLICK OR PRESS ENTER TO BEGIN', cx, 452, { weight: 800, px: 16, spacing: 2, alpha: pulse });
    if (best > 0) text(`best year: ${best} coins earned`, cx, 484, { weight: 600, px: 12.5, color: 'rgba(67,53,31,0.6)' });
    ctx.restore();
  }

  function drawYear(state) {
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    ctx.fillStyle = 'rgba(255,248,236,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cx = FIELD.width / 2;
    card(cx - 260, 130, 520, 340, 20);
    text('YEAR COMPLETE', cx, 186, { weight: 800, px: 38, spacing: 4 });
    text(`Year ${state.year} in the garden`, cx, 224, { weight: 500, px: 15, color: 'rgba(67,53,31,0.7)' });
    const rows = [
      ['Coins earned', `${state.earned}`],
      ['Crops harvested', `${state.harvestedTotal}`],
      ['Season goals met', `${state.goalsMet} / 4`],
      ['Coins in purse', `${state.coins}`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 272 + i * 34;
      text(k, cx - 200, y, { weight: 600, px: 15, align: 'left' });
      text(v, cx + 200, y, { weight: 800, px: 17, align: 'right' });
    });
    ctx.save();
    ctx.fillStyle = '#5cb85c';
    ctx.beginPath();
    ctx.roundRect(KEEP_RECT.x, KEEP_RECT.y, KEEP_RECT.w, KEEP_RECT.h, 12);
    ctx.fill();
    ctx.restore();
    text('Keep gardening →', KEEP_RECT.x + KEEP_RECT.w / 2, KEEP_RECT.y + KEEP_RECT.h / 2, { weight: 800, px: 16, color: '#ffffff' });
    ctx.restore();
  }

  function draw(state, screen, best, hover, muted) {
    drawBackdrop(state);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    for (let i = 0; i < 12; i++) drawBed(state, i);
    drawParticles(state);
    drawGardener(state);
    for (const po of state.popups) {
      text(po.text, po.x, po.y, { weight: 800, px: 16, color: po.color, alpha: Math.min(1, po.life / 0.5) });
    }
    if (screen === SCREEN_PLAY) drawPanels(state, hover);
    ctx.restore();
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_YEAR) drawYear(state);
    if (muted) {
      ctx.save();
      ctx.translate(view.ox, view.oy);
      ctx.scale(view.scale, view.scale);
      text('MUTED — M', FIELD.width - 16, FIELD.height - 12, { weight: 600, px: 11, color: 'rgba(67,53,31,0.55)', align: 'right' });
      ctx.restore();
    }
  }

  return { draw, toLogical };
}
