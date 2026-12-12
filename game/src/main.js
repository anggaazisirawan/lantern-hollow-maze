// Boot and the frame loop. The game logic lives in state.js, the
// painting in render.js; this file only wires them to the page,
// the clock and the player's hands.

import { VIEW } from './config.js';
import {
  PHASES,
  createRun,
  startRun,
  enterDepth,
  tryMove,
  tick,
  descend,
  retryDepth,
} from './state.js';
import { render, boardGeometry } from './render.js';
import { attachInput, directionToward } from './input.js';
import { createAudio } from './audio.js';
import { parseShot, applyShot } from './shots.js';
import { dailySeed } from './random.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const { shot, seed } = parseShot(window.location.search);
const run = createRun(seed ?? dailySeed());
enterDepth(run, 0);
run.phase = PHASES.cover;
applyShot(run, shot);

const audio = createAudio();
let lastFrame = performance.now();
let stepCooldown = 0;
const queuedDirs = [];

function soundFor(events) {
  if (!events) return;
  if (events.includes('key')) audio.key();
  else if (events.includes('flask')) audio.flask();
  else if (events.includes('moth')) audio.moth();
  else if (events.includes('locked')) audio.locked();
  else if (events.includes('gate')) audio.gate();
  else audio.step();
}

function doMove(dir) {
  audio.unlock();
  if (run.phase === PHASES.cover) {
    startRun(run);
    audio.startHum();
    return;
  }
  if (run.phase !== PHASES.playing) return;
  if (stepCooldown > 0) {
    if (queuedDirs.length < 3) queuedDirs.push(dir);
    return;
  }
  const result = tryMove(run, dir);
  if (result.moved) {
    stepCooldown = 0.13;
    soundFor(result.events);
  } else if (result.reason === 'wall') {
    audio.bump();
  }
}

function confirm() {
  audio.unlock();
  if (run.phase === PHASES.cover || run.phase === PHASES.won) {
    startRun(run);
    audio.startHum();
  } else if (run.phase === PHASES.depthDone) {
    descend(run);
    audio.gate();
  } else if (run.phase === PHASES.dark) {
    startRun(run);
  }
}

function tap(px, py) {
  audio.unlock();
  if (run.phase !== PHASES.playing) {
    confirm();
    return;
  }
  const geo = boardGeometry(run.maze);
  const cell = {
    x: Math.floor((px - geo.x) / geo.tile),
    y: Math.floor((py - geo.y) / geo.tile),
  };
  const dir = directionToward(run.player, cell);
  if (dir) doMove(dir);
}

attachInput(canvas, {
  move: doMove,
  confirm,
  retry() {
    if (run.phase === PHASES.playing || run.phase === PHASES.dark) {
      retryDepth(run);
    }
  },
  mute() {
    const muted = audio.toggleMute();
    run.message = muted ? 'Sound off. The dark is quieter.' : 'Sound on.';
  },
  tap,
});

function fitCanvas() {
  const scale = Math.min(
    window.innerWidth / VIEW.width,
    window.innerHeight / VIEW.height,
  );
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let wasPlaying = false;
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  stepCooldown = Math.max(0, stepCooldown - dt);
  if (stepCooldown === 0 && queuedDirs.length > 0 && run.phase === PHASES.playing) {
    const dir = queuedDirs.shift();
    const result = tryMove(run, dir);
    if (result.moved) {
      stepCooldown = 0.13;
      soundFor(result.events);
    }
  }
  const before = run.phase;
  tick(run, dt);
  if (before === PHASES.playing && run.phase === PHASES.dark) audio.dark();
  wasPlaying = run.phase === PHASES.playing;
  void wasPlaying;
  render(ctx, run, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for curious players in the console; harmless in play.
window.lanternHollow = { run, startRun: () => startRun(run) };
