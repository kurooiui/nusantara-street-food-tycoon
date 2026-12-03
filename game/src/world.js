// The game state and the day simulation: money, stalls, staff, customers,
// events, goals and save/load. No DOM in here, so the simulation can be driven
// fast-forward for screenshots and tests.
import {
  BASE_TRAFFIC,
  START_MONEY,
  CUSTOMER_COLORS,
  DAY_TICKS,
  EVENTS,
  GLOBAL_UPGRADES,
  LANDMARK,
  MAX_STALL_LEVEL,
  RENT_PER_DAY,
  SAVE_KEY,
  STALL_TYPES,
  STAFF_TYPES,
  baseServiceTicks,
  queueSeats,
  upgradeCost,
} from './config.js';
import { createRandom, pickWeighted } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAYING = 'playing';
export const PHASE_DAY_OVER = 'dayover';
export const PHASE_WON = 'won';
export const PHASE_LOST = 'lost';

export function stallType(id) {
  return STALL_TYPES.find((t) => t.id === id);
}

export function staffType(id) {
  return STAFF_TYPES.find((t) => t.id === id);
}

/** A fresh game. `seed` drives the event and customer rolls. */
export function createWorld(seed = 20261203) {
  return {
    seed,
    rng: createRandom(seed),
    phase: PHASE_TITLE,
    day: 1,
    tick: 0,
    running: false,
    speed: 1,
    money: START_MONEY,
    totalProfit: 0,
    totalRevenue: 0,
    totalCustomers: 0,
    totalLost: 0,
    rating: 3.5,
    selectedSlot: 0,
    selectedBuild: 'bakso',
    stalls: [null, null, null, null, null, null],
    staff: { cook: 0, cashier: 0, cleaner: 0, promoter: 0 },
    upgrades: { delivery: false, kiosk: false, landmark: false },
    event: null,
    eventLog: [],
    ledger: [],
    customers: [],
    floats: [],
    dayStats: freshDayStats(),
    lastSummary: null,
    bestDay: 0,
    version: 0,
    silent: false,
    nextCustomerId: 1,
  };
}

function freshDayStats() {
  return { revenue: 0, ingredientCost: 0, wages: 0, rent: 0, profit: 0, served: 0, lost: 0, tips: 0 };
}

export function openStalls(world) {
  return world.stalls.filter(Boolean);
}

export function totalWages(world) {
  let sum = 0;
  for (const type of STAFF_TYPES) sum += world.staff[type.id] * type.wage;
  return sum;
}

/** Foot-traffic multiplier for today, from rating, staff, upgrades and event. */
export function trafficMultiplier(world) {
  let m = 0.55 + 0.15 * openStalls(world).length;
  m *= 0.8 + world.rating * 0.08;
  m *= 1 + 0.15 * world.staff.promoter;
  if (world.upgrades.delivery) m *= 1.25;
  if (world.event) m *= world.event.traffic ?? 1;
  return m;
}

/** Demand for one stall: expensive menus sell less, cheap menus sell more. */
export function demandFor(stall) {
  const type = stallType(stall.type);
  const ratio = stall.price / type.price;
  return Math.max(0.35, Math.min(1.6, 2 - ratio)) * type.demand;
}

export function serviceTicksFor(world, stall) {
  const type = stallType(stall.type);
  let ticks = baseServiceTicks(type, stall.level);
  ticks *= 1 - 0.15 * Math.min(3, world.staff.cook);
  if (world.upgrades.kiosk) ticks *= 0.75;
  if (world.event && world.event.service) ticks *= world.event.service;
  return Math.max(1.5, ticks);
}

export function seatsFor(world, stall) {
  return queueSeats(stall.level) + world.staff.cashier;
}

function log(world, text, kind = 'info') {
  world.eventLog.unshift({ day: world.day, text, kind });
  if (world.eventLog.length > 30) world.eventLog.length = 30;
}

function floatText(world, x, text, kind = 'money') {
  world.floats.push({ x, text, kind, life: 1 });
  if (world.floats.length > 24) world.floats.shift();
}

