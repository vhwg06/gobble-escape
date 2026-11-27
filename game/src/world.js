// Gobble Escape — the simulation: the turkey, the farmer, the farm and the
// kitchen, all as pure state. This file touches no DOM, no canvas and no
// audio, so the same code drives the browser game, the screenshot autopilot
// and a headless playthrough in Node. Every random choice comes from the
// seeded stream, so one seed always deals the same run.
import {
  VIEW,
  LANES,
  TURKEY_X,
  TURKEY_W,
  TURKEY_H,
  GOAL_METRES,
  PX_PER_METRE,
  ZONES,
  PHYSICS,
  FARMER,
  PLAYER,
  SCORING,
  SPAWN,
  STEP,
} from './config.js';
import { mulberry32, randomInt, randomPick, shuffled } from './random.js';

// Entity kinds. Obstacles hurt or slow; pickups reward; the haystack hides.
export const KIND = {
  FENCE: 'fence', // low: jump it
  HAYBALE: 'haybale', // low and wide: jump it
  BEAM: 'beam', // head-high bar: slide under it (or jump clean over)
  BLOCKER: 'blocker', // woodpile, then oven: too tall, switch lane
  PUDDLE: 'puddle', // gravy: jump it or wade and lose ground
  KNIFE: 'knife', // carving knife: warned, falls, then sticks in the ground
  CORN: 'corn',
  FEATHER: 'feather', // golden: refills the dash meter
  PIE: 'pie', // pumpkin pie: mends one heart
  HAYSTACK: 'haystack', // slide through to hide from the farmer
};

const JUMPABLE = new Set([KIND.FENCE, KIND.HAYBALE, KIND.KNIFE]);
const OBSTACLE_HEIGHT = {
  [KIND.FENCE]: 34,
  [KIND.HAYBALE]: 44,
  [KIND.KNIFE]: 26,
  [KIND.BLOCKER]: 95,
  [KIND.HAYSTACK]: 70,
  [KIND.PUDDLE]: 8,
};

