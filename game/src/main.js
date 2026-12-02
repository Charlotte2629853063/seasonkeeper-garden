// SEASONKEEPER — boot and the one loop. Clicks route to world actions; the world steps at a
// fixed 1/60 s for the gardener, particles and ambient life. Screens: title, play, year.
//
// ?seed=N fixes the garden's variation. ?shot=spring|garden|autumn|winter (with &seed=N)
// stages that scene instead of running the loop and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUY, EVENT_DAY, EVENT_ERROR, EVENT_GOAL, EVENT_HARVEST, EVENT_PLANT, EVENT_SEASON, EVENT_SELECT, EVENT_SELL, EVENT_WATER, EVENT_WITHER, EVENT_YEAR } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, createInput } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_TITLE, SCREEN_YEAR } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, sfx, toggleMute } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    /* storage can be off: the best then lasts this visit only */
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game = { world, screen: scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  window.__game = { world, get screen() { return screen; } };

  // The title backdrop is a living spring garden, staged by the same script as the title shot.
  stageShot('title', world);

  function announce(message) {
    status.textContent = message;
  }

  function soundFor(events) {
    if (events & EVENT_SELECT) sfx.select();
    if (events & EVENT_PLANT) sfx.plant();
    if (events & EVENT_WATER) sfx.water();
    if (events & EVENT_HARVEST) sfx.harvest();
    if (events & EVENT_SELL) sfx.sell();
    if (events & EVENT_BUY) sfx.buy();
    if (events & EVENT_DAY) sfx.day();
    if (events & EVENT_SEASON) sfx.season();
    if (events & EVENT_GOAL) sfx.goal();
    if (events & EVENT_WITHER) sfx.wither();
    if (events & EVENT_ERROR) sfx.error();
  }

  function startGame() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Spring, day 1. Pick a seed packet, then click a bed to plant.');
  }

  function handleClick(hit) {
    if (screen === SCREEN_YEAR) {
      if (hit === 'keep') {
        soundFor(world.keepGardening());
        screen = SCREEN_PLAY;
        announce(world.state.message);
      }
      return;
    }
    if (screen !== SCREEN_PLAY || !hit) return;
    ensureAudio();
    if (hit.startsWith('tool:')) soundFor(world.selectTool(hit.slice(5)));
    else if (hit.startsWith('buy:')) soundFor(world.buySeed(hit.slice(4)));
    else if (hit.startsWith('bed:')) world.applyBed(Number(hit.slice(4)));
    else if (hit === 'sell') soundFor(world.sellAll());
    else if (hit === 'endday') {
      const events = world.endDay();
      soundFor(events);
      if (events & EVENT_YEAR) {
        screen = SCREEN_YEAR;
        if (world.state.earned > best) {
          best = world.state.earned;
          saveBest(best);
        }
        announce(`Year complete. Earned ${world.state.earned} coins.`);
        return;
      }
    }
    announce(world.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > MAX_FRAME) dt = MAX_FRAME;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE && actions & ACTION_CONFIRM) startGame();
    else if (screen === SCREEN_PLAY && actions & ACTION_END_DAY) {
      // Enter ends the day only when it was not also a click that started something else;
      // clicks are handled below in the same frame, so check for a pending bed/tool click.
      const hits = input.takeClicks(screen);
      if (hits.length === 0) handleClick('endday');
      else hits.forEach(handleClick);
    } else {
      input.takeClicks(screen).forEach(handleClick);
    }

    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      soundFor(world.step(STEP));
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 8) accumulator = 0;

    renderer.draw(world.state, screen, best, input.hover(screen), muted);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
