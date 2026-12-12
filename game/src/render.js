// Painting the hollow. Everything is drawn with canvas paths at
// render time — no image files — so the game is a handful of text
// files and still gets stone, lamplight, moths and a filling map.
//
// The trick of the scene is the lantern: the maze is painted whole,
// then a darkness layer with a warm radial hole is laid over it.
// Explored cells keep a faint memory under the dark; the minimap in
// the corner fills in as those cells are first seen.

import { VIEW, HUD_HEIGHT, PALETTE } from './config.js';
import { NORTH, EAST, SOUTH, WEST, cellIndex } from './maze.js';
import { PHASES, depthOf, lightRadius, formatClock, scoreOf } from './state.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function boardGeometry(maze) {
  const availW = VIEW.width - 216;
  const availH = VIEW.height - HUD_HEIGHT - 28;
  const tile = Math.floor(Math.min(availW / maze.cols, availH / maze.rows));
  const w = tile * maze.cols;
  const h = tile * maze.rows;
  return {
    tile,
    x: Math.round((VIEW.width - 196 - w) / 2) + 8,
    y: HUD_HEIGHT + Math.round((VIEW.height - HUD_HEIGHT - h) / 2),
    w,
    h,
  };
}

function paintFloor(ctx, run, geo) {
  const depth = depthOf(run);
  ctx.fillStyle = depth.floor;
  ctx.fillRect(geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12);
  const { cols, rows } = run.maze;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const px = geo.x + x * geo.tile;
      const py = geo.y + y * geo.tile;
      const grain = hash2(x, y, run.depthIndex + 3);
      ctx.fillStyle = grain > 0.5 ? 'rgba(255,240,200,0.035)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(px, py, geo.tile, geo.tile);
      if (grain > 0.86) {
        ctx.fillStyle = 'rgba(190,220,170,0.20)';
        ctx.beginPath();
        ctx.ellipse(
          px + geo.tile * (0.25 + grain * 0.4),
          py + geo.tile * 0.72,
          geo.tile * 0.16,
          geo.tile * 0.07,
          0.4,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }
}

function paintTrail(ctx, run, geo) {
  if (run.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255,210,122,0.28)';
  ctx.lineWidth = Math.max(2, geo.tile * 0.10);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  run.trail.forEach((cell, i) => {
    const px = geo.x + (cell.x + 0.5) * geo.tile;
    const py = geo.y + (cell.y + 0.5) * geo.tile;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
}

function paintWalls(ctx, run, geo) {
  const depth = depthOf(run);
  const { cols, rows, walls } = run.maze;
  const t = geo.tile;
  const thick = Math.max(4, t * 0.22);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = walls[cellIndex(cols, x, y)];
      const px = geo.x + x * t;
      const py = geo.y + y * t;
      const shade = 0.82 + hash2(x, y, 11) * 0.36;
      ctx.fillStyle = depth.stoneDark;
      if (cell & NORTH) ctx.fillRect(px - thick / 2, py - thick / 2, t + thick, thick);
      if (cell & WEST) ctx.fillRect(px - thick / 2, py - thick / 2, thick, t + thick);
      if (y === rows - 1 && (cell & SOUTH)) {
        ctx.fillRect(px - thick / 2, py + t - thick / 2, t + thick, thick);
      }
      if (x === cols - 1 && (cell & EAST)) {
        ctx.fillRect(px + t - thick / 2, py - thick / 2, thick, t + thick);
      }
      ctx.save();
      ctx.globalAlpha = shade;
      ctx.fillStyle = depth.stone;
      const inset = thick * 0.28;
      if (cell & NORTH) ctx.fillRect(px - thick / 2 + inset, py - thick / 2 + inset, t + thick - inset * 2, thick - inset * 2);
      if (cell & WEST) ctx.fillRect(px - thick / 2 + inset, py - thick / 2 + inset, thick - inset * 2, t + thick - inset * 2);
      if (y === rows - 1 && (cell & SOUTH)) {
        ctx.fillRect(px - thick / 2 + inset, py + t - thick / 2 + inset, t + thick - inset * 2, thick - inset * 2);
      }
      if (x === cols - 1 && (cell & EAST)) {
        ctx.fillRect(px + t - thick / 2 + inset, py - thick / 2 + inset, thick - inset * 2, t + thick - inset * 2);
      }
      ctx.restore();
    }
  }
}

function cellCentre(geo, cell) {
  return {
    x: geo.x + (cell.x + 0.5) * geo.tile,
    y: geo.y + (cell.y + 0.5) * geo.tile,
  };
}

function paintKey(ctx, geo, cell, time) {
  const c = cellCentre(geo, cell);
  const bob = Math.sin(time * 2.4) * geo.tile * 0.05;
  const s = geo.tile;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.fillStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.beginPath();
  ctx.arc(-s * 0.16, 0, s * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.34, 0);
  ctx.stroke();
  ctx.fillRect(s * 0.22, 0, s * 0.07, s * 0.16);
  ctx.fillRect(s * 0.33, 0, s * 0.07, s * 0.22);
  ctx.restore();
  const halo = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 0.85);
  halo.addColorStop(0, 'rgba(255,210,122,0.35)');
  halo.addColorStop(1, 'rgba(255,210,122,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(c.x, c.y, s * 0.85, 0, Math.PI * 2);
  ctx.fill();
}

function paintGate(ctx, run, geo, time) {
  const c = cellCentre(geo, run.maze.gate);
  const s = geo.tile;
  const open = run.hasKey;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = open ? '#2e4a2a' : '#241a12';
  roundRect(ctx, -s * 0.40, -s * 0.46, s * 0.80, s * 0.92, s * 0.34);
  ctx.fill();
  ctx.strokeStyle = open ? PALETTE.moss : PALETTE.brass;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(2, s * 0.10);
  for (const off of [-0.24, -0.08, 0.08, 0.24]) {
    ctx.beginPath();
    ctx.moveTo(s * off, -s * 0.40);
    ctx.lineTo(s * off, s * 0.42);
    ctx.stroke();
  }
  if (open) {
    const pulse = 0.25 + Math.sin(time * 3) * 0.10;
    ctx.fillStyle = `rgba(190,255,170,${pulse})`;
    roundRect(ctx, -s * 0.34, -s * 0.40, s * 0.68, s * 0.82, s * 0.28);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.brassBright;
    ctx.beginPath();
    ctx.arc(0, s * 0.02, s * 0.10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-s * 0.035, s * 0.02, s * 0.07, s * 0.18);
  }
  ctx.restore();
}

function paintFlask(ctx, geo, cell, time) {
  const c = cellCentre(geo, cell);
  const s = geo.tile;
  const bob = Math.cos(time * 2 + cell.x) * s * 0.04;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.fillStyle = 'rgba(150,220,255,0.20)';
  roundRect(ctx, -s * 0.16, -s * 0.24, s * 0.32, s * 0.48, s * 0.12);
  ctx.fill();
  ctx.fillStyle = '#ffb85c';
  roundRect(ctx, -s * 0.12, -s * 0.02, s * 0.24, s * 0.24, s * 0.08);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-s * 0.07, -s * 0.34, s * 0.14, s * 0.12);
  ctx.restore();
}