export function createWorld(seed) {
  let random = mulberry32(seed);
  const state = {
    screen: 'title', // title | playing | paused | over
    overKind: null, // 'caught' | 'escaped'
    time: 0,
    distance: 0,
    score: 0,
    best: 0,
    hearts: PLAYER.hearts,
    dashMeter: 100,
    dashing: false,
    combo: 0,
    comboTimer: 0,
    corn: 0,
    hides: 0,
    smashes: 0,
    stumbles: 0,
    zoneIndex: 0,
    banner: null,
    bannerTimer: 0,
    farmerGap: FARMER.gapStart,
    farmerState: 'chasing', // chasing | searching | lunging | caught
    searchTimer: 0,
    wasLunging: false,
    turkey: {
      lane: 1,
      laneFloat: 1,
      yOffset: 0,
      vy: 0,
      sliding: 0,
      slidingTotal: 0,
      slideQueued: false,
      invulnerable: 0,
      slowed: 0,
      runCycle: 0,
    },
    entities: [],
    particles: [],
    popups: [],
    spawnTimer: 2,
    lastRowFamily: [null, null, null],
    lastRowAt: [0, 0, 0],
    shake: 0,
    flash: 0,
    speed: PHYSICS.baseSpeed,
    events: [],
  };

  function zone() {
    return ZONES[state.zoneIndex];
  }

  function speedNow() {
    let speed = PHYSICS.baseSpeed + state.zoneIndex * PHYSICS.speedPerZone;
    if (state.turkey.slowed > 0) speed *= 0.55;
    if (state.dashing) speed *= PHYSICS.dashMultiplier;
    return Math.min(speed, PHYSICS.maxSpeed * PHYSICS.dashMultiplier);
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color: color || '#fff', life: 1 });
  }

  function addParticles(x, y, count, color, spread) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x,
        y,
        vx: (random() - 0.5) * (spread || 120),
        vy: -random() * 160 - 20,
        life: 0.5 + random() * 0.5,
        maxLife: 1,
        size: 2 + random() * 4,
        color,
      });
    }
  }

  function laneGroundY(lane) {
    return LANES[lane].groundY;
  }

  function turkeyBox() {
    const turkey = state.turkey;
    const lane = Math.round(turkey.laneFloat);
    const scale = LANES[lane].scale;
    // The turkey's height shrinks while sliding, but never its width: a
    // slide that widened the hitbox clipped obstacles it looked clear of.
    const height = turkey.sliding > 0 ? TURKEY_H * 0.45 * scale : TURKEY_H * scale;
    const width = TURKEY_W * scale;
    // The ground line is interpolated between lanes while switching, so the
    // hitbox sits where the turkey is drawn — never in a lane it only
    // rounds to while passing through.
    const groundY = LANES[0].groundY + (LANES[2].groundY - LANES[0].groundY) * (turkey.laneFloat / 2);
    return {
      x: TURKEY_X,
      y: groundY - turkey.yOffset - height,
      width,
      height,
      lane,
      laneFloat: turkey.laneFloat,
      groundY,
    };
  }

  function hurtTurkey(reason) {
    const turkey = state.turkey;
    if (turkey.invulnerable > 0 || state.screen !== 'playing') return;
    state.hearts -= 1;
    state.stumbles += 1;
    state.farmerGap = Math.max(0, state.farmerGap - FARMER.gapStumble);
    state.combo = 0;
    state.comboTimer = 0;
    turkey.invulnerable = PHYSICS.invulnerableSeconds;
    turkey.vy = 0;
    turkey.yOffset = Math.max(turkey.yOffset, 0);
    state.shake = 0.45;
    state.flash = 0.5;
    const box = turkeyBox();
    addParticles(box.x + box.width / 2, box.y + 10, 14, '#fff', 200);
    addParticles(box.x + box.width / 2, box.y + 10, 8, '#8a5a2b', 160);
    addPopup(box.x + 10, box.y - 14, reason === 'knife' ? 'SLICED!' : 'OUCH!', '#ff5a3c');
    state.events.push({ type: 'hurt', reason });
    if (state.hearts <= 0 || state.farmerGap <= 0) endRun('caught');
  }

  function endRun(kind) {
    state.screen = 'over';
    state.overKind = kind;
    state.dashing = false;
    if (kind === 'escaped') {
      state.score += SCORING.escapeBonus;
      state.events.push({ type: 'escaped' });
      addParticles(TURKEY_X + 40, 200, 40, '#ffd94a', 260);
      addParticles(TURKEY_X + 40, 200, 24, '#ff8a3c', 220);
    } else {
      state.farmerState = 'caught';
      state.events.push({ type: 'caught' });
    }
    if (state.score > state.best) state.best = state.score;
  }

  function collectPickup(entity) {
    const box = turkeyBox();
    if (entity.kind === KIND.CORN) {
      state.corn += 1;
      state.combo = Math.min(PLAYER.comboMax, state.combo + 1);
      state.comboTimer = PLAYER.comboWindowSeconds;
      const points = SCORING.corn * state.combo;
      state.score += points;
      state.farmerGap = Math.min(100, state.farmerGap + FARMER.gapCorn);
      addPopup(entity.x, entity.y - 18, `+${points}`, '#ffd94a');
      addParticles(entity.x, entity.y, 6, '#ffd94a', 90);
      state.events.push({ type: 'pickup', combo: state.combo });
    } else if (entity.kind === KIND.FEATHER) {
      state.score += SCORING.feather;
      state.dashMeter = 100;
      addPopup(entity.x, entity.y - 18, `+${SCORING.feather} DASH FULL!`, '#ffe9a8');
      addParticles(entity.x, entity.y, 10, '#ffe9a8', 120);
      state.events.push({ type: 'feather' });
    } else if (entity.kind === KIND.PIE) {
      state.hearts = Math.min(PLAYER.hearts, state.hearts + 1);
      addPopup(entity.x, entity.y - 18, '+1 ♥', '#ff7a9e');
      addParticles(entity.x, entity.y, 8, '#ff7a9e', 100);
      state.events.push({ type: 'pie' });
    }
    void box;
  }

  function spawnRow() {
    const spawnX = VIEW.width + 90;
    const lanes = shuffled(random, [0, 1, 2]);
    const roll = random();
    const inKitchen = state.zoneIndex === 2;
    // Fairness: a beam must never follow a fence in the same lane before the
    // turkey has landed from jumping it, and a fence must never follow a beam
    // before the slide is over. Each lane remembers what its last row asked
    // for, and a row picks lanes that keep those two moves apart.
    const usedLanes = new Set();
    function chooseLane(family) {
      const allows = (lane) => {
        const last = state.lastRowFamily[lane];
        if (!last) return true;
        const since = state.time - state.lastRowAt[lane];
        if (family === 'beam' && last === 'jumpable') return since > 1.1;
        if (family === 'jumpable' && last === 'beam') return since > 0.9;
        return true;
      };
      const free = lanes.filter((lane) => !usedLanes.has(lane));
      const picked = free.find(allows) ?? free[0] ?? lanes[0];
      usedLanes.add(picked);
      state.lastRowFamily[picked] = family;
      state.lastRowAt[picked] = state.time;
      return picked;
    }
    if (roll < 0.16) {
      // Knife drop: one lane is warned, corn waits in a safe lane.
      const target = lanes[0];
      state.entities.push({
        kind: KIND.KNIFE, lane: target, x: spawnX, y: -60,
        state: 'warning', warnTimer: SPAWN.knifeWarningSeconds, width: 26, height: 64,
      });
      state.entities.push({ kind: KIND.CORN, lane: lanes[1], x: spawnX + 70, y: 0, width: 30, height: 34 });
      state.events.push({ type: 'knife-warning', lane: target });
    } else if (roll < 0.3) {
      // Haystack to hide in, corn trail behind it.
      const lane = lanes[0];
      state.entities.push({ kind: KIND.HAYSTACK, lane, x: spawnX, y: 0, width: 74, height: OBSTACLE_HEIGHT.haystack, hidden: false });
      for (let i = 0; i < 3; i += 1) {
        state.entities.push({ kind: KIND.CORN, lane, x: spawnX + 110 + i * 52, y: 0, width: 30, height: 34 });
      }
    } else if (roll < 0.46) {
      // Two jumpable obstacles, one lane left open with corn.
      for (let i = 0; i < 2; i += 1) {
        const lane = chooseLane('jumpable');
        const kind = randomPick(random, [KIND.FENCE, KIND.HAYBALE]);
        state.entities.push({ kind, lane, x: spawnX + randomInt(random, 0, 60), y: 0, width: kind === KIND.FENCE ? 46 : 58, height: OBSTACLE_HEIGHT[kind] });
      }
      state.entities.push({ kind: KIND.CORN, lane: lanes[2], x: spawnX + 40, y: 0, width: 30, height: 34 });
    } else if (roll < 0.6) {
      // Tall blocker (woodpile, then the oven) in one lane, beam in another.
      const blockerKind = KIND.BLOCKER;
      state.entities.push({ kind: blockerKind, lane: lanes[0], x: spawnX, y: 0, width: 62, height: OBSTACLE_HEIGHT.blocker, hot: inKitchen });
      usedLanes.add(lanes[0]);
      const beamLane = chooseLane('beam');
      state.entities.push({ kind: KIND.BEAM, lane: beamLane, x: spawnX + 30, y: 0, width: 54, height: 36 });
      state.entities.push({ kind: KIND.CORN, lane: lanes[2], x: spawnX + 30, y: 0, width: 30, height: 34 });
    } else if (roll < 0.72) {
      // Beam to slide under, with corn low behind it.
      const lane = chooseLane('beam');
      state.entities.push({ kind: KIND.BEAM, lane, x: spawnX, y: 0, width: 54, height: 36 });
      state.entities.push({ kind: KIND.CORN, lane, x: spawnX + 120, y: 0, width: 30, height: 34 });
      state.entities.push({ kind: KIND.CORN, lane: lanes[1], x: spawnX + 60, y: 0, width: 30, height: 34 });
    } else if (roll < 0.84) {
      // Gravy puddle: jump it, or wade and let the farmer gain.
      const lane = chooseLane('jumpable');
      state.entities.push({ kind: KIND.PUDDLE, lane, x: spawnX, y: 0, width: 78, height: OBSTACLE_HEIGHT.puddle });
      state.entities.push({ kind: KIND.CORN, lane: lanes[1], x: spawnX + 40, y: 0, width: 30, height: 34 });
      if (random() < 0.25) state.entities.push({ kind: KIND.FEATHER, lane: lanes[2], x: spawnX + 90, y: 0, width: 30, height: 34 });
    } else {
      // A breather: a corn arc across the lanes, sometimes a pie.
      for (let i = 0; i < 4; i += 1) {
        state.entities.push({ kind: KIND.CORN, lane: lanes[i % 3], x: spawnX + i * 56, y: 0, width: 30, height: 34 });
      }
      if (random() < 0.12) state.entities.push({ kind: KIND.PIE, lane: lanes[0], x: spawnX + 260, y: 0, width: 32, height: 30 });
    }
    state.spawnTimer = SPAWN.rowGapMinSeconds + random() * (SPAWN.rowGapMaxSeconds - SPAWN.rowGapMinSeconds);
  }

  function applyAction(action) {
    const turkey = state.turkey;
    if (state.screen !== 'playing') return;
    if (action === 'jump') {
      if (turkey.yOffset === 0 && turkey.sliding <= 0) {
        turkey.vy = PHYSICS.jumpVelocity;
        turkey.sliding = 0;
        state.events.push({ type: 'jump' });
      }
    } else if (action === 'slide') {
      if (turkey.yOffset === 0) {
        turkey.sliding = PHYSICS.slideSeconds;
        state.events.push({ type: 'slide' });
      } else {
        // Pressed mid-air: slide the instant the turkey lands, so a jump
        // over a fence can flow straight into a slide under a beam.
        turkey.slideQueued = true;
      }
    } else if (action === 'lane-up') {
      turkey.lane = Math.max(0, turkey.lane - 1);
    } else if (action === 'lane-down') {
      turkey.lane = Math.min(2, turkey.lane + 1);
    } else if (action === 'dash') {
      if (state.dashMeter >= PHYSICS.dashMinToStart && !state.dashing) {
        state.dashing = true;
        state.events.push({ type: 'dash' });
      }
    }
  }

  function updatePlaying(dt) {
    const turkey = state.turkey;
    state.time += dt;
    state.speed = speedNow();
    const metres = (state.speed * dt) / PX_PER_METRE;
    state.distance += metres;
    state.score += metres * SCORING.pointsPerMetre;

    // Zone changes: new palette, new dangers, a banner and a bonus.
    const nextZone = state.distance >= ZONES[2].from ? 2 : state.distance >= ZONES[1].from ? 1 : 0;
    if (nextZone !== state.zoneIndex) {
      state.zoneIndex = nextZone;
      state.score += SCORING.zoneBonus;
      state.banner = ZONES[nextZone].banner;
      state.bannerTimer = 2.6;
      state.events.push({ type: 'zone', zone: nextZone });
    }
    if (state.distance >= GOAL_METRES) {
      endRun('escaped');
      return;
    }

    // Dash meter: drains while dashing, refills while running clean.
    if (state.dashing) {
      state.dashMeter -= PHYSICS.dashDrainPerSecond * dt;
      state.farmerGap = Math.min(100, state.farmerGap + FARMER.gapDashPerSecond * dt);
      if (state.dashMeter <= 0) {
        state.dashMeter = 0;
        state.dashing = false;
      }
    } else {
      state.dashMeter = Math.min(100, state.dashMeter + PHYSICS.dashRegenPerSecond * dt);
    }

    // The farmer: clean running opens the gap; stumbling closes it.
    if (state.farmerState !== 'searching') {
      state.farmerGap = Math.min(100, state.farmerGap + FARMER.gapRecoverPerSecond * dt);
    }
    const lunging = state.farmerGap < FARMER.lungeBelow && state.farmerState === 'chasing';
    if (lunging && !state.wasLunging) state.events.push({ type: 'spotted' });
    state.wasLunging = lunging;
    if (state.farmerGap <= FARMER.caughtAt) {
      endRun('caught');
      return;
    }

    // Turkey physics: gravity, lane glide, slide and slow timers.
    turkey.runCycle += dt * (state.speed / 28);
    if (turkey.yOffset > 0 || turkey.vy !== 0) {
      turkey.vy += PHYSICS.gravity * dt;
      turkey.yOffset = Math.max(0, turkey.yOffset - turkey.vy * dt);
      if (turkey.yOffset === 0) {
        turkey.vy = 0;
        if (turkey.slideQueued) {
          turkey.slideQueued = false;
          turkey.sliding = PHYSICS.slideSeconds;
          state.events.push({ type: 'slide' });
        }
      }
    }
    const laneTarget = turkey.lane;
    const laneDelta = laneTarget - turkey.laneFloat;
    const laneStep = dt / PHYSICS.laneSwitchSeconds;
    turkey.laneFloat += Math.abs(laneDelta) <= laneStep ? laneDelta : Math.sign(laneDelta) * laneStep;
    if (turkey.sliding > 0) turkey.sliding -= dt;
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;
    if (turkey.slowed > 0) turkey.slowed -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.searchTimer > 0) {
      state.searchTimer -= dt;
      if (state.searchTimer <= 0 && state.farmerState === 'searching') state.farmerState = 'chasing';
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;

    // Spawning.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.distance > SPAWN.firstRowAfterMetres) spawnRow();

    // Entities scroll left; knives fall; pickups bob.
    const box = turkeyBox();
    const scroll = state.speed * dt;
    for (let i = state.entities.length - 1; i >= 0; i -= 1) {
      const entity = state.entities[i];
      entity.x -= scroll;
      if (entity.kind === KIND.KNIFE) {
        if (entity.state === 'warning') {
          entity.warnTimer -= dt;
          if (entity.warnTimer <= 0) {
            entity.state = 'falling';
            state.events.push({ type: 'knife' });
          }
        } else if (entity.state === 'falling') {
          entity.y += SPAWN.knifeFallSpeed * dt;
          const groundY = laneGroundY(entity.lane);
          if (entity.y >= groundY - 10) {
            entity.y = groundY - 10;
            entity.state = 'stuck';
            entity.stuckTimer = SPAWN.knifeStuckSeconds;
            state.shake = Math.max(state.shake, 0.15);
          }
        } else if (entity.state === 'stuck') {
          entity.stuckTimer -= dt;
          if (entity.stuckTimer <= 0) state.entities.splice(i, 1);
        }
      }
      if (entity.x < -140) {
        state.entities.splice(i, 1);
        continue;
      }
      collide(entity, box);
      if (state.screen !== 'playing') return;
    }

    // Particles and popups age.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const p = state.popups[i];
      p.y -= 34 * dt;
      p.life -= dt * 0.9;
      if (p.life <= 0) state.popups.splice(i, 1);
    }

    // Running dust, kicked up behind the turkey.
    if (random() < 0.35 && turkey.yOffset === 0) {
      state.particles.push({
        x: TURKEY_X + 6, y: laneGroundY(Math.round(turkey.laneFloat)) - 2,
        vx: -state.speed * 0.35, vy: -20 - random() * 30,
        life: 0.4, maxLife: 0.4, size: 2 + random() * 3, color: '#d8c49a',
      });
    }
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function entityBox(entity) {
    const groundY = laneGroundY(entity.lane);
    const scale = LANES[entity.lane].scale;
    if (entity.kind === KIND.BEAM) {
      // A head-high bar: from 44 to 80 px above the ground.
      return { x: entity.x, y: groundY - 80 * scale, width: entity.width, height: 36 * scale, lane: entity.lane, groundY };
    }
    if (entity.kind === KIND.KNIFE) {
      if (entity.state === 'warning') return null; // warned, not yet there
      if (entity.state === 'falling') {
        return { x: entity.x, y: entity.y, width: entity.width, height: entity.height, lane: entity.lane, groundY };
      }
      return { x: entity.x + 4, y: groundY - 26 * scale, width: entity.width - 8, height: 26 * scale, lane: entity.lane, groundY };
    }
    if (entity.kind === KIND.CORN || entity.kind === KIND.FEATHER || entity.kind === KIND.PIE) {
      const bob = Math.sin((state.time * 3 + entity.x * 0.02) % (Math.PI * 2)) * 4;
      return { x: entity.x, y: groundY - 52 * scale + bob, width: entity.width, height: entity.height, lane: entity.lane, groundY };
    }
    const height = (OBSTACLE_HEIGHT[entity.kind] || 30) * scale;
    return { x: entity.x, y: groundY - height, width: entity.width, height, lane: entity.lane, groundY };
  }

  function collide(entity, box) {
    const ebox = entityBox(entity);
    if (!ebox) return;
    // Collision is judged in the entity's own lane: the turkey counts as in
    // that lane only while its glide is close to it (|laneFloat - lane| under
    // 0.45), and its box is then measured from that lane's ground line, so a
    // turkey slipping between lanes, or sliding low through one, is measured
    // where it really is instead of where it rounds to.
    const turkey = state.turkey;
    if (Math.abs(turkey.laneFloat - entity.lane) > 0.45) return;
    const scale = LANES[entity.lane].scale;
    const height = turkey.sliding > 0 ? TURKEY_H * 0.45 * scale : TURKEY_H * scale;
    const tbox = {
      x: TURKEY_X,
      y: ebox.groundY - turkey.yOffset - height,
      width: TURKEY_W * scale,
      height,
    };
    if (!overlaps(ebox, tbox)) return;
    void box;
    switch (entity.kind) {
      case KIND.CORN:
      case KIND.FEATHER:
      case KIND.PIE: {
        collectPickup(entity);
        state.entities.splice(state.entities.indexOf(entity), 1);
        break;
      }
      case KIND.PUDDLE: {
        if (turkey.yOffset > 6 || turkey.invulnerable > 0) break;
        if (turkey.slowed <= 0) {
          turkey.slowed = PHYSICS.stumbleSlowSeconds;
          state.farmerGap = Math.max(0, state.farmerGap - FARMER.gapPuddle);
          addPopup(box.x + 6, box.y - 14, 'GRAVY!', '#c98a4a');
          state.events.push({ type: 'puddle' });
          state.entities.splice(state.entities.indexOf(entity), 1);
        }
        break;
      }
      case KIND.HAYSTACK: {
        if (entity.hidden) break;
        if (turkey.sliding > 0) {
          entity.hidden = true;
          state.hides += 1;
          state.score += SCORING.haystackHide;
          state.farmerGap = Math.min(100, state.farmerGap + FARMER.gapHide);
          state.farmerState = 'searching';
          state.searchTimer = 2;
          addPopup(box.x + 6, box.y - 18, 'HIDDEN!', '#9ed46a');
          addParticles(box.x + 30, box.y + 20, 12, '#e8c85a', 140);
          state.events.push({ type: 'hide' });
        } else if (turkey.yOffset > OBSTACLE_HEIGHT.haystack * 0.8) {
          break; // jumped clean over the pile
        } else if (turkey.invulnerable <= 0) {
          hurtTurkey('haystack');
          state.entities.splice(state.entities.indexOf(entity), 1);
        }
        break;
      }
      case KIND.FENCE:
      case KIND.HAYBALE: {
        if (state.dashing && turkey.yOffset < 10) {
          // A dash smashes straight through a low fence or bale.
          state.smashes += 1;
          state.score += SCORING.fenceSmash;
          addPopup(entity.x, entity.y - 10, 'SMASH!', '#ffb35c');
          addParticles(entity.x + 20, entity.y + 10, 10, '#c89b62', 180);
          state.events.push({ type: 'smash' });
          state.entities.splice(state.entities.indexOf(entity), 1);
        } else if (turkey.invulnerable <= 0) {
          hurtTurkey(entity.kind === KIND.KNIFE ? 'knife' : 'obstacle');
          state.entities.splice(state.entities.indexOf(entity), 1);
        }
        break;
      }
      default: {
        // Beam, blocker, stuck or falling knife: any touch hurts.
        if (turkey.invulnerable <= 0) {
          hurtTurkey(entity.kind === KIND.KNIFE ? 'knife' : 'obstacle');
          if (entity.kind !== KIND.KNIFE) state.entities.splice(state.entities.indexOf(entity), 1);
        }
        break;
      }
    }
  }

  function reset() {
    // A fresh run re-deals the same seeded stream, so replays are exact.
    random = mulberry32(seed);
    state.screen = 'title';
    state.overKind = null;
    state.time = 0;
    state.distance = 0;
    state.score = 0;
    state.hearts = PLAYER.hearts;
    state.dashMeter = 100;
    state.dashing = false;
    state.combo = 0;
    state.comboTimer = 0;
    state.corn = 0;
    state.hides = 0;
    state.smashes = 0;
    state.stumbles = 0;
    state.zoneIndex = 0;
    state.banner = null;
    state.bannerTimer = 0;
    state.farmerGap = FARMER.gapStart;
    state.farmerState = 'chasing';
    state.searchTimer = 0;
    state.wasLunging = false;
    state.turkey.lane = 1;
    state.turkey.laneFloat = 1;
    state.turkey.yOffset = 0;
    state.turkey.vy = 0;
    state.turkey.sliding = 0;
    state.turkey.slideQueued = false;
    state.turkey.invulnerable = 0;
    state.turkey.slowed = 0;
    state.turkey.runCycle = 0;
    state.entities.length = 0;
    state.particles.length = 0;
    state.popups.length = 0;
    state.spawnTimer = 2;
    state.lastRowFamily = [null, null, null];
    state.lastRowAt = [0, 0, 0];
    state.shake = 0;
    state.flash = 0;
    state.speed = PHYSICS.baseSpeed;
    state.events.length = 0;
  }

  return {
    state,
    zone,
    turkeyBox,
    reset,
    start() {
      reset();
      state.screen = 'playing';
      state.banner = 'RUN! THANKSGIVING IS COMING!';
      state.bannerTimer = 2.2;
      state.events.push({ type: 'start' });
      return state.events.splice(0, state.events.length);
    },
    /** Advance the simulation by dt seconds, applying queued actions first. */
    step(dt, actions) {
      for (const action of actions || []) applyAction(action);
      if (state.screen === 'playing') updatePlaying(dt);
      else if (state.screen === 'title' || state.screen === 'over') {
        state.time += dt;
        for (let i = state.particles.length - 1; i >= 0; i -= 1) {
          const p = state.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 300 * dt;
          p.life -= dt;
          if (p.life <= 0) state.particles.splice(i, 1);
        }
      }
      const events = state.events.splice(0, state.events.length);
      return events;
    },
    /** Fixed-step helper: advance by whole STEPs, the way the game loop does. */
    stepFixed(seconds, actions) {
      const events = [];
      let left = seconds;
      while (left > 0) {
        const dt = Math.min(STEP, left);
        events.push(...this.step(dt, left === seconds ? actions : []));
        left -= dt;
      }
      return events;
    },
  };
}
