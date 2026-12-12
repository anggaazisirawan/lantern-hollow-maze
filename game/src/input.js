// Keyboard, mouse and touch. Keys repeat while held (the browser
// does that for us); a click or tap steps toward the tapped cell,
// and a swipe steps in the swipe's direction.

const KEY_DIRS = {
  ArrowUp: 'north',
  ArrowRight: 'east',
  ArrowDown: 'south',
  ArrowLeft: 'west',
  w: 'north',
  d: 'east',
  s: 'south',
  a: 'west',
  W: 'north',
  D: 'east',
  S: 'south',
  A: 'west',
};

export function attachInput(canvas, handlers) {
  const onKey = (event) => {
    const dir = KEY_DIRS[event.key];
    if (dir) {
      event.preventDefault();
      handlers.move(dir);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handlers.confirm();
    } else if (event.key === 'r' || event.key === 'R') {
      handlers.retry();
    } else if (event.key === 'm' || event.key === 'M') {
      handlers.mute();
    }
  };
  window.addEventListener('keydown', onKey);

  let touchStart = null;
  const onPointerDown = (event) => {
    touchStart = { x: event.clientX, y: event.clientY, at: performance.now() };
  };
  const onPointerUp = (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    const dist = Math.hypot(dx, dy);
    touchStart = null;
    if (dist > 36) {
      const dir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'east' : 'west')
        : (dy > 0 ? 'south' : 'north');
      handlers.move(dir);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.tap(px, py);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  return () => {
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
  };
}

export function directionToward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}
