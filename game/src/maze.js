// Maze generation: a carved, braided labyrinth that is always solvable,
// with the exit, key, gate, flasks and shards placed for a good run.

import { makeRng } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export const cellKey = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const cellAt = (maze, x, y) => maze.cells[y * maze.cols + x];

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, moss: 0 });
    }
  }
  return cells;
}

// Iterative recursive-backtracker carving: a perfect maze, one route
// between any two cells, before braiding opens some loops.
function carveMaze(maze, rng) {
  const visited = new Set([cellKey(0, maze.rows - 1)]);
  const stack = [{ x: 0, y: maze.rows - 1 }];
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = here.x + d.dx;
      const ny = here.y + d.dy;
      return inBounds(maze, nx, ny) && !visited.has(cellKey(nx, ny));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const nx = here.x + dir.dx;
    const ny = here.y + dir.dy;
    cellAt(maze, here.x, here.y).walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
    visited.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
}

// Braiding knocks out some dead-end walls so wrong turns loop back instead
// of always ending in a cul-de-sac: route choice starts to matter.
function braidMaze(maze, rng, braid) {
  for (const cell of maze.cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]);
    if (open.length !== 1 || rng.next() > braid) continue;
    const closed = DIRS.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return cell.walls[d.wall] && inBounds(maze, nx, ny);
    });
    if (closed.length === 0) continue;
    const dir = rng.pick(closed);
    cell.walls[dir.wall] = false;
    cellAt(maze, cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
}

export function openNeighbours(maze, x, y, blocked = null) {
  const cell = cellAt(maze, x, y);
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    result.push({ x: nx, y: ny, dir });
  }
  return result;
}

// Breadth-first distances from a cell; `blocked` cells cannot be entered.
export function distanceMap(maze, from, blocked = null) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const d = dist.get(cellKey(here.x, here.y));
    for (const next of openNeighbours(maze, here.x, here.y, blocked)) {
      const key = cellKey(next.x, next.y);
      if (!dist.has(key)) {
        dist.set(key, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

// The shortest walking route between two cells, as a list of cells to enter.
export function findPath(maze, from, to, blocked = null) {
  if (from.x === to.x && from.y === to.y) return [];
  const parent = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    if (here.x === to.x && here.y === to.y) break;
    for (const next of openNeighbours(maze, here.x, here.y, blocked)) {
      const key = cellKey(next.x, next.y);
      if (!parent.has(key)) {
        parent.set(key, here);
        queue.push(next);
      }
    }
  }
  if (!parent.has(cellKey(to.x, to.y))) return null;
  const path = [];
  let cursor = { x: to.x, y: to.y };
  while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
    path.push(cursor);
    cursor = parent.get(cellKey(cursor.x, cursor.y));
  }
  return path.reverse();
}

function deadEnds(maze) {
  return maze.cells.filter((cell) => DIRS.filter((d) => !cell.walls[d.wall]).length === 1);
}

// Build one depth: maze, start, exit, optional key+gate, flasks, shards.
// The gate sits on the solution route; the key is guaranteed reachable
// without crossing it, so the run is always completable.
export function generateDepth(depth, seed) {
  const rng = makeRng(`${seed}:depth`);
  const maze = { cols: depth.cols, rows: depth.rows, cells: blankCells(depth.cols, depth.rows) };
  carveMaze(maze, rng);
  braidMaze(maze, rng, depth.braid);
  for (const cell of maze.cells) cell.moss = rng.next();

  const start = { x: 0, y: depth.rows - 1 };
  const fromStart = distanceMap(maze, start);
  // The exit is the farthest reachable cell in the top-right half: worth finding.
  let exit = start;
  let bestScore = -1;
  for (const cell of maze.cells) {
    const d = fromStart.get(cellKey(cell.x, cell.y)) ?? 0;
    const score = d + cell.x * 0.6 - cell.y * 0.6;
    if (score > bestScore) {
      bestScore = score;
      exit = { x: cell.x, y: cell.y };
    }
  }
  const solution = findPath(maze, start, exit) ?? [];

  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  let gate = null;
  let key = null;
  if (depth.gate && solution.length > 12) {
    const gateIndex = Math.floor(solution.length * 0.62);
    gate = solution[gateIndex];
    const blocked = new Set([cellKey(gate.x, gate.y)]);
    const reachable = distanceMap(maze, start, blocked);
    const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
    const keySpots = deadEnds(maze)
      .filter((c) => reachable.has(cellKey(c.x, c.y)) && !taken.has(cellKey(c.x, c.y)))
      .sort((a, b) => (onSolution.has(cellKey(a.x, a.y)) ? 1 : 0) - (onSolution.has(cellKey(b.x, b.y)) ? 1 : 0)
        || (reachable.get(cellKey(b.x, b.y)) ?? 0) - (reachable.get(cellKey(a.x, a.y)) ?? 0));
    if (keySpots.length > 0) {
      key = { x: keySpots[0].x, y: keySpots[0].y };
      taken.add(cellKey(key.x, key.y));
      taken.add(cellKey(gate.x, gate.y));
    } else {
      gate = null;
    }
  }

  const ends = rng.shuffle(deadEnds(maze).filter((c) => !taken.has(cellKey(c.x, c.y))));
  const flasks = [];
  for (const cell of ends) {
    if (flasks.length >= depth.flasks) break;
    flasks.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellKey(cell.x, cell.y));
  }
  const shardSpots = rng.shuffle(maze.cells.filter((c) => !taken.has(cellKey(c.x, c.y))
    && (fromStart.get(cellKey(c.x, c.y)) ?? 0) > 4));
  const shards = [];
  for (const cell of shardSpots) {
    if (shards.length >= depth.shards) break;
    if (shards.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 4)) continue;
    shards.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellKey(cell.x, cell.y));
  }

  return { maze, start, exit, gate, key, flasks, shards, solutionLength: solution.length, solution };
}
