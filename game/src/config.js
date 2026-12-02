// SEASONKEEPER — crops, seasons, economy and the shared layout (rendering and hit-testing
// read the same rects, so what you see is exactly what you can click).
export const FIELD = { width: 1024, height: 640 };
export const STEP = 1 / 60;
export const BEST_KEY = 'seasonkeeper-best-year';

export const CROPS = {
  sunberry: { name: 'Sunberry', days: 2, seedCost: 3, sell: 6, fruit: '#e84855', leaf: '#3f9d4e', dark: '#2c7a3a' },
  emberpepper: { name: 'Emberpepper', days: 3, seedCost: 4, sell: 10, fruit: '#ff8c42', leaf: '#2e8b57', dark: '#1f6b41' },
  moonmelon: { name: 'Moonmelon', days: 4, seedCost: 7, sell: 18, fruit: '#a8dcb8', leaf: '#4a7c59', dark: '#355c41' },
};
export const CROP_KEYS = Object.keys(CROPS);

export const SEASONS = [
  { name: 'Spring', goal: 6, bonus: 15, dot: '#f2a7c3' },
  { name: 'Summer', goal: 8, bonus: 20, dot: '#ffd166' },
  { name: 'Autumn', goal: 10, bonus: 25, dot: '#e07a3f' },
  { name: 'Winter', goal: 5, bonus: 15, dot: '#a8c8e8' },
];
export const DAYS_PER_SEASON = 7;
export const START_COINS = 12;
export const START_SEEDS = { sunberry: 3, emberpepper: 2, moonmelon: 1 };
export const RIPE_GRACE_DAYS = 2; // ripe crops wither after this many extra days
export const WILT_DAYS = 2; // dry days before a crop wilts
export const DIE_DAYS = 4; // dry days before a wilted crop dies

export const TOOLS = ['sunberry', 'emberpepper', 'moonmelon', 'can', 'basket'];

// Layout (logical px). Beds: 4 cols x 3 rows.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1024, h: 64 },
  leftPanel: { x: 14, y: 80, w: 140, h: 492 },
  rightPanel: { x: 850, y: 80, w: 160, h: 492 },
  bed: { x0: 178, y0: 122, w: 152, h: 116, gapX: 14, gapY: 16, cols: 4, rows: 3 },
  endDay: { x: 850, y: 584, w: 160, h: 44 },
  message: { x: 178, y: 584, w: 652, h: 44 },
};

export function bedRect(i) {
  const b = LAYOUT.bed;
  const col = i % b.cols;
  const row = Math.floor(i / b.cols);
  return { x: b.x0 + col * (b.w + b.gapX), y: b.y0 + row * (b.h + b.gapY), w: b.w, h: b.h };
}

export function toolRect(i) {
  // Five tool buttons stacked in the left panel; seed tools carry a buy strip at their foot.
  return { x: LAYOUT.leftPanel.x + 10, y: LAYOUT.leftPanel.y + 44 + i * 88, w: 120, h: 80 };
}

export function buyRect(i) {
  const t = toolRect(i);
  return { x: t.x, y: t.y + t.h - 20, w: t.w, h: 20 };
}

export const SELL_RECT = { x: LAYOUT.rightPanel.x + 10, y: LAYOUT.rightPanel.y + 300, w: 140, h: 40 };
export const KEEP_RECT = { x: 412, y: 420, w: 200, h: 46 };

export function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
