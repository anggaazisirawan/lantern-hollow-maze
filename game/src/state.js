// Run state: the keeper, the lantern, and everything a run is counted by.

import { DEPTHS, OIL, SCORE, STEP_SECONDS } from './config.js';
import { cellKey, findPath, generateDepth, openNeighbours } from './maze.js';

export function createRun(seed, depthIndex = 0, carriedScore = 0) {
  const depth = DEPTHS[Math.min(depthIndex, DEPTHS.length - 1)];
  const built = generateDepth(depth, `${seed}:${depthIndex}`);
  const run = {
    seed,
    depthIndex,
    depth,
    ...built,
    phase: 'title', // title | playing | won | dark (lantern out)
    player: { ...built.start },
    glideFrom: { ...built.start },
    glideTo: { ...built.start },
    glideT: 1,
    facing: 'east',
    queue: [],
    path: [],
    visited: new Set(),
    trail: [],
    oil: OIL.start,
    hasKey: false,
    gateOpen: !built.gate,
    shardsGot: 0,
    moves: 0,
    seconds: 0,
    started: false,
    score: carriedScore,
    depthScore: 0,
    message: '',
    messageT: 0,
    bumpT: 0,
    winStats: null,
  };
  revealAround(run, run.player, 2);
  return run;
}

// The map fills as you go: cells near the keeper are charted for good.
export function revealAround(run, at, radius) {
  for (let y = at.y - radius; y <= at.y + radius; y++) {
    for (let x = at.x - radius; x <= at.x + radius; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.abs(x - at.x) + Math.abs(y - at.y) <= radius + 1) run.visited.add(cellKey(x, y));
    }
  }
}

export function blockedCells(run) {
  if (run.gate && !run.gateOpen) return new Set([cellKey(run.gate.x, run.gate.y)]);
  return null;
}

function say(run, text) {
  run.message = text;
  run.messageT = 2.6;
}

function addScore(run, points) {
  run.score += points;
  run.depthScore += points;
}

// Try to step one cell. Walls and a locked gate refuse; pickups and the
// exit resolve on arrival. Returns an event name for sound and feel.
export function tryStep(run, dx, dy) {
  if (run.phase !== 'playing' || run.glideT < 1) return null;
  const next = openNeighbours(run.maze, run.player.x, run.player.y)
    .find((n) => n.x === run.player.x + dx && n.y === run.player.y + dy);
  run.facing = dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north';
  if (!next) {
    run.bumpT = 0.18;
    return 'bump';
  }
  if (run.gate && !run.gateOpen && next.x === run.gate.x && next.y === run.gate.y) {
    if (!run.hasKey) {
      run.bumpT = 0.18;
      say(run, 'A brass gate. It wants a key.');
      return 'locked';
    }
    run.gateOpen = true;
    say(run, 'The brass key turns. The way out is open.');
    return stepInto(run, next, 'unlock');
  }
  return stepInto(run, next, 'step');
}

function stepInto(run, next, event) {
  run.glideFrom = { ...run.player };
  run.player = { x: next.x, y: next.y };
  run.glideTo = { ...next };
  run.glideT = 0;
  run.moves += 1;
  run.started = true;
  run.oil = Math.max(0, run.oil - OIL.drainPerStep);
  run.trail.push(cellKey(next.x, next.y));
  revealAround(run, next, 2);

  const shard = run.shards.find((s) => !s.taken && s.x === next.x && s.y === next.y);
  if (shard) {
    shard.taken = true;
    run.shardsGot += 1;
    addScore(run, SCORE.shard);
    say(run, `Ember shard ${run.shardsGot} of ${run.shards.length}.`);
    event = 'shard';
  }
  const flask = run.flasks.find((f) => !f.taken && f.x === next.x && f.y === next.y);
  if (flask) {
    flask.taken = true;
    run.oil = Math.min(OIL.max, run.oil + OIL.flask);
    addScore(run, SCORE.flask);
    say(run, 'Lantern oil. The dark steps back.');
    event = 'flask';
  }
  if (run.key && !run.hasKey && next.x === run.key.x && next.y === run.key.y) {
    run.hasKey = true;
    addScore(run, SCORE.key);
    say(run, 'The brass key. Now the gate.');
    event = 'key';
  }
  if (next.x === run.exit.x && next.y === run.exit.y) {
    winDepth(run);
    return 'win';
  }
  return event;
}

export function winDepth(run) {
  run.phase = 'won';
  const parBonus = Math.max(0, Math.round((run.depth.parSeconds - run.seconds) * SCORE.parBonusPerSecond));
  const oilBonus = Math.round(run.oil * SCORE.oilBonusPerPoint);
  addScore(run, SCORE.depthClear + parBonus + oilBonus);
  const efficient = run.moves <= Math.round(run.solutionLength * 1.35);
  const swift = run.seconds <= run.depth.parSeconds;
  run.winStats = {
    seconds: run.seconds,
    moves: run.moves,
    solutionLength: run.solutionLength,
    shardsGot: run.shardsGot,
    shardsTotal: run.shards.length,
    oilLeft: Math.round(run.oil),
    parBonus,
    oilBonus,
    depthScore: run.depthScore,
    stars: 1 + (efficient ? 1 : 0) + (swift ? 1 : 0),
    lastDepth: run.depthIndex >= DEPTHS.length - 1,
  };
}

// Click-to-walk: chart a route to a clicked cell and follow it cell by cell.
export function walkTo(run, target) {
  if (run.phase !== 'playing') return false;
  const path = findPath(run.maze, run.player, target, blockedCells(run));
  if (!path || path.length === 0) return false;
  run.path = path;
  run.queue = [];
  return true;
}

// Advance time: glide between cells, drain the lantern, follow queued steps.
export function tickRun(run, dt) {
  const events = [];
  if (run.messageT > 0) run.messageT -= dt;
  if (run.bumpT > 0) run.bumpT -= dt;
  if (run.phase !== 'playing') return events;

  if (run.started) {
    run.seconds += dt;
    run.oil = Math.max(0, run.oil - OIL.drainPerSecond * dt);
    if (run.oil <= 0) {
      run.phase = 'dark';
      run.path = [];
      run.queue = [];
      events.push('dark');
      return events;
    }
  }
  if (run.glideT < 1) {
    run.glideT = Math.min(1, run.glideT + dt / STEP_SECONDS);
    return events;
  }
  const queued = run.queue.shift();
  if (queued) {
    const event = tryStep(run, queued.dx, queued.dy);
    if (event) events.push(event);
    return events;
  }
  const nextOnPath = run.path[0];
  if (nextOnPath) {
    const event = tryStep(run, nextOnPath.x - run.player.x, nextOnPath.y - run.player.y);
    if (event && event !== 'bump' && event !== 'locked') run.path.shift();
    else run.path = [];
    if (event) events.push(event);
  }
  return events;
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function exploredShare(run) {
  return run.visited.size / (run.maze.cols * run.maze.rows);
}
