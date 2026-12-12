// Maze growing: a recursive backtracker carves a perfect maze, then
// braiding removes a share of the remaining walls so the hollow has
// loops. Breadth-first distances decide where the key, the gate, the
// oil flasks and the moths sleep, so every depth is fair by design:
// the gate is the farthest walk from the door, the key is far but
// never past the gate, and flasks reward the long way round.

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

export const DIRS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH, name: 'north' },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST, name: 'east' },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH, name: 'south' },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST, name: 'west' },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function inside(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

function carve(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      return inside(cols, rows, nx, ny) && !seen[cellIndex(cols, nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const nx = here.x + dir.dx;
    const ny = here.y + dir.dy;
    walls[cellIndex(cols, here.x, here.y)] &= ~dir.wall;
    walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
    seen[cellIndex(cols, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

function braid(cols, rows, walls, rng, share) {
  let knocked = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      for (const dir of [DIRS[1], DIRS[2]]) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!inside(cols, rows, nx, ny)) continue;
        const here = cellIndex(cols, x, y);
        if ((walls[here] & dir.wall) === 0) continue;
        if (!rng.chance(share)) continue;
        walls[here] &= ~dir.wall;
        walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
        knocked += 1;
      }
    }
  }
  return knocked;
}

export function openNeighbours(maze, x, y) {
  const { cols, rows, walls } = maze;
  const here = walls[cellIndex(cols, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (here & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inside(cols, rows, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function distancesFrom(maze, sx, sy) {
  const { cols, rows } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(cols, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const d = dist[cellIndex(cols, here.x, here.y)];
    for (const next of openNeighbours(maze, here.x, here.y)) {
      const idx = cellIndex(cols, next.x, next.y);
      if (dist[idx] !== -1) continue;
      dist[idx] = d + 1;
      queue.push(next);
    }
  }
  return dist;
}

export function shortestPath(maze, sx, sy, tx, ty) {
  const { cols } = maze;
  const dist = distancesFrom(maze, tx, ty);
  if (dist[cellIndex(cols, sx, sy)] < 0) return null;
  const path = [{ x: sx, y: sy }];
  let { x, y } = { x: sx, y: sy };
  while (x !== tx || y !== ty) {
    const here = dist[cellIndex(cols, x, y)];
    const step = openNeighbours(maze, x, y).find(
      (n) => dist[cellIndex(cols, n.x, n.y)] === here - 1,
    );
    if (!step) return null;
    x = step.x;
    y = step.y;
    path.push({ x, y });
  }
  return path;
}

function farthestCell(cols, rows, dist, taken) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = cellIndex(cols, x, y);
      if (taken.has(idx)) continue;
      if (dist[idx] > bestDist) {
        bestDist = dist[idx];
        best = { x, y };
      }
    }
  }
  return best;
}

function scatteredCells(cols, rows, dist, rng, count, taken, minDist) {
  const candidates = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = cellIndex(cols, x, y);
      if (taken.has(idx) || dist[idx] < minDist) continue;
      candidates.push({ x, y, d: dist[idx] });
    }
  }
  const shuffled = rng.shuffle(candidates);
  shuffled.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const cell of shuffled) {
    if (chosen.length >= count) break;
    const tooClose = chosen.some(
      (c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 4,
    );
    if (tooClose) continue;
    chosen.push({ x: cell.x, y: cell.y });
    taken.add(cellIndex(cols, cell.x, cell.y));
  }
  return chosen;
}

export function generateMaze(depth, rng) {
  const { cols, rows } = depth;
  const walls = carve(cols, rows, rng);
  const loops = braid(cols, rows, walls, rng, depth.braid);
  const maze = { cols, rows, walls, loops };
  const start = { x: 0, y: rows - 1 };
  const dist = distancesFrom(maze, start.x, start.y);
  const taken = new Set([cellIndex(cols, start.x, start.y)]);
  const gate = farthestCell(cols, rows, dist, taken);
  taken.add(cellIndex(cols, gate.x, gate.y));
  // The key hides far from the door, but on a different branch than
  // the gate where the maze allows it: rank cells by door-distance
  // plus gate-distance so the walk visits both ends of the hollow.
  const gateDist = distancesFrom(maze, gate.x, gate.y);
  let key = null;
  let keyScore = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = cellIndex(cols, x, y);
      if (taken.has(idx)) continue;
      const score = dist[idx] * 2 + gateDist[idx] + rng.range(0, 3);
      if (score > keyScore) {
        keyScore = score;
        key = { x, y };
      }
    }
  }
  taken.add(cellIndex(cols, key.x, key.y));
  const flasks = scatteredCells(cols, rows, dist, rng, depth.flasks, taken, 5);
  const moths = scatteredCells(cols, rows, dist, rng, depth.moths, taken, 7);
  const par = (dist[cellIndex(cols, key.x, key.y)]
    + gateDist[cellIndex(cols, key.x, key.y)]);
  return { ...maze, start, gate, key, flasks, moths, par };
}
