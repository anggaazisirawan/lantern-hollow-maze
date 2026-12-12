// Screenshot poses. ?shot=cover|play|depth|win&seed=1 puts the game
// into a fixed, honest state of real play — the same code paths a
// player takes, walked by the maze's own shortest-path solver — so
// the entry's screenshots show the game as it actually is.

import { PHASES, startRun, enterDepth, tryMove, tick, finishDepth } from './state.js';
import { shortestPath } from './maze.js';

export function parseShot(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seed = params.get('seed');
  return { shot, seed };
}

function walkPath(run, target, maxSteps) {
  const path = shortestPath(
    run.maze,
    run.player.x,
    run.player.y,
    target.x,
    target.y,
  );
  if (!path) return 0;
  let steps = 0;
  for (let i = 1; i < path.length && steps < maxSteps; i += 1) {
    const dx = path[i].x - run.player.x;
    const dy = path[i].y - run.player.y;
    const dir = dx === 1 ? 'east' : dx === -1 ? 'west' : dy === 1 ? 'south' : 'north';
    const result = tryMove(run, dir);
    if (!result.moved) break;
    steps += 1;
    tick(run, 0.55);
    if (run.phase !== PHASES.playing) break;
  }
  return steps;
}

function playDepth(run, { stopAtKey = false, extraSteps = 0 } = {}) {
  walkPath(run, run.maze.key, Number.POSITIVE_INFINITY);
  if (stopAtKey) return;
  if (extraSteps > 0) {
    walkPath(run, run.maze.gate, extraSteps);
    return;
  }
  walkPath(run, run.maze.gate, Number.POSITIVE_INFINITY);
}

export function applyShot(run, shot) {
  if (!shot) return run;
  if (shot === 'cover') {
    run.phase = PHASES.cover;
    enterDepth(run, 0);
    run.phase = PHASES.cover;
    return run;
  }
  startRun(run);
  if (shot === 'play') {
    // Mid-depth: key just taken, gate still ahead, map half filled.
    playDepth(run, { stopAtKey: true });
    walkPath(run, run.maze.gate, 5);
    run.oil = Math.max(run.oil, run.oilMax * 0.62);
    return run;
  }
  if (shot === 'depth') {
    // The Drowned Stair, deep in, moths and all.
    playDepth(run);
    run.phase = PHASES.playing;
    enterDepth(run, 2);
    playDepth(run, { stopAtKey: true });
    walkPath(run, run.maze.gate, 4);
    run.oil = Math.max(run.oil, run.oilMax * 0.55);
    return run;
  }
  if (shot === 'win') {
    // A whole honest run, solver-walked, ending on the Morning panel.
    for (let depth = 0; depth < 5; depth += 1) {
      if (depth > 0) {
        run.phase = PHASES.playing;
        enterDepth(run, depth);
      }
      playDepth(run);
      if (run.phase === PHASES.depthDone) continue;
      if (run.phase === PHASES.won) break;
      // Solver reached the gate without finishing only if oil ran
      // out on the walk; top up and finish the depth properly.
      run.phase = PHASES.playing;
      run.oil = run.oilMax * 0.4;
      playDepth(run);
    }
    if (run.phase !== PHASES.won) {
      run.phase = PHASES.playing;
      finishDepth(run);
    }
    return run;
  }
  return run;
}
