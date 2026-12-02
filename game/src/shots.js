// Screenshot scenes behind ?shot=spring|garden|autumn|winter. Each scene gardens by the real
// rules: a scripted keeper plants, waters, harvests and sells through the same action calls the
// UI makes, day after day, until the season and moment the shot wants — so every frame is a
// state real play reaches, and the same seed always gives the same frame.
import { CROPS, CROP_KEYS, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const ROTATION = ['sunberry', 'emberpepper', 'sunberry', 'moonmelon', 'emberpepper', 'sunberry'];

/** Run the world until the gardener is idle again (walk + action finished). */
function settle(world, capSeconds = 6) {
  for (let i = 0; i < capSeconds / STEP && world.gardenerBusy(); i++) world.step(STEP);
}

function act(world, tool, bed) {
  world.selectTool(tool);
  world.applyBed(bed);
  settle(world);
}

function ripeBeds(s) {
  return s.beds.map((b, i) => (b.crop && b.stage >= CROPS[b.crop].days ? i : -1)).filter((i) => i >= 0);
}

/** One sensible day of gardening: harvest ripe, water growing, plant empty, sell when laden. */
function gardenDay(world, { plantLimit = 8 } = {}) {
  const s = world.state;
  for (const i of ripeBeds(s)) act(world, 'basket', i);
  const laden = CROP_KEYS.reduce((n, k) => n + s.harvest[k], 0);
  if (laden >= 4) world.sellAll();
  for (let i = 0; i < 12; i++) {
    const b = s.beds[i];
    if (b.crop && !b.watered) act(world, 'can', i);
  }
  let planted = s.beds.filter((b) => b.crop).length;
  for (let i = 0; i < 12 && planted < plantLimit; i++) {
    if (s.beds[i].crop) continue;
    const crop = ROTATION[i % ROTATION.length];
    if (s.seeds[crop] === 0 && s.coins >= CROPS[crop].seedCost) world.buySeed(crop);
    if (s.seeds[crop] > 0) {
      act(world, crop, i);
      planted += 1;
      act(world, 'can', i);
    }
  }
}

function runDays(world, count, opts) {
  for (let d = 0; d < count; d++) {
    gardenDay(world, opts);
    world.endDay();
    settle(world);
  }
}

function runUntil(world, seasonIdx, day, opts) {
  for (let guard = 0; guard < 40 && !(world.state.seasonIdx === seasonIdx && world.state.day === day); guard++) {
    gardenDay(world, opts);
    world.endDay();
    settle(world);
  }
}

/**
 * The showcase day: water everything, sow two fresh beds, take exactly one ripe crop into the
 * basket, then end the day so growth ripens more — the morning frame holds every stage at once.
 */
function showcaseDay(world) {
  const s = world.state;
  for (let i = 0; i < 12; i++) {
    if (s.beds[i].crop && !s.beds[i].watered) act(world, 'can', i);
  }
  const ripe = ripeBeds(s);
  if (ripe.length > 0) act(world, 'basket', ripe[0]);
  let sown = 0;
  for (let i = 0; i < 12 && sown < 2; i++) {
    if (s.beds[i].crop) continue;
    const crop = sown === 0 ? 'sunberry' : 'emberpepper';
    if (s.seeds[crop] === 0 && s.coins >= CROPS[crop].seedCost) world.buySeed(crop);
    if (s.seeds[crop] > 0) {
      act(world, crop, i);
      act(world, 'can', i);
      sown += 1;
    }
  }
  world.endDay();
  settle(world);
  // Restock the seed shelf so the inventory reads like a working garden's.
  for (const k of CROP_KEYS) {
    while (s.seeds[k] < 2 && s.coins >= CROPS[k].seedCost) world.buySeed(k);
  }
}

/** Sow one fresh seed bed (stage 0) so the youngest stage shows in the frame. */
function sowFresh(world) {
  const s = world.state;
  const empty = s.beds.findIndex((b) => !b.crop);
  if (empty < 0) return;
  if (s.seeds.sunberry === 0 && s.coins >= CROPS.sunberry.seedCost) world.buySeed('sunberry');
  if (s.seeds.sunberry > 0) act(world, 'sunberry', empty);
}

/** Start a watering action and step partway into it, so droplets hang in the frame. */
function midWater(world) {
  const s = world.state;
  const target = s.beds.findIndex((b) => b.crop && !b.watered);
  const bed = target >= 0 ? target : s.beds.findIndex((b) => b.crop);
  if (bed < 0) return;
  world.selectTool('can');
  world.applyBed(bed);
  for (let i = 0; i < 6 / STEP && s.gardener.mode !== 'act'; i++) world.step(STEP);
  for (let i = 0; i < 0.32 / STEP; i++) world.step(STEP);
}

/** Set `world` to the named scene and return the screen to draw and the best year to show. */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'title') {
    runDays(world, 3, {});
    gardenDay(world, {});
    for (let i = 0; i < 1.5 / STEP; i++) world.step(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'spring') {
    runDays(world, 2, { plantLimit: 9 });
    // Day 3: sunberries ripe, peppers and melons mid-growth. Sow two fresh beds, then pour.
    sowFresh(world);
    sowFresh(world);
    for (const k of CROP_KEYS) {
      while (s.seeds[k] < 1 && s.coins >= CROPS[k].seedCost) world.buySeed(k);
    }
    midWater(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'garden') {
    runUntil(world, 1, 3, {});
    showcaseDay(world); // wakes on Summer day 4 with every stage standing
    sowFresh(world);
    sowFresh(world);
    midWater(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'autumn') {
    runUntil(world, 2, 4, {});
    showcaseDay(world); // Autumn day 5
    const ripe = ripeBeds(s);
    if (ripe.length > 0) {
      world.selectTool('basket');
      world.applyBed(ripe[0]);
      for (let i = 0; i < 6 / STEP && s.gardener.mode !== 'act'; i++) world.step(STEP);
      for (let i = 0; i < 0.2 / STEP; i++) world.step(STEP);
    } else {
      midWater(world);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // winter
  runUntil(world, 3, 5, {});
  showcaseDay(world); // Winter day 6
  sowFresh(world);
  if (CROP_KEYS.reduce((n, k) => n + s.harvest[k], 0) === 0) {
    const ripe = ripeBeds(s);
    if (ripe.length > 0) act(world, 'basket', ripe[0]);
  }
  for (let i = 0; i < 1.2 / STEP; i++) world.step(STEP); // let the snow gather
  midWater(world);
  return { screen: SCREEN_PLAY, best: 0 };
}
