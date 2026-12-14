// Canvas rendering: sky/water by time of day, pier + fisher, fish, HUD, overlays.
import { RARITY, SPECIES, UPGRADES, GOALS } from './data.js';
import { W, H, WATER_Y, FLOOR_Y, PIER_X, ROD_TIP, phaseOf, PHASE_LABEL, discovered, metric } from './world.js';
import { clamp, lerp } from './rng.js';

export let buttons = [];

const SKY = {
  morning: ['#f7c873', '#f9e2b8', '#bfe3ea'],
  day: ['#5db9e8', '#a8dcf2', '#e8f7ee'],
  dusk: ['#3b2d5c', '#c94f4f', '#f7a54d'],
  night: ['#0b1026', '#1c2a52', '#2c4a6e'],
};
const WATER = {
  morning: ['#3d9db5', '#16697e', '#0a3d52'],
  day: ['#35b6c9', '#17809c', '#0b4a66'],
  dusk: ['#7a4a6e', '#2e4a72', '#12283f'],
  night: ['#16324e', '#0d2138', '#061426'],
};

function grad(ctx, x0, y0, x1, y1, stops) {
  const gr = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(12,24,38,0.82)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawFishShape(ctx, x, y, len, dir, species, alpha = 1, glow = false) {
  const hgt = len * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  if (glow) { ctx.shadowColor = species.fin; ctx.shadowBlur = 18; }
  // tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.68, -hgt * 0.55);
  ctx.lineTo(-len * 0.62, 0);
  ctx.lineTo(-len * 0.68, hgt * 0.55);
  ctx.closePath(); ctx.fill();
  // body
  const bg = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  bg.addColorStop(0, species.color); bg.addColorStop(1, species.fin);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.5, hgt * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // dorsal fin
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.85, len * 0.26, -hgt * 0.4);
  ctx.closePath(); ctx.fill();
  // stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1.5, len * 0.045);
  for (const fx of [-0.22, -0.02, 0.18]) {
    ctx.beginPath();
    ctx.moveTo(len * fx, -hgt * 0.4);
    ctx.quadraticCurveTo(len * (fx + 0.06), 0, len * fx, hgt * 0.4);
    ctx.stroke();
  }
  // eye + gill
  ctx.fillStyle = '#10202e';
  ctx.beginPath(); ctx.arc(len * 0.34, -hgt * 0.12, Math.max(2, len * 0.05), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(len * 0.355, -hgt * 0.16, Math.max(0.8, len * 0.018), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScene(ctx, g, ui) {
  const phase = phaseOf(g.hour);
  const t = g.time;
  // sky
  ctx.fillStyle = grad(ctx, 0, 0, 0, WATER_Y, SKY[phase]);
  ctx.fillRect(0, 0, W, WATER_Y);
  // sun / moon
  const sunT = clamp((g.hour - 5.5) / 14, 0, 1);
  if (phase !== 'night') {
    const sx = 180 + sunT * 920;
    const sy = WATER_Y - 40 - Math.sin(sunT * Math.PI) * 190;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
    glow.addColorStop(0, phase === 'dusk' ? 'rgba(255,170,80,0.85)' : 'rgba(255,240,180,0.8)');
    glow.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = phase === 'dusk' ? '#ffb35c' : '#fff3b0';
    ctx.beginPath(); ctx.arc(sx, sy, phase === 'dusk' ? 40 : 30, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(1050, 92, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SKY.night[0];
    ctx.beginPath(); ctx.arc(1036, 82, 30, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5) % W, sy = (i * 61.3) % 240;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // clouds + birds
  ctx.fillStyle = phase === 'night' ? 'rgba(30,42,78,0.8)' : 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 330 + t * (6 + i * 2)) % (W + 260)) - 130;
    const cy = 46 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (phase !== 'night') {
    ctx.strokeStyle = 'rgba(40,40,60,0.7)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const bx = ((i * 290 + t * 26) % (W + 120)) - 60;
      const by = 84 + i * 26 + Math.sin(t * 2 + i * 2) * 6;
      const flap = Math.sin(t * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }
  // distant islands + lighthouse
  ctx.fillStyle = phase === 'night' ? '#13203c' : phase === 'dusk' ? '#5c3a5e' : '#6fa8a0';
  ctx.beginPath();
  ctx.moveTo(760, WATER_Y); ctx.quadraticCurveTo(920, WATER_Y - 92, 1080, WATER_Y);
  ctx.quadraticCurveTo(1180, WATER_Y - 58, W, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e3d5';
  ctx.fillRect(1016, WATER_Y - 118, 20, 66);
  ctx.fillStyle = '#c94f4f';
  ctx.fillRect(1016, WATER_Y - 104, 20, 12); ctx.fillRect(1016, WATER_Y - 80, 20, 12);
  ctx.fillRect(1012, WATER_Y - 128, 28, 12);
  if (phase === 'night' || phase === 'dusk') {
    const beam = ctx.createLinearGradient(1026, WATER_Y - 122, 700, WATER_Y - 60);
    beam.addColorStop(0, 'rgba(255,230,150,0.4)'); beam.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(1026, WATER_Y - 126);
    ctx.lineTo(680, WATER_Y - 92 + Math.sin(t * 0.7) * 26);
    ctx.lineTo(680, WATER_Y - 30 + Math.sin(t * 0.7) * 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe696';
    ctx.beginPath(); ctx.arc(1026, WATER_Y - 122, 6, 0, Math.PI * 2); ctx.fill();
  }
  // water
  ctx.fillStyle = grad(ctx, 0, WATER_Y, 0, H, WATER[phase]);
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  if (phase !== 'night') {
    ctx.fillStyle = phase === 'dusk' ? 'rgba(255,170,90,0.16)' : 'rgba(255,255,220,0.14)';
    for (let i = 0; i < 46; i++) {
      const gy = WATER_Y + 8 + i * 8.4;
      const spread = 26 + i * 5.2;
      const gx = 180 + sunT * 920 + Math.sin(i * 12.9 + t * 2.2) * spread;
      ctx.fillRect(gx - 10 - i * 0.3, gy, 20 + i * 0.6, 2.2);
    }
  } else {
    ctx.fillStyle = 'rgba(220,230,255,0.13)';
    for (let i = 0; i < 34; i++) {
      const gy = WATER_Y + 8 + i * 11;
      const gx = 1050 + Math.sin(i * 9.1 + t * 1.8) * (20 + i * 3.4);
      ctx.fillRect(gx - 12, gy, 24 + i * 0.7, 2.4);
    }
  }
  // surface waves
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 330; x <= W; x += 16) {
      const y = WATER_Y + 4 + row * 15 + Math.sin(x * 0.045 + t * 2.4 + row * 1.8) * 3;
      if (x === 330) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // depth bands + labels
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'right';
  for (const [frac, label] of [[0.18, 'shallows'], [0.48, 'mid-water'], [0.8, 'the deep']]) {
    const y = WATER_Y + 26 + frac * (FLOOR_Y - WATER_Y - 60);
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.setLineDash([5, 9]);
    ctx.beginPath(); ctx.moveTo(350, y); ctx.lineTo(W - 14, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(label, W - 18, y - 9);
  }
  // seabed, coral, seaweed
  ctx.fillStyle = phase === 'night' ? '#0a1a2c' : '#7a6248';
  ctx.beginPath();
  ctx.moveTo(330, H); ctx.lineTo(330, FLOOR_Y + 6);
  for (let x = 330; x <= W; x += 60) ctx.lineTo(x, FLOOR_Y + Math.sin(x * 0.02) * 7);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const x = 400 + i * 76 + Math.sin(i * 7) * 18;
    ctx.strokeStyle = i % 3 ? 'rgba(64,160,110,0.75)' : 'rgba(232,120,110,0.8)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y + 8);
    ctx.quadraticCurveTo(x + Math.sin(t * 1.6 + i) * 9, FLOOR_Y - 26, x + Math.sin(t * 1.6 + i + 1) * 13, FLOOR_Y - 48 - (i % 4) * 9);
    ctx.stroke();
  }
  // light rays underwater (day/dusk)
  if (phase === 'day' || phase === 'morning') {
    ctx.fillStyle = 'rgba(255,255,210,0.07)';
    for (let i = 0; i < 5; i++) {
      const x = 520 + i * 160 + Math.sin(t * 0.5 + i) * 22;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y); ctx.lineTo(x + 54, WATER_Y);
      ctx.lineTo(x + 130, FLOOR_Y); ctx.lineTo(x + 40, FLOOR_Y);
      ctx.closePath(); ctx.fill();
    }
  }
  // fish
  for (const f of g.fish) {
    const len = clamp(f.species.size[1] * 0.62, 30, 118) * f.scale;
    const y = f.y + Math.sin(f.wobble) * 5;
    const nightGlow = phase === 'night' && (f.species.id === 'lantern' || f.species.id === 'eel');
    drawFishShape(ctx, f.x, y, len, f.dir, f.species, 0.92, nightGlow);
    if (f.species.rarity >= 3) {
      ctx.fillStyle = RARITY[f.species.rarity].color;
      ctx.globalAlpha = 0.75 + Math.sin(t * 5 + f.wobble) * 0.25;
      ctx.beginPath(); ctx.arc(f.x, y - len * 0.34, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  drawPier(ctx, g, phase);
  drawLine(ctx, g);
  drawParticles(ctx, ui);
}

function drawPier(ctx, g, phase) {
  const t = g.time;
  // warung stall behind fisher
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(28, 196, 168, 92);
  ctx.fillStyle = '#8a5a38';
  ctx.fillRect(20, 182, 184, 16);
  ctx.fillStyle = '#c94f4f';
  for (let i = 0; i < 6; i++) ctx.fillRect(20 + i * 31, 182, 15, 16);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(48, 222, 128, 40);
  text(ctx, 'WARUNG IKAN', 112, 210, 15, '#ffd696', 'center', 800);
  // crates of fish
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#97744a';
    ctx.fillRect(52 + i * 44, 266, 38, 20);
    drawFishShape(ctx, 71 + i * 44, 266, 34, i % 2 ? -1 : 1, SPECIES[i * 2], 1);
  }
  // lanterns on a string
  ctx.strokeStyle = 'rgba(30,20,14,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(16, 168); ctx.quadraticCurveTo(190, 206, 352, 160); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const lt = i / 6;
    const lx = lerp(16, 352, lt);
    const ly = lerp(168, 160, lt) + Math.sin(lt * Math.PI) * 26 + Math.sin(t * 2 + i) * 2;
    const lit = phase === 'night' || phase === 'dusk';
    if (lit) {
      const gl = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 34);
      gl.addColorStop(0, 'rgba(255,190,90,0.55)'); gl.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = gl; ctx.fillRect(lx - 36, ly - 26, 72, 72);
    }
    ctx.fillStyle = lit ? '#ffb35c' : '#d98c5f';
    rr(ctx, lx - 7, ly, 14, 19, 6); ctx.fill();
    ctx.fillStyle = '#8a4a2a'; ctx.fillRect(lx - 5, ly - 3, 10, 4);
  }
  // pier planks + posts
  ctx.fillStyle = '#7a5636';
  ctx.fillRect(0, 286, 368, 15);
  ctx.fillStyle = '#8f683f';
  for (let x = 4; x < 368; x += 34) ctx.fillRect(x, 286, 28, 5);
  ctx.fillStyle = '#5c4026';
  for (const x of [36, 150, 264, 344]) ctx.fillRect(x, 300, 13, 96);
  // boat (grows with upgrade)
  const boatLvl = g.upgrades.boat;
  if (boatLvl > 0) {
    const bx = 118, by = WATER_Y + 66 + Math.sin(t * 1.7) * 4;
    ctx.fillStyle = ['#8a5a38', '#7a4a6e', '#2e6e8e', '#8e3b3b', '#28544d'][boatLvl];
    ctx.beginPath();
    ctx.moveTo(bx - 78, by); ctx.lineTo(bx + 84, by);
    ctx.lineTo(bx + 58, by + 34); ctx.lineTo(bx - 50, by + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5c4026'; ctx.fillRect(bx - 3, by - 74, 6, 74);
    if (boatLvl >= 2) {
      ctx.fillStyle = 'rgba(250,244,226,0.95)';
      ctx.beginPath();
      ctx.moveTo(bx + 5, by - 72); ctx.lineTo(bx + 5, by - 6); ctx.lineTo(bx + 58, by - 6);
      ctx.closePath(); ctx.fill();
    }
    if (boatLvl >= 3) {
      const gl = ctx.createRadialGradient(bx - 58, by - 26, 2, bx - 58, by - 26, 66);
      gl.addColorStop(0, 'rgba(255,210,110,0.6)'); gl.addColorStop(1, 'rgba(255,210,110,0)');
      ctx.fillStyle = gl; ctx.fillRect(bx - 128, by - 96, 140, 140);
      ctx.fillStyle = '#ffd166';
      rr(ctx, bx - 66, by - 38, 16, 22, 7); ctx.fill();
    }
  }
  // fisher
  const fx = PIER_X, fy = 286;
  const reelShake = g.state === 'reeling' && g.hook ? Math.sin(t * 26) * g.hook.struggle * 3 : 0;
  ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx, fy - 52); ctx.lineTo(fx - 10, fy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx, fy - 52); ctx.lineTo(fx + 14, fy); ctx.stroke();
  ctx.strokeStyle = '#e07a5f'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(fx, fy - 52); ctx.lineTo(fx + 4 + reelShake, fy - 96); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(fx + 6 + reelShake, fy - 112, 14, 0, Math.PI * 2); ctx.fill();
  // straw hat
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath(); ctx.ellipse(fx + 6 + reelShake, fy - 122, 26, 7, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(fx + 6 + reelShake, fy - 128, 14, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  // arms to rod
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(fx + 4, fy - 92); ctx.lineTo(fx + 34, fy - 78 + reelShake); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx + 4, fy - 86); ctx.lineTo(fx + 26, fy - 66); ctx.stroke();
  // rod, bending under tension
  const bend = g.state === 'charging' ? g.power * 26
    : g.state === 'reeling' && g.hook ? 14 + g.hook.tension * 0.34 : 8;
  ctx.strokeStyle = ['#a9825a', '#5b7a8c', '#33424f', '#8c8f94', '#b5651d'][g.upgrades.rod];
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(fx + 22, fy - 62);
  ctx.quadraticCurveTo(fx + 58, fy - 104 + bend * 0.4, ROD_TIP.x, ROD_TIP.y + bend);
  ctx.stroke();
  // bucket with basket count
  ctx.fillStyle = '#4a7fb5';
  ctx.beginPath();
  ctx.moveTo(fx - 58, fy - 30); ctx.lineTo(fx - 24, fy - 30);
  ctx.lineTo(fx - 29, fy); ctx.lineTo(fx - 53, fy);
  ctx.closePath(); ctx.fill();
  if (g.basket.length) {
    drawFishShape(ctx, fx - 41, fy - 34, 40, 1, SPECIES[1], 1);
    text(ctx, `×${g.basket.length}`, fx - 41, fy - 14, 14, '#fff', 'center', 800);
  }
}

function drawLine(ctx, g) {
  const bend = g.state === 'charging' ? g.power * 26
    : g.state === 'reeling' && g.hook ? 14 + g.hook.tension * 0.34 : 8;
  const tip = { x: ROD_TIP.x, y: ROD_TIP.y + bend };
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  if (g.state === 'idle' || g.state === 'charging') {
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 16, tip.y + 58, tip.x + 8, tip.y + 92);
    ctx.stroke();
    drawBobber(ctx, tip.x + 8, tip.y + 96);
    if (g.state === 'charging') drawAim(ctx, g);
  } else if (g.bobber) {
    const target = g.state === 'reeling' && g.hook ? { x: g.hook.x, y: g.hook.y } : g.bobber;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const sag = g.state === 'reeling' ? 6 : 44;
    ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.min(tip.y, target.y) + sag, target.x, target.y);
    ctx.stroke();
    if (g.state !== 'reeling') {
      drawBobber(ctx, g.bobber.x, Math.min(g.bobber.y, WATER_Y + 6) + Math.sin(g.time * 3) * 2);
      // hook + bait underwater
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.moveTo(g.bobber.x, WATER_Y + 6); ctx.lineTo(g.bobber.x, g.bobber.y); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(g.bobber.x, g.bobber.y, 4.5, 0, Math.PI * 2); ctx.fill();
      // ripples
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 2; i++) {
        const r = 12 + ((g.time * 22 + i * 18) % 36);
        ctx.globalAlpha = 1 - r / 52;
        ctx.beginPath(); ctx.ellipse(g.bobber.x, WATER_Y + 6, r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  if (g.state === 'reeling' && g.hook) {
    const h = g.hook;
    const len = clamp(h.species.size[1] * 0.66, 44, 150);
    drawFishShape(ctx, h.x, h.y, len, -1, h.species, 1, h.species.rarity >= 3);
    if (h.struggle > 0.4) {
      text(ctx, '💢', h.x + len * 0.4, h.y - 34, 24, '#fff', 'center');
    }
  }
  if (g.state === 'bite' && g.bobber) {
    const bx = g.bobber.x, by = WATER_Y - 44 + Math.sin(g.time * 14) * 5;
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(bx, by, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '!', bx, by + 1, 30, '#fff', 'center', 900);
  }
}
function drawBobber(ctx, x, y) {
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(x, y, 7, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
}
function drawAim(ctx, g) {
  // dotted trajectory preview
  const p = clamp(g.power, 0.08, 1);
  let x = ROD_TIP.x, y = ROD_TIP.y;
  let vx = 180 + p * (380 + g.upgrades.boat * 90) * 0.92;
  let vy = -(330 + p * 260);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 42; i++) {
    vy += 780 * 0.045; x += vx * 0.045; y += vy * 0.045;
    if (y > WATER_Y) break;
    if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill(); }
  }
  // power meter
  panel(ctx, PIER_X - 86, 118, 190, 34);
  text(ctx, 'POWER', PIER_X - 74, 135, 13, '#ffd696');
  rr(ctx, PIER_X - 14, 127, 112, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  rr(ctx, PIER_X - 14, 127, 112 * g.power, 16, 8);
  ctx.fillStyle = g.power > 0.85 ? '#e63946' : g.power > 0.55 ? '#ffb35c' : '#7fd069';
  ctx.fill();
}

function drawParticles(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(ctx, f.str, f.x, f.y, f.size, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
}

function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 11);
  ctx.fillStyle = opts.disabled ? 'rgba(70,80,92,0.85)' : hover ? (opts.color || '#e07a5f') : (opts.color || '#c95f43');
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.disabled ? '#aab4bc' : '#fff', 'center', 800);
  if (!opts.disabled) buttons.push({ id, x, y, w, h });
  return hover;
}

function drawHud(ctx, g, ui) {
  panel(ctx, 14, 12, 548, 54);
  text(ctx, '🪙', 40, 40, 24, '#ffd166', 'center');
  text(ctx, `${g.coins}`, 60, 40, 23, '#ffe9b8');
  const basketValue = g.basket.reduce((a, f) => a + f.value, 0);
  text(ctx, `🧺 ${g.basket.length} fish · ${basketValue}🪙`, 150, 40, 16, '#cfe3ea');
  const phase = phaseOf(g.hour);
  const hh = Math.floor(g.hour), mm = Math.floor((g.hour - hh) * 60);
  text(ctx, `${phase === 'night' ? '🌙' : '☀️'} Day ${g.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${PHASE_LABEL[phase]}`, 550, 40, 15, '#ffd696', 'right');
  // next goal
  const goal = GOALS.find((gl) => !g.goalsDone[gl.id]);
  if (goal) {
    panel(ctx, 14, 74, 340, 36);
    text(ctx, `🎯 ${goal.text}  ${Math.min(metric(g, goal.metric), goal.target)}/${goal.target}  (+${goal.reward}🪙)`, 28, 93, 14.5, '#eaf6f6');
  }
  button(ctx, ui, 'shop', W - 316, 12, 142, 46, '🏪 Warung (B)', { color: '#2e7d6e' });
  button(ctx, ui, 'log', W - 162, 12, 148, 46, '📖 Logbook (L)', { color: '#4a6fa5' });
  // hint bar
  const hints = {
    idle: 'Hold SPACE / mouse to charge your cast — release to throw!',
    charging: 'Release to cast! Farther = deeper water, rarer fish.',
    flying: '…',
    waiting: 'Wait for the bite… (clicking early scares the fish)',
    bite: 'NOW! Press SPACE / click to hook it!',
    reeling: 'Hold to reel — release when it struggles or the line snaps!',
    caught: 'Click / SPACE to keep fishing',
    snapped: 'Click / SPACE to cast again',
  };
  panel(ctx, W / 2 - 330, H - 52, 660, 40, 'rgba(12,24,38,0.72)');
  text(ctx, hints[g.state] || '', W / 2, H - 31, 16.5, '#fff', 'center', 700);
  if (g.messageT > 0 && g.message) {
    text(ctx, g.message, W / 2, 128, 21, '#ffe9b8', 'center', 800);
  }
  if (g.state === 'reeling' && g.hook) drawReelMeters(ctx, g);
}

function drawReelMeters(ctx, g) {
  const h = g.hook;
  const x = W / 2 - 240, y = 86, w = 480;
  panel(ctx, x - 16, y - 30, w + 32, 104);
  text(ctx, `${h.species.name} · ${h.size} cm`, W / 2, y - 8, 18, RARITY[h.species.rarity].color, 'center', 800);
  // progress
  text(ctx, 'REEL', x, y + 22, 12, '#cfe3ea');
  rr(ctx, x + 52, y + 13, w - 52, 17, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  rr(ctx, x + 52, y + 13, (w - 52) * h.progress / 100, 17, 8);
  ctx.fillStyle = '#7fd069'; ctx.fill();
  // tension
  text(ctx, 'LINE', x, y + 50, 12, '#cfe3ea');
  rr(ctx, x + 52, y + 41, w - 52, 17, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  rr(ctx, x + 52, y + 41, (w - 52) * clamp(h.tension, 0, 100) / 100, 17, 8);
  ctx.fillStyle = h.tension > 78 ? '#e63946' : h.tension > 52 ? '#ffb35c' : '#5ab0ff';
  ctx.fill();
  if (h.tension > 78) text(ctx, '⚠ RELEASE!', W / 2, y + 50, 15, '#fff', 'center', 900);
  else if (h.struggle > 0.5) text(ctx, 'It is struggling!', W / 2, y + 50, 13.5, '#ffe9b8', 'center', 700);
}

function drawCatchCard(ctx, g, ui) {
  const c = g.lastCatch;
  if (!c) return;
  ctx.fillStyle = 'rgba(6,14,24,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 230, y = 128, w = 460, h = 420;
  const rarity = RARITY[c.species.rarity];
  panel(ctx, x, y, w, h, 'rgba(16,30,48,0.96)');
  ctx.strokeStyle = rarity.color; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  text(ctx, c.isNew ? '✨ NEW SPECIES! ✨' : 'You caught…', W / 2, y + 40, 21, '#ffd696', 'center', 800);
  // rarity stars
  text(ctx, '★'.repeat(rarity.stars) + '☆'.repeat(5 - rarity.stars), W / 2, y + 74, 24, rarity.color, 'center');
  const bobY = Math.sin(g.time * 2.6) * 6;
  const gl = ctx.createRadialGradient(W / 2, y + 168, 10, W / 2, y + 168, 150);
  gl.addColorStop(0, rarity.color + '55'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gl; ctx.fillRect(x, y + 40, w, 260);
  drawFishShape(ctx, W / 2, y + 168 + bobY, clamp(c.species.size[1] * 1.15, 130, 300), 1, c.species, 1, c.species.rarity >= 3);
  text(ctx, c.species.name, W / 2, y + 262, 32, '#fff', 'center', 900);
  text(ctx, rarity.name, W / 2, y + 294, 17, rarity.color, 'center', 800);
  text(ctx, `${c.size} cm · worth ${c.value} 🪙`, W / 2, y + 324, 18, '#ffe9b8', 'center');
  text(ctx, `“${c.species.blurb}”`, W / 2, y + 352, 15, '#b8c7ce', 'center', 600);
  button(ctx, ui, 'keep', W / 2 - 110, y + h - 58, 220, 44, 'Keep fishing 🎣');
}

function drawShop(ctx, g, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 420, y = 84, w = 840, h = 540;
  panel(ctx, x, y, w, h, 'rgba(20,32,44,0.97)');
  text(ctx, '🏪 Warung Ikan — sell & upgrade', W / 2, y + 42, 27, '#ffd696', 'center', 900);
  text(ctx, `Coins: ${g.coins} 🪙   ·   Basket: ${g.basket.length} fish`, W / 2, y + 76, 17, '#eaf6f6', 'center');
  const basketValue = g.basket.reduce((a, f) => a + f.value, 0);
  button(ctx, ui, 'sell', W / 2 - 170, y + 96, 340, 48,
    g.basket.length ? `Sell all fish  +${basketValue} 🪙` : 'Basket is empty — go fish!',
    { disabled: !g.basket.length, color: '#2e7d6e', size: 18 });
  UPGRADES.forEach((up, i) => {
    const lvl = g.upgrades[up.id];
    const cy = y + 176 + i * 108;
    panel(ctx, x + 36, cy, w - 72, 94, 'rgba(255,255,255,0.06)');
    text(ctx, `${up.icon} ${up.name}`, x + 62, cy + 28, 20, '#fff');
    text(ctx, '●'.repeat(lvl + 1) + '○'.repeat(4 - lvl), x + 62, cy + 58, 16, '#ffd166');
    text(ctx, up.desc[lvl], x + 262, cy + 28, 17, '#ffe9b8');
    text(ctx, up.note, x + 262, cy + 58, 14, '#b8c7ce', 'left', 600);
    if (lvl >= 4) {
      text(ctx, 'MAX ★', x + w - 130, cy + 47, 19, '#ffd166', 'center', 900);
    } else {
      const cost = up.costs[lvl + 1];
      button(ctx, ui, `buy:${up.id}`, x + w - 236, cy + 24, 190, 48,
        `⬆ ${up.desc[lvl + 1]} · ${cost}🪙`, { disabled: g.coins < cost, size: 14.5 });
    }
  });
  button(ctx, ui, 'close', W / 2 - 90, y + h - 62, 180, 44, 'Back to pier (B)');
}

function drawLogbook(ctx, g, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 470, y = 64, w = 940, h = 576;
  panel(ctx, x, y, w, h, 'rgba(24,30,40,0.97)');
  text(ctx, `📖 Fish Logbook — ${discovered(g)}/${SPECIES.length} species discovered`, W / 2, y + 40, 26, '#ffd696', 'center', 900);
  text(ctx, `Total caught: ${g.caught}   ·   Coins earned: ${g.earned} 🪙   ·   Day ${g.day}`, W / 2, y + 72, 16, '#cfe3ea', 'center');
  SPECIES.forEach((s, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const cx = x + 28 + col * 226, cy = y + 96 + row * 138;
    const entry = g.logbook[s.id];
    panel(ctx, cx, cy, 212, 124, entry ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.3)');
    if (entry) {
      drawFishShape(ctx, cx + 106, cy + 42, clamp(s.size[1] * 0.72, 56, 150), 1, s, 1, s.rarity >= 3);
      text(ctx, s.name, cx + 106, cy + 80, 15.5, '#fff', 'center', 800);
      text(ctx, `${RARITY[s.rarity].name} · ×${entry.count} · best ${entry.best}cm`, cx + 106, cy + 102, 12.5, RARITY[s.rarity].color, 'center', 700);
    } else {
      drawFishShape(ctx, cx + 106, cy + 42, 90, 1, { ...s, color: '#22303e', fin: '#18242f' }, 0.9);
      text(ctx, '???', cx + 106, cy + 80, 16, '#7d8b96', 'center', 800);
      const hint = s.time === 'night' ? 'seen at night…' : s.time === 'dusk' ? 'seen at dusk…' : s.depth[0] > 0.5 ? 'lives in the deep…' : 'not caught yet';
      text(ctx, hint, cx + 106, cy + 102, 12.5, '#7d8b96', 'center', 600);
    }
  });
  button(ctx, ui, 'close', W / 2 - 90, y + h - 58, 180, 42, 'Close (L)');
}

function drawTitle(ctx, g, ui) {
  ctx.fillStyle = 'rgba(10,16,34,0.34)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '🌅 SENJA DI DERMAGA', W / 2, 120, 58, '#fff', 'center', 900);
  text(ctx, 'Sunset at the Pier — a tiny fishing life', W / 2, 166, 22, '#ffe9b8', 'center', 700);
  panel(ctx, W / 2 - 330, 204, 660, 196, 'rgba(12,24,38,0.82)');
  const lines = [
    '🎣  Hold SPACE / mouse to charge, release to cast',
    '❗  When the ! pops, press fast to hook the fish',
    '🪢  Hold to reel, release when it struggles — or snap!',
    '🏪  Sell at the warung, upgrade rod, bait & boat',
    '🌙  Dusk and night bring rarer fish. Fill the logbook!',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2 - 292, 238 + i * 36, 18.5, '#eaf6f6'));
  button(ctx, ui, 'start', W / 2 - 140, 428, 280, 60, 'Start fishing 🎣', { size: 21 });
  text(ctx, '12 species · day-night cycle · goals & upgrades · sound on 🔊 (M to mute)', W / 2, 524, 15, '#cfe3ea', 'center', 600);
}

export function draw(ctx, g, ui) {
  buttons = [];
  drawScene(ctx, g, ui);
  if (ui.screen === 'title') { drawTitle(ctx, g, ui); return; }
  drawHud(ctx, g, ui);
  if (ui.overlay === 'shop') drawShop(ctx, g, ui);
  else if (ui.overlay === 'log') drawLogbook(ctx, g, ui);
  else if (g.state === 'caught') drawCatchCard(ctx, g, ui);
}
