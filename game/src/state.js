// The run itself: one lantern, five depths, and a clock made of oil.
// State is plain data plus small verbs, so the same code drives the
// browser game, the screenshot poses and the headless logic checks.

import { DEPTHS, OIL_PER_FLASK, MOTH_SIP } from './config.js';
import { generateMaze, openNeighbours, cellIndex, DIRS } from './maze.js';
import { makeRng, hashSeed } from './random.js';

export const PHASES = {
  cover: 'cover',
  playing: 'playing',
  depthDone: 'depth-done',
  dark: 'dark',
  won: 'won',
};

export function createRun(seedText) {
  return {
    seedText: String(seedText ?? '1'),
    phase: PHASES.cover,
    depthIndex: 0,
    maze: null,
    player: { x: 0, y: 0 },
    facing: 'east',
    hasKey: false,
    oil: 0,
    oilMax: 1,
    moves: 0,
    depthMoves: 0,
    elapsed: 0,
    depthElapsed: 0,
    flasksTaken: 0,
    mothSips: 0,
    explored: new Set(),
    trail: [],
    message: '',
    messageAt: 0,
    log: [],
    finishedDepths: [],
    startedAt: null,
  };
}

function say(run, text) {
  run.message = text;
  run.messageAt = run.elapsed;
  run.log.push(text);
  if (run.log.length > 6) run.log.shift();
}

export function depthOf(run) {
  return DEPTHS[Math.min(run.depthIndex, DEPTHS.length - 1)];
}

export function enterDepth(run, index) {
  const depth = DEPTHS[index];
  const rng = makeRng(hashSeed(`${run.seedText}:depth:${index}`));
  run.depthIndex = index;
  run.maze = generateMaze(depth, rng);
  run.player = { ...run.maze.start };
  run.facing = 'east';
  run.hasKey = false;
  run.oil = depth.oil;
  run.oilMax = depth.oil;
  run.depthMoves = 0;
  run.depthElapsed = 0;
  run.explored = new Set();
  run.trail = [{ ...run.player }];
  run.flasksLeft = run.maze.flasks.map((f) => ({ ...f, taken: false }));
  run.mothsLeft = run.maze.moths.map((m) => ({ ...m, fed: false }));
  revealAround(run, 2);
  say(run, depth.hint);
  return run;
}

export function startRun(run) {
  run.moves = 0;
  run.elapsed = 0;
  run.flasksTaken = 0;
  run.mothSips = 0;
  run.finishedDepths = [];
  run.phase = PHASES.playing;
  enterDepth(run, 0);
  return run;
}

export function revealAround(run, radius) {
  const { cols, rows } = run.maze;
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const x = run.player.x + dx;
      const y = run.player.y + dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (Math.abs(dx) + Math.abs(dy) > radius + 1) continue;
      run.explored.add(cellIndex(cols, x, y));
    }
  }
}

export function lightRadius(run) {
  const share = Math.max(0, run.oil) / run.oilMax;
  return 1.6 + share * 3.4;
}

function at(cell, x, y) {
  return cell.x === x && cell.y === y;
}

export function tryMove(run, dirName) {
  if (run.phase !== PHASES.playing) return { moved: false, reason: 'phase' };
  const dir = DIRS.find((d) => d.name === dirName);
  if (!dir) return { moved: false, reason: 'dir' };
  run.facing = dirName;
  const open = openNeighbours(run.maze, run.player.x, run.player.y)
    .some((n) => n.dir.name === dirName);
  if (!open) {
    say(run, 'Stone. The lantern finds no way through.');
    return { moved: false, reason: 'wall' };
  }
  run.player = { x: run.player.x + dir.dx, y: run.player.y + dir.dy };
  run.moves += 1;
  run.depthMoves += 1;
  run.trail.push({ ...run.player });
  revealAround(run, 2);
  const events = [];
  const { x, y } = run.player;
  if (!run.hasKey && at(run.maze.key, x, y)) {
    run.hasKey = true;
    events.push('key');
    say(run, 'The brass key, warm as a held coin. Now the gate.');
  }
  for (const flask of run.flasksLeft) {
    if (!flask.taken && at(flask, x, y)) {
      flask.taken = true;
      run.flasksTaken += 1;
      run.oil = Math.min(run.oilMax + OIL_PER_FLASK, run.oil + OIL_PER_FLASK);
      events.push('flask');
      say(run, `Oil flask. +${OIL_PER_FLASK} seconds of light.`);
    }
  }
  for (const moth of run.mothsLeft) {
    if (!moth.fed && at(moth, x, y)) {
      moth.fed = true;
      run.mothSips += 1;
      run.oil = Math.max(0, run.oil - MOTH_SIP);
      events.push('moth');
      say(run, `A moth drinks from the flame. -${MOTH_SIP} seconds.`);
    }
  }
  if (at(run.maze.gate, x, y)) {
    if (run.hasKey) {
      events.push('gate');
      finishDepth(run);
    } else {
      events.push('locked');
      say(run, 'The gate is locked. It wants the brass key first.');
    }
  }
  return { moved: true, events };
}

export function finishDepth(run) {
  const depth = depthOf(run);
  run.finishedDepths.push({
    name: depth.name,
    moves: run.depthMoves,
    seconds: Math.round(run.depthElapsed),
    par: run.maze.par,
    oilLeft: Math.round(run.oil),
  });
  if (run.depthIndex >= DEPTHS.length - 1) {
    run.phase = PHASES.won;
    say(run, 'Morning, at last. The hollow lets you go.');
  } else {
    run.phase = PHASES.depthDone;
    say(run, `${depth.name} behind you. The stair goes down.`);
  }
}

export function descend(run) {
  if (run.phase !== PHASES.depthDone) return false;
  run.phase = PHASES.playing;
  enterDepth(run, run.depthIndex + 1);
  return true;
}

export function tick(run, dt) {
  if (run.phase !== PHASES.playing) return;
  run.elapsed += dt;
  run.depthElapsed += dt;
  const drain = run.depthIndex >= 2 ? 1.12 : 1;
  run.oil -= dt * drain;
  if (run.oil <= 0) {
    run.oil = 0;
    run.phase = PHASES.dark;
    say(run, 'The lantern gutters out. The hollow keeps you.');
  }
}

export function retryDepth(run) {
  run.phase = PHASES.playing;
  enterDepth(run, run.depthIndex);
  return run;
}

export function scoreOf(run) {
  const parTotal = run.finishedDepths.reduce((sum, d) => sum + d.par, 0);
  const moveScore = Math.max(0, parTotal * 12 - run.moves * 4);
  const timeScore = Math.max(0, 3000 - Math.round(run.elapsed) * 3);
  const oilScore = run.finishedDepths.reduce((sum, d) => sum + d.oilLeft * 6, 0);
  const flaskScore = run.flasksTaken * 90;
  const mothScore = run.mothSips * -140;
  return {
    total: Math.max(0, moveScore + timeScore + oilScore + flaskScore + mothScore),
    moveScore,
    timeScore,
    oilScore,
    flaskScore,
    mothScore,
    parTotal,
  };
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const m = Math.floor(whole / 60);
  const s = String(whole % 60).padStart(2, '0');
  return `${m}:${s}`;
}