function paintMoth(ctx, geo, cell, time) {
  const c = cellCentre(geo, cell);
  const s = geo.tile;
  const flap = Math.sin(time * 14 + cell.x * 2.1 + cell.y) * 0.55;
  ctx.save();
  ctx.translate(c.x + Math.sin(time * 1.7 + cell.y) * s * 0.10, c.y - s * 0.08);
  ctx.fillStyle = 'rgba(232,220,190,0.92)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.4));
    ctx.beginPath();
    ctx.ellipse(side * s * 0.20, 0, s * 0.22, s * 0.11, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#4a3b28';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.07, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintKeeper(ctx, run, geo, time) {
  const c = cellCentre(geo, run.player);
  const s = geo.tile;
  const sway = Math.sin(time * 2.2) * s * 0.03;
  const flip = run.facing === 'west' ? -1 : 1;
  ctx.save();
  ctx.translate(c.x, c.y + sway);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.42, s * 0.30, s * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = '#5b3a63';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.10, s * 0.30, s * 0.42);
  ctx.quadraticCurveTo(0, s * 0.30, -s * 0.30, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.10, 0, -s * 0.44);
  ctx.fill();
  ctx.fillStyle = '#6f4a78';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.08, s * 0.18, s * 0.40);
  ctx.quadraticCurveTo(0, s * 0.30, -s * 0.18, s * 0.40);
  ctx.quadraticCurveTo(-s * 0.22, -s * 0.08, 0, -s * 0.44);
  ctx.fill();
  // Hood and face in shadow
  ctx.fillStyle = '#3c2745';
  ctx.beginPath();
  ctx.arc(0, -s * 0.30, s * 0.20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(flip * s * 0.03, -s * 0.28, s * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a30';
  ctx.beginPath();
  ctx.arc(flip * s * 0.07, -s * 0.30, s * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Scarf
  ctx.fillStyle = '#d9a441';
  roundRect(ctx, -s * 0.16, -s * 0.16, s * 0.32, s * 0.10, s * 0.05);
  ctx.fill();
  // Lantern arm
  const lx = flip * s * 0.38;
  const ly = s * 0.10 + Math.sin(time * 3.1) * s * 0.03;
  ctx.strokeStyle = '#3c2745';
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(flip * s * 0.16, -s * 0.02);
  ctx.lineTo(lx, ly - s * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#2b2118';
  roundRect(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.30, s * 0.05);
  ctx.fill();
  const flame = 0.75 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23) * 0.06;
  ctx.fillStyle = `rgba(255,${Math.round(190 * flame)},90,0.95)`;
  ctx.beginPath();
  ctx.ellipse(lx, ly + s * 0.02, s * 0.065, s * 0.10 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { x: c.x + flip * s * 0.38, y: c.y + s * 0.10 };
}

function paintDarkness(ctx, run, geo, lantern) {
  const radius = lightRadius(run) * geo.tile;
  const flicker = 1 + Math.sin(performance.now() / 90) * 0.015;
  const grad = ctx.createRadialGradient(
    lantern.x, lantern.y, radius * 0.18,
    lantern.x, lantern.y, radius * flicker,
  );
  grad.addColorStop(0, 'rgba(5,6,12,0)');
  grad.addColorStop(0.55, 'rgba(5,6,12,0.10)');
  grad.addColorStop(0.85, 'rgba(4,5,10,0.52)');
  grad.addColorStop(1, 'rgba(3,4,9,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, HUD_HEIGHT, VIEW.width, VIEW.height - HUD_HEIGHT);
  // Memory of explored stone stays faintly visible in the dark.
  const { cols } = run.maze;
  ctx.fillStyle = 'rgba(255,214,150,0.11)';
  for (const idx of run.explored) {
    const x = idx % cols;
    const y = Math.floor(idx / cols);
    ctx.fillRect(geo.x + x * geo.tile + 1, geo.y + y * geo.tile + 1, geo.tile - 2, geo.tile - 2);
  }
  // Warm wash inside the light.
  const warm = ctx.createRadialGradient(lantern.x, lantern.y, 4, lantern.x, lantern.y, radius * 0.8);
  warm.addColorStop(0, 'rgba(255,180,80,0.20)');
  warm.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = warm;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, radius * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function paintHud(ctx, run) {
  const depth = depthOf(run);
  ctx.fillStyle = '#10161d';
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(0, HUD_HEIGHT - 2, VIEW.width, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `bold 21px ${SERIF}`;
  ctx.fillText('Lantern Hollow', 18, 22);
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText(`Depth ${run.depthIndex + 1} of 5 · ${depth.name}`, 18, 46);
  // Oil gauge
  const gaugeX = 300;
  const gaugeW = 230;
  ctx.fillStyle = '#1d2833';
  roundRect(ctx, gaugeX, 16, gaugeW, 16, 8);
  ctx.fill();
  const share = Math.max(0, Math.min(1, run.oil / run.oilMax));
  const oilGrad = ctx.createLinearGradient(gaugeX, 0, gaugeX + gaugeW, 0);
  oilGrad.addColorStop(0, share < 0.22 ? '#ff7a5c' : '#d9822b');
  oilGrad.addColorStop(1, '#ffd27a');
  ctx.fillStyle = oilGrad;
  if (share > 0.01) {
    roundRect(ctx, gaugeX + 2, 18, (gaugeW - 4) * share, 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `bold 13px ${SANS}`;
  ctx.fillText(`Oil ${Math.ceil(run.oil)}s`, gaugeX, 46);
  ctx.fillStyle = run.hasKey ? PALETTE.brassBright : PALETTE.parchmentDim;
  ctx.fillText(run.hasKey ? '⚿ Brass key in hand' : '⚿ Key still hidden', gaugeX + 92, 46);
  // Clock and moves
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `bold 20px ${SANS}`;
  ctx.fillText(formatClock(run.elapsed), VIEW.width - 18, 22);
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.fillText(`${run.moves} moves · seed ${run.seedText}`, VIEW.width - 18, 46);
  ctx.textAlign = 'left';
}

function paintMinimap(ctx, run) {
  const { cols, rows, walls } = run.maze;
  const boxW = 176;
  const boxX = VIEW.width - boxW - 14;
  const boxY = HUD_HEIGHT + 14;
  const cell = Math.min((boxW - 20) / cols, 150 / rows);
  const mapW = cell * cols;
  const mapH = cell * rows;
  const boxH = mapH + 64;
  ctx.fillStyle = 'rgba(13,19,26,0.92)';
  roundRect(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `bold 13px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('The way so far', boxX + 12, boxY + 16);
  const ox = boxX + (boxW - mapW) / 2;
  const oy = boxY + 30;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = cellIndex(cols, x, y);
      if (!run.explored.has(idx)) continue;
      ctx.fillStyle = 'rgba(243,229,195,0.20)';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      const cellWalls = walls[idx];
      ctx.strokeStyle = 'rgba(243,229,195,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (cellWalls & NORTH) { ctx.moveTo(ox + x * cell, oy + y * cell); ctx.lineTo(ox + (x + 1) * cell, oy + y * cell); }
      if (cellWalls & WEST) { ctx.moveTo(ox + x * cell, oy + y * cell); ctx.lineTo(ox + x * cell, oy + (y + 1) * cell); }
      if (cellWalls & SOUTH) { ctx.moveTo(ox + x * cell, oy + (y + 1) * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); }
      if (cellWalls & EAST) { ctx.moveTo(ox + (x + 1) * cell, oy + y * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); }
      ctx.stroke();
    }
  }
  const dot = (cellPos, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cellPos.x + 0.5) * cell, oy + (cellPos.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (run.explored.has(cellIndex(cols, run.maze.gate.x, run.maze.gate.y))) {
    dot(run.maze.gate, PALETTE.moss, Math.max(2.5, cell * 0.34));
  }
  if (!run.hasKey && run.explored.has(cellIndex(cols, run.maze.key.x, run.maze.key.y))) {
    dot(run.maze.key, PALETTE.brassBright, Math.max(2.5, cell * 0.30));
  }
  dot(run.player, '#ffffff', Math.max(3, cell * 0.36));
  const exploredShare = Math.round((run.explored.size / (cols * rows)) * 100);
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = `12px ${SANS}`;
  ctx.fillText(`${exploredShare}% of this depth seen`, boxX + 12, oy + mapH + 16);
  ctx.fillText(`Par ${run.maze.par} steps · you ${run.depthMoves}`, boxX + 12, oy + mapH + 34);
}

function paintMessage(ctx, run) {
  if (!run.message) return;
  ctx.font = `italic 16px ${SERIF}`;
  const w = ctx.measureText(run.message).width + 36;
  const x = (VIEW.width - 196 - w) / 2 + 8;
  const y = VIEW.height - 44;
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  roundRect(ctx, x, y, w, 32, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(run.message, x + w / 2, y + 17);
  ctx.textAlign = 'left';
}

function paintPanel(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(4,6,10,0.72)';
  ctx.fillRect(0, HUD_HEIGHT, VIEW.width, VIEW.height - HUD_HEIGHT);
  const w = 560;
  const h = 150 + lines.length * 30;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2 + 20;
  ctx.fillStyle = '#141c24';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = `bold 34px ${SERIF}`;
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `17px ${SANS}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 104 + i * 30);
  });
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillText(footer, VIEW.width / 2, y + h - 30);
  ctx.textAlign = 'left';
}

function paintCover(ctx, run, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d1620');
  grad.addColorStop(0.6, '#101c26');
  grad.addColorStop(1, '#070b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A hint of the maze behind the title, lit from the middle.
  if (run.maze) {
    const geo = boardGeometry(run.maze);
    ctx.save();
    ctx.globalAlpha = 0.5;
    paintFloor(ctx, run, geo);
    paintWalls(ctx, run, geo);
    ctx.restore();
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2 + 30;
    const dark = ctx.createRadialGradient(cx, cy, 60, cx, cy, 560);
    dark.addColorStop(0, 'rgba(5,8,12,0.25)');
    dark.addColorStop(1, 'rgba(4,6,10,0.94)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const warm = ctx.createRadialGradient(cx, cy, 4, cx, cy, 300);
    warm.addColorStop(0, `rgba(255,180,80,${0.20 + Math.sin(time * 2.4) * 0.03})`);
    warm.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = `15px ${SANS}`;
  ctx.fillText('F I V E   D E P T H S   ·   O N E   L A N T E R N', VIEW.width / 2, 128);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `bold 74px ${SERIF}`;
  ctx.fillText('Lantern Hollow', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(VIEW.width / 2 - 130, 238, 260, 2);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `italic 19px ${SERIF}`;
  ctx.fillText('Carry the light down. Bring the key back up.', VIEW.width / 2, 272);
  const lines = [
    'Each depth hides a brass key and a locked gate.',
    'Your oil is the clock — flasks buy light, moths steal it.',
    'The map fills in as you walk. So does the dark behind you.',
  ];
  ctx.font = `16px ${SANS}`;
  ctx.fillStyle = PALETTE.parchmentDim;
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 330 + i * 28));
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.fillStyle = `rgba(255,210,122,${pulse})`;
  ctx.font = `bold 21px ${SANS}`;
  ctx.fillText('Press Enter or click to descend', VIEW.width / 2, 470);
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = `14px ${SANS}`;
  ctx.fillText('Arrows / WASD to walk · click a lit cell to step · R retry · M mute', VIEW.width / 2, 512);
  ctx.fillText(`Seed ${run.seedText} — add ?seed=anything to share a hollow`, VIEW.width / 2, 540);
  ctx.textAlign = 'left';
}

function paintWon(ctx, run) {
  const score = scoreOf(run);
  const lines = run.finishedDepths.map(
    (d) => `${d.name}: ${d.moves} moves (par ${d.par}) · ${formatClock(d.seconds)} · ${d.oilLeft}s oil left`,
  );
  lines.push('');
  lines.push(`Total ${run.moves} moves in ${formatClock(run.elapsed)} · score ${score.total}`);
  paintPanel(ctx, 'Morning', lines, 'Press Enter to carry the lantern down again');
}

export function render(ctx, run, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (run.phase === PHASES.cover) {
    paintCover(ctx, run, time);
    return;
  }
  ctx.fillStyle = '#0a0f15';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const geo = boardGeometry(run.maze);
  paintFloor(ctx, run, geo);
  paintTrail(ctx, run, geo);
  if (!run.hasKey) paintKey(ctx, geo, run.maze.key, time);
  paintGate(ctx, run, geo, time);
  for (const flask of run.flasksLeft) {
    if (!flask.taken) paintFlask(ctx, geo, flask, time);
  }
  for (const moth of run.mothsLeft) {
    if (!moth.fed) paintMoth(ctx, geo, moth, time);
  }
  paintWalls(ctx, run, geo);
  const lantern = paintKeeper(ctx, run, geo, time);
  paintDarkness(ctx, run, geo, lantern);
  // Low oil: the edges of the world breathe red as a warning.
  if (run.phase === PHASES.playing && run.oil < run.oilMax * 0.22) {
    const pulse = 0.10 + Math.sin(time * 5) * 0.05;
    const warn = ctx.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32,
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.72,
    );
    warn.addColorStop(0, 'rgba(255,90,60,0)');
    warn.addColorStop(1, `rgba(255,90,60,${pulse})`);
    ctx.fillStyle = warn;
    ctx.fillRect(0, HUD_HEIGHT, VIEW.width, VIEW.height - HUD_HEIGHT);
  }
  paintHud(ctx, run);
  paintMinimap(ctx, run);
  paintMessage(ctx, run);
  if (run.phase === PHASES.depthDone) {
    const next = run.depthIndex + 1;
    paintPanel(
      ctx,
      `${depthOf(run).name} — cleared`,
      [
        `${run.depthMoves} moves against a par of ${run.maze.par}.`,
        `${Math.round(run.oil)} seconds of oil still burning.`,
        `Depth ${next + 1} waits below, larger and darker.`,
      ],
      'Press Enter to descend',
    );
  } else if (run.phase === PHASES.dark) {
    paintPanel(
      ctx,
      'The light is out',
      [
        `The hollow keeps its key on depth ${run.depthIndex + 1}.`,
        `${run.moves} moves, ${formatClock(run.elapsed)} of lamplight spent.`,
        'A flask on the long way round is never wasted.',
      ],
      'Press R to relight this depth · Enter for a fresh run',
    );
  } else if (run.phase === PHASES.won) {
    paintWon(ctx, run);
  }
}
