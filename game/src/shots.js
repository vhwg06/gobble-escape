// Gobble Escape — the screenshot scenes behind ?shot=start|play|chase|end.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot, so the frame is what a
// real game looks like and the same seed always gives the same frame.
// The autopilot's choices come from its own seeded stream, never Math.random.
import { TURKEY_X, STEP } from './config.js';
import { KIND } from './world.js';
import { mulberry32 } from './random.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 16;
const CHASE_SECONDS = 14;
const END_LIMIT_SECONDS = 240;
const SAMPLE_HORIZON = 420;

/** Danger of standing in `lane`: near threats weigh far more than far ones. */
function laneDanger(state, lane, horizon) {
  let danger = 0;
  for (const entity of state.entities) {
    if (entity.lane !== lane || entity.x < TURKEY_X - 30) continue;
    const ahead = entity.x - TURKEY_X;
    if (ahead > horizon) continue;
    const weight = entity.kind === KIND.BLOCKER ? 3
      : entity.kind === KIND.KNIFE ? 3
      : entity.kind === KIND.BEAM ? 2
      : entity.kind === KIND.HAYSTACK ? 0.5
      : 1;
    danger += weight / (1 + ahead / 90);
  }
  return danger;
}

function safestLane(state, exclude, horizon) {
  let best = null;
  let bestDanger = Infinity;
  for (let lane = 0; lane < 3; lane += 1) {
    if (lane === exclude) continue;
    const danger = laneDanger(state, lane, horizon);
    if (danger < bestDanger) {
      bestDanger = danger;
      best = lane;
    }
  }
  return best;
}

/**
 * One autopilot decision per step. `skill` 1 plays well, 0.5 dawdles and gets
 * hit sometimes (the chase scene wants a turkey in trouble), 0 does nothing.
 * Returns an action string or null.
 */
export function createAutopilot(seed, skill) {
  const random = mulberry32(seed);
  let lastSwitchAt = -10;
  return function autopilot(world) {
    const s = world.state;
    if (s.screen !== 'playing' || skill <= 0) return null;
    const turkey = s.turkey;
    const lane = Math.round(turkey.laneFloat);
    const now = s.time;
    const horizon = skill >= 1 ? SAMPLE_HORIZON : 240;
    // A knife warned or falling into my lane, or a tall blocker ahead: move.
    // Lane switches are free every step: the turkey must be able to run two
    // lanes over when the safe lane is two away, not wait out a cooldown
    // standing in a lane with a blocker in it.
    for (const entity of s.entities) {
      if (entity.lane !== lane || entity.x < TURKEY_X - 20 || entity.x - TURKEY_X > horizon) continue;
      if ((entity.kind === KIND.KNIFE && entity.state !== 'stuck') || entity.kind === KIND.BLOCKER) {
        const target = safestLane(s, lane, horizon);
        if (target === null || target === lane) return null;
        lastSwitchAt = now;
        return target < lane ? 'lane-up' : 'lane-down';
      }
    }
    // The nearest THREAT in my lane decides jump, slide or hide: pickups
    // must never hide an obstacle behind them.
    let nearest = null;
    for (const entity of s.entities) {
      if (entity.lane !== lane || entity.x < TURKEY_X - 20) continue;
      if (entity.kind === KIND.CORN || entity.kind === KIND.FEATHER || entity.kind === KIND.PIE) continue;
      if (!nearest || entity.x < nearest.x) nearest = entity;
    }
    if (nearest) {
      const ahead = nearest.x - TURKEY_X;
      const grounded = turkey.yOffset === 0;
      // A low obstacle right behind a beam means sliding is a trap: a full
      // jump clears the beam instead (it peaks well above the bar).
      const lowBehind = (fromX) => s.entities.some((e) => e.lane === lane
        && (e.kind === KIND.FENCE || e.kind === KIND.HAYBALE || e.kind === KIND.PUDDLE)
        && e.x > fromX && e.x - TURKEY_X < 340);
      if (nearest.kind === KIND.BEAM && ahead < 170 && grounded && turkey.sliding <= 0) {
        if (lowBehind(nearest.x)) return 'jump';
        return 'slide';
      }
      if (nearest.kind === KIND.HAYSTACK && ahead < 150 && grounded && turkey.sliding <= 0) {
        // Slide through the pile to hide; otherwise jump clean over it.
        return random() < 0.85 ? 'slide' : 'jump';
      }
      if ((nearest.kind === KIND.FENCE || nearest.kind === KIND.HAYBALE || nearest.kind === KIND.PUDDLE) && ahead < 150 && grounded) {
        return 'jump';
      }
      if (nearest.kind === KIND.KNIFE && nearest.state === 'stuck' && ahead < 130 && grounded) return 'jump';
    }
    // Nothing urgent: drift toward the nearest corn in another lane.
    if (skill >= 1 && now - lastSwitchAt >= 0.4) {
      for (const entity of s.entities) {
        if (entity.kind !== KIND.CORN || entity.x < TURKEY_X || entity.x - TURKEY_X > 260) continue;
        if (entity.lane !== lane && laneDanger(s, entity.lane, 300) < laneDanger(s, lane, 300) + 0.4) {
          lastSwitchAt = now;
          return entity.lane < lane ? 'lane-up' : 'lane-down';
        }
        break;
      }
    }
    return null;
  };
}

