// Every tuning number, price and colour in one place, so the economy can be
// balanced without touching the simulation or the renderer.
export const DAY_TICKS = 60;
export const TICK_SECONDS = 0.5;
export const START_MONEY = 450;
export const RENT_PER_DAY = 15;
export const SAVE_KEY = 'nusantara-tycoon.save.v1';

export const PALETTE = {
  cream: '#fff6e5',
  paper: '#fffdf7',
  ink: '#3a2418',
  terracotta: '#b33a2b',
  orange: '#e8722a',
  amber: '#f2a541',
  leaf: '#4e7a3a',
  teal: '#2a7f6f',
  gold: '#f2c94c',
  muted: '#8a6f5c',
  line: '#e8d5b5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The five stall types. price = menu price, cost = ingredients per sale. */
export const STALL_TYPES = [
  {
    id: 'teh',
    name: 'Es Teh Manis',
    tagline: 'Sweet iced tea, fast and cheap',
    icon: 'teh',
    color: '#e8722a',
    buildCost: 80,
    price: 2,
    ingredientCost: 0.6,
    serviceTicks: 3,
    demand: 1.25,
  },
  {
    id: 'gorengan',
    name: 'Gorengan Stall',
    tagline: 'Crispy fritters by the bag',
    icon: 'gorengan',
    color: '#f2a541',
    buildCost: 140,
    price: 3,
    ingredientCost: 1.0,
    serviceTicks: 4,
    demand: 1.15,
  },
  {
    id: 'bakso',
    name: 'Bakso Cart',
    tagline: 'Meatball soup, the crowd favourite',
    icon: 'bakso',
    color: '#b33a2b',
    buildCost: 220,
    price: 5,
    ingredientCost: 1.8,
    serviceTicks: 5,
    demand: 1.1,
  },
  {
    id: 'sate',
    name: 'Sate Grill',
    tagline: 'Charcoal satay skewers',
    icon: 'sate',
    color: '#7a4a21',
    buildCost: 280,
    price: 7,
    ingredientCost: 2.5,
    serviceTicks: 6,
    demand: 1.0,
  },
  {
    id: 'nasgor',
    name: 'Nasi Goreng Wok',
    tagline: 'Wok-fried rice, premium plates',
    icon: 'nasgor',
    color: '#2a7f6f',
    buildCost: 380,
    price: 9,
    ingredientCost: 3.2,
    serviceTicks: 7,
    demand: 0.9,
  },
];

export const MAX_STALL_LEVEL = 3;
/** Upgrade cost for moving a stall from `level` to `level + 1`. */
export function upgradeCost(type, level) {
  return Math.round(type.buildCost * (0.7 + 0.35 * level));
}
/** Service ticks for a stall at a level, before staff and event modifiers. */
export function baseServiceTicks(type, level) {
  return Math.max(2, Math.round(type.serviceTicks * (1 - 0.18 * (level - 1))));
}
/** Queue seats for a stall at a level, before the cashier bonus. */
export function queueSeats(level) {
  return 2 + level;
}

export const STAFF_TYPES = [
  {
    id: 'cook',
    name: 'Cook',
    blurb: 'Serves 15% faster per cook (max 3)',
    wage: 20,
    max: 3,
  },
  {
    id: 'cashier',
    name: 'Cashier',
    blurb: '+1 queue seat per stall, +$1 tips sometimes',
    wage: 15,
    max: 2,
  },
  {
    id: 'cleaner',
    name: 'Cleaner',
    blurb: 'Keeps rating up, passes health checks',
    wage: 10,
    max: 2,
  },
  {
    id: 'promoter',
    name: 'Promoter',
    blurb: '+15% foot traffic per promoter',
    wage: 12,
    max: 2,
  },
];

export const GLOBAL_UPGRADES = [
  {
    id: 'delivery',
    name: 'Delivery App',
    blurb: 'Online orders: +25% customers every day',
    cost: 350,
  },
  {
    id: 'kiosk',
    name: 'Self-Service Kiosk',
    blurb: 'All stalls serve 25% faster',
    cost: 250,
  },
];

export const LANDMARK = {
  id: 'landmark',
  name: 'Legendary Food Court',
  blurb: 'The landmark that wins the game. Needs 4 stalls and 4.0 stars.',
  cost: 2500,
  needStalls: 4,
  needRating: 4.0,
};

export const GOALS = [
  { id: 'profit', name: 'Total profit $1,000', target: 1000 },
  { id: 'stalls', name: 'Open 4 stalls', target: 4 },
  { id: 'landmark', name: 'Build the Legendary Food Court', target: 1 },
];

/** One random event is drawn at the start of every day (weights sum to 100). */
export const EVENTS = [
  {
    id: 'sunny',
    name: 'Sunny Day',
    text: 'Clear skies, steady crowds.',
    weight: 22,
    traffic: 1.1,
    kind: 'good',
  },
  {
    id: 'rain',
    name: 'Heavy Rain',
    text: 'Rain keeps people home. Traffic -40%.',
    weight: 14,
    traffic: 0.6,
    kind: 'bad',
  },
  {
    id: 'festival',
    name: 'Food Festival',
    text: 'A festival next door! Traffic +80%.',
    weight: 10,
    traffic: 1.8,
    kind: 'good',
  },
  {
    id: 'critic',
    name: 'Food Critic Visit',
    text: 'A critic eats here today. Rating decides the review.',
    weight: 10,
    traffic: 1.0,
    kind: 'critic',
  },
  {
    id: 'spike',
    name: 'Ingredient Price Spike',
    text: 'Market prices jump. Ingredients cost 50% more today.',
    weight: 10,
    traffic: 1.0,
    ingredient: 1.5,
    kind: 'bad',
  },
  {
    id: 'outage',
    name: 'Power Outage',
    text: 'The grill runs on gas, the rest crawls. Service 2x slower.',
    weight: 8,
    traffic: 1.0,
    service: 2.0,
    kind: 'bad',
  },
  {
    id: 'viral',
    name: 'Viral Video',
    text: 'Someone filmed your bakso! Traffic +50%, rating +0.1.',
    weight: 10,
    traffic: 1.5,
    rating: 0.1,
    kind: 'good',
  },
  {
    id: 'inspection',
    name: 'Health Inspection',
    text: 'An inspector checks the kitchen. Cleaners save you.',
    weight: 8,
    traffic: 1.0,
    kind: 'inspection',
  },
  {
    id: 'quiet',
    name: 'Quiet Monday',
    text: 'A slow day. Traffic -20%.',
    weight: 8,
    traffic: 0.8,
    kind: 'bad',
  },
];

export const BASE_TRAFFIC = 32;
export const CUSTOMER_COLORS = ['#b33a2b', '#2a7f6f', '#e8722a', '#7a4a21', '#4e7a3a', '#8a5a9e'];
