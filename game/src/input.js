// Gobble Escape — keyboard, mouse and touch input, all funnelled into one
// queue of game actions. The world never reads keys directly: it reads the
// actions this module hands it, so the autopilot (screenshots, tests) can
// drive the same game by pushing the same actions.
export const ACTION = {
  JUMP: 'jump',
  SLIDE: 'slide',
  LANE_UP: 'lane-up', // to the farther path (up the screen)
  LANE_DOWN: 'lane-down', // to the nearer path (down the screen)
  DASH: 'dash',
  START: 'start', // Enter / click Start: begin or restart
  PAUSE: 'pause',
  MUTE: 'mute',
};

export function createInput(canvas, onAction) {
  const queue = [];
  let touchStart = null;

  function push(action) {
    queue.push(action);
    if (onAction) onAction(action);
  }

  function keyToAction(event) {
    switch (event.code) {
      case 'Space':
      case 'KeyW':
        return ACTION.JUMP;
      case 'KeyS':
        return ACTION.SLIDE;
      case 'ArrowUp':
        return ACTION.LANE_UP;
      case 'ArrowDown':
        return ACTION.LANE_DOWN;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyX':
        return ACTION.DASH;
      case 'Enter':
        return ACTION.START;
      case 'KeyP':
      case 'Escape':
        return ACTION.PAUSE;
      case 'KeyM':
        return ACTION.MUTE;
      case 'KeyR':
        return ACTION.START;
      default:
        return null;
    }
  }

  function onKeyDown(event) {
    const action = keyToAction(event);
    if (!action) return;
    // Space and arrows scroll the page; the game owns them while it has focus.
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return; // holding jump must not queue a dozen jumps
    push(action);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    touchStart = { x, y, time: performance.now() };
    // A tap on the upper half jumps, on the lower half slides; the menus
    // handle their own buttons and stop the event before it reaches here.
    if (y < 0.5) push(ACTION.JUMP);
    else push(ACTION.SLIDE);
  }

  function onPointerUp(event) {
    if (!touchStart) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const dx = x - touchStart.x;
    const dy = (event.clientY - rect.top) / rect.height - touchStart.y;
    const dt = performance.now() - touchStart.time;
    touchStart = null;
    // A quick horizontal swipe switches lane; a long press dashes.
    if (Math.abs(dx) > 0.12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      push(dx > 0 ? ACTION.LANE_DOWN : ACTION.LANE_UP);
    } else if (dt > 450) {
      push(ACTION.DASH);
    }
  }

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** Drain every action queued since the last call, oldest first. */
    drain() {
      return queue.splice(0, queue.length);
    },
    /** Push an action from outside (autopilot, tests, on-screen buttons). */
    push,
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    },
  };
}
