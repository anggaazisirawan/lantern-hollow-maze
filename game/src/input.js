// Keyboard and mouse: hold to walk, click a corridor to chart a route there.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  let lastDir = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      held.add(event.code);
      lastDir = dir;
      handlers.onDirection(dir);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      handlers.onConfirm();
    } else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'KeyN') handlers.onNext();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (held.size === 0) {
      lastDir = null;
      handlers.onRelease();
    } else {
      const code = [...held].pop();
      lastDir = KEY_DIRS[code];
      handlers.onDirection(lastDir);
    }
  });

  let downAt = null;
  canvas.addEventListener('pointerdown', (event) => {
    downAt = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!downAt) return;
    const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
    downAt = null;
    if (moved < 6) handlers.onClick(event.clientX, event.clientY);
    else handlers.onSwipe(event.clientX, event.clientY);
  });

  return {
    heldDirection: () => lastDir,
  };
}
