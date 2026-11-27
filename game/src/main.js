// Gobble Escape — the wiring: canvas sizing, the fixed-step loop, screens,
// sounds and the screenshot mode (?shot=start|play|chase|end&seed=1).
// The game logic lives in world.js, the drawing in render.js; this file only
// connects them to the browser.
import { VIEW, STEP } from './config.js';
import { createWorld } from './world.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const world = createWorld(seed);
const sounds = createSoundBank();
const input = createInput(canvas);

// Best score, kept on this machine only; a hosted page that forbids storage
// simply plays without it.
function loadBest() {
  try {
    const saved = window.localStorage.getItem('gobble-escape-best');
    if (saved) world.state.best = Number.parseInt(saved, 10) || 0;
  } catch {
    // No storage available: best stays 0 and the game still plays.
  }
}

function saveBest() {
  try {
    window.localStorage.setItem('gobble-escape-best', String(Math.floor(world.state.best)));
  } catch {
    // Storage refused: nothing to do, the score still shows this run.
  }
}

loadBest();

// A handle for headless playtests and debugging: the live world, the input
// queue and a seeded autopilot that plays the same way shots.js does. It
// changes nothing about the game; it only lets a test drive it.
import { createAutopilot } from './shots.js';
window.__gobble = { world, input, autopilot: createAutopilot(seed, 1) };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.floor(canvas.clientWidth * dpr);
  const height = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const offsetX = (canvas.width - VIEW.width * scale) / 2;
  const offsetY = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
}

function announce() {
  if (!statusLine) return;
  const s = world.state;
  if (s.screen === 'title') statusLine.textContent = 'Gobble Escape. Press Enter to start running from the farmer.';
  else if (s.screen === 'playing') statusLine.textContent = `Running. Score ${Math.floor(s.score)}, ${Math.floor(s.distance)} metres, ${s.hearts} hearts.`;
  else if (s.screen === 'paused') statusLine.textContent = 'Paused. Press P to resume.';
  else if (s.overKind === 'escaped') statusLine.textContent = `Escaped! Final score ${Math.floor(s.score)}. Press R to run again.`;
  else statusLine.textContent = `Caught by the farmer. Final score ${Math.floor(s.score)}. Press R to run again.`;
}

function playEventSounds(events) {
  for (const event of events) {
    if (event.type === 'jump') sounds.jump();
    else if (event.type === 'slide') sounds.slide();
    else if (event.type === 'dash') sounds.dash();
    else if (event.type === 'pickup') sounds.pickup(event.combo);
    else if (event.type === 'feather') sounds.feather();
    else if (event.type === 'hide') sounds.hide();
    else if (event.type === 'smash') sounds.smash();
    else if (event.type === 'hurt') sounds.thud();
    else if (event.type === 'knife') sounds.knife();
    else if (event.type === 'spotted') sounds.spotted();
    else if (event.type === 'zone') sounds.zone();
    else if (event.type === 'start') sounds.gobble();
    else if (event.type === 'escaped') sounds.fanfare();
    else if (event.type === 'caught') sounds.caught();
  }
}

function handleAction(action) {
  const s = world.state;
  sounds.unlock();
  if (action === 'mute') {
    const muted = sounds.toggleMuted();
    if (muted) sounds.stopHeartbeat();
    return;
  }
  if (action === 'pause') {
    if (s.screen === 'playing') {
      s.screen = 'paused';
      sounds.stopHeartbeat();
      announce();
    } else if (s.screen === 'paused') {
      s.screen = 'playing';
      announce();
    }
    return;
  }
  if (action === 'start') {
    if (s.screen === 'title' || s.screen === 'over') {
      loadBest();
      const events = world.start();
      playEventSounds(events);
      announce();
    }
  }
}

// A click anywhere starts from the title or end screen; during play the
// input module already turns taps into jump and slide.
canvas.addEventListener('click', () => {
  const s = world.state;
  if (s.screen === 'title' || s.screen === 'over') {
    input.drain();
    handleAction('start');
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.state.screen === 'playing') {
    world.state.screen = 'paused';
    sounds.stopHeartbeat();
    announce();
  }
});

window.addEventListener('resize', resize);
resize();

// Screenshot mode: stage one fixed scene and hold it, never stepping.
if (shotName) {
  stageShot(shotName, world, seed);
  resize();
  drawGame(ctx, world);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  let lastScreen = world.state.screen;
  let heartbeatOn = false;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    // Split the queued actions: menu actions act at once, play actions ride
    // into the world's next step, so jump and slide reach the simulation.
    const gameActions = [];
    for (const action of input.drain()) {
      if (action === 'start' || action === 'pause' || action === 'mute') handleAction(action);
      else gameActions.push(action);
    }
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      accumulator -= STEP;
      steps += 1;
      const events = world.step(STEP, steps === 1 ? gameActions : []);
      playEventSounds(events);
      if (world.state.screen === 'over' && lastScreen !== 'over') saveBest();
      lastScreen = world.state.screen;
      // The heartbeat drums while the farmer lunges, and stops otherwise.
      const lunging = world.state.screen === 'playing'
        && world.state.farmerGap < 26
        && world.state.farmerState === 'chasing';
      if (lunging && !heartbeatOn) {
        sounds.startHeartbeat();
        heartbeatOn = true;
      } else if (!lunging && heartbeatOn) {
        sounds.stopHeartbeat();
        heartbeatOn = false;
      }
    }
    if (steps === 5) accumulator = 0;
    resize();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawGame(ctx, world);
    requestAnimationFrame(frame);
  }
  announce();
  requestAnimationFrame(frame);
}