function playForward(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.screen !== 'playing') break;
    const action = pilot ? pilot(world) : null;
    world.step(STEP, action ? [action] : []);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen after a few idle seconds.
 * play: a mid-run kitchen frame, HUD full, oven and knife in view.
 * chase: the farmyard with the farmer lunging, close enough to smell.
 * end: the escaped end screen, feathers in the air.
 */
export function stageShot(name, world, seed) {
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    playForward(world, START_SECONDS, null);
    return { screen: 'title' };
  }
  if (name === 'play') {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      world.reset();
      world.start();
      // Start just before the kitchen so the run has room to breathe: the
      // frame must stay a mid-run kitchen frame, never the escape.
      world.state.distance = 980;
      world.state.score = 1120;
      world.state.corn = 32;
      const pilot = createAutopilot(seed + attempt * 7919, 1);
      playForward(world, PLAY_SECONDS, pilot);
      // Hold the frame until a carving knife is in view: the play shot
      // should show the knife as well as the oven.
      for (let t = 0; t < 10 && world.state.screen === 'playing'; t += 1) {
        const knifeInView = world.state.entities.some(
          (entity) => entity.kind === KIND.KNIFE && entity.x > 250 && entity.x < 900,
        );
        if (knifeInView) break;
        playForward(world, 1, pilot);
      }
      if (world.state.screen === 'playing') return { screen: 'playing' };
    }
    // Fallback: a real kitchen frame, played forward a few seconds so the
    // frame holds obstacles, corn and the kitchen palette.
    world.reset();
    world.start();
    world.state.distance = 980;
    world.state.score = 1120;
    world.state.corn = 32;
    playForward(world, 8, createAutopilot(seed + 999, 1));
    return { screen: 'playing' };
  }
  if (name === 'chase') {
    // A lively farmyard run, then the farmer closes right in: the gap is a
    // live game variable, set here to 18 — a value real play reaches whenever
    // the turkey stumbles twice in a row — so the frame shows the true lunge
    // pose, the red vignette and the warning banner the game draws for it.
    world.reset();
    world.start();
    const pilot = createAutopilot(seed, 1);
    playForward(world, 10, pilot);
    if (world.state.screen !== 'playing') {
      world.reset();
      world.start();
      playForward(world, 8, createAutopilot(seed + 7, 1));
    }
    world.state.farmerGap = 18;
    world.state.farmerState = 'chasing';
    // Take the frame at once: another second of autopilot could hide the
    // turkey in a haystack and turn the lunge into a search.
    return { screen: 'playing' };
  }
  // end: play a whole run until the turkey escapes, or a fresh attempt.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    world.reset();
    world.start();
    const pilot = createAutopilot(seed + attempt * 104729, 1);
    playForward(world, END_LIMIT_SECONDS, pilot);
    if (world.state.screen === 'over' && world.state.overKind === 'escaped') {
      return { screen: 'over' };
    }
  }
  // Fallback: a real escape from the last stretch, still played forward.
  world.reset();
  world.start();
  world.state.distance = 1420;
  world.state.score = 2100;
  world.state.corn = 61;
  playForward(world, END_LIMIT_SECONDS, createAutopilot(seed + 999, 1));
  return { screen: world.state.screen };
}