export function goalProgress(world) {
  return [
    {
      id: 'profit',
      name: 'Total profit $1,000',
      done: world.totalProfit >= 1000,
      value: Math.max(0, world.totalProfit),
      target: 1000,
      label: `$${Math.max(0, Math.floor(world.totalProfit))} / $1,000`,
    },
    {
      id: 'stalls',
      name: 'Open 4 stalls',
      done: openStalls(world).length >= 4,
      value: openStalls(world).length,
      target: 4,
      label: `${openStalls(world).length} / 4 stalls`,
    },
    {
      id: 'landmark',
      name: 'Build the Legendary Food Court ($2,500)',
      done: world.upgrades.landmark,
      value: world.upgrades.landmark ? 1 : 0,
      target: 1,
      label: world.upgrades.landmark ? 'Built!' : landmarkReady(world) ? 'Ready to build' : 'Needs 4 stalls + 4.0★',
    },
  ];
}

export function landmarkReady(world) {
  return openStalls(world).length >= LANDMARK.needStalls && world.rating >= LANDMARK.needRating;
}

// ---- actions the player takes ----

export function buyStall(world, slot, typeId) {
  const type = stallType(typeId);
  if (!type || world.stalls[slot] || world.money < type.buildCost) return false;
  world.money -= type.buildCost;
  world.stalls[slot] = {
    type: typeId,
    level: 1,
    price: type.price,
    queue: [],
    serving: null,
    serveLeft: 0,
    soldToday: 0,
    revenueToday: 0,
  };
  world.version += 1;
  log(world, `Opened ${type.name} in slot ${slot + 1} for $${type.buildCost}.`, 'good');
  return true;
}

export function upgradeStall(world, slot) {
  const stall = world.stalls[slot];
  if (!stall || stall.level >= MAX_STALL_LEVEL) return false;
  const type = stallType(stall.type);
  const cost = upgradeCost(type, stall.level);
  if (world.money < cost) return false;
  world.money -= cost;
  stall.level += 1;
  world.version += 1;
  log(
    world,
    `${type.name} upgraded to level ${stall.level}${stall.level === 3 ? ' — now automated!' : ''}.`,
    'good',
  );
  return true;
}

export function sellStall(world, slot) {
  const stall = world.stalls[slot];
  if (!stall) return false;
  const refund = Math.round(stallType(stall.type).buildCost * 0.5);
  world.money += refund;
  world.stalls[slot] = null;
  world.version += 1;
  log(world, `Sold a stall back for $${refund}.`, 'info');
  return true;
}

export function setPrice(world, slot, delta) {
  const stall = world.stalls[slot];
  if (!stall) return false;
  const type = stallType(stall.type);
  const next = Math.max(1, Math.min(type.price * 2, stall.price + delta));
  if (next === stall.price) return false;
  stall.price = next;
  world.version += 1;
  return true;
}

export function hireStaff(world, id) {
  const type = staffType(id);
  if (!type || world.staff[id] >= type.max) return false;
  world.staff[id] += 1;
  world.version += 1;
  log(world, `Hired a ${type.name} ($${type.wage}/day).`, 'good');
  return true;
}

export function fireStaff(world, id) {
  if (world.staff[id] <= 0) return false;
  world.staff[id] -= 1;
  world.version += 1;
  log(world, `Let a ${staffType(id).name} go.`, 'info');
  return true;
}

export function buyUpgrade(world, id) {
  const up = GLOBAL_UPGRADES.find((u) => u.id === id);
  if (!up || world.upgrades[id] || world.money < up.cost) return false;
  world.money -= up.cost;
  world.upgrades[id] = true;
  world.version += 1;
  log(world, `Bought ${up.name} for $${up.cost}.`, 'good');
  return true;
}

export function buildLandmark(world) {
  if (world.upgrades.landmark || !landmarkReady(world) || world.money < LANDMARK.cost) return false;
  world.money -= LANDMARK.cost;
  world.upgrades.landmark = true;
  world.version += 1;
  world.phase = PHASE_WON;
  world.running = false;
  log(world, 'The Legendary Food Court opens to a cheering crowd!', 'good');
  return true;
}

// ---- the day ----

export function startDay(world) {
  if (world.phase === PHASE_TITLE) world.phase = PHASE_PLAYING;
  if (world.phase !== PHASE_PLAYING) return false;
  world.event = pickWeighted(world.rng, EVENTS);
  world.dayStats = freshDayStats();
  world.tick = 0;
  world.customers = [];
  if (world.event.id === 'viral') world.rating = Math.min(5, world.rating + 0.1);
  log(world, `Day ${world.day}: ${world.event.name} — ${world.event.text}`, world.event.kind);
  return true;
}

