// Entry point: input, loop, particles, save/load, screenshot staging (?shot=…).
import { makeRng } from './rng.js';
import {
  newGame, step, startCharge, releaseCast, castAt, tryHook, sellBasket,
  buyUpgrade, dismissCatch, spawnFish, WATER_Y,
} from './world.js';
import { draw, buttons } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { SPECIES } from './data.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261214;
const shot = params.get('shot');

let g = newGame(makeRng(seed));
const ui = { screen: shot ? 'play' : 'title', overlay: null, mouse: { x: -99, y: -99 }, particles: [], floaters: [] };
let holding = false;
let reelClickT = 0;

function save() {
  if (shot) return;
  try {
    localStorage.setItem('senja-save', JSON.stringify({
      coins: g.coins, earned: g.earned, caught: g.caught, rareCaught: g.rareCaught,
      legendCaught: g.legendCaught, basket: g.basket, logbook: g.logbook,
      upgrades: g.upgrades, goalsDone: g.goalsDone, day: g.day, hour: g.hour,
    }));
  } catch { /* private mode: play without saving */ }
}
function load() {
  if (shot) return;
  try {
    const raw = localStorage.getItem('senja-save');
    if (!raw) return;
    const s = JSON.parse(raw);
    Object.assign(g, s);
    g.fish = [];
    for (let i = 0; i < 16; i++) g.fish.push(spawnFish(g, true));
  } catch { /* corrupted save: start fresh */ }
}
load();

function splash(x, y, n = 16, color = '#dff4ff') {
  for (let i = 0; i < n; i++) {
    ui.particles.push({
      x, y, vx: (Math.random() - 0.5) * 190, vy: -Math.random() * 230 - 40,
      size: 2 + Math.random() * 3.4, life: 0.7, maxLife: 0.7, color,
    });
  }
}
function floater(str, x, y, color = '#ffe9b8', size = 20) {
  ui.floaters.push({ str, x, y, color, size, life: 1.6 });
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev === 'splash') { sfx.plip(); if (g.bobber) splash(g.bobber.x, WATER_Y + 4, 18); }
    else if (ev === 'nibble') sfx.nibble();
    else if (ev === 'bite') sfx.bite();
    else if (ev === 'struggle') { if (g.hook) splash(g.hook.x, WATER_Y + 2, 10); }
    else if (ev === 'reel') {
      reelClickT -= 1;
      if (reelClickT <= 0) { sfx.reel(); reelClickT = 7; }
      if (g.hook && g.hook.tension > 80 && Math.random() < 0.1) sfx.strain();
    } else if (ev === 'snapped') { sfx.snap(); floater('💥 LINE SNAPPED!', 640, 240, '#ff8fa3', 30); }
    else if (ev === 'caught') {
      sfx.splash();
      sfx.caught(g.lastCatch.species.rarity);
      splash(360, WATER_Y - 10, 30);
      save();
    } else if (ev.startsWith('goal:')) {
      sfx.goal();
      floater('🎯 Goal complete! Bonus coins!', 640, 150, '#ffd166', 24);
      save();
    }
  }
}

function press() {
  ensureAudio();
  if (ui.screen === 'title') return; // start via button / any key handled below
  if (ui.overlay) return;
  if (g.state === 'idle') startCharge(g);
  else if (g.state === 'bite' || g.state === 'waiting') {
    const r = tryHook(g);
    if (r === 'hooked') { sfx.hook(); splash(g.hook.x, WATER_Y + 2, 14); }
  } else if (g.state === 'caught' || g.state === 'snapped') dismissCatch(g);
}
function release() {
  if (ui.screen !== 'play' || ui.overlay) return;
  if (g.state === 'charging') { releaseCast(g); sfx.cast(); }
}

