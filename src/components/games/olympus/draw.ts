import { statueVeins } from "../../statueVeins";
import { finaleFor } from "./finales/index";
import { EXHAUST_PATHS, PLANE_NOSE, PLANE_OUTLINE, PLANE_OUTLINE_WIDTH, PLANE_PATHS } from "./ship-art";
import { EYE, eyePoint, orbitRadius, powerWarning, sweepAngle, throwPoint, tileOrigin, TUNING, type Rock, type Ship, type World } from "./olympus";
import type { StatueArt } from "./statue-art";

export type { StatueArt } from "./statue-art";

function canvasPaths(layers: readonly { d: string; fill: string }[]) {
  return layers.map(({ d, fill }) => ({ path: new Path2D(d), fill }));
}

// Construct paths on the first canvas frame so importing this module also works on the server.
let plane: ReturnType<typeof canvasPaths> | undefined;
let exhaust: ReturnType<typeof canvasPaths> | undefined;

function drawShip(ctx: CanvasRenderingContext2D, ship: Ship, time: number, scale: number) {
  if (!ship.alive) return;
  ctx.save();
  // Flicker while it can't be hit (never fully invisible).
  if (ship.safe > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  const artScale = TUNING.ship.nose * scale / PLANE_NOSE;
  ctx.scale(artScale, artScale);

  if (ship.thrusting) {
    exhaust ??= canvasPaths(EXHAUST_PATHS);
    ctx.save();
    ctx.scale(1, 1 + 0.07 * Math.sin(time * 38));
    for (const layer of exhaust) {
      ctx.fillStyle = layer.fill;
      ctx.fill(layer.path);
    }
    ctx.restore();
  }

  plane ??= canvasPaths(PLANE_PATHS);
  for (const layer of plane) {
    ctx.fillStyle = layer.fill;
    ctx.fill(layer.path);
  }
  ctx.lineWidth = PLANE_OUTLINE_WIDTH;
  ctx.lineJoin = "round";
  ctx.strokeStyle = PLANE_OUTLINE;
  ctx.stroke(plane[0].path);
  ctx.restore();
}

/** Draw the approach without advancing the live ship or its spawn shield. */
export function drawLaunch(ctx: CanvasRenderingContext2D, world: World, progress: number, reducedMotion: boolean) {
  ctx.clearRect(0, 0, world.w, world.h);
  const { ship } = world;
  // Settle at center for the final beat so players can find the ship before steering.
  const remaining = reducedMotion ? 0 : Math.max(0, 1 - progress * 1.5) ** 2;
  const bank = -Math.min(280, world.w * 0.4);
  const rise = Math.min(240, world.h * 0.45);
  drawShip(ctx, {
    ...ship,
    x: ship.x + bank * remaining ** 2,
    y: ship.y + rise * remaining,
    angle: Math.atan2(-2 * bank * remaining, rise),
    thrusting: remaining > 0.015,
    safe: 0,
  }, progress * 3, world.phoneMode ? TUNING.phone.shipScale : 1);
}

/** The rock's outline, scaled by `k`, with corners snapped to whole pixels. */
function rockPath(ctx: CanvasRenderingContext2D, rock: Rock, k: number) {
  const n = rock.shape.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.r * rock.shape[i] * k;
    const x = Math.round(Math.cos(a) * r);
    const y = Math.round(Math.sin(a) * r);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** A marble chip in the Windows 98 look: flat colours, hard edges, no smooth shading. */
function drawRock(ctx: CanvasRenderingContext2D, rock: Rock) {
  ctx.save();
  ctx.translate(Math.round(rock.x), Math.round(rock.y));
  // Turn in 16 steps, like an old sprite.
  ctx.rotate(Math.round(rock.angle / (Math.PI / 8)) * (Math.PI / 8));
  rockPath(ctx, rock, 1);
  // Marble the statue threw at you is hot; drifting chips are cold grey.
  ctx.fillStyle = rock.thrown ? "#ff8c1a" : "#b8b8b8";
  ctx.fill();
  ctx.lineWidth = rock.thrown ? 3 : 2;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = rock.thrown ? "#c00000" : rock.power ? "#9cfff3" : "#404040";
  ctx.stroke();
  // A lighter face toward the top-left.
  ctx.translate(-Math.round(rock.r * 0.14), -Math.round(rock.r * 0.14));
  rockPath(ctx, rock, 0.62);
  ctx.fillStyle = rock.thrown ? "#ffe9a8" : "#f2f2f2";
  ctx.fill();
  // A marble vein, as two straight strokes.
  const u = rock.r / 8;
  ctx.fillStyle = "#808080";
  ctx.fillRect(Math.round(-3 * u), Math.round(u), Math.round(3 * u), 2);
  ctx.fillRect(0, Math.round(u) + 2, Math.round(3 * u), 2);
  ctx.restore();
}

/** Wreckage and bullet holes: the damage stays on screen. */
function drawDamage(ctx: CanvasRenderingContext2D, world: World) {
  for (const d of world.debris) {
    ctx.fillStyle = d.color;
    ctx.fillRect(d.x, d.y, d.size, d.size);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#000000";
  for (const s of world.scars) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    ctx.fillStyle = "#808080";
    ctx.fillRect(s.x - 3, s.y - 3, 6, 1);
    // Four cracks; their directions come from the hole's position, so they don't flicker.
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + ((s.x * 7 + s.y * 13 + i * 5) % 10) / 8;
      const len = 7 + ((s.x + s.y * 3 + i * 11) % 9);
      ctx.moveTo(s.x + 0.5, s.y + 0.5);
      ctx.lineTo(Math.round(s.x + Math.cos(a) * len) + 0.5, Math.round(s.y + Math.sin(a) * len) + 0.5);
    }
    ctx.stroke();
  }
}

let fractures: Path2D | undefined;

function drawStatue(ctx: CanvasRenderingContext2D, world: World, art: StatueArt) {
  const { statue } = world;
  const { home, dx, dy } = statue;
  if (statue.hp > 0) {
    ctx.save();
    ctx.translate(home.x + dx, home.y + dy);
    ctx.scale(home.w / statue.cols, home.h / statue.rows);
    if (statue.broken > 0) {
      // Clip the body to all surviving cells at once. Overlapping translucent tiles leave seams.
      ctx.beginPath();
      for (const tile of statue.tiles) {
        if (tile.attached) ctx.rect(tile.col, tile.row, 1, 1);
      }
      ctx.clip();
    }
    if (art.faded) ctx.drawImage(art.faded, 0, 0, statue.cols, statue.rows);
    else ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 0, 0, statue.cols, statue.rows);
    // The same gold seams turn red as the guardian rises. Draw inside the
    // tile clip so pieces take their light with them when they break away.
    if (statue.wake > 0) {
      fractures ??= new Path2D(statueVeins.map(({ d }) => d).join(" "));
      ctx.scale(statue.cols / 736, statue.rows / 800);
      ctx.globalAlpha = Math.min(1, statue.wake * 3) * (1 - 0.3 * statue.hp / statue.maxHp);
      ctx.lineJoin = "round";
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(255, 0, 0, 0.24)";
      ctx.stroke(fractures);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#e52213";
      ctx.stroke(fractures);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#ffda93";
      ctx.stroke(fractures);
    }
    ctx.restore();
  }

  const tw = art.sw / statue.cols;
  const th = art.sh / statue.rows;
  for (const tile of statue.tiles) {
    if (tile.attached) continue;
    const o = tileOrigin(statue, tile);
    const sx = art.sx + tile.col * tw;
    const sy = art.sy + tile.row * th;
    ctx.save();
    ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
    ctx.rotate(tile.angle);
    ctx.drawImage(art.image, sx, sy, tw, th, -o.w / 2, -o.h / 2, o.w, o.h);
    ctx.restore();
  }

  // The eye glows red once it wakes, as long as the eye is still there.
  // It lights up during the freeze and flares while the statue rises.
  const waking = world.phase === "awakening";
  const lit = waking ? Math.min(1, world.phaseTime / 0.5) : statue.wake;
  if (lit > 0) {
    const col = Math.floor(EYE.x * statue.cols);
    const row = Math.floor(EYE.y * statue.rows);
    const eyeLeft = statue.tiles.some((t) => t.attached && t.col === col && t.row === row);
    if (eyeLeft) {
      const x = statue.home.x + statue.dx + EYE.x * statue.home.w;
      const y = statue.home.y + statue.dy + EYE.y * statue.home.h;
      const pulse = 0.75 + Math.sin(world.time * 6) * 0.25;
      // Bigger while it wakes, and again while the laser charges.
      const charging = statue.laser && statue.laser.state !== "rest" ? 2.4 : 1;
      const flare = waking ? 1 + 2.2 * (1 - statue.wake) : charging;
      // Scale the glow with the face so the waking flare leaves its features visible on phones.
      const baseRadius = Math.min(18, statue.home.w * 0.023);
      const r = baseRadius * lit * pulse * flare;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, "rgba(255, 240, 240, 1)");
      glow.addColorStop(0.25, "rgba(255, 40, 40, 0.95)");
      glow.addColorStop(1, "rgba(255, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
}

/** The statue's attacks: the warning before a throw, and the laser eye. */
function drawAttacks(ctx: CanvasRenderingContext2D, world: World) {
  if (world.level > 1) {
    drawPower(ctx, world);
    const run = world.finale;
    if (!run) return;
    finaleFor(world.level)?.draw(ctx, world, run.data, run);
    if (run.state === "stun") {
      // Stars circling the head: the statue is open.
      const eye = eyePoint(world.statue);
      ctx.fillStyle = "#ffd800"; ctx.font = "16px monospace"; ctx.textAlign = "center";
      for (let i = 0; i < 3; i++) {
        const a = world.time * 5 + i * Math.PI * 2 / 3;
        ctx.fillText("*", eye.x + Math.cos(a) * 26, eye.y - 18 + Math.sin(a) * 7);
      }
      ctx.textAlign = "start";
    }
    return;
  }
  const { statue } = world;

  // Warning before a throw: a square that closes in on the throwing hand.
  if (statue.windup > 0) {
    const p = throwPoint(statue);
    const size = Math.round(10 + (statue.windup / TUNING.boss.windup) * 34);
    ctx.lineWidth = 3;
    ctx.strokeStyle = Math.floor(world.time * 16) % 2 ? "#ffd800" : "#ff8c1a";
    ctx.strokeRect(Math.round(p.x) - size, Math.round(p.y) - size, size * 2, size * 2);
  }

  const laser = statue.laser;
  if (!laser || laser.state === "rest") return;
  const eye = eyePoint(statue);
  const reach = world.w + world.h;
  const endX = eye.x + Math.cos(laser.angle) * reach;
  const endY = eye.y + Math.sin(laser.angle) * reach;
  const line = (width: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(eye.x, eye.y);
    ctx.lineTo(endX, endY);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  if (laser.state === "charge") {
    // A thin aiming line that follows you.
    ctx.setLineDash([6, 6]);
    line(2, "rgba(255, 60, 60, 0.7)");
    ctx.setLineDash([]);
  } else if (laser.state === "lock") {
    // Locked: it stops following. Move now.
    line(4, Math.floor(world.time * 20) % 2 ? "#ffffff" : "#ff2020");
  } else {
    const wide = TUNING.boss.laser.halfWidth * 2;
    line(wide + 10, "rgba(255, 0, 0, 0.35)");
    line(wide, "#ff2020");
    line(wide * 0.4, "#ffffff");
  }
}

function drawPower(ctx: CanvasRenderingContext2D, world: World) {
  const a = world.attack;
  if (a.state === "rest") return;
  const warning = a.state === "warn";
  const reach = world.w + world.h;
  ctx.save();
  ctx.strokeStyle = "#ffdb54"; ctx.lineWidth = 2;
  const ray = (angle: number) => {
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + Math.cos(angle) * reach, a.y + Math.sin(angle) * reach); ctx.stroke();
  };
  const arc = (radius: number, start: number, end: number) => {
    ctx.beginPath(); ctx.arc(a.x, a.y, radius, start, end); ctx.stroke();
  };
  if (world.level === 4) {
    // Earlier waves' lanes stay lit while their rain still falls.
    const falling = world.rocks.map((r) => Math.max(0, Math.min(4, Math.floor(r.x / world.w * 5))));
    for (const lane of new Set([...a.lanes, ...falling])) {
      const warned = warning && a.lanes.includes(lane);
      const left = lane * world.w / 5;
      ctx.fillStyle = warned ? "rgba(255,216,0,.13)" : "rgba(255,216,0,.04)";
      ctx.fillRect(left, 0, world.w / 5, world.h);
      ctx.setLineDash(warned ? [6, 6] : []);
      ctx.strokeRect(left + 4, 4, world.w / 5 - 8, world.h - 8);
      ctx.fillStyle = "#ffdb54"; ctx.font = "14px monospace";
      ctx.textAlign = "center"; ctx.fillText(warned ? "↓ RAIN" : "↓", left + world.w / 10, 24);
    }
  } else if (world.level === 6) {
    const direction = a.direction * (a.wave === 0 ? 1 : -1);
    const start = a.angle - direction * TUNING.powers.sweepArc / 2;
    const end = a.angle + direction * TUNING.powers.sweepArc / 2;
    ctx.setLineDash([6, 6]); ray(start); ray(end);
    ctx.beginPath(); ctx.arc(a.x, a.y, 65, start, end, direction < 0); ctx.stroke();
    // Arrow follows the actual travel direction, including the return sweep.
    const x = a.x + Math.cos(end) * 65, y = a.y + Math.sin(end) * 65;
    ctx.setLineDash([]); ctx.fillStyle = "#ffdb54";
    ctx.beginPath(); ctx.moveTo(x, y);
    const tangent = end + direction * Math.PI / 2;
    const baseX = x - Math.cos(tangent) * 12, baseY = y - Math.sin(tangent) * 12;
    ctx.lineTo(baseX - Math.sin(tangent) * 5, baseY + Math.cos(tangent) * 5);
    ctx.lineTo(baseX + Math.sin(tangent) * 5, baseY - Math.cos(tangent) * 5); ctx.fill();
    ctx.fillStyle = "#ffdb54"; ctx.font = "12px monospace"; ctx.textAlign = "center";
    if (warning) ctx.fillText(a.wave === 1 ? "RETURN SWEEP" : (direction > 0 ? "SWEEP ↻" : "SWEEP ↺"), a.x, a.y - 20);
    if (!warning) {
      const angle = sweepAngle(world);
      ctx.lineWidth = 18; ctx.strokeStyle = "#ff5030"; ray(angle);
      ctx.lineWidth = 6; ctx.strokeStyle = "#fff8de"; ray(angle);
    }
  } else if (world.level === 3) {
    // One cue per ring still flying (keyed by its gap angle), plus the ring being warned.
    const rings = new Map<number, number>();
    for (const r of world.rocks) {
      if (r.launchAngle === undefined) continue;
      rings.set(r.launchAngle, Math.min(rings.get(r.launchAngle) ?? Infinity, Math.hypot(r.x - a.x, r.y - a.y)));
    }
    if (warning) rings.set(a.angle, 28);
    for (const [angle, radius] of rings) {
      ctx.strokeStyle = "#ffdb54"; ctx.lineWidth = 2;
      ctx.setLineDash([5, 8]); arc(radius, angle + Math.PI * 0.2, angle + Math.PI * 1.8);
      ctx.setLineDash([]); ctx.strokeStyle = "#74ffbf"; ctx.lineWidth = 4;
      arc(radius, angle - Math.PI * 0.2, angle + Math.PI * 0.2);
    }
  } else if (world.level === 5) {
    ctx.setLineDash([5, 10]);
    if (a.wave === 0) arc(orbitRadius(world), 0, Math.PI * 2);
    else if (warning) {
      for (const rock of world.rocks) {
        const angle = rock.launchAngle ?? 0;
        ctx.beginPath(); ctx.moveTo(rock.x, rock.y);
        ctx.lineTo(rock.x + Math.cos(angle) * reach, rock.y + Math.sin(angle) * reach); ctx.stroke();
        ctx.strokeRect(rock.x - rock.r - 4, rock.y - rock.r - 4, rock.r * 2 + 8, rock.r * 2 + 8);
      }
    }
  } else if (warning) {
    // Each shoulder warns the locked direction of its next wave.
    arc(18 + (1 - a.t / powerWarning(world)) * 20, world.time, world.time + Math.PI * 1.6);
    ctx.setLineDash([3, 12]); ray(a.angle - 0.55); ray(a.angle + 0.55);
  }
  ctx.restore();
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  art: StatueArt | null,
  shake: { x: number; y: number }
) {
  ctx.clearRect(0, 0, world.w, world.h);
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // The canvas statue only replaces the wallpaper once it is awake.
  if (art && world.phase !== "play") drawStatue(ctx, world, art);

  drawDamage(ctx, world);

  for (const rock of world.rocks) drawRock(ctx, rock);
  if (world.phase === "boss") drawAttacks(ctx, world);

  // Bullets: a bright streak along the flight path.
  ctx.lineCap = "butt";
  for (const b of world.bullets) {
    const v = Math.hypot(b.vx, b.vy) || 1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - (b.vx / v) * 14, b.y - (b.vy / v) * 14);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ff8c1a";
    ctx.stroke();
    ctx.fillStyle = "#ffffe1";
    ctx.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6);
  }

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // "The pointer becomes the ship": a ring opens around it at the start.
  if (world.time < 0.7 && world.ship.alive) {
    const grow = world.time * 90;
    ctx.globalAlpha = 1 - world.time / 0.7;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffd800";
    ctx.strokeRect(
      Math.round(world.ship.x - 8 - grow),
      Math.round(world.ship.y - 8 - grow),
      Math.round(16 + grow * 2),
      Math.round(16 + grow * 2)
    );
    ctx.globalAlpha = 1;
  }

  drawShip(ctx, world.ship, world.time, world.phoneMode ? TUNING.phone.shipScale : 1);
  ctx.restore();
}
