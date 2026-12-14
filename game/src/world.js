// Pure game logic: fish population, bite/reel simulation, economy, goals.
// No DOM here — the playtest bot imports this directly under Node.
import { SPECIES, UPGRADES, GOALS } from './data.js';
import { clamp } from './rng.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 300; // surface line
export const FLOOR_Y = 690;
export const PIER_X = 300; // fisher stands here
export const ROD_TIP = { x: 372, y: 196 };

export function phaseOf(hour) {
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19.5) return 'dusk';
  return 'night';
}
export const PHASE_LABEL = { morning: 'Morning', day: 'Midday', dusk: 'Golden Dusk', night: 'Night' };

export function newGame(rng) {
  const g = {
    rng,
    hour: 17.4, // start at golden dusk — the game's namesake
    day: 1,
    coins: 30,
    earned: 0,
    caught: 0,
    rareCaught: 0,
    legendCaught: 0,
    basket: [], // {speciesId, size, value}
    logbook: {}, // speciesId -> {count, best}
    upgrades: { rod: 0, bait: 0, boat: 0 },
    goalsDone: {},
    fish: [],
    state: 'idle', // idle | charging | flying | waiting | bite | reeling | caught | snapped
    power: 0,
    bobber: null, // {x,y,vx,vy,depth}
    hook: null, // {species, size, value, progress, tension, struggle, struggleT, calmT}
    biteTimer: 0,
    biteWindow: 0,
    nibbleT: 0,
    lastCatch: null,
    message: '',
    messageT: 0,
    time: 0,
  };
  for (let i = 0; i < 16; i++) g.fish.push(spawnFish(g, true));
  return g;
}

export function discovered(g) {
  return Object.keys(g.logbook).length;
}
export function metric(g, name) {
  if (name === 'discovered') return discovered(g);
  return g[name] ?? 0;
}

