// Gobble Escape — every pixel is drawn here, with the canvas 2D API and no
// image assets: the turkey, the farmer, the farm, the kitchen, the HUD and
// every screen. The drawing reads only the world's state, so a screenshot
// staged from a fixed seed is the frame the game really produces.
import { VIEW, LANES, TURKEY_X, GOAL_METRES, ZONES, FARMER } from './config.js';
import { KIND } from './world.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || '800'} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = 'rgba(40, 20, 8, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function circle(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

/** The turkey: brown body, fanned tail, red wattle, bright eye. */
export function drawTurkey(ctx, x, groundY, scale, pose) {
  const bob = pose.running ? Math.sin(pose.runCycle * 2) * 2 * scale : Math.sin(pose.time * 2) * 1.5 * scale;
  const bodyY = groundY - 30 * scale + bob - pose.yOffset;
  const squash = pose.sliding ? 0.55 : 1;
  const stretch = pose.sliding ? 1.35 : 1;
  ctx.save();
  ctx.translate(x, bodyY);
  ctx.scale(stretch, squash);
  if (pose.blink) ctx.globalAlpha = 0.35;
  // Tail fan: five feathers, amber to rust.
  const tailColors = ['#c96a1e', '#d88a2a', '#b84a1a', '#e8a83a', '#a83a14'];
  for (let i = -2; i <= 2; i += 1) {
    const angle = -Math.PI / 2 + i * 0.42;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = tailColors[i + 2];
    ctx.beginPath();
    ctx.ellipse(-26 * scale, 0, 16 * scale, 7 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4e3b0';
    ctx.beginPath();
    ctx.ellipse(-38 * scale, 0, 5 * scale, 3.5 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ellipse(ctx, 0, 0, 30 * scale, 24 * scale, '#8a5a2b');
  ellipse(ctx, -6 * scale, 6 * scale, 22 * scale, 16 * scale, '#a8743a');
  // Wing.
  ctx.fillStyle = '#6e4520';
  ctx.beginPath();
  ctx.ellipse(-4 * scale, 2 * scale, 16 * scale, 10 * scale, -0.5, 0, TAU);
  ctx.fill();
  // Neck and head.
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.ellipse(22 * scale, -26 * scale, 9 * scale, 16 * scale, 0.25, 0, TAU);
  ctx.fill();
  circle(ctx, 28 * scale, -42 * scale, 11 * scale, '#c96a3a'); // head
  // Beak.
  ctx.fillStyle = '#e8a020';
  ctx.beginPath();
  ctx.moveTo(36 * scale, -44 * scale);
  ctx.lineTo(50 * scale, -39 * scale);
  ctx.lineTo(36 * scale, -35 * scale);
  ctx.closePath();
  ctx.fill();
  // Wattle and snood.
  ctx.fillStyle = '#d8362a';
  ctx.beginPath();
  ctx.ellipse(30 * scale, -34 * scale, 4 * scale, 7 * scale, 0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(38 * scale, -48 * scale, 3 * scale, 5 * scale, 0.4, 0, TAU);
  ctx.fill();
  // Eye.
  circle(ctx, 31 * scale, -45 * scale, 2.6 * scale, '#1c1410');
  circle(ctx, 32 * scale, -46 * scale, 1 * scale, '#fff');
  // Legs: two orange sticks, stepping while running.
  const legSwing = pose.running ? Math.sin(pose.runCycle * 2) * 8 * scale : 0;
  ctx.strokeStyle = '#e8862a';
  ctx.lineWidth = 4 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8 * scale, 20 * scale);
  ctx.lineTo(-8 * scale + legSwing, 30 * scale - pose.yOffset * 0 + (pose.yOffset > 0 ? -14 * scale : 0));
  ctx.moveTo(8 * scale, 20 * scale);
  ctx.lineTo(8 * scale - legSwing, 30 * scale + (pose.yOffset > 0 ? -14 * scale : 0));
  ctx.stroke();
  ctx.restore();
}

/** The farmer: straw hat, red shirt, blue overalls, pitchfork, bad temper. */
export function drawFarmer(ctx, x, groundY, scale, pose) {
  const runBob = pose.running ? Math.abs(Math.sin(pose.runCycle * 2)) * 4 * scale : 0;
  const bodyY = groundY - 44 * scale - runBob;
  ctx.save();
  ctx.translate(x, bodyY);
  // Legs: blue overalls, running.
  const swing = pose.running ? Math.sin(pose.runCycle * 2) * 12 * scale : 0;
  ctx.strokeStyle = '#2a4a8a';
  ctx.lineWidth = 9 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6 * scale, 20 * scale);
  ctx.lineTo(-6 * scale + swing, 44 * scale);
  ctx.moveTo(6 * scale, 20 * scale);
  ctx.lineTo(6 * scale - swing, 44 * scale);
  ctx.stroke();
  // Body: red shirt.
  ctx.fillStyle = '#b8352a';
  roundRect(ctx, -18 * scale, -16 * scale, 36 * scale, 40 * scale, 8 * scale);
  ctx.fill();
  // Overall straps and pocket.
  ctx.fillStyle = '#2a4a8a';
  ctx.fillRect(-12 * scale, -16 * scale, 6 * scale, 22 * scale);
  ctx.fillRect(6 * scale, -16 * scale, 6 * scale, 22 * scale);
  ctx.fillRect(-10 * scale, 8 * scale, 20 * scale, 10 * scale);
  // Arms: one pumping, one reaching forward with the pitchfork.
  const reach = pose.lunging ? 26 * scale : 12 * scale;
  ctx.strokeStyle = '#b8352a';
  ctx.lineWidth = 8 * scale;
  ctx.beginPath();
  ctx.moveTo(-14 * scale, -8 * scale);
  ctx.lineTo(-26 * scale, 6 * scale - (pose.running ? Math.sin(pose.runCycle * 2) * 6 * scale : 0));
  ctx.moveTo(14 * scale, -8 * scale);
  ctx.lineTo(14 * scale + reach, -2 * scale);
  ctx.stroke();
  // Pitchfork.
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(14 * scale + reach, -2 * scale);
  ctx.lineTo(34 * scale + reach, -30 * scale);
  ctx.stroke();
  ctx.strokeStyle = '#c8c8d0';
  ctx.lineWidth = 3 * scale;
  for (const dx of [-4, 0, 4]) {
    ctx.beginPath();
    ctx.moveTo(34 * scale + reach + dx * scale, -30 * scale);
    ctx.lineTo(38 * scale + reach + dx * scale, -44 * scale);
    ctx.stroke();
  }
  // Head: angry eyes, moustache, straw hat.
  circle(ctx, 0, -28 * scale, 13 * scale, '#e8b88a');
  ctx.fillStyle = '#1c1410';
  ctx.fillRect(-9 * scale, -34 * scale, 7 * scale, 2.5 * scale);
  ctx.fillRect(2 * scale, -34 * scale, 7 * scale, 2.5 * scale);
  circle(ctx, -5 * scale, -30 * scale, 1.6 * scale, '#1c1410');
  circle(ctx, 5 * scale, -30 * scale, 1.6 * scale, '#1c1410');
  ctx.fillStyle = '#6e4a1a';
  ctx.beginPath();
  ctx.ellipse(0, -22 * scale, 8 * scale, 3 * scale, 0, 0, TAU);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c85a';
  ctx.beginPath();
  ctx.ellipse(0, -38 * scale, 20 * scale, 5 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -42 * scale, 11 * scale, 7 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (pose.searching) {
    // A puzzled "?" bubble while he searches the haystack.
    ctx.fillStyle = '#fff';
    circle(ctx, x + 30 * scale, groundY - 120 * scale, 16, '#fff');
    text(ctx, '?', x + 30 * scale, groundY - 120 * scale, 22, '#b8352a', 'center', '900');
  }
  if (pose.lunging) {
    text(ctx, '!', x + 44 * scale, groundY - 110 * scale, 34, '#ff3a1e', 'center', '900');
  }
}

function drawBarn(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#a83226';
  ctx.fillRect(-70, -70, 140, 70);
  ctx.fillStyle = '#7e241a';
  ctx.beginPath();
  ctx.moveTo(-80, -70);
  ctx.lineTo(0, -115);
  ctx.lineTo(80, -70);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.fillRect(-14, -46, 28, 46);
  ctx.strokeStyle = '#e8e0c8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, -46);
  ctx.lineTo(14, 0);
  ctx.moveTo(14, -46);
  ctx.lineTo(-14, 0);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.lineTo(10, -84);
  ctx.lineTo(-10, -84);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTree(ctx, x, y, scale, color) {
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(x - 4 * scale, y - 34 * scale, 8 * scale, 34 * scale);
  circle(ctx, x, y - 48 * scale, 22 * scale, color);
  circle(ctx, x - 16 * scale, y - 36 * scale, 15 * scale, color);
  circle(ctx, x + 16 * scale, y - 36 * scale, 15 * scale, color);
}

function drawCloud(ctx, x, y, scale, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff';
  ellipse(ctx, x, y, 34 * scale, 14 * scale, '#fff');
  ellipse(ctx, x - 20 * scale, y + 4 * scale, 20 * scale, 10 * scale, '#fff');
  ellipse(ctx, x + 22 * scale, y + 4 * scale, 22 * scale, 11 * scale, '#fff');
  ctx.restore();
}

function drawBackdrop(ctx, world, zoneIndex) {
  const zone = ZONES[zoneIndex];
  const t = world.state.time;
  if (zoneIndex === 2) {
    // The kitchen: warm wall, a night window, hanging pots, tiled floor.
    const wall = ctx.createLinearGradient(0, 0, 0, 300);
    wall.addColorStop(0, '#8a4a34');
    wall.addColorStop(1, '#c98a5a');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, VIEW.width, 300);
    ctx.strokeStyle = 'rgba(60, 30, 18, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 36; y < 300; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    // Window on the night, with the moon: freedom is out there.
    ctx.fillStyle = '#2a3550';
    roundRect(ctx, 620, 42, 200, 130, 10);
    ctx.fill();
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 8;
    ctx.stroke();
    circle(ctx, 770, 82, 22, '#f4e9c8');
    circle(ctx, 660, 140, 4, '#fff');
    circle(ctx, 700, 120, 3, '#fff');
    circle(ctx, 790, 140, 3, '#fff');
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(720, 42);
    ctx.lineTo(720, 172);
    ctx.moveTo(620, 107);
    ctx.lineTo(820, 107);
    ctx.stroke();
    // Hanging pots were blobs on the ceiling; the window and the oven carry
    // the kitchen already, so the wall stays bare here.
    // The big oven, far away in the room and dim: the danger ahead, not a
    // black box floating over the play field.
    ctx.fillStyle = '#4a3630';
    roundRect(ctx, 70, 190, 110, 90, 8);
    ctx.fill();
    ctx.fillStyle = '#b85a1e';
    roundRect(ctx, 88, 216, 74, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#d8a83a';
    roundRect(ctx, 98, 224, 54, 28, 4);
    ctx.fill();
  } else {
    // Open farm sky: autumn dawn, sun, drifting clouds, barn and trees.
    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, zone.skyTop);
    sky.addColorStop(1, zone.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, 320);
    circle(ctx, 800, 78, 40, '#fff2b8');
    circle(ctx, 800, 78, 30, '#ffe98a');
    const cloudX = (t * 6) % 1100;
    drawCloud(ctx, 200 - cloudX, 70, 1, 0.9);
    drawCloud(ctx, 700 - cloudX, 110, 0.8, 0.8);
    drawCloud(ctx, 1050 - cloudX, 60, 1.1, 0.85);
    drawBarn(ctx, 120, 300, 0.9);
    drawTree(ctx, 330, 300, 1, zoneIndex === 1 ? '#c98a2a' : '#5d7f2c');
    drawTree(ctx, 900, 296, 0.8, zoneIndex === 1 ? '#b87a1e' : '#6e8f34');
    if (zoneIndex === 1) {
      // Corn stalks crowd the back of the cornfield.
      ctx.strokeStyle = '#8a6a1d';
      ctx.lineWidth = 4;
      for (let x = 380; x < 940; x += 26) {
        const sway = Math.sin(t * 1.5 + x) * 4;
        ctx.beginPath();
        ctx.moveTo(x, 300);
        ctx.quadraticCurveTo(x + sway, 260, x + sway * 2, 228);
        ctx.stroke();
        ellipse(ctx, x + sway * 2, 226, 7, 12, '#e8c85a');
      }
    }
  }
  // Ground: grass bands with three dirt paths, near path widest.
  ctx.fillStyle = zone.grass;
  ctx.fillRect(0, 300, VIEW.width, 240);
  for (const lane of LANES) {
    const y = lane.groundY;
    ctx.fillStyle = zone.path;
    ctx.fillRect(0, y - 14 * lane.scale, VIEW.width, 22 * lane.scale);
    ctx.fillStyle = zone.pathDark;
    ctx.fillRect(0, y + 6 * lane.scale, VIEW.width, 3 * lane.scale);
  }
}

function drawEntity(ctx, world, entity) {
  const groundY = LANES[entity.lane].groundY;
  const scale = LANES[entity.lane].scale;
  const x = entity.x;
  switch (entity.kind) {
    case KIND.FENCE: {
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(x, groundY - 34 * scale, 6 * scale, 34 * scale);
      ctx.fillRect(x + 40 * scale, groundY - 34 * scale, 6 * scale, 34 * scale);
      ctx.fillStyle = '#a87c48';
      ctx.fillRect(x - 4, groundY - 32 * scale, 54 * scale, 7 * scale);
      ctx.fillRect(x - 4, groundY - 18 * scale, 54 * scale, 7 * scale);
      break;
    }
    case KIND.HAYBALE: {
      circle(ctx, x + 28 * scale, groundY - 20 * scale, 24 * scale, '#d8a83a');
      circle(ctx, x + 28 * scale, groundY - 20 * scale, 17 * scale, '#e8c85a');
      ctx.strokeStyle = '#b88a22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 28 * scale, groundY - 20 * scale, 21 * scale, 0.3, 2.4);
      ctx.stroke();
      break;
    }
    case KIND.BEAM: {
      // A low branch / barn beam at head height: slide under it.
      ctx.fillStyle = '#6e4a22';
      ctx.fillRect(x - 6, groundY - 80 * scale, 66 * scale, 10 * scale);
      ctx.fillStyle = '#7da23c';
      for (let i = 0; i < 5; i += 1) {
        ellipse(ctx, x + 4 + i * 12 * scale, groundY - 84 * scale, 9 * scale, 5 * scale, '#7da23c');
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(x + 2, groundY - 44 * scale, 5 * scale, 44 * scale);
      break;
    }
    case KIND.BLOCKER: {
      if (entity.hot) {
        // The oven: black iron, glowing door, chimney smoke.
        ctx.fillStyle = '#2a2320';
        roundRect(ctx, x, groundY - 95 * scale, 62 * scale, 95 * scale, 6);
        ctx.fill();
        ctx.fillStyle = '#ff7a2a';
        roundRect(ctx, x + 10 * scale, groundY - 62 * scale, 42 * scale, 44 * scale, 4);
        ctx.fill();
        ctx.fillStyle = '#ffd94a';
        roundRect(ctx, x + 16 * scale, groundY - 54 * scale, 30 * scale, 28 * scale, 3);
        ctx.fill();
        ctx.fillStyle = '#4a4a55';
        for (let i = 0; i < 3; i += 1) circle(ctx, x + 20 * scale + i * 12 * scale, groundY - 70 * scale, 3 * scale, '#c8c8d0');
        const smokeY = groundY - 108 * scale - Math.sin(world.state.time * 2 + x) * 4;
        circle(ctx, x + 48 * scale, smokeY, 7, 'rgba(200, 200, 200, 0.55)');
        circle(ctx, x + 54 * scale, smokeY - 12, 9, 'rgba(200, 200, 200, 0.4)');
      } else {
        // Woodpile: stacked logs, too tall to jump.
        ctx.fillStyle = '#7a5230';
        for (let row = 0; row < 3; row += 1) {
          for (let i = 0; i < 3 - row; i += 1) {
            circle(ctx, x + 14 * scale + i * 20 * scale + row * 10 * scale, groundY - 12 * scale - row * 22 * scale, 10 * scale, '#8a6238');
            circle(ctx, x + 14 * scale + i * 20 * scale + row * 10 * scale, groundY - 12 * scale - row * 22 * scale, 5 * scale, '#c89b62');
          }
        }
      }
      break;
    }
    case KIND.PUDDLE: {
      ellipse(ctx, x + 39 * scale, groundY - 4 * scale, 40 * scale, 7 * scale, '#b87a3a');
      ellipse(ctx, x + 39 * scale, groundY - 5 * scale, 34 * scale, 5 * scale, '#d8a85a');
      text(ctx, 'gravy', x + 39 * scale, groundY - 16 * scale, 11, '#7a4a1a', 'center', '700');
      break;
    }
    case KIND.KNIFE: {
      if (entity.state === 'warning') {
        // A flashing "!" and a shadow mark where the knife will land.
        const blink = Math.sin(world.state.time * 18) > 0;
        ellipse(ctx, x + 13, groundY - 2, 22, 5, 'rgba(40, 20, 8, 0.35)');
        if (blink) text(ctx, '!', x + 13, groundY - 96, 44, '#ff3a1e', 'center', '900');
        text(ctx, 'KNIFE!', x + 13, groundY - 128, 15, '#ff3a1e', 'center', '900');
      } else {
        // Falling or stuck: a carving knife, blade first.
        ctx.save();
        ctx.translate(x + 13, entity.y + 32);
        ctx.rotate(0.12);
        ctx.fillStyle = '#5a3a22';
        ctx.fillRect(-4, -30, 8, 24);
        ctx.fillStyle = '#d8dce2';
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(6, -6);
        ctx.lineTo(0, 34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (entity.state === 'stuck') {
          ellipse(ctx, x + 13, groundY - 2, 16, 4, 'rgba(40, 20, 8, 0.3)');
        }
      }
      break;
    }
    case KIND.CORN: {
      const bob = Math.sin((world.state.time * 3 + entity.x * 0.02) % (Math.PI * 2)) * 4;
      const cy = groundY - 52 * scale + bob;
      ctx.fillStyle = '#2e7a2e';
      ctx.beginPath();
      ctx.ellipse(x + 15, cy + 12, 7, 14, -0.4, 0, TAU);
      ctx.fill();
      ellipse(ctx, x + 15, cy, 9 * scale, 15 * scale, '#ffd94a');
      ctx.strokeStyle = '#e8a020';
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 15 + i * 5, cy - 12);
        ctx.lineTo(x + 15 + i * 5, cy + 12);
        ctx.stroke();
      }
      break;
    }
    case KIND.FEATHER: {
      const bob = Math.sin((world.state.time * 4 + entity.x * 0.02) % (Math.PI * 2)) * 5;
      const fy = groundY - 56 * scale + bob;
      ctx.save();
      ctx.translate(x + 15, fy);
      ctx.rotate(-0.5 + Math.sin(world.state.time * 2) * 0.15);
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 18, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff2b8';
      ctx.beginPath();
      ctx.ellipse(0, -6, 4, 10, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      break;
    }
    case KIND.PIE: {
      const bob = Math.sin((world.state.time * 3 + entity.x * 0.02) % (Math.PI * 2)) * 4;
      const py = groundY - 46 * scale + bob;
      ctx.fillStyle = '#e8b88a';
      ctx.beginPath();
      ctx.moveTo(x, py + 10);
      ctx.lineTo(x + 32, py + 10);
      ctx.lineTo(x + 26, py - 8);
      ctx.lineTo(x + 6, py - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c96a1e';
      ctx.beginPath();
      ctx.ellipse(x + 16, py - 8, 13, 5, 0, 0, TAU);
      ctx.fill();
      break;
    }
    case KIND.HAYSTACK: {
      // A golden haystack: slide through it and the farmer loses you.
      ctx.fillStyle = '#c99a2e';
      ctx.beginPath();
      ctx.moveTo(x - 4, groundY);
      ctx.quadraticCurveTo(x + 10, groundY - 78 * scale, x + 37 * scale, groundY - 74 * scale);
      ctx.quadraticCurveTo(x + 66 * scale, groundY - 70 * scale, x + 78 * scale, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a37c22';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 12 + i * 16 * scale, groundY - 20 * scale - i * 8);
        ctx.lineTo(x + 18 + i * 16 * scale, groundY - 44 * scale - i * 8);
        ctx.stroke();
      }
      if (!entity.hidden) text(ctx, 'HIDE! slide ↓', x + 37 * scale, groundY - 88 * scale, 12, '#fff2b8', 'center', '800');
      break;
    }
    default:
      break;
  }
}

function drawHud(ctx, world) {
  const s = world.state;
  // Top bar: score left, progress centre, hearts right.
  ctx.fillStyle = 'rgba(30, 16, 6, 0.55)';
  roundRect(ctx, 12, 10, 250, 64, 10);
  ctx.fill();
  text(ctx, 'SCORE', 26, 26, 12, '#ffd94a', 'left', '800');
  text(ctx, String(Math.floor(s.score)), 26, 50, 26, '#fff', 'left', '900');
  if (s.combo >= 2) text(ctx, `COMBO x${s.combo}`, 150, 50, 18, '#ff9a3c', 'left', '900');
  // Distance progress: farmyard → cornfield → kitchen → freedom.
  const progress = Math.min(1, s.distance / GOAL_METRES);
  ctx.fillStyle = 'rgba(30, 16, 6, 0.55)';
  roundRect(ctx, 278, 10, 404, 64, 10);
  ctx.fill();
  text(ctx, `${Math.floor(s.distance)}m / ${GOAL_METRES}m — ${ZONES[s.zoneIndex].name}`, 480, 26, 13, '#ffe9a8', 'center', '800');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  roundRect(ctx, 292, 42, 376, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#7da23c';
  roundRect(ctx, 292, 42, 376 * progress, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (const mark of [500 / GOAL_METRES, 1000 / GOAL_METRES]) {
    ctx.fillRect(292 + 376 * mark - 1, 42, 2, 14);
  }
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.moveTo(292 + 376 * progress, 36);
  ctx.lineTo(292 + 376 * progress - 7, 52);
  ctx.lineTo(292 + 376 * progress + 7, 52);
  ctx.closePath();
  ctx.fill();
  // Hearts and dash, right.
  ctx.fillStyle = 'rgba(30, 16, 6, 0.55)';
  roundRect(ctx, 698, 10, 250, 64, 10);
  ctx.fill();
  let hearts = '';
  for (let i = 0; i < 3; i += 1) hearts += i < s.hearts ? '♥' : '♡';
  text(ctx, hearts, 716, 30, 24, '#ff5a6a', 'left', '900');
  text(ctx, 'DASH', 716, 56, 11, '#9ed4ff', 'left', '800');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  roundRect(ctx, 762, 50, 120, 10, 5);
  ctx.fill();
  ctx.fillStyle = s.dashMeter >= 25 ? '#4aa8ff' : '#ff5a3c';
  roundRect(ctx, 762, 50, 120 * (s.dashMeter / 100), 10, 5);
  ctx.fill();
  text(ctx, 'Shift', 892, 55, 11, '#fff', 'left', '700');
  // Farmer gap meter, left edge: how close is he?
  ctx.fillStyle = 'rgba(30, 16, 6, 0.55)';
  roundRect(ctx, 12, 86, 150, 46, 10);
  ctx.fill();
  text(ctx, 'FARMER', 22, 100, 11, '#ff9a7a', 'left', '800');
  const gapColor = s.farmerGap < FARMER.lungeBelow ? '#ff3a1e' : s.farmerGap < 50 ? '#ffb35c' : '#9ed46a';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  roundRect(ctx, 22, 110, 130, 10, 5);
  ctx.fill();
  ctx.fillStyle = gapColor;
  roundRect(ctx, 22, 110, 130 * (s.farmerGap / 100), 10, 5);
  ctx.fill();
  // Zone banner.
  if (s.banner && s.bannerTimer > 0) {
    const alpha = Math.min(1, s.bannerTimer);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(30, 16, 6, 0.65)';
    roundRect(ctx, 230, 92, 500, 44, 12);
    ctx.fill();
    text(ctx, s.banner, 480, 115, 22, '#ffd94a', 'center', '900');
    ctx.restore();
  }
  // Lunge warning.
  if (s.farmerState === 'chasing' && s.farmerGap < FARMER.lungeBelow) {
    const blink = Math.sin(s.time * 10) > 0;
    if (blink) text(ctx, "HE'S RIGHT BEHIND YOU!", 480, 168, 26, '#ff3a1e', 'center', '900');
  }
  if (s.farmerState === 'searching') {
    text(ctx, 'He lost you in the hay…', 480, 168, 20, '#9ed46a', 'center', '900');
  }
  // Hints, small, bottom right.
  text(ctx, 'Space jump · ↓ slide · ↑↓ lanes · Shift dash · P pause · M mute', 948, 528, 12, 'rgba(255,255,255,0.75)', 'right', '600');
}

function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(28, 16, 6, 0.88)';
  roundRect(ctx, x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = '#e8a83a';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTitle(ctx, world) {
  const s = world.state;
  ctx.fillStyle = 'rgba(20, 10, 4, 0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 180, 40, 600, 472);
  text(ctx, 'GOBBLE ESCAPE', 480, 88, 52, '#ffd94a', 'center', '900');
  text(ctx, 'The Great Turkey Getaway', 480, 126, 22, '#fff', 'center', '800');
  // The star of the show, big on the panel, clear of every line of text.
  drawTurkey(ctx, 480, 292, 1.2, { running: false, runCycle: 0, yOffset: 0, sliding: false, time: s.time, blink: false });
  text(ctx, 'Thanksgiving is coming. The farmer wants dinner.', 480, 322, 17, '#ffb35c', 'center', '700');
  text(ctx, 'You are dinner. RUN.', 480, 346, 17, '#ffb35c', 'center', '700');
  text(ctx, 'SPACE jump · ↓ slide through hay · ↑ ↓ switch lane', 480, 382, 16, '#fff', 'center', '700');
  text(ctx, 'SHIFT dash through fences · grab corn · dodge knives & the oven', 480, 406, 16, '#fff', 'center', '700');
  text(ctx, 'Escape 1500m: farmyard → cornfield → kitchen → freedom!', 480, 432, 16, '#ffe9a8', 'center', '700');
  const pulse = 0.75 + Math.sin(s.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '▶  PRESS ENTER OR CLICK TO START', 480, 470, 22, '#9ed46a', 'center', '900');
  ctx.restore();
  if (s.best > 0) text(ctx, `Best score: ${Math.floor(s.best)}`, 480, 498, 15, '#fff', 'center', '700');
}

function drawOver(ctx, world) {
  const s = world.state;
  const escaped = s.overKind === 'escaped';
  ctx.fillStyle = escaped ? 'rgba(20, 40, 10, 0.45)' : 'rgba(40, 8, 4, 0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(ctx, 220, 62, 520, 416);
  if (escaped) {
    drawTurkey(ctx, 480, 228, 1.3, { running: false, runCycle: 0, yOffset: 0, sliding: false, time: s.time, blink: false });
    text(ctx, 'ESCAPED!', 480, 100, 54, '#9ed46a', 'center', '900');
    text(ctx, 'Out the kitchen window and into the sunset.', 480, 250, 18, '#fff', 'center', '700');
    text(ctx, 'No turkey dinner this Thanksgiving!', 480, 276, 18, '#ffe9a8', 'center', '700');
  } else {
    drawFarmer(ctx, 420, 250, 1.3, { running: false, runCycle: 0, lunging: false, searching: false });
    drawTurkey(ctx, 540, 250, 0.9, { running: false, runCycle: 0, yOffset: 0, sliding: false, time: s.time, blink: false });
    text(ctx, 'CAUGHT!', 480, 100, 54, '#ff5a3c', 'center', '900');
    text(ctx, 'The farmer got you… Thanksgiving dinner awaits.', 480, 296, 18, '#fff', 'center', '700');
    text(ctx, 'Next time, hide in the hay. And run faster.', 480, 322, 16, '#ffb35c', 'center', '700');
  }
  text(ctx, `SCORE  ${Math.floor(s.score)}`, 480, 352, 24, '#ffd94a', 'center', '900');
  text(ctx, `Distance ${Math.floor(s.distance)}m · Corn ${s.corn} · Hides ${s.hides} · Best ${Math.floor(s.best)}`, 480, 386, 16, '#fff', 'center', '700');
  const pulse = 0.75 + Math.sin(s.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '»  PRESS R OR ENTER TO RUN AGAIN', 480, 434, 20, '#9ed46a', 'center', '900');
  ctx.restore();
}

export function drawGame(ctx, world) {
  const s = world.state;
  ctx.save();
  if (s.shake > 0) {
    const mag = s.shake * 14;
    ctx.translate(Math.sin(s.time * 61) * mag, Math.cos(s.time * 53) * mag);
  }
  drawBackdrop(ctx, world, s.zoneIndex);
  // Entities, far lane first so near lanes overlap them.
  const sorted = world.state.entities.slice().sort((a, b) => a.lane - b.lane);
  for (const entity of sorted) drawEntity(ctx, world, entity);
  // The farmer, chasing from the left edge.
  const farmerX = TURKEY_X - 78 - s.farmerGap * 1.15;
  const farmerLane = Math.round(s.turkey.laneFloat);
  drawFarmer(ctx, farmerX, LANES[farmerLane].groundY, LANES[farmerLane].scale, {
    running: s.screen === 'playing' && s.farmerState !== 'searching',
    runCycle: s.turkey.runCycle,
    lunging: s.farmerState === 'chasing' && s.farmerGap < FARMER.lungeBelow,
    searching: s.farmerState === 'searching',
  });
  // The turkey.
  const turkey = s.turkey;
  const lane = Math.round(turkey.laneFloat);
  const laneY = LANES[0].groundY + (LANES[2].groundY - LANES[0].groundY) * (turkey.laneFloat / 2);
  const scale = LANES[lane].scale;
  // Soft ground shadows, so the turkey and the farmer sit on the path
  // instead of floating over it, whatever the zone's palette.
  ellipse(ctx, farmerX, LANES[farmerLane].groundY + 2, 34 * LANES[farmerLane].scale, 6, 'rgba(30, 16, 6, 0.28)');
  ellipse(ctx, TURKEY_X, laneY + 2, 36 * scale, 6, 'rgba(30, 16, 6, 0.28)');
  const blink = turkey.invulnerable > 0 && Math.sin(s.time * 24) > 0;
  drawTurkey(ctx, TURKEY_X, laneY, scale, {
    running: s.screen === 'playing' && turkey.yOffset === 0 && turkey.sliding <= 0,
    runCycle: turkey.runCycle,
    yOffset: turkey.yOffset,
    sliding: turkey.sliding > 0,
    time: s.time,
    blink,
  });
  // Dash speed lines.
  if (s.dashing) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      const y = 120 + i * 70 + Math.sin(s.time * 20 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(700, y);
      ctx.lineTo(760 + (s.time * 300 % 60), y);
      ctx.stroke();
    }
  }
  // Particles and popups.
  for (const p of s.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, p.x, p.y, p.size, p.color);
    ctx.restore();
  }
  for (const p of s.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    text(ctx, p.text, p.x, p.y, 18, p.color, 'center', '900');
    ctx.restore();
  }
  // Red vignette while the farmer lunges; white flash on a hit.
  if (s.farmerState === 'chasing' && s.farmerGap < FARMER.lungeBelow && s.screen === 'playing') {
    const pulse = 0.12 + Math.sin(s.time * 8) * 0.06;
    const vignette = ctx.createRadialGradient(480, 270, 180, 480, 270, 520);
    vignette.addColorStop(0, 'rgba(255, 40, 20, 0)');
    vignette.addColorStop(1, `rgba(255, 40, 20, ${pulse})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (s.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${s.flash * 0.5})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.restore();
  if (s.screen === 'playing' || s.screen === 'paused') drawHud(ctx, world);
  if (s.screen === 'title') drawTitle(ctx, world);
  if (s.screen === 'over') drawOver(ctx, world);
  if (s.screen === 'paused') {
    ctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawPanel(ctx, 330, 200, 300, 120);
    text(ctx, 'PAUSED', 480, 238, 36, '#ffd94a', 'center', '900');
    text(ctx, 'Press P to keep running', 480, 282, 16, '#fff', 'center', '700');
  }
}
