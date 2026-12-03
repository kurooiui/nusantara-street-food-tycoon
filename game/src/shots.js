// Stages the game for screenshots: ?shot=start shows the title over a lively
// street, ?shot=play shows a busy mid-day, ?shot=build shows the build menu
// with costs, and ?shot=profit shows the end-of-day profit screen. Every shot
// is deterministic from its seed, so the screenshots are repeatable renders
// of the game's own code.
import { buyStall, createWorld, hireStaff, nextDay, startDay, stepWorld, upgradeStall } from './world.js';

/** Run the simulation forward `ticks` ticks without waiting. */
export function fastForward(world, ticks) {
  world.running = true;
  for (let i = 0; i < ticks; i += 1) stepWorld(world);
  world.running = false;
}

/** A mid-game world: three stalls, two staff, some money earned. */
function demoWorld(seed) {
  const world = createWorld(seed);
  world.silent = true;
  world.phase = 'playing';
  world.money = 2000;
  buyStall(world, 0, 'teh');
  buyStall(world, 1, 'bakso');
  buyStall(world, 2, 'gorengan');
  upgradeStall(world, 1);
  hireStaff(world, 'cook');
  hireStaff(world, 'cashier');
  world.money = 640;
  world.totalProfit = 210;
  world.totalRevenue = 480;
  world.totalCustomers = 96;
  world.rating = 4.2;
  return world;
}

/**
 * Stage the named shot on `world` and return the world to show. The caller
 * owns rendering; shots only move the simulation.
 */
export function stageShot(name, seed = 1) {
  if (name === 'start') {
    const world = demoWorld(seed);
    startDay(world);
    fastForward(world, 14);
    world.phase = 'title';
    world.running = false;
    return world;
  }
  if (name === 'build') {
    const world = demoWorld(seed);
    startDay(world);
    fastForward(world, 20);
    world.selectedSlot = 3;
    world.selectedBuild = 'sate';
    world.running = false;
    return world;
  }
  if (name === 'profit') {
    const world = demoWorld(seed);
    startDay(world);
    fastForward(world, 60);
    world.phase = 'dayover';
    world.running = false;
    return world;
  }
  // play (default)
  const world = demoWorld(seed);
  startDay(world);
  fastForward(world, 30);
  world.running = true;
  return world;
}

export { nextDay };
