// Screenshot poses: deterministic, rich mid-run states for shots.json.
// Each pose places the keeper along the true solution route, charts the map
// behind them, and sets the counted run (time, moves, oil, score) so the
// screenshots show a complete maze game at a glance.

import { cellKey } from './maze.js';
import { revealAround, winDepth } from './state.js';

export const POSES = {
  cover: { depth: 1 },
  play: { depth: 2 },
  depth: { depth: 4 },
  win: { depth: 1 },
};

function placeAlongSolution(run, fraction, revealRadius = 2) {
  const index = Math.max(1, Math.min(run.solution.length - 1, Math.floor(run.solution.length * fraction)));
  run.trail = run.solution.slice(0, index).map((c) => cellKey(c.x, c.y));
  run.player = { x: run.solution[index - 1].x, y: run.solution[index - 1].y };
  run.glideFrom = { ...run.player };
  run.glideTo = { ...run.player };
  run.glideT = 1;
  run.facing = 'east';
  run.visited = new Set();
  revealAround(run, run.start, revealRadius);
  for (const key of run.trail) {
    const [x, y] = key.split(',').map(Number);
    revealAround(run, { x, y }, revealRadius);
  }
  run.started = true;
  run.phase = 'playing';
  return index;
}

function takeShards(run, count) {
  let got = 0;
  for (const shard of run.shards) {
    if (got >= count) break;
    shard.taken = true;
    got += 1;
  }
  run.shardsGot = got;
}

export function applyPose(run, pose) {
  if (pose === 'cover') {
    placeAlongSolution(run, 0.46);
    run.seconds = 107;
    run.moves = 86;
    run.oil = 64;
    run.hasKey = true;
    run.score = 1250;
    run.depthScore = 650;
    takeShards(run, 4);
    run.message = 'The brass key. Now the gate.';
    run.messageT = 99;
  } else if (pose === 'play') {
    placeAlongSolution(run, 0.58);
    run.seconds = 151;
    run.moves = 143;
    run.oil = 24;
    run.hasKey = false;
    run.score = 2380;
    run.depthScore = 780;
    takeShards(run, 5);
    run.message = 'A brass gate. It wants a key.';
    run.messageT = 99;
  } else if (pose === 'depth') {
    placeAlongSolution(run, 0.55, 3);
    run.seconds = 224;
    run.moves = 261;
    run.oil = 71;
    run.hasKey = true;
    run.score = 5940;
    run.depthScore = 1240;
    takeShards(run, 8);
    run.message = 'Ember shard 8 of 13.';
    run.messageT = 99;
  } else if (pose === 'win') {
    placeAlongSolution(run, 0.98, 3);
    run.player = { ...run.exit };
    run.glideFrom = { ...run.exit };
    run.glideTo = { ...run.exit };
    run.trail.push(cellKey(run.exit.x, run.exit.y));
    revealAround(run, run.exit, 3);
    run.seconds = 96;
    run.moves = Math.round(run.solutionLength * 1.18);
    run.oil = 47;
    run.hasKey = true;
    run.gateOpen = true;
    run.score = 1750;
    run.depthScore = 950;
    takeShards(run, 6);
    winDepth(run);
  }
  return run;
}