function expectedArrivalsToday(world) {
  return BASE_TRAFFIC * trafficMultiplier(world);
}

function spawnCustomer(world) {
  const stalls = openStalls(world);
  if (stalls.length === 0) return;
  const weights = stalls.map((s) => demandFor(s));
  let total = 0;
  for (const w of weights) total += w;
  let roll = world.rng() * total;
  let picked = stalls[0];
  for (let i = 0; i < stalls.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) {
      picked = stalls[i];
      break;
    }
  }
  const slot = world.stalls.indexOf(picked);
  // The street has 3 columns of plots; customers walk to their stall's column.
  const column = slot % 3;
  world.customers.push({
    id: world.nextCustomerId,
    slot,
    x: -40,
    targetX: 120 + column * 260,
    state: 'walking',
    patience: 26 + Math.floor(world.rng() * 14),
    color: CUSTOMER_COLORS[world.nextCustomerId % CUSTOMER_COLORS.length],
    paid: 0,
  });
  world.nextCustomerId += 1;
}

function serveTick(world) {
  for (const stall of openStalls(world)) {
    if (!stall.serving && stall.queue.length > 0) {
      stall.serving = stall.queue.shift();
      stall.serveLeft = serviceTicksFor(world, stall);
    }
    if (stall.serving) {
      stall.serveLeft -= 1;
      if (stall.serveLeft <= 0) {
        const customer = stall.serving;
        const type = stallType(stall.type);
        const ingredientMult = world.event && world.event.ingredient ? world.event.ingredient : 1;
        const ingredient = Math.round(type.ingredientCost * ingredientMult * 100) / 100;
        let paid = stall.price;
        let tip = 0;
        if (world.staff.cashier > 0 && world.rng() < 0.35) tip = 1;
        paid += tip;
        world.money += paid;
        world.totalRevenue += paid;
        world.dayStats.revenue += paid;
        world.dayStats.ingredientCost += ingredient;
        world.dayStats.tips += tip;
        world.dayStats.served += 1;
        world.totalCustomers += 1;
        stall.soldToday += 1;
        stall.revenueToday += paid;
        customer.state = 'leaving';
        customer.paid = paid;
        floatText(world, customer.targetX, `+$${paid}`, 'money');
        stall.serving = null;
      }
    }
  }
}

function customersTick(world) {
  const kept = [];
  for (const c of world.customers) {
    if (c.state === 'walking') {
      c.x += 55;
      if (c.x >= c.targetX) {
        const stall = world.stalls[c.slot];
        if (!stall) {
          c.state = 'leaving';
        } else if (stall.queue.length < seatsFor(world, stall)) {
          stall.queue.push(c);
          c.state = 'queue';
        } else {
          c.state = 'leaving';
          world.dayStats.lost += 1;
          world.totalLost += 1;
          floatText(world, c.targetX, 'FULL!', 'bad');
        }
      }
      kept.push(c);
    } else if (c.state === 'queue') {
      c.patience -= 1;
      if (c.patience <= 0) {
        const stall = world.stalls[c.slot];
        if (stall) {
          const i = stall.queue.indexOf(c);
          if (i >= 0) stall.queue.splice(i, 1);
        }
        c.state = 'leaving';
        world.dayStats.lost += 1;
        world.totalLost += 1;
        floatText(world, c.targetX, 'LEFT!', 'bad');
      }
      kept.push(c);
    } else if (c.state === 'leaving') {
      c.x += 70;
      if (c.x < 1300) kept.push(c);
    }
  }
  world.customers = kept;
}

/** Advance the simulation by one tick (half a second of game time). */
export function stepWorld(world) {
  if (!world.running || world.phase !== PHASE_PLAYING) return;
  world.tick += 1;
  const rate = expectedArrivalsToday(world) / DAY_TICKS;
  if (world.rng() < rate) spawnCustomer(world);
  customersTick(world);
  serveTick(world);
  for (const f of world.floats) f.life -= 0.04;
  world.floats = world.floats.filter((f) => f.life > 0);
  if (world.tick >= DAY_TICKS) endDay(world);
}

