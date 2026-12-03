// Bootstraps Nusantara Street Food Tycoon: owns the world, the renderer, the
// tick loop and every button. The game runs offline from static files.
import { TICK_SECONDS } from './config.js';
import { createInput, ACTION_HELP, ACTION_MUTE, ACTION_NEXT, ACTION_RUN } from './input.js';
import { createRenderer, fmtMoney } from './render.js';
import { soundBad, soundBuild, soundClick, soundCoin, soundDayEnd, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import {
  PHASE_DAY_OVER,
  PHASE_LOST,
  PHASE_PLAYING,
  PHASE_TITLE,
  PHASE_WON,
  buildLandmark,
  buyStall,
  buyUpgrade,
  createWorld,
  fireStaff,
  hasSave,
  hireStaff,
  loadGame,
  nextDay,
  resetGame,
  saveGame,
  sellStall,
  setPrice,
  startDay,
  stepWorld,
  upgradeStall,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

let world = shot ? stageShot(shot, seed) : createWorld(20261203);
if (shot) world.silent = true;

const input = createInput();
let helpOpen = false;
let lastServed = 0;
let lastPhase = world.phase;
let timer = null;

const renderer = createRenderer(world, {});
renderer.render();

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function stopLoop() {
  if (timer) clearInterval(timer);
  timer = null;
}

function toggleRun() {
  if (world.phase === PHASE_TITLE) {
    doPlay();
    return;
  }
  if (world.phase !== PHASE_PLAYING) return;
  if (world.tick === 0 && !world.event) startDay(world);
  world.running = !world.running;
  if (!world.silent) soundClick();
  renderer.render();
}

function doPlay() {
  world.phase = PHASE_PLAYING;
  startDay(world);
  world.running = true;
  if (!world.silent) soundBuild();
  renderer.render();
}

function doNext() {
  if (nextDay(world)) {
    lastServed = world.totalCustomers;
    if (!world.silent) soundClick();
    renderer.render();
  }
}

function doMute() {
  const muted = toggleMute();
  document.getElementById('btn-sound').textContent = muted ? '🔇 Muted' : '🔊 Sound';
  toast(muted ? 'Sound off' : 'Sound on');
}

function toggleHelp() {
  helpOpen = !helpOpen;
  renderer.setHelp(helpOpen);
}

/** One delegated click handler for every button in the game. */
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const slot = Number(el.dataset.slot ?? -1);
  const type = el.dataset.type;
  if (!world.silent) soundClick();
  switch (action) {
    case 'play':
      doPlay();
      break;
    case 'continue':
      if (hasSave() && loadGame(world)) {
        world.running = true;
        toast('Save loaded — welcome back!');
      } else {
        toast('No save found yet — starting fresh.');
        doPlay();
      }
      renderer.render();
      break;
    case 'help':
      toggleHelp();
      break;
    case 'close-help':
      toggleHelp();
      break;
    case 'restart':
      resetGame(world);
      lastServed = 0;
      doPlay();
      break;
    case 'next':
      doNext();
      break;
    case 'save':
      saveGame(world);
      toast('Game saved in this browser.');
      break;
    case 'select-slot':
      world.selectedSlot = slot;
      renderer.render();
      break;
    case 'pick-build':
      world.selectedBuild = type;
      renderer.render();
      break;
    case 'build':
      if (buyStall(world, world.selectedSlot, type)) {
        if (!world.silent) soundBuild();
        toast(`${type} stall opened!`);
      } else {
        toast('Cannot build there — need an empty plot and enough money.');
      }
      renderer.render();
      break;
    case 'upgrade':
      if (upgradeStall(world, slot)) {
        if (!world.silent) soundBuild();
      } else {
        toast('Not enough money to upgrade.');
      }
      renderer.render();
      break;
    case 'sell':
      sellStall(world, slot);
      renderer.render();
      break;
    case 'price-up':
      setPrice(world, slot, 1);
      renderer.render();
      break;
    case 'price-down':
      setPrice(world, slot, -1);
      renderer.render();
      break;
    case 'hire':
      if (!hireStaff(world, type)) toast('No more room for that job.');
      renderer.render();
      break;
    case 'fire':
      fireStaff(world, type);
      renderer.render();
      break;
    case 'upgrade-buy':
      if (!buyUpgrade(world, type)) toast('Not enough money for that upgrade.');
      renderer.render();
      break;
    case 'landmark':
      if (buildLandmark(world)) {
        if (!world.silent) soundBuild();
        toast('🏆 The Legendary Food Court is yours!');
      } else {
        toast('Need 4 stalls, 4.0★ and $2,500.');
      }
      renderer.render();
      break;
    default:
      break;
  }
});

document.getElementById('btn-run').addEventListener('click', toggleRun);
document.getElementById('btn-next').addEventListener('click', doNext);
document.getElementById('btn-speed').addEventListener('click', () => {
  world.speed = world.speed === 1 ? 2 : world.speed === 2 ? 4 : 1;
  stopLoop();
  startLoopWithSpeed();
  renderer.render();
});
document.getElementById('btn-sound').addEventListener('click', doMute);
document.getElementById('btn-help').addEventListener('click', toggleHelp);
document.getElementById('btn-save').addEventListener('click', () => {
  saveGame(world);
  toast('Game saved in this browser.');
});
document.getElementById('btn-load').addEventListener('click', () => {
  if (hasSave() && loadGame(world)) {
    world.running = false;
    toast('Save loaded.');
  } else {
    toast('No save found yet.');
  }
  renderer.render();
});
document.getElementById('btn-reset').addEventListener('click', () => {
  resetGame(world);
  lastServed = 0;
  helpOpen = false;
  renderer.setHelp(false);
  toast('New game started.');
  renderer.render();
});

function startLoopWithSpeed() {
  stopLoop();
  timer = setInterval(() => {
    const actions = input.takeActions();
    if (actions & ACTION_RUN) toggleRun();
    if (actions & ACTION_MUTE) doMute();
    if (actions & ACTION_HELP) toggleHelp();
    if (actions & ACTION_NEXT && world.phase === PHASE_DAY_OVER) doNext();
    if (world.running && world.phase === PHASE_PLAYING) {
      for (let i = 0; i < world.speed; i += 1) stepWorld(world);
      if (world.totalCustomers > lastServed) {
        if (!world.silent) soundCoin();
        lastServed = world.totalCustomers;
      }
      if (world.phase === PHASE_DAY_OVER) {
        if (!world.silent) soundDayEnd();
        toast(`Day ${world.day} done: ${world.lastSummary.profit >= 0 ? '+' : ''}${fmtMoney(world.lastSummary.profit)} profit`);
      }
    }
    renderer.render();
  }, TICK_SECONDS * 1000);
}

startLoopWithSpeed();
