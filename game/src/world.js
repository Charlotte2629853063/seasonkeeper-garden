// The SEASONKEEPER world: beds, crops, seasons and the gardener. Actions (plant, water,
// harvest, buy, sell, end day) are the same calls the UI and the screenshot scripts make, so a
// staged scene is always a state real play reaches. Fixed-step; all randomness from the rng.
import { CROPS, CROP_KEYS, DAYS_PER_SEASON, DIE_DAYS, FIELD, RIPE_GRACE_DAYS, SEASONS, START_COINS, START_SEEDS, WILT_DAYS, bedRect } from './config.js';

export const EVENT_SELECT = 1;
export const EVENT_PLANT = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_SELL = 16;
export const EVENT_BUY = 32;
export const EVENT_DAY = 64;
export const EVENT_SEASON = 128;
export const EVENT_GOAL = 256;
export const EVENT_ERROR = 512;
export const EVENT_WITHER = 1024;
export const EVENT_YEAR = 2048;

const GARDENER_SPEED = 300;
const ACT_TIME = 0.55;

export function createWorld(rng) {
  const state = {
    time: 0,
    beds: [],
    gardener: { x: 512, y: 540, tx: 512, ty: 540, mode: 'idle', actT: 0, actKind: null, targetBed: -1, facing: 1, walkPhase: 0 },
    tool: 'sunberry',
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: { sunberry: 0, emberpepper: 0, moonmelon: 0 },
    earned: 0,
    harvestedTotal: 0,
    seasonIdx: 0,
    day: 1,
    year: 1,
    goalProgress: 0,
    goalsMet: 0,
    goalDone: false,
    message: 'Spring, day 1. Pick a seed packet, then click a bed to plant.',
    particles: [],
    popups: [],
    clouds: [],
    pendingEvents: 0,
  };
  for (let i = 0; i < 12; i++) {
    state.beds.push({ crop: null, stage: 0, watered: false, dryDays: 0, ripeDays: 0, wilted: false, seed: rng.range(0, 1000), popT: 0 });
  }
  for (let i = 0; i < 4; i++) {
    state.clouds.push({ x: rng.range(0, FIELD.width), y: rng.range(18, 90), s: rng.range(0.7, 1.4), v: rng.range(4, 9) });
  }

  function say(text) {
    state.message = text;
  }

  function popup(x, y, text, color = '#5b4a2f') {
    if (state.popups.length > 20) state.popups.shift();
    state.popups.push({ x, y, text, color, life: 1.4 });
  }

  function puff(x, y, color, count, speed = 60) {
    for (let i = 0; i < count && state.particles.length < 300; i++) {
      const a = rng.range(0, Math.PI * 2);
      const s = rng.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
        life: rng.range(0.4, 0.9), maxLife: 0.9, color, size: rng.range(2, 4.5), kind: 'puff', phase: 0,
      });
    }
  }

  function bedCenter(i) {
    const r = bedRect(i);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  function gardenerSpot(i) {
    const r = bedRect(i);
    return { x: r.x + r.w - 26, y: r.y + r.h + 6 };
  }

  function selectTool(tool) {
    if (state.tool === tool) return 0;
    state.tool = tool;
    return EVENT_SELECT;
  }

  function buySeed(crop) {
    const cfg = CROPS[crop];
    if (state.coins < cfg.seedCost) {
      say(`A ${cfg.name} seed costs ${cfg.seedCost} coins — sell some harvest first.`);
      return EVENT_ERROR;
    }
    state.coins -= cfg.seedCost;
    state.seeds[crop] += 1;
    say(`Bought a ${cfg.name} seed. You have ${state.seeds[crop]}.`);
    return EVENT_BUY;
  }

  function sellAll() {
    let total = 0;
    for (const k of CROP_KEYS) total += state.harvest[k] * CROPS[k].sell;
    if (total === 0) {
      say('Nothing to sell yet — harvest something ripe first.');
      return EVENT_ERROR;
    }
    for (const k of CROP_KEYS) state.harvest[k] = 0;
    state.coins += total;
    state.earned += total;
    popup(930, 300, `+${total} coins`, '#b8860b');
    say(`Sold the harvest for ${total} coins.`);
    return EVENT_SELL;
  }

  /** Send the gardener to bed i with the current tool; the action lands on arrival. */
  function applyBed(i) {
    const g = state.gardener;
    const spot = gardenerSpot(i);
    g.tx = spot.x;
    g.ty = spot.y;
    g.targetBed = i;
    g.mode = 'walk';
    return 0;
  }

  function performAction() {
    const g = state.gardener;
    const i = g.targetBed;
    const bed = state.beds[i];
    const c = bedCenter(i);
    const tool = state.tool;
    g.mode = 'act';
    g.actT = ACT_TIME;
    g.actKind = tool;
    let events = 0;

    if (CROP_KEYS.includes(tool)) {
      const cfg = CROPS[tool];
      if (bed.crop) {
        say('That bed is taken. Pick an empty one, or harvest what is ripe.');
        events |= EVENT_ERROR;
      } else if (state.seeds[tool] <= 0) {
        say(`No ${cfg.name} seeds left — the buy strip under the packet gets more.`);
        events |= EVENT_ERROR;
      } else {
        state.seeds[tool] -= 1;
        bed.crop = tool;
        bed.stage = 0;
        bed.dryDays = 0;
        bed.ripeDays = 0;
        bed.wilted = false;
        bed.popT = 0.4;
        puff(c.x, c.y + 10, '#a9805a', 8, 50);
        say(`${cfg.name} planted. Water it today so it grows tonight.`);
        events |= EVENT_PLANT;
      }
    } else if (tool === 'can') {
      bed.watered = true;
      bed.dryDays = 0;
      bed.wilted = false;
      say(bed.crop ? 'Watered. It will grow tonight.' : 'Soil soaked and ready for seeds.');
      events |= EVENT_WATER;
    } else if (tool === 'basket') {
      if (!bed.crop) {
        say('Nothing to harvest in an empty bed.');
        events |= EVENT_ERROR;
      } else if (bed.stage < CROPS[bed.crop].days) {
        say(`The ${CROPS[bed.crop].name} is not ripe yet — ${CROPS[bed.crop].days - bed.stage} more watered day${CROPS[bed.crop].days - bed.stage === 1 ? '' : 's'}.`);
        events |= EVENT_ERROR;
      } else {
        const crop = bed.crop;
        state.harvest[crop] += 1;
        state.harvestedTotal += 1;
        state.goalProgress += 1;
        bed.crop = null;
        bed.stage = 0;
        bed.ripeDays = 0;
        bed.dryDays = 0;
        bed.wilted = false;
        popup(c.x, c.y - 30, `+1 ${CROPS[crop].name}`, '#2c7a3a');
        puff(c.x, c.y, '#bfe8a8', 10, 70);
        say(`${CROPS[crop].name} harvested. Sell it from the market panel when ready.`);
        events |= EVENT_HARVEST;
        const season = SEASONS[state.seasonIdx];
        if (!state.goalDone && state.goalProgress >= season.goal) {
          state.goalDone = true;
          state.goalsMet += 1;
          state.coins += season.bonus;
          state.earned += season.bonus;
          popup(FIELD.width / 2, 150, `${season.name} goal met! +${season.bonus} coins`, '#b8860b');
          say(`${season.name} goal met — ${season.bonus} bonus coins.`);
          events |= EVENT_GOAL;
        }
      }
    }
    state.pendingEvents |= events;
  }

  function endDay() {
    let events = EVENT_DAY;
    let withered = 0;
    let ripened = 0;
    for (const bed of state.beds) {
      if (!bed.crop) {
        bed.watered = false;
        continue;
      }
      const cfg = CROPS[bed.crop];
      const wasRipe = bed.stage >= cfg.days;
      if (bed.watered) {
        bed.dryDays = 0;
        bed.wilted = false;
        if (bed.stage < cfg.days) {
          bed.stage += 1;
          bed.popT = 0.4;
          if (bed.stage >= cfg.days) ripened += 1;
        }
      } else {
        bed.dryDays += 1;
        if (bed.dryDays >= WILT_DAYS && bed.stage < cfg.days) bed.wilted = true;
        if (bed.dryDays >= DIE_DAYS && bed.stage < cfg.days) {
          const c = bedCenter(state.beds.indexOf(bed));
          puff(c.x, c.y, '#9a8f7a', 10, 50);
          bed.crop = null;
          bed.stage = 0;
          bed.wilted = false;
          bed.dryDays = 0;
          withered += 1;
          events |= EVENT_WITHER;
        }
      }
      if (bed.crop && wasRipe) {
        bed.ripeDays += 1;
        if (bed.ripeDays > RIPE_GRACE_DAYS) {
          const c = bedCenter(state.beds.indexOf(bed));
          puff(c.x, c.y, '#9a8f7a', 10, 50);
          bed.crop = null;
          bed.stage = 0;
          bed.ripeDays = 0;
          withered += 1;
          events |= EVENT_WITHER;
        }
      }
      bed.watered = false;
    }

    state.day += 1;
    if (state.day > DAYS_PER_SEASON) {
      state.day = 1;
      state.seasonIdx += 1;
      state.goalProgress = 0;
      state.goalDone = false;
      if (state.seasonIdx >= SEASONS.length) {
        state.seasonIdx = SEASONS.length - 1;
        state.day = DAYS_PER_SEASON;
        say('The year is complete. What a garden it was.');
        return events | EVENT_YEAR;
      }
      say(`${SEASONS[state.seasonIdx].name} arrives. New goal: harvest ${SEASONS[state.seasonIdx].goal} crops.`);
      events |= EVENT_SEASON;
    } else if (withered > 0) {
      say(`${withered} crop${withered === 1 ? '' : 's'} withered. Ripe crops and dry soil wait for no one.`);
    } else if (ripened > 0) {
      say(`${ripened} crop${ripened === 1 ? '' : 's'} ripened overnight — basket time.`);
    } else {
      const thirsty = state.beds.filter((b) => b.crop && b.stage < CROPS[b.crop].days).length;
      say(thirsty > 0 ? `Day ${state.day} of ${SEASONS[state.seasonIdx].name}. ${thirsty} growing crop${thirsty === 1 ? '' : 's'} to water.` : `Day ${state.day} of ${SEASONS[state.seasonIdx].name}. Plant something new.`);
    }
    return events;
  }

  function keepGardening() {
    state.year += 1;
    state.seasonIdx = 0;
    state.day = 1;
    state.goalProgress = 0;
    state.goalDone = false;
    state.goalsMet = 0;
    say(`Year ${state.year} begins. Spring again — the beds remember you.`);
    return EVENT_SEASON;
  }

  function step(dt) {
    state.time += dt;
    const g = state.gardener;

    if (g.mode === 'walk') {
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        g.x = g.tx;
        g.y = g.ty;
        performAction();
      } else {
        const stepLen = Math.min(d, GARDENER_SPEED * dt);
        g.x += (dx / d) * stepLen;
        g.y += (dy / d) * stepLen;
        g.facing = dx >= 0 ? 1 : -1;
        g.walkPhase += dt * 11;
      }
    } else if (g.mode === 'act') {
      g.actT -= dt;
      if (g.actKind === 'can' && g.targetBed >= 0) {
        const r = bedRect(g.targetBed);
        for (let i = 0; i < 3 && state.particles.length < 300; i++) {
          state.particles.push({
            x: g.x - 14 * g.facing + rng.range(-4, 4), y: g.y - 34,
            vx: -g.facing * rng.range(20, 55), vy: rng.range(30, 70),
            life: 0.45, maxLife: 0.45, color: '#7cc0ff', size: rng.range(2.2, 3.8), kind: 'drop', phase: 0,
          });
        }
        void r;
      }
      if (g.actT <= 0) {
        g.mode = 'idle';
        g.actKind = null;
        g.targetBed = -1;
      }
    }

    for (const bed of state.beds) bed.popT = Math.max(0, bed.popT - dt);

    // Ambient seasonal particles.
    const season = state.seasonIdx;
    const ambientKind = ['petal', 'butterfly', 'leaf', 'snow'][season];
    const rate = season === 1 ? 0.25 : 1.6;
    if (rng.chance(dt * rate) && state.particles.length < 300) {
      state.particles.push({
        x: rng.range(160, 860), y: rng.range(60, 140),
        vx: rng.range(-14, 14), vy: rng.range(10, 26),
        life: rng.range(3, 6), maxLife: 6,
        color: ['#f7c8d8', '#ffd166', '#e07a3f', '#ffffff'][season],
        size: rng.range(2, 3.6), kind: ambientKind, phase: rng.range(0, 6.28),
      });
    }
    for (const pt of state.particles) {
      pt.life -= dt;
      if (pt.kind === 'drop') {
        pt.vy += 260 * dt;
      } else if (pt.kind === 'puff') {
        pt.vx *= Math.exp(-2.4 * dt);
        pt.vy *= Math.exp(-2.4 * dt);
      } else {
        pt.x += (pt.vx + Math.sin(state.time * 1.8 + pt.phase) * 12) * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'butterfly') pt.y += Math.sin(state.time * 6 + pt.phase) * 22 * dt;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < FIELD.height + 10);

    for (const po of state.popups) {
      po.life -= dt;
      po.y -= 26 * dt;
    }
    state.popups = state.popups.filter((po) => po.life > 0);

    for (const cl of state.clouds) {
      cl.x += cl.v * dt;
      if (cl.x > FIELD.width + 120) cl.x = -120;
    }

    const events = state.pendingEvents;
    state.pendingEvents = 0;
    return events;
  }

  function gardenerBusy() {
    return state.gardener.mode !== 'idle';
  }

  function reset() {
    state.time = 0;
    state.coins = START_COINS;
    state.seeds = { ...START_SEEDS };
    state.harvest = { sunberry: 0, emberpepper: 0, moonmelon: 0 };
    state.earned = 0;
    state.harvestedTotal = 0;
    state.seasonIdx = 0;
    state.day = 1;
    state.year = 1;
    state.goalProgress = 0;
    state.goalsMet = 0;
    state.goalDone = false;
    state.tool = 'sunberry';
    state.particles = [];
    state.popups = [];
    state.pendingEvents = 0;
    state.gardener = { x: 512, y: 540, tx: 512, ty: 540, mode: 'idle', actT: 0, actKind: null, targetBed: -1, facing: 1, walkPhase: 0 };
    for (const bed of state.beds) {
      bed.crop = null;
      bed.stage = 0;
      bed.watered = false;
      bed.dryDays = 0;
      bed.ripeDays = 0;
      bed.wilted = false;
      bed.popT = 0;
    }
    say('Spring, day 1. Pick a seed packet, then click a bed to plant.');
  }

  return { state, step, reset, selectTool, buySeed, sellAll, applyBed, endDay, keepGardening, gardenerBusy, bedCenter };
}