function endDay(world) {
  world.running = false;
  // Customers still queuing when the street closes go home hungry.
  for (const stall of openStalls(world)) {
    world.dayStats.lost += stall.queue.length;
    world.totalLost += stall.queue.length;
    stall.queue = [];
    stall.serving = null;
  }
  const wages = totalWages(world);
  const rent = RENT_PER_DAY;
  const s = world.dayStats;
  s.wages = wages;
  s.rent = rent;
  s.profit = Math.round((s.revenue - s.ingredientCost - wages - rent) * 100) / 100;
  world.money = Math.round((world.money - s.ingredientCost - wages - rent) * 100) / 100;
  world.totalProfit = Math.round((world.totalProfit + s.profit) * 100) / 100;
  world.bestDay = Math.max(world.bestDay, s.profit);

  if (world.event.id === 'critic') {
    if (world.rating >= 4) {
      world.money += 80;
      world.rating = Math.min(5, world.rating + 0.2);
      log(world, 'The critic loved it! +$80 bonus, rating up.', 'good');
    } else {
      world.rating = Math.max(1, world.rating - 0.2);
      log(world, 'The critic was unimpressed. Rating down.', 'bad');
    }
  }
  if (world.event.id === 'inspection') {
    if (world.staff.cleaner > 0) {
      world.rating = Math.min(5, world.rating + 0.1);
      log(world, 'Health inspection passed, spotless kitchen!', 'good');
    } else {
      world.money -= 60;
      log(world, 'Health inspection failed: $60 fine. Hire a Cleaner!', 'bad');
    }
  }
  const served = s.served;
  const lost = s.lost;
  const ratio = served + lost === 0 ? 0.5 : served / (served + lost);
  const target = Math.max(1, Math.min(5, 2.6 + ratio * 1.8 + (world.staff.cleaner > 0 ? 0.3 : 0) - (lost > 8 ? 0.3 : 0)));
  world.rating = Math.round(Math.min(5, Math.max(1, world.rating + (target - world.rating) * 0.25)) * 10) / 10;

  world.ledger.unshift({ day: world.day, revenue: s.revenue, costs: Math.round((s.ingredientCost + wages + rent) * 100) / 100, profit: s.profit, served, lost });
  if (world.ledger.length > 7) world.ledger.length = 7;
  world.lastSummary = { ...s, day: world.day, event: world.event ? world.event.name : '—' };

  saveGame(world);
  if (world.money < 0) {
    world.phase = PHASE_LOST;
    log(world, `Bankrupt on day ${world.day}. The stalls go dark.`, 'bad');
  } else {
    world.phase = PHASE_DAY_OVER;
  }
  world.version += 1;
}

export function nextDay(world) {
  if (world.phase !== PHASE_DAY_OVER) return false;
  world.day += 1;
  world.phase = PHASE_PLAYING;
  world.customers = [];
  for (const stall of openStalls(world)) {
    stall.queue = [];
    stall.serving = null;
    stall.soldToday = 0;
    stall.revenueToday = 0;
  }
  startDay(world);
  world.running = true;
  return true;
}

// ---- save / load ----

export function saveGame(world) {
  try {
    const data = {
      day: world.day,
      money: world.money,
      totalProfit: world.totalProfit,
      totalRevenue: world.totalRevenue,
      totalCustomers: world.totalCustomers,
      totalLost: world.totalLost,
      rating: world.rating,
      stalls: world.stalls,
      staff: world.staff,
      upgrades: world.upgrades,
      ledger: world.ledger,
      eventLog: world.eventLog,
      bestDay: world.bestDay,
      seed: world.seed,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function hasSave() {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch {
    return false;
  }
}

export function loadGame(world) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    world.day = data.day;
    world.money = data.money;
    world.totalProfit = data.totalProfit;
    world.totalRevenue = data.totalRevenue;
    world.totalCustomers = data.totalCustomers;
    world.totalLost = data.totalLost;
    world.rating = data.rating;
    world.stalls = data.stalls;
    world.staff = data.staff;
    world.upgrades = data.upgrades;
    world.ledger = data.ledger || [];
    world.eventLog = data.eventLog || [];
    world.bestDay = data.bestDay || 0;
    world.phase = PHASE_PLAYING;
    world.tick = 0;
    world.running = false;
    world.customers = [];
    world.dayStats = freshDayStats();
    world.version += 1;
    startDay(world);
    return true;
  } catch {
    return false;
  }
}

export function resetGame(world) {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // storage unavailable: still reset in memory
  }
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
  world.version += 1;
}