function speciesWeights(g) {
  const phase = phaseOf(g.hour);
  const bait = g.upgrades.bait;
  const lamp = g.upgrades.boat >= 3;
  return SPECIES.map((s) => {
    let w = [175, 62, 21, 6.5, 2][s.rarity];
    if (s.time === phase) w *= 2.6;
    else if (s.time !== 'any') w *= phase === 'night' && s.time === 'day' ? 0.12 : 0.35;
    if (s.time === 'night' && lamp) w *= 1.8;
    w *= 1 + bait * 0.22 * s.rarity; // better bait pulls rarer fish in
    return w;
  });
}
export function pickSpecies(g) {
  const weights = speciesWeights(g);
  let total = 0;
  for (const w of weights) total += w;
  let roll = g.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function spawnFish(g, anywhere = false) {
  const s = pickSpecies(g);
  const depthFrac = s.depth[0] + g.rng() * (s.depth[1] - s.depth[0]);
  const dir = g.rng() < 0.5 ? -1 : 1;
  return {
    species: s,
    x: anywhere ? 380 + g.rng() * 860 : dir > 0 ? 350 : 1260,
    y: WATER_Y + 26 + depthFrac * (FLOOR_Y - WATER_Y - 60),
    dir,
    speed: s.speed * (0.7 + g.rng() * 0.6),
    wobble: g.rng() * Math.PI * 2,
    scale: 0.75 + g.rng() * 0.6,
  };
}

export function castRange(g) {
  return 380 + g.upgrades.boat * 90; // px of horizontal reach at full power
}
export function maxDepthFrac(g) {
  return 0.55 + g.upgrades.boat * 0.12;
}

// --- actions -------------------------------------------------------------
export function startCharge(g) {
  if (g.state !== 'idle') return false;
  g.state = 'charging';
  g.power = 0;
  return true;
}
export function releaseCast(g) {
  if (g.state !== 'charging') return null;
  const p = clamp(g.power, 0.08, 1);
  const vx = 180 + p * castRange(g) * 0.92;
  const vy = -(330 + p * 260);
  g.bobber = { x: ROD_TIP.x, y: ROD_TIP.y, vx, vy, depth: 0, landed: false };
  g.state = 'flying';
  return 'cast';
}
// Deterministic cast used by the bot / screenshot staging.
export function castAt(g, power) {
  g.state = 'charging';
  g.power = power;
  return releaseCast(g);
}

export function tryHook(g) {
  if (g.state === 'bite') {
    const s = g.pendingSpecies;
    const size = Math.round(s.size[0] + g.rng() * (s.size[1] - s.size[0]));
    const sizeFrac = (size - s.size[0]) / Math.max(1, s.size[1] - s.size[0]);
    g.hook = {
      species: s, size,
      value: Math.round(s.value * (0.7 + sizeFrac * 0.9)),
      progress: 14, tension: 16,
      struggle: 0, struggleT: 0, calmT: 0.8 + g.rng() * 0.8,
      x: g.bobber.x, y: g.bobber.y,
    };
    g.state = 'reeling';
    return 'hooked';
  }
  if (g.state === 'waiting') {
    // Yanked too early: scare the fish, reel the empty hook back in.
    g.state = 'idle';
    g.bobber = null;
    g.message = 'Too soon! The fish scattered…';
    g.messageT = 2.2;
    return 'scared';
  }
  return null;
}

export function sellBasket(g) {
  if (!g.basket.length) return 0;
  const total = g.basket.reduce((a, f) => a + f.value, 0);
  g.coins += total;
  g.earned += total;
  g.basket = [];
  checkGoals(g);
  return total;
}
export function buyUpgrade(g, id) {
  const up = UPGRADES.find((u) => u.id === id);
  const lvl = g.upgrades[id];
  if (!up || lvl >= 4) return false;
  const cost = up.costs[lvl + 1];
  if (g.coins < cost) return false;
  g.coins -= cost;
  g.upgrades[id] = lvl + 1;
  return true;
}

function checkGoals(g) {
  const newly = [];
  for (const goal of GOALS) {
    if (g.goalsDone[goal.id]) continue;
    if (metric(g, goal.metric) >= goal.target) {
      g.goalsDone[goal.id] = true;
      g.coins += goal.reward;
      newly.push(goal);
    }
  }
  return newly;
}

function landFish(g) {
  const h = g.hook;
  const isNew = !g.logbook[h.species.id];
  const entry = g.logbook[h.species.id] || { count: 0, best: 0 };
  entry.count += 1;
  entry.best = Math.max(entry.best, h.size);
  g.logbook[h.species.id] = entry;
  g.basket.push({ speciesId: h.species.id, size: h.size, value: h.value });
  g.caught += 1;
  if (h.species.rarity >= 2) g.rareCaught += 1;
  if (h.species.rarity >= 4) g.legendCaught += 1;
  g.lastCatch = { species: h.species, size: h.size, value: h.value, isNew };
  g.hook = null;
  g.bobber = null;
  g.state = 'caught';
  g.hour += 0.55; // each catch moves the day along
  if (g.hour >= 24) { g.hour -= 24; g.day += 1; }
  return checkGoals(g);
}

// --- simulation step -------------------------------------------------------
// input: {holding:boolean} — holding charges a cast or reels.
export function step(g, dt, input = {}) {
  const events = [];
  g.time += dt;
  if (g.messageT > 0) g.messageT -= dt;

  // fish swim; population drifts toward the current phase's species
  for (const f of g.fish) {
    f.wobble += dt * 3;
    let vx = f.dir * f.speed;
    if (g.state === 'waiting' && g.bobber && f.species === g.pendingSpecies) {
      const dx = g.bobber.x - f.x;
      vx = clamp(dx * 1.6, -f.speed * 1.7, f.speed * 1.7);
      f.dir = dx >= 0 ? 1 : -1;
      f.y += clamp(g.bobber.y - f.y, -30, 30) * dt;
    }
    f.x += vx * dt;
    if (f.x < 345) f.dir = 1;
    if (f.x > 1265) f.dir = -1;
  }
  if (g.rng() < dt * 0.25 && g.fish.length) {
    const i = Math.floor(g.rng() * g.fish.length);
    g.fish[i] = spawnFish(g);
  }

  if (g.state === 'charging') {
    g.power = clamp(g.power + dt * 0.85, 0, 1);
  } else if (g.state === 'flying' && g.bobber) {
    const b = g.bobber;
    b.vy += 780 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y >= WATER_Y + 4 && b.vy > 0) {
      b.y = WATER_Y + 4;
      b.landed = true;
      const reach = clamp((b.x - PIER_X) / 900, 0, 1);
      b.depth = clamp(0.15 + reach * maxDepthFrac(g), 0.1, 0.98);
      g.state = 'waiting';
      // The fish that will bite: chosen now, biased by how deep the hook sank.
      g.pendingSpecies = pickBitingSpecies(g, b.depth);
      const bait = g.upgrades.bait;
      g.biteTimer = (2.6 + g.rng() * 3.4) * (1 - bait * 0.11);
      g.nibbleT = g.biteTimer * 0.55;
      events.push('splash');
    }
  } else if (g.state === 'waiting' && g.bobber) {
    const targetY = WATER_Y + 26 + g.bobber.depth * (FLOOR_Y - WATER_Y - 60);
    g.bobber.y += clamp(targetY - g.bobber.y, -46 * dt, 46 * dt);
    g.biteTimer -= dt;
    if (g.nibbleT > 0) {
      g.nibbleT -= dt;
      if (g.nibbleT <= 0) events.push('nibble');
    }
    if (g.biteTimer <= 0) {
      g.state = 'bite';
      g.biteWindow = 1.15 - g.pendingSpecies.rarity * 0.09;
      events.push('bite');
    }
  } else if (g.state === 'bite') {
    g.biteWindow -= dt;
    if (g.biteWindow <= 0) {
      g.state = 'idle';
      g.bobber = null;
      g.message = 'It got away… watch for the !';
      g.messageT = 2.2;
      events.push('escaped');
    }
  } else if (g.state === 'reeling' && g.hook) {
    const h = g.hook;
    const rod = g.upgrades.rod;
    // struggle bursts, telegraphed by rising tension
    if (h.struggleT > 0) {
      h.struggleT -= dt;
      h.struggle = Math.min(1, h.struggle + dt * 4);
    } else {
      h.struggle = Math.max(0, h.struggle - dt * 2.5);
      h.calmT -= dt;
      if (h.calmT <= 0) {
        h.struggleT = 0.7 + g.rng() * 0.9;
        h.calmT = (0.85 + g.rng() * 1.05) / (0.7 + h.species.strength * 0.25);
        events.push('struggle');
      }
    }
    const pull = h.species.strength * (0.55 + h.struggle * 1.15);
    if (input.holding) {
      h.progress += dt * (11.5 + rod * 3.0) * (1 - h.struggle * 0.45);
      h.tension += dt * (13 + pull * 19 + h.struggle * pull * 16 - rod * 2.6);
      events.push('reel');
    } else {
      h.progress -= dt * pull * 1.15;
      h.tension -= dt * 44;
    }
    h.tension = clamp(h.tension, 0, 130);
    h.progress = clamp(h.progress, 0, 100);
    // fish position rides the line toward the pier
    const t = h.progress / 100;
    h.x = g.bobber.x + (PIER_X + 60 - g.bobber.x) * t + Math.sin(g.time * 9) * h.struggle * 14;
    h.y = g.bobber.y + (WATER_Y - 6 - g.bobber.y) * t * t;
    if (h.tension >= 100) {
      g.state = 'snapped';
      g.message = `The line snapped! A ${h.species.name} escaped.`;
      g.messageT = 2.6;
      g.hook = null;
      g.bobber = null;
      events.push('snapped');
    } else if (h.progress >= 100) {
      const goals = landFish(g);
      events.push('caught');
      for (const goal of goals) events.push(`goal:${goal.id}`);
    } else if (h.progress <= 0 && !input.holding) {
      g.state = 'idle';
      g.message = 'It slipped the hook…';
      g.messageT = 2.2;
      g.hook = null;
      g.bobber = null;
      events.push('slipped');
    }
  }
  return events;
}

function pickBitingSpecies(g, depthFrac) {
  // Prefer species whose depth band contains the hook; fall back to any.
  for (let tries = 0; tries < 6; tries++) {
    const s = pickSpecies(g);
    if (depthFrac >= s.depth[0] - 0.12 && depthFrac <= s.depth[1] + 0.12) return s;
  }
  return pickSpecies(g);
}

export function dismissCatch(g) {
  if (g.state === 'caught' || g.state === 'snapped') g.state = 'idle';
}
