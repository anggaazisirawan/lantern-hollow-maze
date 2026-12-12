// Lantern Hollow boot: canvas, game loop, and wiring input to the run.

import { isMuted, playEvent, setMuted } from './audio.js';
import { attachInput } from './input.js';
import { buttonAt, cellFromPoint, computeLayout, drawGame } from './render.js';
import { POSES, applyPose } from './shots.js';
import { createRun, tickRun, walkTo } from './state.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const pose = params.get('shot');
const seed = params.get('seed') ?? (pose ? '1' : String(Math.floor(Math.random() * 1e9)));

let run = createRun(seed, pose && POSES[pose] ? POSES[pose].depth : Number(params.get('depth') ?? 0));
if (pose && POSES[pose]) applyPose(run, pose);
let layout = computeLayout(run, innerWidth, innerHeight);
let heldDir = null;
let lastStatus = '';

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = computeLayout(run, innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

function announce() {
  const text = run.phase === 'title'
    ? 'Lantern Hollow. Press Enter or click Light the lantern to begin.'
    : run.phase === 'won'
      ? `Depth cleared in ${Math.round(run.seconds)} seconds with ${run.moves} moves.`
      : run.phase === 'dark'
        ? 'The lantern died. Press R to relight it.'
        : run.message || `Depth ${run.depthIndex + 1}. Find the glowing exit.`;
  if (text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

function startPlaying() {
  if (run.phase === 'title') run.phase = 'playing';
}

function restartDepth() {
  const carried = run.score - run.depthScore;
  run = createRun(seed, run.depthIndex, carried);
  run.phase = 'playing';
  layout = computeLayout(run, innerWidth, innerHeight);
}

function nextDepth() {
  if (run.phase !== 'won') return;
  const next = run.winStats.lastDepth ? 0 : run.depthIndex + 1;
  run = createRun(run.winStats.lastDepth ? `${seed}-again` : seed, next, run.winStats.lastDepth ? 0 : run.score);
  run.phase = 'playing';
  layout = computeLayout(run, innerWidth, innerHeight);
}

function pressButton(id) {
  if (id === 'start') startPlaying();
  else if (id === 'next') nextDepth();
  else if (id === 'restart') restartDepth();
  else if (id === 'mute') setMuted(!isMuted());
}

attachInput(canvas, {
  onDirection(dir) {
    heldDir = dir;
    if (run.phase === 'title') startPlaying();
    run.path = [];
    if (run.queue.length < 2) run.queue.push(dir);
  },
  onRelease() {
    heldDir = null;
  },
  onConfirm() {
    if (run.phase === 'title') startPlaying();
    else if (run.phase === 'won') nextDepth();
    else if (run.phase === 'dark') restartDepth();
  },
  onRestart: restartDepth,
  onMute() {
    setMuted(!isMuted());
  },
  onNext: nextDepth,
  onClick(px, py) {
    const button = buttonAt(layout, px, py);
    if (button) {
      pressButton(button.id);
      return;
    }
    if (run.phase === 'title') {
      startPlaying();
      return;
    }
    const cell = cellFromPoint(layout, run, px, py);
    if (cell && walkTo(run, cell)) playEvent('step');
  },
  onSwipe(px, py) {
    const cell = cellFromPoint(layout, run, px, py);
    if (cell) walkTo(run, cell);
  },
});

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!pose) {
    if (heldDir && run.phase === 'playing' && run.glideT >= 1 && run.queue.length === 0) {
      run.queue.push(heldDir);
    }
    for (const event of tickRun(run, dt)) playEvent(event);
  }
  layout = computeLayout(run, innerWidth, innerHeight);
  drawGame(ctx, run, layout, pose ? 12.34 : now / 1000, isMuted());
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