function clickButton(id) {
  ensureAudio();
  if (id === 'start') { ui.screen = 'play'; sfx.buy(); }
  else if (id === 'shop') ui.overlay = 'shop';
  else if (id === 'log') ui.overlay = 'log';
  else if (id === 'close') ui.overlay = null;
  else if (id === 'keep') dismissCatch(g);
  else if (id === 'sell') {
    const total = sellBasket(g);
    if (total > 0) { sfx.coin(); floater(`+${total} 🪙`, 640, 210, '#ffd166', 28); save(); }
  } else if (id.startsWith('buy:')) {
    if (buyUpgrade(g, id.slice(4))) { sfx.buy(); save(); } else sfx.deny();
  }
}

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (canvas.width / rect.width),
    y: (ev.clientY - rect.top) * (canvas.height / rect.height),
  };
}
canvas.addEventListener('pointermove', (ev) => { ui.mouse = canvasPos(ev); });
canvas.addEventListener('pointerdown', (ev) => {
  const p = canvasPos(ev);
  ui.mouse = p;
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { clickButton(hit.id); return; }
  holding = true;
  press();
});
window.addEventListener('pointerup', () => { if (holding) { holding = false; release(); } });
window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  const k = ev.key.toLowerCase();
  if (k === 'm') { ensureAudio(); floater(toggleMute() ? '🔇 muted' : '🔊 sound on', 640, 120); return; }
  if (k === 'b') { ui.overlay = ui.overlay === 'shop' ? null : 'shop'; return; }
  if (k === 'l') { ui.overlay = ui.overlay === 'log' ? null : 'log'; return; }
  if (k === 'escape') { ui.overlay = null; return; }
  if (k === ' ' || k === 'enter') {
    ev.preventDefault();
    if (ui.screen === 'title') { clickButton('start'); return; }
    holding = true;
    press();
  }
});
window.addEventListener('keyup', (ev) => {
  if (ev.key === ' ') { holding = false; release(); }
});

// --- screenshot staging: deterministic scenes through the real rules -------
function stageShot(name) {
  g.coins = 342; g.earned = 618; g.caught = 23; g.rareCaught = 4;
  g.upgrades = { rod: 2, bait: 2, boat: 2 };
  g.basket = [
    { speciesId: 'snapper', size: 44, value: 26 },
    { speciesId: 'mahi', size: 82, value: 58 },
    { speciesId: 'mackerel', size: 31, value: 12 },
  ];
  for (const [id, count, best] of [['sardine', 6, 22], ['mackerel', 5, 40], ['snapper', 4, 55], ['grouper', 2, 66], ['mahi', 2, 98], ['tuna', 1, 112], ['barracuda', 1, 88], ['koi', 1, 61]]) {
    g.logbook[id] = { count, best };
  }
  g.goalsDone = { first: true, ten: true, rare: true, rich: true };
  if (name === 'cast') {
    g.hour = 17.6;
    castAt(g, 0.72);
    for (let i = 0; i < 240 && g.state === 'flying'; i++) step(g, 1 / 60, {});
    g.biteTimer = 99; // hold the waiting pose, fish gathering at the hook
    for (let i = 0; i < 150; i++) step(g, 1 / 60, {});
  } else if (name === 'catch') {
    g.hour = 18.1;
    const koi = SPECIES.find((s) => s.id === 'koi');
    g.lastCatch = { species: koi, size: 61, value: 214, isNew: true };
    g.state = 'caught';
    for (let i = 0; i < 90; i++) step(g, 1 / 60, {});
  } else if (name === 'shop') {
    g.hour = 17.9;
    ui.overlay = 'shop';
    for (let i = 0; i < 90; i++) step(g, 1 / 60, {});
  } else if (name === 'night') {
    g.hour = 22.4;
    g.upgrades.boat = 3;
    g.fish = [];
    for (let i = 0; i < 16; i++) g.fish.push(spawnFish(g, true));
    castAt(g, 0.85);
    for (let i = 0; i < 300 && g.state === 'flying'; i++) step(g, 1 / 60, {});
    // force a bite + hook so the tension meters show
    g.biteTimer = 0;
    step(g, 1 / 60, {});
    tryHook(g);
    if (g.hook) {
      g.hook.progress = 46; g.hook.tension = 63; g.hook.struggle = 0.8; g.hook.struggleT = 99;
      g.hook.x = 760; g.hook.y = WATER_Y + 90;
    }
    g.message = '';
  }
}
if (shot) stageShot(shot);

// Exposed for the local playtest bot.
window.__game = { get g() { return g; }, step, castAt, tryHook, sellBasket, buyUpgrade, dismissCatch };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    const events = step(g, dt, { holding: holding && !ui.overlay && ui.screen === 'play' });
    handleEvents(events);
    for (const p of ui.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
    }
    ui.particles = ui.particles.filter((p) => p.life > 0);
    for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt; }
    ui.floaters = ui.floaters.filter((f) => f.life > 0);
  } else {
    g.time += dt; // keep water/lanterns alive in staged scenes
  }
  draw(ctx, g, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
