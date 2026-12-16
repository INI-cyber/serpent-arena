/*
 * snake-artist.js — 精细的 2D 蛇体与蛇头绘制。
 * 每一条 NPC 的体型、头形、花纹、鳍、角、眼睛与光效都来自配置 / 随机外观。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;

  function smoothClosedPath(path, points) {
    if (!points.length) return path;
    const n = points.length;
    const startX = (points[n - 1].x + points[0].x) / 2;
    const startY = (points[n - 1].y + points[0].y) / 2;
    path.moveTo(startX, startY);
    for (let i = 0; i < n; i += 1) {
      const curr = points[i];
      const next = points[(i + 1) % n];
      path.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
    }
    path.closePath();
    return path;
  }

  function smoothOpenPath(path, points) {
    if (!points.length) return path;
    path.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      path.lineTo(points[1].x, points[1].y);
      return path;
    }
    for (let i = 1; i < points.length - 1; i += 1) {
      const curr = points[i];
      const next = points[i + 1];
      path.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
    }
    const last = points[points.length - 1];
    path.lineTo(last.x, last.y);
    return path;
  }

  // -------------------------------------------------------------------------
  // 头型轮廓：局部坐标 x 朝前，y 朝侧。
  // -------------------------------------------------------------------------
  function makeHeadPath(R, style) {
    const p = new Path2D();
    switch (style) {
      case 'python':
        p.moveTo(-1.02 * R, 0);
        p.bezierCurveTo(-1.0 * R, -0.8 * R, -0.25 * R, -0.98 * R, 0.45 * R, -0.82 * R);
        p.bezierCurveTo(1.0 * R, -0.69 * R, 1.38 * R, -0.4 * R, 1.38 * R, 0);
        p.bezierCurveTo(1.38 * R, 0.4 * R, 1.0 * R, 0.69 * R, 0.45 * R, 0.82 * R);
        p.bezierCurveTo(-0.25 * R, 0.98 * R, -1.0 * R, 0.8 * R, -1.02 * R, 0);
        break;
      case 'cobra':
        p.moveTo(-0.92 * R, 0);
        p.bezierCurveTo(-0.84 * R, -0.68 * R, -0.14 * R, -0.9 * R, 0.48 * R, -0.72 * R);
        p.bezierCurveTo(1.02 * R, -0.58 * R, 1.5 * R, -0.3 * R, 1.58 * R, 0);
        p.bezierCurveTo(1.5 * R, 0.3 * R, 1.02 * R, 0.58 * R, 0.48 * R, 0.72 * R);
        p.bezierCurveTo(-0.14 * R, 0.9 * R, -0.84 * R, 0.68 * R, -0.92 * R, 0);
        break;
      case 'drake':
        p.moveTo(-0.92 * R, 0);
        p.lineTo(-0.62 * R, -0.55 * R);
        p.lineTo(0.04 * R, -0.92 * R);
        p.lineTo(0.68 * R, -0.62 * R);
        p.lineTo(1.62 * R, -0.16 * R);
        p.quadraticCurveTo(1.78 * R, 0, 1.62 * R, 0.16 * R);
        p.lineTo(0.68 * R, 0.62 * R);
        p.lineTo(0.04 * R, 0.92 * R);
        p.lineTo(-0.62 * R, 0.55 * R);
        p.closePath();
        break;
      case 'loong':
        p.moveTo(-1.08 * R, 0);
        p.bezierCurveTo(-1.04 * R, -0.58 * R, -0.62 * R, -0.9 * R, 0.02 * R, -0.86 * R);
        p.bezierCurveTo(0.7 * R, -0.8 * R, 1.34 * R, -0.58 * R, 1.86 * R, -0.34 * R);
        p.bezierCurveTo(2.1 * R, -0.23 * R, 2.22 * R, 0, 2.1 * R, 0.23 * R);
        p.bezierCurveTo(1.34 * R, 0.58 * R, 0.7 * R, 0.8 * R, 0.02 * R, 0.86 * R);
        p.bezierCurveTo(-0.62 * R, 0.9 * R, -1.04 * R, 0.58 * R, -1.08 * R, 0);
        p.closePath();
        break;
      case 'cyber':
        p.moveTo(-1.02 * R, 0);
        p.lineTo(-0.62 * R, -0.58 * R);
        p.lineTo(0.16 * R, -0.88 * R);
        p.lineTo(0.92 * R, -0.5 * R);
        p.lineTo(1.88 * R, -0.16 * R);
        p.lineTo(1.56 * R, 0.06 * R);
        p.lineTo(0.92 * R, 0.5 * R);
        p.lineTo(0.16 * R, 0.88 * R);
        p.lineTo(-0.62 * R, 0.58 * R);
        p.closePath();
        break;
      case 'saint':
        p.moveTo(-1.16 * R, 0);
        p.bezierCurveTo(-1.08 * R, -0.62 * R, -0.55 * R, -0.96 * R, 0.1 * R, -0.86 * R);
        p.bezierCurveTo(0.82 * R, -0.78 * R, 1.4 * R, -0.56 * R, 1.8 * R, -0.3 * R);
        p.bezierCurveTo(1.98 * R, -0.18 * R, 1.98 * R, 0.18 * R, 1.8 * R, 0.3 * R);
        p.bezierCurveTo(1.4 * R, 0.56 * R, 0.82 * R, 0.78 * R, 0.1 * R, 0.86 * R);
        p.bezierCurveTo(-0.55 * R, 0.96 * R, -1.08 * R, 0.62 * R, -1.16 * R, 0);
        p.closePath();
        break;
      case 'divine':
        p.moveTo(-1.12 * R, 0);
        p.bezierCurveTo(-1.06 * R, -0.68 * R, -0.48 * R, -1.02 * R, 0.16 * R, -0.9 * R);
        p.bezierCurveTo(0.92 * R, -0.8 * R, 1.58 * R, -0.56 * R, 2.02 * R, -0.27 * R);
        p.bezierCurveTo(2.22 * R, -0.15 * R, 2.24 * R, 0.15 * R, 2.02 * R, 0.27 * R);
        p.bezierCurveTo(1.58 * R, 0.56 * R, 0.92 * R, 0.8 * R, 0.16 * R, 0.9 * R);
        p.bezierCurveTo(-0.48 * R, 1.02 * R, -1.06 * R, 0.68 * R, -1.12 * R, 0);
        p.closePath();
        break;
      case 'dragon':
        p.moveTo(-1.02 * R, 0);
        p.lineTo(-0.56 * R, -0.6 * R);
        p.lineTo(0.12 * R, -0.96 * R);
        p.lineTo(0.82 * R, -0.58 * R);
        p.lineTo(1.78 * R, -0.2 * R);
        p.quadraticCurveTo(1.98 * R, 0, 1.78 * R, 0.2 * R);
        p.lineTo(0.82 * R, 0.58 * R);
        p.lineTo(0.12 * R, 0.96 * R);
        p.lineTo(-0.56 * R, 0.6 * R);
        p.closePath();
        break;
      case 'wraith':
        p.moveTo(-1.08 * R, 0);
        p.lineTo(-0.68 * R, -0.68 * R);
        p.lineTo(-0.06 * R, -0.82 * R);
        p.lineTo(0.66 * R, -0.5 * R);
        p.lineTo(1.68 * R, -0.08 * R);
        p.quadraticCurveTo(1.85 * R, 0, 1.68 * R, 0.08 * R);
        p.lineTo(0.66 * R, 0.5 * R);
        p.lineTo(-0.06 * R, 0.82 * R);
        p.lineTo(-0.68 * R, 0.68 * R);
        p.closePath();
        break;
      // ---- 玩家五条龙脉的专属头型 ----
      // 森罗木龙：细长鹿形口鼻，后脑高拱，适合承载鹿角。
      case 'forest':
        p.moveTo(-1.06 * R, 0);
        p.bezierCurveTo(-1.02 * R, -0.6 * R, -0.6 * R, -0.88 * R, 0.02 * R, -0.84 * R);
        p.bezierCurveTo(0.66 * R, -0.8 * R, 1.2 * R, -0.52 * R, 1.66 * R, -0.26 * R);
        p.quadraticCurveTo(1.9 * R, -0.12 * R, 1.98 * R, 0);
        p.quadraticCurveTo(1.9 * R, 0.12 * R, 1.66 * R, 0.26 * R);
        p.bezierCurveTo(1.2 * R, 0.52 * R, 0.66 * R, 0.8 * R, 0.02 * R, 0.84 * R);
        p.bezierCurveTo(-0.6 * R, 0.88 * R, -1.02 * R, 0.6 * R, -1.06 * R, 0);
        break;
      // 熔岩地龙：宽厚方颚、粗壮颊骨，重装咬合感。
      case 'magma':
        p.moveTo(-1.12 * R, 0);
        p.lineTo(-0.86 * R, -0.62 * R);
        p.quadraticCurveTo(-0.5 * R, -0.94 * R, 0.12 * R, -0.9 * R);
        p.lineTo(0.78 * R, -0.72 * R);
        p.lineTo(1.62 * R, -0.4 * R);
        p.quadraticCurveTo(1.84 * R, -0.2 * R, 1.8 * R, 0);
        p.quadraticCurveTo(1.84 * R, 0.2 * R, 1.62 * R, 0.4 * R);
        p.lineTo(0.78 * R, 0.72 * R);
        p.lineTo(0.12 * R, 0.9 * R);
        p.quadraticCurveTo(-0.5 * R, 0.94 * R, -0.86 * R, 0.62 * R);
        p.closePath();
        break;
      // 霜雷天龙：箭簇式流线头，鼻端锐利，后颅收窄。
      case 'storm':
        p.moveTo(-1.14 * R, 0);
        p.bezierCurveTo(-1.08 * R, -0.52 * R, -0.58 * R, -0.7 * R, 0, -0.62 * R);
        p.bezierCurveTo(0.86 * R, -0.56 * R, 1.78 * R, -0.28 * R, 2.26 * R, 0);
        p.bezierCurveTo(1.78 * R, 0.28 * R, 0.86 * R, 0.56 * R, 0, 0.62 * R);
        p.bezierCurveTo(-0.58 * R, 0.7 * R, -1.08 * R, 0.52 * R, -1.14 * R, 0);
        p.closePath();
        break;
      // 虚寂冥龙：兜帽式宽颅 + 尖锐吻端，无角无翼的重心在头部。
      case 'voidwyrm':
        p.moveTo(-1.04 * R, 0);
        p.bezierCurveTo(-0.99 * R, -0.72 * R, -0.34 * R, -0.98 * R, 0.34 * R, -0.72 * R);
        p.bezierCurveTo(0.92 * R, -0.52 * R, 1.52 * R, -0.22 * R, 1.94 * R, 0);
        p.bezierCurveTo(1.52 * R, 0.22 * R, 0.92 * R, 0.52 * R, 0.34 * R, 0.72 * R);
        p.bezierCurveTo(-0.34 * R, 0.98 * R, -0.99 * R, 0.72 * R, -1.04 * R, 0);
        p.closePath();
        break;
      // 神明吞噬者：紫蓝甲片、青晶与洋红神核的蜥形重装头。
      case 'atom':
        p.moveTo(-1.16 * R, 0);
        p.lineTo(-0.92 * R, -0.58 * R);
        p.lineTo(-0.18 * R, -0.92 * R);
        p.lineTo(0.5 * R, -0.86 * R);
        p.lineTo(0.74 * R, -0.5 * R);
        p.lineTo(1.68 * R, -0.36 * R);
        p.quadraticCurveTo(1.94 * R, -0.12 * R, 1.94 * R, 0);
        p.quadraticCurveTo(1.94 * R, 0.12 * R, 1.68 * R, 0.36 * R);
        p.lineTo(0.74 * R, 0.5 * R);
        p.lineTo(0.5 * R, 0.86 * R);
        p.lineTo(-0.18 * R, 0.92 * R);
        p.lineTo(-0.92 * R, 0.58 * R);
        p.closePath();
        break;
      case 'viper':
        p.moveTo(-0.96 * R, 0);
        p.bezierCurveTo(-0.82 * R, -0.56 * R, -0.2 * R, -0.94 * R, 0.34 * R, -0.78 * R);
        p.bezierCurveTo(0.94 * R, -0.65 * R, 1.38 * R, -0.42 * R, 1.63 * R, 0);
        p.bezierCurveTo(1.38 * R, 0.42 * R, 0.94 * R, 0.65 * R, 0.34 * R, 0.78 * R);
        p.bezierCurveTo(-0.2 * R, 0.94 * R, -0.82 * R, 0.56 * R, -0.96 * R, 0);
        break;
      case 'sovereign':
      default:
        p.moveTo(-1.08 * R, 0);
        p.bezierCurveTo(-1.02 * R, -0.52 * R, -0.56 * R, -0.76 * R, 0.02 * R, -0.78 * R);
        p.bezierCurveTo(0.76 * R, -0.72 * R, 1.36 * R, -0.4 * R, 1.74 * R, -0.17 * R);
        p.quadraticCurveTo(1.98 * R, 0, 1.74 * R, 0.17 * R);
        p.bezierCurveTo(1.36 * R, 0.4 * R, 0.76 * R, 0.72 * R, 0.02 * R, 0.78 * R);
        p.bezierCurveTo(-0.56 * R, 0.76 * R, -1.02 * R, 0.52 * R, -1.08 * R, 0);
        break;
    }
    p.closePath();
    return p;
  }

  function drawTaperedHorn(ctx, sx, sy, ex, ey, width, fill, outline) {
    const dx = ex - sx;
    const dy = ey - sy;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    ctx.beginPath();
    ctx.moveTo(sx + nx * width, sy + ny * width);
    ctx.quadraticCurveTo(sx + dx * 0.58 + nx * width * 0.7, sy + dy * 0.58 + ny * width * 0.7, ex, ey);
    ctx.quadraticCurveTo(sx + dx * 0.5 - nx * width * 0.7, sy + dy * 0.5 - ny * width * 0.7, sx - nx * width, sy - ny * width);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // =========================================================================
  // 形态系统辅助：玩家五条龙脉 + NPC 十二物种
  // 全部外观都从 player-skins.js 的 formStyle / traits / stagePalettes 派生；
  // NPC 没有 snake.skin，则按 palette.id / palette.species 做物种映射。
  // =========================================================================
  const TAU = U.TAU;
  const clamp01 = U.clamp01;

  function hashUnit(a, b) {
    return U.hash2d(a | 0, b | 0, 7331);
  }

  // 叶片（森林系翅膀 / 鳍 / 尾饰 / 角冠叶光）。
  function drawLeaf(ctx, x, y, angle, length, width, fill, vein, veinWidth) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const nx = -s;
    const ny = c;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + c * length * 0.42 + nx * width,
      y + s * length * 0.42 + ny * width,
      x + c * length,
      y + s * length
    );
    ctx.quadraticCurveTo(
      x + c * length * 0.42 - nx * width,
      y + s * length * 0.42 - ny * width,
      x,
      y
    );
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (vein) {
      ctx.strokeStyle = vein;
      ctx.lineWidth = veinWidth || 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + c * length * 0.5 + nx * width * 0.3,
        y + s * length * 0.5 + ny * width * 0.3,
        x + c * length * 0.9,
        y + s * length * 0.9
      );
      ctx.stroke();
    }
  }

  // 晶体 / 冰晶 / 岩刺：菱形长矛。
  function drawShard(ctx, x, y, angle, length, width, fill, edge, glow) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const nx = -s;
    const ny = c;
    ctx.beginPath();
    ctx.moveTo(x - c * length * 0.16, y - s * length * 0.16);
    ctx.lineTo(x + nx * width, y + ny * width);
    ctx.lineTo(x + c * length, y + s * length);
    ctx.lineTo(x - nx * width, y - ny * width);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    if (glow) {
      ctx.strokeStyle = glow;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + nx * width * 0.35, y + ny * width * 0.35);
      ctx.lineTo(x + c * length * 0.92, y + s * length * 0.92);
      ctx.stroke();
    }
  }

  // 折线闪电 / 裂纹。
  function drawLightning(ctx, x1, y1, x2, y2, segments, amp, seed, color, width) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segments; i += 1) {
      const t = i / segments;
      const k = U.hash2d(i, seed, 977) - 0.5;
      const bend = Math.sin(t * Math.PI) * k * amp * 2;
      ctx.lineTo(x1 + dx * t + nx * bend, y1 + dy * t + ny * bend);
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // 鹿角 / 树枝分叉。
  function drawBranchHorn(ctx, x, y, angle, length, width, depth, color, light, outline, seed) {
    const ex = x + Math.cos(angle) * length;
    const ey = y + Math.sin(angle) * length;
    drawTaperedHorn(ctx, x, y, ex, ey, width, color, outline);
    if (depth <= 0) return;
    const spread = 0.46 + (seed % 3) * 0.07;
    drawBranchHorn(ctx, ex, ey, angle - spread, length * 0.62, width * 0.6, depth - 1, color, light, outline, seed + 1);
    drawBranchHorn(ctx, ex, ey, angle + spread * 0.82, length * 0.52, width * 0.55, depth - 1, light, light, outline, seed + 2);
  }

  // 眼镜蛇兜帽（幽影龙脉 / 部分 NPC）。
  function drawHoodShape(ctx, R, scale, fill, edge, rune, runeAlpha, seed) {
    ctx.beginPath();
    ctx.moveTo(-0.55 * R, 0);
    ctx.bezierCurveTo(-1.02 * R, -0.95 * R * scale, 0.06 * R, -1.58 * R * scale, 0.56 * R, -0.82 * R * scale);
    ctx.bezierCurveTo(0.86 * R, -0.48 * R, 0.88 * R, -0.22 * R, 0.58 * R, 0);
    ctx.bezierCurveTo(0.88 * R, 0.22 * R, 0.86 * R, 0.48 * R, 0.56 * R, 0.82 * R * scale);
    ctx.bezierCurveTo(0.06 * R, 1.58 * R * scale, -1.02 * R, 0.95 * R * scale, -0.55 * R, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (rune) {
      ctx.strokeStyle = U.rgba(rune, runeAlpha);
      ctx.lineWidth = 1;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 3; i += 1) {
          const back = -1.05 + i * 0.16;
          ctx.beginPath();
          ctx.moveTo(back * R, side * (0.18 + i * 0.1) * R);
          ctx.quadraticCurveTo(
            (-0.62 + i * 0.12) * R,
            side * (0.62 + i * 0.18) * R,
            (-0.22 + i * 0.08) * R,
            side * (0.9 + i * 0.16) * R * Math.max(0.4, scale)
          );
          ctx.stroke();
        }
      }
      // 兜帽中央的虚空裂口。
      ctx.strokeStyle = U.rgba(rune, runeAlpha * 0.9);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-0.86 * R, 0);
      ctx.lineTo(-0.2 * R, (U.hash2d(seed, 3, 11) - 0.5) * R * 0.3);
      ctx.lineTo(0.42 * R, 0);
      ctx.stroke();
    }
  }

  // ---- 玩家五形态：头型随阶段递进 ----
  const PLAYER_FORM_STYLES = {
    forest: {
      heads: ['python', 'python', 'python', 'forest', 'forest', 'forest', 'forest', 'forest'],
      eyeShape: 'slit',
    },
    magma: {
      heads: ['python', 'viper', 'drake', 'magma', 'magma', 'magma', 'magma', 'magma'],
      eyeShape: 'slit',
    },
    storm: {
      heads: ['python', 'python', 'viper', 'storm', 'storm', 'storm', 'storm', 'storm'],
      eyeShape: 'diamond',
    },
    wraith: {
      heads: ['python', 'viper', 'cobra', 'voidwyrm', 'voidwyrm', 'voidwyrm', 'voidwyrm', 'voidwyrm'],
      eyeShape: 'round',
    },
    atomic: {
      heads: ['python', 'viper', 'viper', 'atom', 'atom', 'atom', 'atom', 'atom'],
      eyeShape: 'ring',
    },
  };

  const TRAIT_FALLBACK = {
    hornStyle: 'crown', wingStyle: 'membrane', finStyle: 'fin', dorsalStyle: 'spike',
    tailStyle: 'plain', coreStyle: 'dragon', crackStyle: 'none', barbelStyle: 'plain',
    maneStyle: 'plain', limbStyle: 'claw', armorStyle: 'blade',
    hood: false, plates: false, heavy: false, fins: true, spines: false, barbels: true,
  };

  const FORM_FALLBACKS = {
    forest: {
      hornStyle: 'deer', wingStyle: 'leaf', finStyle: 'leaf', dorsalStyle: 'vine',
      tailStyle: 'leaf', coreStyle: 'jade', crackStyle: 'pollen', barbelStyle: 'vine',
      maneStyle: 'vine', limbStyle: 'vine', armorStyle: 'bark', hood: false,
    },
    magma: {
      hornStyle: 'crown', wingStyle: 'membrane', finStyle: 'spike', dorsalStyle: 'magma',
      tailStyle: 'spear', coreStyle: 'ember', crackStyle: 'lava', barbelStyle: 'ember',
      maneStyle: 'ember', limbStyle: 'claw', armorStyle: 'obsidian', hood: false,
    },
    storm: {
      hornStyle: 'crystal', wingStyle: 'feather', finStyle: 'streamer', dorsalStyle: 'crystal',
      tailStyle: 'bolt', coreStyle: 'thunder', crackStyle: 'arc', barbelStyle: 'spark',
      maneStyle: 'cloud', limbStyle: 'talon', armorStyle: 'ice', hood: false,
    },
    wraith: {
      hornStyle: 'none', wingStyle: 'none', finStyle: 'tendril', dorsalStyle: 'wisp',
      tailStyle: 'wisp', coreStyle: 'void', crackStyle: 'neon', barbelStyle: 'tendril',
      maneStyle: 'smoke', limbStyle: 'spectral', armorStyle: 'spectral', hood: true,
    },
    atomic: {
      hornStyle: 'reactor', wingStyle: 'plate', finStyle: 'vent', dorsalStyle: 'reactor',
      tailStyle: 'reactor', coreStyle: 'reactor', crackStyle: 'nuclear', barbelStyle: 'sensor',
      maneStyle: 'vent', limbStyle: 'mech', armorStyle: 'plate', hood: false, plates: true,
    },
  };

  // ---- NPC 十二物种映射（只按 palette.id / palette.species 决定，不改 config.js）----
  const NPC_SPECIES = {
    ember: {
      label: '赤焰蜥', head: 'drake', pattern: 'magma', horns: 'brow', fins: 'spike',
      eyeShape: 'slit', scale: 'armored',
    },
    verdant: {
      label: '青蔓蛇', head: 'python', pattern: 'bands', horns: 'leaf', fins: 'leaf',
      eyeShape: 'round', scale: 'soft',
    },
    amethyst: {
      label: '紫晶蛟', head: 'wraith', pattern: 'voidveins', horns: 'crystal', fins: 'tendril',
      eyeShape: 'diamond', scale: 'glow',
    },
    frost: {
      label: '霜喉', head: 'viper', pattern: 'arc', horns: 'crystal', fins: 'fin',
      eyeShape: 'slit', scale: 'armored',
    },
    gilded: {
      label: '金冠', head: 'cobra', pattern: 'ring', horns: 'crown', fins: 'fin',
      eyeShape: 'round', scale: 'armored',
    },
    crimson: {
      label: '绯月蛇', head: 'viper', pattern: 'diamonds', horns: 'brow', fins: 'fin',
      eyeShape: 'slit', scale: 'soft',
    },
    spectral: {
      label: '游魄', head: 'wraith', pattern: 'glow', horns: 'none', fins: 'tendril',
      eyeShape: 'ring', scale: 'glow',
    },
    toxic: {
      label: '毒牙', head: 'cobra', pattern: 'spots', horns: 'none', fins: 'spike',
      eyeShape: 'slit', scale: 'soft',
    },
    ocean: {
      label: '海涧', head: 'python', pattern: 'scales', horns: 'fin', fins: 'fin',
      eyeShape: 'round', scale: 'soft',
    },
    ash: {
      label: '灰烬', head: 'python', pattern: 'bands', horns: 'brow', fins: 'spike',
      eyeShape: 'round', scale: 'armored',
    },
    thorn: {
      label: '棘背', head: 'drake', pattern: 'spots', horns: 'spike', fins: 'spike',
      eyeShape: 'slit', scale: 'armored',
    },
    void: {
      label: '无光', head: 'wraith', pattern: 'voidveins', horns: 'none', fins: 'tendril',
      eyeShape: 'ring', scale: 'glow',
    },
  };

  const NPC_FALLBACK = {
    label: '野蛇', head: 'viper', pattern: 'bands', horns: 'none', fins: 'fin',
    eyeShape: 'slit', scale: 'armored',
  };

  const profileCache = new WeakMap();
  const npcPaletteCache = new Map();

  function artProfile(snake) {
    return (snake && snake._artProfile) || profileFor(snake);
  }

  function artPalette(snake) {
    const pf = snake && snake._artProfile;
    return pf ? pf.pal : (snake && snake.palette) || SA.JUVENILE_PALETTE;
  }

  function makePlayerProfile(snake) {
    const skin = snake.skin;
    const PS = SA.PlayerSkins;
    const stage = U.clamp(Math.round(snake.evolutionStage || 0), 0, 7);
    const progress = U.clamp01(snake.evolutionProgress || 0);
    const formId = PLAYER_FORM_STYLES[skin.formStyle] ? skin.formStyle : 'forest';
    const style = PLAYER_FORM_STYLES[formId];
    const pal = PS && PS.stagePalette ? PS.stagePalette(skin, stage, progress) : skin.palette;
    const traits = Object.assign({}, TRAIT_FALLBACK, FORM_FALLBACKS[formId], skin.traits || {});
    return {
      kind: 'player',
      formId,
      stage,
      progress,
      skin,
      pal,
      traits,
      pattern: stage >= 2 ? (skin.pattern || 'scales') : 'scales',
      headPath: style.heads[stage] || style.heads[5],
      eyeShape: style.eyeShape,
      aura: pal.aura || skin.aura || pal.accent,
      core: pal.core || pal.eye || pal.accent,
      seed: ((snake.phaseSeed || 0) * 1000) | 0,
      stageT: stage / 7,
    };
  }

  // NPC 阶段调色板：低阶保持原肤色；圣龙 / 神龙时向圣辉 / 宇宙色偏移，避免 NPC 高阶只有金色。
  function deriveNpcPalette(palette, species, stage) {
    const src = palette || {};
    const out = {
      id: src.id || species.label,
      base: src.base || '#849278',
      body2: src.body2 || '#5b6752',
      dark: src.dark || '#30392c',
      light: src.light || '#d8dfb9',
      accent: src.accent || '#aeb985',
      belly: src.belly || '#bdc09f',
      eye: src.eye || '#e8e8b0',
      aura: src.accent || '#aeb985',
      core: src.eye || '#e8e8b0',
    };
    if (stage >= 7) {
      // 神龙：向宇宙暗色 + 霓虹冷光偏移，仍保留原肤色印记。
      out.base = U.mixHex(out.base, '#274b6b', 0.45);
      out.body2 = U.mixHex(out.body2, '#0d1b30', 0.42);
      out.dark = U.mixHex(out.dark, '#04070f', 0.5);
      out.light = U.mixHex(out.light, '#ffffff', 0.55);
      out.accent = U.mixHex(out.accent, '#8ffcff', 0.4);
      out.aura = '#8ffcff';
      out.core = '#ff9df2';
    } else if (stage >= 6) {
      // 圣龙：白金圣辉。
      out.base = U.mixHex(out.base, '#fff2c4', 0.46);
      out.body2 = U.mixHex(out.body2, '#b59343', 0.44);
      out.dark = U.mixHex(out.dark, '#4a3517', 0.4);
      out.light = U.mixHex(out.light, '#fffbe8', 0.6);
      out.accent = U.mixHex(out.accent, '#ffe7a1', 0.5);
      out.aura = '#ffe7a1';
      out.core = '#fffbe8';
    } else if (stage >= 4) {
      out.body2 = U.mixHex(out.body2, out.dark, 0.18);
      out.accent = U.mixHex(out.accent, out.light, 0.18);
    }
    return out;
  }

  function makeNpcProfile(snake) {
    const p = snake.palette || {};
    const key = p.species || p.id;
    const known = key && NPC_SPECIES[key] ? NPC_SPECIES[key] : null;
    const species = known || Object.assign({}, NPC_FALLBACK, {
      head: snake.headStyle || NPC_FALLBACK.head,
      pattern: snake.pattern || NPC_FALLBACK.pattern,
      fins: snake.spikes && !snake.fins ? 'spike' : 'fin',
    });
    const stage = U.clamp(Math.round(snake.evolutionStage || 0), 0, 7);
    const cacheKey = `${key || 'wild'}|${stage}|${p.base || ''}|${p.body2 || ''}`;
    let pal = npcPaletteCache.get(cacheKey);
    if (!pal) {
      pal = deriveNpcPalette(p, species, stage);
      npcPaletteCache.set(cacheKey, pal);
    }
    const headPath = stage >= 4 ? (snake.headStyle || species.head) : species.head;
    return {
      kind: 'npc',
      species,
      speciesKey: key || 'wild',
      stage,
      pal,
      pattern: stage >= 4 ? (snake.pattern || species.pattern) : species.pattern,
      headPath,
      eyeShape: species.eyeShape || 'slit',
      aura: pal.aura,
      core: pal.core,
      seed: ((snake.phaseSeed || 0) * 1000) | 0,
      stageT: stage / 7,
    };
  }

  function profileFor(snake) {
    if (!snake) return null;
    const stage = U.clamp(Math.round(snake.evolutionStage || 0), 0, 7);
    const cacheKey = snake.skin
      ? `p|${snake.skin.id}|${stage}|${Math.round(U.clamp01(snake.evolutionProgress || 0) * 8)}`
      : `n|${(snake.palette && (snake.palette.species || snake.palette.id || snake.palette.base)) || ''}|${stage}|${snake.headStyle || ''}|${snake.pattern || ''}`;
    const cached = profileCache.get(snake);
    if (cached && cached.key === cacheKey) {
      snake._artProfile = cached.profile;
      return cached.profile;
    }
    const profile = snake.skin ? makePlayerProfile(snake) : makeNpcProfile(snake);
    profileCache.set(snake, { key: cacheKey, profile });
    snake._artProfile = profile;
    return profile;
  }

  const SnakeArtist = {
    draw(ctx, snake, time, game) {
      if (!snake.alive || snake.nodes.length < 2) return;
      const lowFx = !!(game && game.lowFx);
      this._perf = !!(game && game.performanceMode);
      const points = this._buildPoints(snake, time);
      if (!points.length) return;

      const phased = snake.isPhased;
      ctx.save();
      if (phased) ctx.globalAlpha *= 0.72;
      const shieldBlink = snake.spawnShield > 0
        ? (Math.sin(time * 27 + snake.phaseSeed) > -0.2 ? 1 : 0.42)
        : 1;
      if (shieldBlink < 1) ctx.globalAlpha *= shieldBlink;

      const profile = profileFor(snake);
      const stage = profile.stage;
      snake._artProfile = profile;

      // 影子和体侧的鳍放在身体下层。
      this._drawShadow(ctx, points);
      if (!lowFx) this._drawFins(ctx, snake, points, time);
      if (!lowFx) this._drawGroundAura(ctx, snake, points, time);
      // 翼膜 / 虚空缎带 / 装甲翼板放在身体下层；神龙展开翼在身体上层补画。
      if (!lowFx) this._drawWingsBack(ctx, snake, points, time);
      this._drawBody(ctx, snake, points, time);
      if (!lowFx) this._drawScales(ctx, snake, points, time);
      if (snake.skin && snake.skin.id === 'atomic') this._drawAtomicDivineArmor(ctx, snake, points, time);
      if (!lowFx && stage >= 2) this._drawDorsalRidge(ctx, snake, points, time);
      if (!lowFx && stage >= 3) this._drawDragonLimbs(ctx, snake, points, time);
      if (!lowFx && stage >= 4) this._drawBladeArmor(ctx, snake, points, time);
      // 元素体表：裂纹 / 藤蔓 / 霜纹 / 霓虹血脉 / 碳纤维回路。
      if (!lowFx && stage >= 2) this._formSurface(ctx, snake, points, time, profile);
      if (!lowFx) this._drawWingsFront(ctx, snake, points, time);
      // 元素能量层（龙息充能前的常驻光效）。
      if (!lowFx && stage >= 1) this._drawEnergyOverlay(ctx, snake, points, time);
      // 尾饰：叶扇 / 熔岩枪尾 / 雷叉 / 虚空尾须 / 反应堆尾灯。
      if (!lowFx && stage >= 2) this._formTail(ctx, snake, points, time, profile);

      // 额外蛇头从颈侧探出；先画颈与副首，再画主首。
      // 光环画在头部下层，避免铁头 + 激光 + 狂暴叠加时把脸冲成一片白。
      if (snake.boosting) this._drawBoostGlow(ctx, snake, points, time);
      this._drawHeadAuras(ctx, snake, points, time);
      this._drawExtraHeads(ctx, snake, time);
      if (snake.hasTailHead) this._drawTailHead(ctx, snake, time);
      this._drawMainHead(ctx, snake, time);
      if (stage >= 5) this._drawDragonPearl(ctx, snake, time);
      if (snake.breathSteamTimer > 0) this._drawSteam(ctx, snake, time);
      ctx.restore();
    },

    _buildPoints(snake, time) {
      const nodes = snake.nodes;
      const n = nodes.length;
      if (n < 2) return [];
      const points = [];
      const waveAmp = Math.min(3.7, snake.radius * 0.22);
      // 超长身体时降低渲染采样密度，逻辑节点保持不变，避免拖慢/撑爆低端 GPU。
      const stride = n > 260 ? Math.ceil(n / 260) : 1;
      const indices = [];
      for (let i = 0; i < n; i += stride) indices.push(i);
      if (indices[indices.length - 1] !== n - 1) indices.push(n - 1);
      for (const i of indices) {
        const node = nodes[i];
        const prev = nodes[Math.max(0, i - 1)];
        const next = nodes[Math.min(n - 1, i + 1)];
        let tx = next.x - prev.x;
        let ty = next.y - prev.y;
        const length = Math.hypot(tx, ty) || 1;
        tx /= length;
        ty /= length;
        const nx = -ty;
        const ny = tx;
        const t = i / Math.max(1, n - 1);
        const wave =
          Math.sin(time * 1.9 + snake.phaseSeed - i * 0.43) *
          waveAmp *
          Math.min(1, t * 8) *
          (1 - t * 0.35);
        points.push({
          x: node.x + nx * wave,
          y: node.y + ny * wave,
          tx,
          ty,
          nx,
          ny,
          r: snake.bodyRadiusAt(i),
          t,
        });
      }
      return points;
    },

    _bodyPath(points, offsetX, offsetY) {
      const left = [];
      const right = [];
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        const ox = offsetX || 0;
        const oy = offsetY || 0;
        left.push({ x: p.x + p.nx * p.r + ox, y: p.y + p.ny * p.r + oy });
        right.push({ x: p.x - p.nx * p.r + ox, y: p.y - p.ny * p.r + oy });
      }
      const tail = points[points.length - 1];
      const tailTip = {
        x: tail.x + tail.tx * tail.r * 0.9 + (offsetX || 0),
        y: tail.y + tail.ty * tail.r * 0.9 + (offsetY || 0),
      };
      const contour = left.concat([tailTip], right.reverse());
      return smoothClosedPath(new Path2D(), contour);
    },

    _centerPath(points) {
      return smoothOpenPath(new Path2D(), points);
    },

    _drawShadow(ctx, points) {
      const path = this._bodyPath(points, 7, 10);
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#01110d';
      ctx.fill(path);
      ctx.restore();
    },

    _drawGroundAura(ctx, snake, points, time) {
      const head = points[0];
      const pf = artProfile(snake);
      let auraColor;
      if (pf.kind === 'player') {
        auraColor = snake.isIronHead
          ? '#dbeaff'
          : snake.hasBuff('frenzy')
            ? '#ff5d4e'
            : snake.hasBuff('phase')
              ? '#bb9bff'
              : snake.hasBuff('haste')
                ? '#72ffe0'
                : pf.aura;
      } else {
        auraColor = snake.divine
          ? '#8ffcff'
          : snake.saint
            ? '#ffe7a1'
            : snake.isIronHead
              ? '#dbeaff'
              : snake.hasBuff('frenzy')
                ? '#ff5d4e'
                : snake.hasBuff('phase')
                  ? '#bb9bff'
                  : snake.hasBuff('haste')
                    ? '#72ffe0'
                    : snake.dragonGlow
                      ? snake.palette.accent
                      : null;
      }
      if (!auraColor) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const path = this._bodyPath(points, 0, 0);
      const evoAura = snake.isPlayer ? Math.max(0, (snake.evolutionStage || 0) - 2) : 0;
      ctx.globalAlpha = 0.08 + evoAura * 0.025 + Math.sin(time * 2.6 + snake.phaseSeed) * 0.025;
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 11 + evoAura * 8;
      ctx.stroke(path);
      ctx.globalAlpha = 0.16 + evoAura * 0.035;
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.ellipse(head.x, head.y + head.r * 0.4, head.r * (2.1 + evoAura * 0.55), head.r * (0.9 + evoAura * 0.2), snake.angle, 0, U.TAU);
      ctx.fill();
      ctx.restore();
    },

    // 玩家 -> 龙脉专属鳍；NPC -> 物种专属鳍。旧版通用鳍保留为 _legacyFins。
    _drawFins(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formFins(ctx, snake, points, time, pf);
        return;
      }
      this._speciesFins(ctx, snake, points, time, pf);
    },

    _legacyFins(ctx, snake, points, time, palette) {
      const n = points.length;
      const colors = [palette.accent, palette.body2, palette.light];
      const evo = snake.isPlayer ? Math.max(0, (snake.evolutionStage || 0) - 2) : 0;
      ctx.save();
      for (let i = 4; i < n - 3; i += 6) {
        const p = points[i];
        const side = snake.spikes && !snake.fins ? (i % 12 === 4 ? 1 : -1) : 1;
        const nx = p.nx * side;
        const ny = p.ny * side;
        const fin = (snake.spikes ? 0.36 : 0.55) * (1 + evo * 0.16);
        const tipX = p.x + nx * p.r * (1 + fin) + p.tx * p.r * 0.3;
        const tipY = p.y + ny * p.r * (1 + fin) + p.ty * p.r * 0.3;
        const flap = Math.sin(time * 2.2 + i * 0.7 + snake.phaseSeed) * p.r * 0.08;
        ctx.beginPath();
        ctx.moveTo(p.x + nx * p.r * 0.7 - p.tx * p.r * 0.45, p.y + ny * p.r * 0.7 - p.ty * p.r * 0.45);
        ctx.quadraticCurveTo(
          p.x + nx * p.r * 1.1 + p.tx * p.r * 0.1 + nx * flap,
          p.y + ny * p.r * 1.1 + p.ty * p.r * 0.1 + ny * flap,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(p.x + nx * p.r * 0.82 + p.tx * p.r * 0.4, p.y + ny * p.r * 0.82 + p.ty * p.r * 0.4, p.x + nx * p.r * 0.7 + p.tx * p.r * 0.45, p.y + ny * p.r * 0.7 + p.ty * p.r * 0.45);
        ctx.closePath();
        ctx.fillStyle = U.rgba(colors[i % colors.length], snake.spikes ? 0.26 : 0.31);
        ctx.fill();
        ctx.strokeStyle = U.rgba(palette.dark, 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawBoostGlow(ctx, snake, points, time) {
      const n = points.length;
      if (n < 2) return;
      const r = snake.radius || 10;
      const phase = snake.phaseSeed || 0;
      const wave = 0.5 + 0.5 * Math.sin(time * 13 + phase * 3.1);
      const alpha = 0.095 + wave * 0.05;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // 宽幅白色体光：冲刺时整条蛇轻轻亮起。
      ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(3, r * 2.15);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < n; i += 1) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      // 中央更亮的细芯，让冲刺状态一眼可辨。
      ctx.strokeStyle = `rgba(255,255,255,${(alpha * 1.6).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, r * 0.64);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < n; i += 1) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      // 从尾向头滑动的微弱白色能量条。
      const t = (time * 1.1 + phase * 0.13) % 1;
      const headIdx = Math.floor((1 - t) * (n - 1));
      const tailIdx = Math.max(0, headIdx - Math.max(2, Math.floor(n * 0.09)));
      ctx.strokeStyle = `rgba(255,255,255,${(alpha * 2.7).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, r * 0.86);
      ctx.beginPath();
      ctx.moveTo(points[tailIdx].x, points[tailIdx].y);
      for (let i = tailIdx + 1; i <= headIdx; i += 1) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      ctx.restore();
    },

    _drawBody(ctx, snake, points, time) {
      const pf = artProfile(snake);
      const palette = pf.pal;
      const n = points.length;
      const path = this._bodyPath(points, 0, 0);
      const head = points[0];
      const tail = points[n - 1];
      const gradient = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
      if (pf.stage >= 6) {
        // 圣龙 / 神龙：暗部更暗、亮部更亮，形成「半神金属」的强对比。
        gradient.addColorStop(0, palette.dark);
        gradient.addColorStop(0.24, palette.body2);
        gradient.addColorStop(0.56, palette.base);
        gradient.addColorStop(0.84, palette.light);
        gradient.addColorStop(1, U.darken(palette.dark, 0.2));
      } else {
        gradient.addColorStop(0, palette.base);
        gradient.addColorStop(0.38, palette.body2);
        gradient.addColorStop(0.78, palette.dark);
        gradient.addColorStop(1, U.darken(palette.dark, 0.25));
      }

      // 玩家有隐约的体表外发光，增加可读性；颜色来自分阶段 aura。
      if (snake.isPlayer) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.14 + Math.min(0.12, pf.stage * 0.018);
        ctx.strokeStyle = pf.aura;
        ctx.lineWidth = 5 + pf.stage * 0.5;
        ctx.stroke(path);
        ctx.restore();
      }

      ctx.fillStyle = gradient;
      ctx.fill(path);

      ctx.save();
      ctx.clip(path);
      this._drawPattern(ctx, snake, points, path, time);
      this._drawBodySheen(ctx, snake, points);
      ctx.restore();

      // 边棱与背高光。
      ctx.save();
      const rim = [];
      for (let i = 0; i < n; i += 1) {
        const p = points[i];
        rim.push({ x: p.x - p.nx * p.r * 0.98, y: p.y - p.ny * p.r * 0.98 });
      }
      const rimPath = smoothOpenPath(new Path2D(), rim);
      ctx.globalAlpha = pf.stage >= 6 ? 0.55 : 0.3;
      ctx.strokeStyle = pf.stage >= 5 ? palette.light : palette.belly;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.stroke(rimPath);
      ctx.restore();

      if (!(snake.skin && snake.skin.id === 'atomic')) {
        ctx.strokeStyle = pf.stage >= 6 ? U.rgba(palette.light, 0.5) : U.rgba(palette.dark, 0.85);
        ctx.lineWidth = pf.stage >= 6 ? 2.6 : 2.4;
        ctx.stroke(path);
      }
    },

    _drawPattern(ctx, snake, points, path, time) {
      const pf = artProfile(snake);
      const palette = pf.pal;
      const n = points.length;
      const pattern = pf.pattern;
      const stage = pf.stage;
      const seed = pf.seed;
      const perf = this._perf;
      if (pattern === 'bands') {
        const step = n > 74 ? 7 : 5;
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const width = p.r * (0.5 + (i % 2) * 0.16);
          ctx.strokeStyle = i % 3 === 0 ? U.rgba(palette.light, 0.18) : U.rgba(palette.dark, 0.42);
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - p.nx * p.r * 1.1, p.y - p.ny * p.r * 1.1);
          ctx.lineTo(p.x + p.nx * p.r * 1.1, p.y + p.ny * p.r * 1.1);
          ctx.stroke();
        }
        // 背脊上的细金线。
        if (snake.royal) {
          const line = [];
          for (let i = 1; i < n - 2; i += 1) {
            const p = points[i];
            line.push({ x: p.x + p.nx * p.r * 0.1, y: p.y + p.ny * p.r * 0.1 });
          }
          ctx.strokeStyle = U.rgba(palette.accent, 0.32);
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.stroke(smoothOpenPath(new Path2D(), line));
        }
      } else if (pattern === 'diamonds') {
        const step = n > 64 ? 7 : 5;
        for (let i = 4; i < n - 2; i += step) {
          const p = points[i];
          const rw = p.r * 0.56;
          const rh = p.r * 1.08;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.ty, p.tx));
          ctx.beginPath();
          ctx.moveTo(-rh, 0);
          ctx.lineTo(0, -rw);
          ctx.lineTo(rh, 0);
          ctx.lineTo(0, rw);
          ctx.closePath();
          ctx.fillStyle = U.rgba(i % 2 ? palette.dark : palette.accent, i % 2 ? 0.36 : 0.22);
          ctx.fill();
          ctx.strokeStyle = U.rgba(palette.light, 0.15);
          ctx.lineWidth = 1.1;
          ctx.stroke();
          if (snake.royal) {
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(0.9, p.r * 0.12), 0, U.TAU);
            ctx.fillStyle = U.rgba(palette.accent, 0.6);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (pattern === 'spots') {
        for (let i = 3; i < n - 2; i += 3) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          const cx = p.x + p.nx * p.r * 0.42 * side;
          const cy = p.y + p.ny * p.r * 0.42 * side;
          ctx.beginPath();
          ctx.ellipse(cx, cy, p.r * 0.26, p.r * 0.36, Math.atan2(p.ty, p.tx), 0, U.TAU);
          ctx.fillStyle = U.rgba(i % 5 === 0 ? palette.accent : palette.light, 0.24);
          ctx.fill();
        }
      } else if (pattern === 'scales') {
        for (let i = 3; i < n - 2; i += 3) {
          const p = points[i];
          const offset = ((i / 3) % 2) * 0.34 - 0.17;
          const cx = p.x + p.nx * p.r * offset;
          const cy = p.y + p.ny * p.r * offset;
          ctx.beginPath();
          ctx.ellipse(cx, cy, p.r * 0.2, p.r * 0.34, Math.atan2(p.ty, p.tx), 0, U.TAU);
          ctx.strokeStyle = U.rgba(palette.light, 0.13);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else if (pattern === 'leafscale') {
        // 森罗木龙：两侧交错生长的叶形鳞，叶脉透出翡翠金。
        const step = n > 70 ? 5 : 4;
        for (let i = 3; i < n - 2; i += step) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          const bx = p.x + p.nx * p.r * 0.34 * side;
          const by = p.y + p.ny * p.r * 0.34 * side;
          const ang = Math.atan2(p.ty, p.tx) + (side > 0 ? 0.85 : -0.85);
          drawLeaf(ctx, bx, by, ang, p.r * 0.68, p.r * 0.24,
            U.rgba(palette.base, 0.55), U.rgba(palette.accent, stage >= 4 ? 0.6 : 0.4), 0.8);
        }
        const line = [];
        for (let i = 1; i < n - 2; i += 1) {
          const p = points[i];
          line.push({ x: p.x + p.nx * p.r * 0.06, y: p.y + p.ny * p.r * 0.06 });
        }
        ctx.strokeStyle = U.rgba(palette.accent, 0.34);
        ctx.lineWidth = Math.max(1, (points[0].r || 4) * 0.09);
        ctx.lineCap = 'round';
        ctx.stroke(smoothOpenPath(new Path2D(), line));
      } else if (pattern === 'magma') {
        // 熔岩地龙：黑曜横带之间的岩浆裂纹。
        const step = n > 70 ? 6 : 4;
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          ctx.strokeStyle = U.rgba(palette.dark, 0.5);
          ctx.lineWidth = Math.max(1.4, p.r * 0.22);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 1.05, p.y + p.ny * p.r * 1.05);
          ctx.lineTo(p.x - p.nx * p.r * 1.05, p.y - p.ny * p.r * 1.05);
          ctx.stroke();
          if (i % 12 === 4) {
            drawLightning(
              ctx,
              p.x - p.nx * p.r * 0.9, p.y - p.ny * p.r * 0.9,
              p.x + p.nx * p.r * 0.9, p.y + p.ny * p.r * 0.9,
              4, p.r * 0.28, i + seed,
              U.rgba(palette.accent, 0.7), Math.max(1, p.r * 0.14)
            );
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.8, p.r * 0.12), 0, U.TAU);
            ctx.fillStyle = U.rgba(palette.core || palette.eye, 0.75);
            ctx.fill();
          }
        }
      } else if (pattern === 'arcscale' || pattern === 'arc') {
        // 霜雷天龙：冰晶菱鳞 + 沿身体游走的电弧。
        const step = n > 70 ? 7 : 5;
        for (let i = 3; i < n - 2; i += step) {
          const p = points[i];
          const rw = p.r * 0.3;
          const rh = p.r * 0.62;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.ty, p.tx));
          ctx.beginPath();
          ctx.moveTo(-rh, 0);
          ctx.lineTo(0, -rw);
          ctx.lineTo(rh, 0);
          ctx.lineTo(0, rw);
          ctx.closePath();
          ctx.fillStyle = U.rgba(i % 3 === 0 ? palette.light : palette.body2, 0.18);
          ctx.fill();
          ctx.strokeStyle = U.rgba(palette.light, stage >= 4 ? 0.5 : 0.3);
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
        }
        if (stage >= 3 && !perf) {
          for (let i = 5; i < n - 4; i += 9) {
            const a = points[i];
            const b = points[Math.min(n - 1, i + 2)];
            drawLightning(ctx, a.x, a.y, b.x, b.y, 4, a.r * 0.9, i + seed,
              U.rgba(palette.accent, 0.55), Math.max(0.9, a.r * 0.1));
          }
        }
      } else if (pattern === 'voidveins') {
        // 虚寂冥龙：紫黑雾斑 + 霓虹粉血管。
        for (let i = 4; i < n - 2; i += 7) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(p.x + p.nx * p.r * 0.34 * side, p.y + p.ny * p.r * 0.34 * side,
            p.r * 0.66, p.r * 0.42, Math.atan2(p.ty, p.tx), 0, U.TAU);
          ctx.fillStyle = U.rgba(palette.dark, 0.55);
          ctx.fill();
        }
        const lineL = [];
        const lineR = [];
        for (let i = 2; i < n - 1; i += 2) {
          const p = points[i];
          const wob = Math.sin(i * 0.52 + seed) * 0.5;
          lineL.push({ x: p.x + p.nx * p.r * (0.42 + wob), y: p.y + p.ny * p.r * (0.42 + wob) });
          lineR.push({ x: p.x - p.nx * p.r * (0.42 + wob), y: p.y - p.ny * p.r * (0.42 + wob) });
        }
        ctx.strokeStyle = U.rgba(palette.accent, 0.55);
        ctx.lineWidth = Math.max(1, (points[0].r || 4) * 0.11);
        ctx.lineCap = 'round';
        ctx.stroke(smoothOpenPath(new Path2D(), lineL));
        ctx.strokeStyle = U.rgba(palette.light, 0.24);
        ctx.stroke(smoothOpenPath(new Path2D(), lineR));
        for (let i = 6; i < n - 4; i += 11) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.arc(p.x + p.nx * p.r * 0.5 * side, p.y + p.ny * p.r * 0.5 * side, Math.max(0.8, p.r * 0.09), 0, U.TAU);
          ctx.fillStyle = U.rgba(palette.accent, 0.8);
          ctx.fill();
        }
      } else if (pattern === 'hexcore') {
        // 神明吞噬者：紫蓝甲纹 + 青晶脊线 + 洋红核心节点。
        const hatchStep = n > 70 ? 5 : 4;
        ctx.lineWidth = Math.max(0.8, (points[0].r || 4) * 0.1);
        for (let i = 3; i < n - 2; i += hatchStep) {
          const p = points[i];
          ctx.strokeStyle = U.rgba(palette.light, 0.09);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 0.8 - p.tx * p.r * 0.3, p.y + p.ny * p.r * 0.8 - p.ty * p.r * 0.3);
          ctx.lineTo(p.x - p.nx * p.r * 0.8 + p.tx * p.r * 0.3, p.y - p.ny * p.r * 0.8 + p.ty * p.r * 0.3);
          ctx.stroke();
        }
        for (let i = 4; i < n - 3; i += 6) {
          const p = points[i];
          const rw = p.r * 0.34;
          const rh = p.r * 0.7;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.ty, p.tx));
          ctx.beginPath();
          ctx.moveTo(-rh, 0);
          ctx.lineTo(0, -rw);
          ctx.lineTo(rh, 0);
          ctx.lineTo(0, rw);
          ctx.closePath();
          ctx.strokeStyle = U.rgba(palette.accent, stage >= 4 ? 0.35 : 0.22);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
          if (i % 12 === 4) {
            drawLightning(
              ctx,
              p.x - p.nx * p.r * 0.7, p.y - p.ny * p.r * 0.7,
              p.x + p.nx * p.r * 0.7, p.y + p.ny * p.r * 0.7,
              4, p.r * 0.2, i + seed,
              U.rgba(palette.accent, 0.75), Math.max(1, p.r * 0.11)
            );
          }
        }
        for (let i = 7; i < n - 4; i += 10) {
          const p = points[i];
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, p.r * 0.14), 0, U.TAU);
          ctx.fillStyle = U.rgba(palette.core || palette.eye, 0.85);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.6, p.r * 0.26), 0, U.TAU);
          ctx.strokeStyle = U.rgba(palette.accent, 0.4);
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      } else if (pattern === 'ring') {
        // 金冠 NPC：环带 + 背脊金线。
        const step = n > 70 ? 7 : 5;
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          ctx.strokeStyle = i % 2 ? U.rgba(palette.accent, 0.36) : U.rgba(palette.dark, 0.4);
          ctx.lineWidth = Math.max(1.2, p.r * 0.16);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 1.02, p.y + p.ny * p.r * 1.02);
          ctx.lineTo(p.x - p.nx * p.r * 1.02, p.y - p.ny * p.r * 1.02);
          ctx.stroke();
        }
      } else if (pattern === 'glow') {
        // 游魄 NPC：幽光团 + 冷色斑点。
        for (let i = 5; i < n - 3; i += 7) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.arc(p.x + p.nx * p.r * 0.3 * side, p.y + p.ny * p.r * 0.3 * side, p.r * 0.5, 0, U.TAU);
          ctx.fillStyle = U.rgba(palette.light, 0.09);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x + p.nx * p.r * 0.3 * side, p.y + p.ny * p.r * 0.3 * side, p.r * 0.16, 0, U.TAU);
          ctx.fillStyle = U.rgba(palette.accent, 0.4);
          ctx.fill();
        }
      }

      // 所有蛇都有一点点生物荧光斑点。
      const dotStep = pattern === 'voidveins' || pattern === 'hexcore' ? 14 : 10;
      for (let i = 8; i < n - 4; i += dotStep) {
        const p = points[i];
        const side = i % 20 === 8 ? 1 : -1;
        const cx = p.x + p.nx * p.r * 0.65 * side;
        const cy = p.y + p.ny * p.r * 0.65 * side;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0.8, p.r * 0.1), 0, U.TAU);
        ctx.fillStyle = U.rgba(palette.accent, 0.5);
        ctx.fill();
      }
    },

    _drawBodySheen(ctx, snake, points) {
      const palette = artPalette(snake);
      const n = points.length;
      const center = [];
      let totalR = 0;
      for (let i = 0; i < n; i += 1) {
        const p = points[i];
        center.push({ x: p.x, y: p.y });
        totalR += p.r;
      }
      const avgR = totalR / n;
      ctx.strokeStyle = U.rgba(palette.light, 0.13);
      ctx.lineWidth = Math.max(1.5, avgR * 0.52);
      ctx.lineCap = 'round';
      ctx.stroke(smoothOpenPath(new Path2D(), center));

      ctx.strokeStyle = U.rgba(palette.accent, 0.1);
      ctx.lineWidth = Math.max(0.8, avgR * 0.14);
      ctx.stroke(smoothOpenPath(new Path2D(), center));

      // 微小的湿亮鳞片高光。
      for (let i = 5; i < n - 3; i += 13) {
        const p = points[i];
        ctx.beginPath();
        ctx.arc(p.x - p.nx * p.r * 0.24, p.y - p.ny * p.r * 0.24, Math.max(0.7, p.r * 0.1), 0, U.TAU);
        ctx.fillStyle = U.rgba(palette.light, 0.25);
        ctx.fill();
      }
    },

    _drawExtraHeads(ctx, snake, time) {
      const extras = snake.getExtraHeads();
      if (!extras.length) return;
      const palette = artPalette(snake);
      const nodes = snake.nodes;
      const neck = nodes[Math.min(2, nodes.length - 1)];
      ctx.save();
      for (let i = 0; i < extras.length; i += 1) {
        const h = extras[i];
        const baseX = neck.x + Math.cos(snake.angle + Math.PI / 2) * h.side * snake.radius * 0.62;
        const baseY = neck.y + Math.sin(snake.angle + Math.PI / 2) * h.side * snake.radius * 0.62;
        const midX = (baseX + h.x) / 2 + Math.cos(snake.angle + Math.PI / 2) * h.side * h.r * 0.55;
        const midY = (baseY + h.y) / 2 + Math.sin(snake.angle + Math.PI / 2) * h.side * h.r * 0.55;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(midX, midY, h.x - Math.cos(h.angle) * h.r * 0.6, h.y - Math.sin(h.angle) * h.r * 0.6);
        ctx.strokeStyle = U.rgba(palette.dark, 0.9);
        ctx.lineWidth = h.r * 1.12;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = U.rgba(palette.body2, 0.88);
        ctx.lineWidth = h.r * 0.72;
        ctx.stroke();

        // 副首的灵光。
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pulse = 0.1 + Math.sin(time * 3 + i + snake.phaseSeed) * 0.04;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 1.7, 0, U.TAU);
        ctx.fill();
        ctx.restore();

        this._drawHead(ctx, snake, {
          x: h.x,
          y: h.y,
          angle: h.angle,
          scale: 0.66,
          spectral: true,
          extra: true,
          time,
        });
      }
      ctx.restore();
    },

    _drawTailHead(ctx, snake, time) {
      const tail = snake.getTailHead();
      if (!tail) return;
      const n = snake.nodes.length;
      const last = snake.nodes[n - 1];
      const prev = snake.nodes[n - 2];
      const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      // 尾端的小颈环
      ctx.beginPath();
      ctx.arc(last.x, last.y, snake.bodyRadiusAt(n - 1) * 1.45, 0, U.TAU);
      ctx.strokeStyle = U.rgba(artPalette(snake).accent, 0.35);
      ctx.lineWidth = 2.2;
      ctx.stroke();
      this._drawHead(ctx, snake, {
        x: tail.x + Math.cos(ang) * tail.r * 0.18,
        y: tail.y + Math.sin(ang) * tail.r * 0.18,
        angle: ang,
        scale: 0.54,
        spectral: true,
        tail: true,
        time,
      });
      ctx.restore();
    },

    _drawSaintWings(ctx, snake, points, time) {
      if (!points.length || (snake.evolutionStage || 0) !== 6) return;
      const head = points[0];
      const R = snake.headRadius;
      const fx = Math.cos(snake.angle);
      const fy = Math.sin(snake.angle);
      const nx = -fy;
      const ny = fx;
      const gold = '#ffd76a';
      const paleGold = '#fff1b8';
      const ivory = '#fffbe8';
      const deep = '#6b4b18';
      const flutter = Math.sin(time * 1.7 + snake.phaseSeed) * R * 0.22;
      ctx.save();
      // 三对天羽，左右各三层：白羽、金羽、长翎。
      for (const side of [-1, 1]) {
        for (let tier = 0; tier < 3; tier += 1) {
          const rootBack = R * (0.35 + tier * 0.45);
          const rootX = head.x - fx * rootBack + nx * side * R * 0.2;
          const rootY = head.y - fy * rootBack + ny * side * R * 0.2;
          const featherCount = Math.max(3, 7 - tier - (this._perf ? 2 : 0));
          for (let i = 0; i < featherCount; i += 1) {
            const f = i / Math.max(1, featherCount - 1);
            const out = R * (2.6 + tier * 0.9 - f * 0.55);
            const back = R * (0.25 + f * 2.8 + tier * 0.55);
            const tipX = rootX + nx * side * out - fx * back + nx * side * flutter * (0.4 + f * 0.25);
            const tipY = rootY + ny * side * out - fy * back + ny * side * flutter * (0.4 + f * 0.25);
            const width = R * (0.5 + (1 - f) * 0.36);
            ctx.beginPath();
            ctx.moveTo(rootX, rootY);
            ctx.quadraticCurveTo(
              rootX + nx * side * out * 0.42 - fx * back * 0.28,
              rootY + ny * side * out * 0.42 - fy * back * 0.28,
              tipX,
              tipY
            );
            ctx.quadraticCurveTo(
              rootX + nx * side * out * 0.38 - fx * back * 0.2 + nx * side * width,
              rootY + ny * side * out * 0.38 - fy * back * 0.2 + ny * side * width,
              rootX,
              rootY
            );
            ctx.closePath();
            ctx.fillStyle = tier === 0
              ? U.rgba(gold, 0.78)
              : tier === 1
                ? U.rgba(paleGold, 0.86)
                : U.rgba(ivory, 0.94);
            ctx.fill();
            ctx.strokeStyle = U.rgba(tier === 1 ? '#ffffff' : gold, 0.82);
            ctx.lineWidth = tier === 2 ? 1.2 : 0.8;
            ctx.stroke();
            // 羽轴金线。
            ctx.strokeStyle = U.rgba(tier === 0 ? '#fff5cf' : gold, 0.68);
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(rootX, rootY);
            ctx.quadraticCurveTo(
              rootX + nx * side * out * 0.55 - fx * back * 0.4,
              rootY + ny * side * out * 0.55 - fy * back * 0.4,
              tipX,
              tipY
            );
            ctx.stroke();
          }
        }
      }
      // 圣光云气。
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i += 1) {
        const phase = (time * 0.25 + i * 0.17) % 1;
        const side = i % 2 ? 1 : -1;
        const dist = R * (2.5 + phase * 4.2);
        ctx.globalAlpha = (1 - phase) * 0.12;
        ctx.fillStyle = i % 3 ? gold : ivory;
        ctx.beginPath();
        ctx.arc(head.x + nx * side * dist - fx * R * (0.4 + phase * 1.8), head.y + ny * side * dist - fy * R * (0.4 + phase * 1.8), R * (0.25 + phase * 0.5), 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawDivineWingFans(ctx, snake, points, time) {
      if (!points.length || (snake.evolutionStage || 0) < 7) return;
      const head = points[0];
      const R = snake.headRadius;
      const fx = Math.cos(snake.angle);
      const fy = Math.sin(snake.angle);
      const nx = -fy;
      const ny = fx;
      const skin = snake.skin;
      const palette = snake.palette;
      const aura = '#7ffcff';
      const edge = '#d6ffff';
      const hot = '#ff9df2';
      const rootX = head.x - fx * R * 0.28;
      const rootY = head.y - fy * R * 0.28;
      const flutter = Math.sin(time * 2.05 + snake.phaseSeed) * R * 0.22;
      ctx.save();
      for (const side of [-1, 1]) {
        const pt = (out, back) => ({
          x: rootX + nx * side * out - fx * back,
          y: rootY + ny * side * out - fy * back,
        });
        const shoulder = pt(R * 0.85, R * 0.18);
        const elbow = pt(R * 2.35, R * 0.08);
        const wrist = pt(R * 4.15, R * 0.78);
        const tip = pt(R * 5.2 + flutter, R * 2.25);
        const t1 = pt(R * 4.2, R * 3.35);
        const t2 = pt(R * 2.7, R * 3.75);
        const t3 = pt(R * 1.2, R * 2.85);

        const wingGrad = ctx.createLinearGradient(rootX, rootY, tip.x, tip.y);
        wingGrad.addColorStop(0, U.rgba('#030b16', 0.97));
        wingGrad.addColorStop(0.26, U.rgba('#0a253d', 0.92));
        wingGrad.addColorStop(0.55, U.rgba('#0f5b72', 0.7));
        wingGrad.addColorStop(0.78, U.rgba(aura, 0.42));
        wingGrad.addColorStop(0.92, U.rgba(hot, 0.22));
        wingGrad.addColorStop(1, U.rgba(edge, 0.12));

        // 完整的翼面：前缘从肩、肘、腕延伸到翼尖，后缘是带扇贝形凹陷的膜。
        ctx.beginPath();
        ctx.moveTo(rootX, rootY);
        ctx.quadraticCurveTo(shoulder.x, shoulder.y, elbow.x, elbow.y);
        ctx.quadraticCurveTo(wrist.x, wrist.y, tip.x, tip.y);
        ctx.quadraticCurveTo(t1.x, t1.y, t1.x, t1.y);
        ctx.quadraticCurveTo((t1.x + t2.x) * 0.5, (t1.y + t2.y) * 0.5, t2.x, t2.y);
        ctx.quadraticCurveTo((t2.x + t3.x) * 0.5, (t2.y + t3.y) * 0.5, t3.x, t3.y);
        ctx.quadraticCurveTo(rootX + nx * side * R * 0.3, rootY + ny * side * R * 0.3, rootX, rootY);
        ctx.closePath();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = wingGrad;
        ctx.fill();
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = U.rgba(edge, 0.92);
        ctx.lineWidth = 1.7;
        ctx.stroke();
        // 翼缘的发光描边，让展开的双翼在深色猎场中一眼可见。
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';

        // 翼膜内侧的暗影，增加层叠与坚硬骨架的感觉。
        ctx.beginPath();
        ctx.moveTo(rootX, rootY);
        ctx.quadraticCurveTo(elbow.x, elbow.y, tip.x, tip.y);
        ctx.lineTo(t2.x, t2.y);
        ctx.quadraticCurveTo(elbow.x * 0.55 + rootX * 0.45, elbow.y * 0.55 + rootY * 0.45, rootX, rootY);
        ctx.closePath();
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = U.rgba(palette.dark, 0.8);
        ctx.fill();

        // 硬质翼骨：肩、肘、腕、翼尖与拖尾骨架。
        const bones = [[rootX, rootY, shoulder], [shoulder, elbow], [elbow, wrist], [wrist, tip], [wrist, t1], [elbow, t2], [rootX, rootY, t3]];
        ctx.globalAlpha = 1;
        for (const bone of bones) {
          if (bone.length === 2) {
            ctx.strokeStyle = U.rgba(U.darken(palette.dark, 0.2), 0.95);
            ctx.lineWidth = Math.max(1.6, R * 0.075);
            ctx.beginPath();
            ctx.moveTo(bone[0].x, bone[0].y);
            ctx.lineTo(bone[1].x, bone[1].y);
            ctx.stroke();
            ctx.strokeStyle = U.rgba(edge, 0.48);
            ctx.lineWidth = Math.max(0.65, R * 0.024);
            ctx.beginPath();
            ctx.moveTo(bone[0].x, bone[0].y);
            ctx.lineTo(bone[1].x, bone[1].y);
            ctx.stroke();
          }
        }
        // 后缘刀羽：顺着翼膜外缘张开。
        const featherPoints = [tip, t1, t2, t3];
        for (let i = 0; i < featherPoints.length; i += 1) {
          const fp = featherPoints[i];
          const prev = i === 0 ? wrist : featherPoints[i - 1];
          const vx = fp.x - prev.x;
          const vy = fp.y - prev.y;
          const len = Math.hypot(vx, vy) || 1;
          const blade = R * (0.46 - i * 0.06);
          ctx.beginPath();
          ctx.moveTo(fp.x, fp.y);
          ctx.lineTo(fp.x + (vx / len) * blade + nx * side * blade * 0.35, fp.y + (vy / len) * blade + ny * side * blade * 0.35);
          ctx.lineTo(fp.x + (vx / len) * blade * 0.55 - nx * side * blade * 0.3, fp.y + (vy / len) * blade * 0.55 - ny * side * blade * 0.3);
          ctx.closePath();
          ctx.fillStyle = U.rgba(U.darken(palette.dark, 0.12), 0.84);
          ctx.fill();
          ctx.strokeStyle = U.rgba(edge, 0.48);
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
        // 翼尖主刃。
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(tip.x + (tip.x - wrist.x) * 0.22 - nx * side * R * 0.2, tip.y + (tip.y - wrist.y) * 0.22 - ny * side * R * 0.2);
        ctx.lineTo(tip.x + (tip.x - wrist.x) * 0.08 - fx * R * 0.28, tip.y + (tip.y - wrist.y) * 0.08 - fy * R * 0.28);
        ctx.closePath();
        ctx.fillStyle = U.rgba(hot, 0.46);
        ctx.fill();
        ctx.strokeStyle = U.rgba(edge, 0.62);
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      // 第二对较小的下翼：四翼神龙剪影。
      for (const side of [-1, 1]) {
        const root2X = head.x - fx * R * 1.7 + nx * side * R * 0.25;
        const root2Y = head.y - fy * R * 1.7 + ny * side * R * 0.25;
        const t1x = root2X + nx * side * R * 3.1 - fx * R * 2.4;
        const t1y = root2Y + ny * side * R * 3.1 - fy * R * 2.4;
        const t2x = root2X + nx * side * R * 1.9 - fx * R * 3.3;
        const t2y = root2Y + ny * side * R * 1.9 - fy * R * 3.3;
        const g2 = ctx.createLinearGradient(root2X, root2Y, t1x, t1y);
        g2.addColorStop(0, U.rgba('#020a14', 0.94));
        g2.addColorStop(0.5, U.rgba('#0b445f', 0.72));
        g2.addColorStop(1, U.rgba('#ff9df2', 0.18));
        ctx.beginPath();
        ctx.moveTo(root2X, root2Y);
        ctx.quadraticCurveTo(root2X + nx * side * R * 1.8 - fx * R * 0.8, root2Y + ny * side * R * 1.8 - fy * R * 0.8, t1x, t1y);
        ctx.quadraticCurveTo(t1x - R * 0.2, t1y + R * 0.2, t2x, t2y);
        ctx.quadraticCurveTo(root2X + nx * side * R * 0.8, root2Y + ny * side * R * 0.8, root2X, root2Y);
        ctx.closePath();
        ctx.fillStyle = g2;
        ctx.fill();
        ctx.strokeStyle = U.rgba(edge, 0.48);
        ctx.lineWidth = 1;
        ctx.stroke();
        for (let i = 0; i < 3; i += 1) {
          ctx.strokeStyle = U.rgba(i % 2 ? '#ff9df2' : '#9ffcff', 0.34);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(root2X, root2Y);
          ctx.lineTo(root2X + (t1x - root2X) * (0.35 + i * 0.2), root2Y + (t1y - root2Y) * (0.35 + i * 0.2));
          ctx.stroke();
        }
      }
      // 翼内星屑。
      ctx.globalCompositeOperation = 'lighter';
      const starCount = this._perf ? 12 : 26;
      for (let i = 0; i < starCount; i += 1) {
        const phase = (time * 0.2 + i * 0.137) % 1;
        const side = i % 2 ? 1 : -1;
        const dist = R * (1.5 + (i % 7) * 0.52 + phase * 1.2);
        const x = head.x + nx * side * dist - fx * R * (0.4 + (i % 5) * 0.4);
        const y = head.y + ny * side * dist - fy * R * (0.4 + (i % 5) * 0.4);
        ctx.globalAlpha = 0.18 + (i % 4) * 0.05;
        ctx.fillStyle = i % 3 === 0 ? '#ff9df2' : i % 3 === 1 ? '#9ffcff' : '#ffe38a';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.6, R * 0.035), 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawDragonWings(ctx, snake, points, time) {
      if (!points.length) return;
      const stage = snake.evolutionStage || 0;
      if (stage < 3) return;
      const head = points[0];
      const R = snake.headRadius;
      const fx = Math.cos(snake.angle);
      const fy = Math.sin(snake.angle);
      const nx = -fy;
      const ny = fx;
      const skin = snake.skin;
      const aura = skin ? skin.aura : snake.palette.accent;
      const edge = skin ? skin.breathA : snake.palette.light;
      const hot = skin ? skin.breathB : snake.palette.accent;
      const divine = stage >= 6;
      const grow = divine ? 2.35 : stage >= 5 ? 1.55 : stage >= 4 ? 1.0 : 0.58;
      const layers = divine ? 4 : stage >= 5 ? 3 : stage >= 4 ? 2 : 1;
      const flutter = Math.sin(time * 2.05 + snake.phaseSeed) * R * (divine ? 0.38 : stage >= 4 ? 0.22 : 0.12);
      ctx.save();

      for (const side of [-1, 1]) {
        for (let layer = 0; layer < layers; layer += 1) {
          const baseX = head.x - fx * R * (0.18 + layer * 0.3);
          const baseY = head.y - fy * R * (0.18 + layer * 0.3);
          const spread = R * (1.15 + layer * 0.58 + grow * 1.75);
          const back = R * (1.5 + layer * 0.62 + grow * 1.22);
          const tipX = baseX + nx * side * (spread + flutter) - fx * back;
          const tipY = baseY + ny * side * (spread + flutter) - fy * back;
          const c1x = baseX + nx * side * spread * 0.32 - fx * back * 0.1;
          const c1y = baseY + ny * side * spread * 0.32 - fy * back * 0.1;
          const c2x = baseX + nx * side * spread * 0.82 - fx * back * 0.56 + nx * side * flutter * 0.4;
          const c2y = baseY + ny * side * spread * 0.82 - fy * back * 0.56 + ny * side * flutter * 0.4;
          const wingGrad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
          wingGrad.addColorStop(0, U.rgba(snake.palette.dark, divine ? 0.9 : 0.4));
          wingGrad.addColorStop(0.3, U.rgba(snake.palette.body2, divine ? 0.72 : 0.3));
          wingGrad.addColorStop(0.68, U.rgba(aura, divine ? 0.48 : 0.2));
          wingGrad.addColorStop(0.92, U.rgba(edge, divine ? 0.2 : 0.08));
          wingGrad.addColorStop(1, U.rgba(edge, divine ? 0.06 : 0));
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY);
          ctx.quadraticCurveTo(
            baseX + nx * side * spread * 0.55 - fx * back * 0.42,
            baseY + ny * side * spread * 0.55 - fy * back * 0.42,
            baseX,
            baseY
          );
          ctx.closePath();
          ctx.globalAlpha = divine ? 0.9 - layer * 0.13 : 0.28 - layer * 0.05;
          ctx.fillStyle = wingGrad;
          ctx.fill();
          ctx.globalAlpha = divine ? 0.78 : 0.38;
          ctx.strokeStyle = U.rgba(edge, divine ? 0.58 : 0.3);
          ctx.lineWidth = divine ? 1.15 : 0.8;
          ctx.stroke();
          // 翼膜内部的暗面脉络，避免整张翼变成发光线条。
          ctx.globalAlpha = divine ? 0.32 : 0.14;
          ctx.fillStyle = U.rgba(snake.palette.dark, 0.7);
          ctx.beginPath();
          ctx.ellipse(
            baseX + nx * side * spread * 0.35 - fx * back * 0.16,
            baseY + ny * side * spread * 0.35 - fy * back * 0.16,
            Math.max(1.5, R * 0.52),
            Math.max(1, R * 0.2),
            Math.atan2(ny * side, nx * side),
            0,
            U.TAU
          );
          ctx.fill();

          // 硬质翼骨：从肩胛伸向翼尖与翼膜内部的金属支架。
          for (let rib = 1; rib <= (divine ? 2 : 1); rib += 1) {
            const f = 0.28 + rib * 0.22;
            const rx = baseX + nx * side * spread * f - fx * back * (0.18 + rib * 0.2);
            const ry = baseY + ny * side * spread * f - fy * back * (0.18 + rib * 0.2);
            ctx.strokeStyle = U.rgba(snake.palette.dark, divine ? 0.85 : 0.4);
            ctx.lineWidth = divine ? Math.max(1.1, R * 0.06) : 0.8;
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.lineTo(rx, ry);
            ctx.stroke();
            ctx.strokeStyle = U.rgba(edge, divine ? 0.55 : 0.22);
            ctx.lineWidth = Math.max(0.55, R * 0.022);
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.lineTo(rx, ry);
            ctx.stroke();
          }

          // 翼尖利刃爪。
          const claw = R * (divine ? 0.5 : 0.25);
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - fx * claw - nx * side * claw * 0.3, tipY - fy * claw - ny * side * claw * 0.3);
          ctx.lineTo(tipX + nx * side * claw * 0.22, tipY + ny * side * claw * 0.22);
          ctx.closePath();
          ctx.fillStyle = U.rgba(hot, divine ? 0.62 : 0.26);
          ctx.fill();
          ctx.strokeStyle = U.rgba(edge, divine ? 0.75 : 0.3);
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      if (divine) {
        // 神龙完全展开的双翼：翼膜边缘的刀片羽列，向外放射。
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i += 1) {
            const f = 0.35 + i * 0.1;
            const baseX = head.x - fx * R * 0.4 + nx * side * R * (1.0 + f * 4.4);
            const baseY = head.y - fy * R * 0.4 + ny * side * R * (1.0 + f * 4.4);
            const len = R * (0.52 + (i % 3) * 0.16);
            ctx.beginPath();
            ctx.moveTo(baseX - fx * R * 0.42, baseY - fy * R * 0.42);
            ctx.lineTo(baseX + nx * side * len - fx * len * 0.8, baseY + ny * side * len - fy * len * 0.8);
            ctx.lineTo(baseX + fx * R * 0.3, baseY + fy * R * 0.3);
            ctx.closePath();
            ctx.fillStyle = U.rgba(snake.palette.dark, 0.82);
            ctx.fill();
            ctx.strokeStyle = U.rgba(edge, 0.38);
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i += 1) {
          const phase = (time * 0.32 + i * 0.21) % 1;
          const side = i % 2 ? 1 : -1;
          const dist = R * (2.1 + phase * 3.1);
          const x = head.x + nx * side * dist - fx * R * (0.5 + phase * 2.2) + Math.sin(time * 2 + i) * R * 0.12;
          const y = head.y + ny * side * dist - fy * R * (0.5 + phase * 2.2) + Math.cos(time * 2 + i) * R * 0.12;
          ctx.globalAlpha = (1 - phase) * 0.08;
          ctx.fillStyle = i % 2 ? edge : aura;
          ctx.beginPath();
          ctx.arc(x, y, R * (0.22 + phase * 0.5), 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    _drawAtomicDivineArmor(ctx, snake, points, time) {
      const pf = artProfile(snake);
      const pal = pf.pal;
      const stage = pf.stage;
      const n = points.length;
      if (n < 5) return;
      const detail = stage >= 6 ? 1 : stage >= 4 ? 0.8 : stage >= 2 ? 0.55 : 0.32;
      ctx.save();
      // 洋红胸核：参考图中心的宝石状核心
      const chest = points[Math.min(n - 1, Math.max(2, Math.round(n * 0.09)))];
      if (chest) {
        ctx.save();
        ctx.translate(chest.x, chest.y);
        ctx.rotate(Math.atan2(chest.ty, chest.tx));
        const pulse = 0.86 + Math.sin(time * 2.4 + pf.seed) * 0.1;
        const chestR = chest.r * (1.3 + detail * 0.5) * pulse;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, chestR);
        g.addColorStop(0, U.rgba('#fff3ff', 0.95));
        g.addColorStop(0.3, U.rgba(pal.core || '#ff55c8', 0.85));
        g.addColorStop(0.72, U.rgba(pal.accent, 0.28));
        g.addColorStop(1, U.rgba(pal.accent, 0));
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, chestR, 0, U.TAU); ctx.fill();
        // 洋红花瓣/胸甲
        ctx.globalCompositeOperation = 'source-over';
        for (let s = -1; s <= 1; s += 2) {
          const petal = ctx.createLinearGradient(0, 0, -chest.r * 0.2, s * chest.r * 2.2);
          petal.addColorStop(0, U.rgba(pal.core || '#ff55c8', 0.9));
          petal.addColorStop(0.55, U.rgba('#8f3bbd', 0.75));
          petal.addColorStop(1, U.rgba(pal.dark, 0));
          ctx.fillStyle = petal;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(chest.r * 0.8, s * chest.r * 0.7, -chest.r * 0.1, s * chest.r * 1.5, -chest.r * 0.2, s * chest.r * 2.1);
          ctx.bezierCurveTo(-chest.r * 1.15, s * chest.r * 0.8, -chest.r * 0.8, s * chest.r * 0.2, 0, 0);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      // 两侧层叠鳍骨：不描边，靠明暗与青晶反光形成轮廓
      const step = stage >= 6 ? 5 : stage >= 4 ? 7 : 9;
      for (let i = 4; i < n - 3; i += step) {
        const p = points[i];
        const side = (Math.floor(i / step) % 2) ? 1 : -1;
        const baseX = p.x + p.nx * side * p.r * 0.62;
        const baseY = p.y + p.ny * side * p.r * 0.62;
        const reach = p.r * (1.15 + detail * 1.35) * (0.85 + (i % 3) * 0.12);
        const tipX = baseX + p.nx * side * reach - p.tx * p.r * 0.55;
        const tipY = baseY + p.ny * side * reach - p.ty * p.r * 0.55;
        const grad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
        grad.addColorStop(0, U.rgba(pal.body2, 0.94));
        grad.addColorStop(0.55, U.rgba(pal.base, 0.82));
        grad.addColorStop(1, U.rgba(pal.accent, 0.08));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - p.tx * p.r * 0.5, baseY - p.ty * p.r * 0.5);
        ctx.bezierCurveTo(
          baseX + p.nx * side * reach * 0.45 - p.tx * p.r * 0.9,
          baseY + p.ny * side * reach * 0.45 - p.ty * p.r * 0.9,
          tipX - p.tx * p.r * 0.38, tipY - p.ty * p.r * 0.38, tipX, tipY
        );
        ctx.bezierCurveTo(
          tipX - p.tx * p.r * 0.1 + p.nx * side * p.r * 0.2,
          tipY - p.ty * p.r * 0.1 + p.ny * side * p.r * 0.2,
          baseX + p.nx * side * reach * 0.2, baseY + p.ny * side * reach * 0.2,
          baseX + p.tx * p.r * 0.5, baseY + p.ty * p.r * 0.5
        );
        ctx.closePath(); ctx.fill();
        // 鳍根青晶
        ctx.fillStyle = U.rgba(pal.accent, 0.72);
        ctx.beginPath();
        ctx.ellipse(baseX, baseY, p.r * 0.18, p.r * 0.1, Math.atan2(p.ty, p.tx), 0, U.TAU);
        ctx.fill();
      }
      // 脊背青晶：沿中线排列的宝石
      for (let i = 6; i < n - 4; i += (stage >= 6 ? 10 : 14)) {
        const p = points[i];
        const rr = p.r * (0.27 + detail * 0.16);
        ctx.save();
        ctx.translate(p.x - p.nx * p.r * 0.1, p.y - p.ny * p.r * 0.1);
        ctx.rotate(Math.atan2(p.ty, p.tx));
        const shimmer = 0.7 + Math.sin(time * 3 + i) * 0.18;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.rgba(pal.accent, 0.35 * shimmer);
        ctx.beginPath(); ctx.arc(0, 0, rr * 2.1, 0, U.TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        const gem = ctx.createLinearGradient(0, -rr, 0, rr);
        gem.addColorStop(0, U.rgba('#f4feff', 0.95));
        gem.addColorStop(0.45, U.rgba(pal.accent, 0.9));
        gem.addColorStop(1, U.rgba(pal.dark, 0.9));
        ctx.fillStyle = gem;
        ctx.beginPath();
        ctx.moveTo(-rr * 0.62, 0); ctx.lineTo(0, -rr); ctx.lineTo(rr * 0.62, 0); ctx.lineTo(0, rr); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // 高阶额侧鳍片（在头后方）
      if (stage >= 4) {
        const head = points[0];
        for (let s = -1; s <= 1; s += 2) {
          const grd = ctx.createLinearGradient(head.x, head.y, head.x - head.r * 1.8, head.y + s * head.r * 1.3);
          grd.addColorStop(0, U.rgba(pal.body2, 0.85));
          grd.addColorStop(0.65, U.rgba(pal.base, 0.65));
          grd.addColorStop(1, U.rgba(pal.accent, 0));
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.moveTo(head.x - head.tx * head.r * 0.5, head.y - head.ty * head.r * 0.5);
          ctx.bezierCurveTo(head.x - head.r * 0.8, head.y + s * head.r * 0.8, head.x - head.r * 1.7, head.y + s * head.r * 1.0, head.x - head.r * 2.1, head.y + s * head.r * 1.45);
          ctx.bezierCurveTo(head.x - head.r * 1.2, head.y + s * head.r * 0.5, head.x - head.r * 0.7, head.y + s * head.r * 0.2, head.x, head.y);
          ctx.closePath(); ctx.fill();
        }
      }
      // 中央层叠甲片：每片都是独立的紫蓝护甲，不依赖外轮廓
      const plateStep = stage >= 6 ? 3 : stage >= 4 ? 4 : 6;
      for (let i = 3; i < n - 2; i += plateStep) {
        const p = points[i];
        const ang = Math.atan2(p.ty, p.tx);
        const w = p.r * (0.9 + detail * 0.45);
        const h = p.r * (0.82 + (i % 3) * 0.12);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        const plate = ctx.createLinearGradient(0, -h, 0, h);
        plate.addColorStop(0, U.rgba(pal.light, 0.3));
        plate.addColorStop(0.28, U.rgba(pal.base, 0.92));
        plate.addColorStop(0.78, U.rgba(pal.body2, 0.98));
        plate.addColorStop(1, U.rgba(pal.dark, 0.95));
        ctx.fillStyle = plate;
        ctx.beginPath();
        ctx.moveTo(w * 0.62, 0);
        ctx.bezierCurveTo(w * 0.34, -h * 0.98, -w * 0.35, -h * 0.88, -w * 0.7, -h * 0.42);
        ctx.quadraticCurveTo(-w * 0.78, 0, -w * 0.7, h * 0.42);
        ctx.bezierCurveTo(-w * 0.35, h * 0.88, w * 0.34, h * 0.98, w * 0.62, 0);
        ctx.closePath(); ctx.fill();
        // 中央脊线与青晶
        const ridge = ctx.createLinearGradient(0, -h * 0.9, 0, h * 0.9);
        ridge.addColorStop(0, U.rgba('#f2ffff', 0.35));
        ridge.addColorStop(0.45, U.rgba(pal.accent, 0.22));
        ridge.addColorStop(1, U.rgba(pal.accent, 0.02));
        ctx.fillStyle = ridge;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0); ctx.lineTo(-w * 0.15, -h * 0.18); ctx.lineTo(-w * 0.38, 0); ctx.lineTo(-w * 0.15, h * 0.18); ctx.closePath(); ctx.fill();
        if (i % (plateStep * 2) === 3) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = U.rgba(pal.accent, 0.45 + detail * 0.2);
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.18, 0, U.TAU); ctx.fill();
          ctx.fillStyle = U.rgba('#eaffff', 0.85);
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.07, 0, U.TAU); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.restore();
      }
      // 两侧扇形鳍骨：多层膜片 + 青晶鳍根
      const fanStep = stage >= 6 ? 7 : stage >= 4 ? 10 : 14;
      for (let i = 5; i < n - 3; i += fanStep) {
        const p = points[i];
        for (let side = -1; side <= 1; side += 2) {
          const blades = stage >= 6 ? 3 : 2;
          for (let b = 0; b < blades; b += 1) {
            const reach = p.r * (1.4 + detail * 1.25) * (1 - b * 0.16);
            const ox = p.nx * side * p.r * 0.42;
            const oy = p.ny * side * p.r * 0.42;
            const tipX = p.x + ox + p.nx * side * reach - p.tx * p.r * (0.2 + b * 0.32);
            const tipY = p.y + oy + p.ny * side * reach - p.ty * p.r * (0.2 + b * 0.32);
            const fan = ctx.createLinearGradient(p.x + ox, p.y + oy, tipX, tipY);
            fan.addColorStop(0, U.rgba(pal.body2, 0.96));
            fan.addColorStop(0.48, U.rgba(pal.base, 0.86));
            fan.addColorStop(0.82, U.rgba(pal.accent, 0.34));
            fan.addColorStop(1, U.rgba(pal.accent, 0.03));
            ctx.fillStyle = fan;
            ctx.beginPath();
            ctx.moveTo(p.x - p.tx * p.r * 0.24, p.y - p.ty * p.r * 0.24);
            ctx.quadraticCurveTo(
              p.x + ox + p.nx * side * reach * 0.45 - p.tx * p.r * 0.55,
              p.y + oy + p.ny * side * reach * 0.45 - p.ty * p.r * 0.55,
              tipX, tipY
            );
            ctx.quadraticCurveTo(
              p.x + ox + p.nx * side * reach * 0.22 + p.tx * p.r * 0.3,
              p.y + oy + p.ny * side * reach * 0.22 + p.ty * p.r * 0.3,
              p.x + p.tx * p.r * 0.24, p.y + p.ty * p.r * 0.24
            );
            ctx.closePath(); ctx.fill();
            // 鳍膜内的青色细光，使用填充而非描边
            ctx.fillStyle = U.rgba(pal.accent, 0.12);
            ctx.beginPath();
            ctx.moveTo(p.x + ox * 0.2, p.y + oy * 0.2);
            ctx.lineTo(tipX - p.nx * side * reach * 0.12, tipY - p.ny * side * reach * 0.12);
            ctx.lineTo(tipX + p.tx * p.r * 0.08, tipY + p.ty * p.r * 0.08);
            ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = U.rgba(pal.accent, 0.62);
          ctx.beginPath();
          ctx.ellipse(p.x + p.nx * side * p.r * 0.55, p.y + p.ny * side * p.r * 0.55, p.r * 0.2, p.r * 0.11, Math.atan2(p.ty, p.tx), 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    _drawDragonLimbs(ctx, snake, points, time) {
      const pf = artProfile(snake);
      const stage = pf.stage;
      if (stage < 3 || points.length < 8) return;
      // 幽影龙脉无实体爪：靠兜帽、触须与滑行维持「冥龙」轮廓。
      if (pf.kind === 'player' && pf.formId === 'wraith') return;
      const palette = pf.pal;
      const form = pf.kind === 'player' ? pf.formId : 'npc';
      const clawColor = form === 'forest'
        ? palette.accent
        : form === 'magma'
          ? (palette.core || palette.eye)
          : form === 'storm'
            ? palette.light
            : form === 'atomic'
              ? palette.accent
              : (snake.skin ? snake.skin.accent : palette.light);
      const n = points.length;
      const fractions = stage >= 4 ? [0.1, 0.18, 0.43, 0.52] : [0.13, 0.47];
      const growBase = stage >= 4 ? 1.32 : 0.62;
      const grow = form === 'atomic'
        ? growBase * 1.22
        : form === 'magma'
          ? growBase * 1.1
          : form === 'forest'
            ? growBase * 0.92
            : form === 'storm'
              ? growBase * 0.86
              : growBase;
      const clawReach = form === 'storm' ? 1.05 : form === 'atomic' ? 0.9 : 0.8;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < fractions.length; i += 1) {
        const p = points[Math.round(fractions[i] * (n - 1))];
        if (!p) continue;
        const side = i % 2 === 0 ? 1 : -1;
        const baseX = p.x + p.nx * side * p.r * 0.58;
        const baseY = p.y + p.ny * side * p.r * 0.58;
        const footX = baseX + p.nx * side * p.r * (2.5 * grow) - p.tx * p.r * 0.7 * grow;
        const footY = baseY + p.ny * side * p.r * (2.5 * grow) - p.ty * p.r * 0.7 * grow;
        const midX = baseX + p.nx * side * p.r * 1.05 * grow - p.tx * p.r * 0.16;
        const midY = baseY + p.ny * side * p.r * 1.05 * grow - p.ty * p.r * 0.16;
        ctx.globalAlpha = stage >= 4 ? 0.9 : 0.7;
        ctx.strokeStyle = U.rgba(palette.body2, 0.9);
        ctx.lineWidth = Math.max(2.4, p.r * 0.55 * grow);
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(midX, midY, footX, footY);
        ctx.stroke();
        ctx.strokeStyle = U.rgba(palette.light, 0.5);
        ctx.lineWidth = Math.max(0.8, p.r * 0.12);
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(midX, midY, footX, footY);
        ctx.stroke();
        // 关节与足端的元素光。
        if (form === 'atomic') {
          ctx.fillStyle = U.rgba(palette.accent, 0.85);
          ctx.beginPath();
          ctx.arc(midX, midY, Math.max(1, p.r * 0.11), 0, U.TAU);
          ctx.fill();
          ctx.fillStyle = U.rgba(palette.core || palette.eye, 0.9);
          ctx.beginPath();
          ctx.arc(footX, footY, Math.max(1.2, p.r * 0.15), 0, U.TAU);
          ctx.fill();
        } else if (form === 'forest') {
          const ang = Math.atan2(footY - midY, footX - midX);
          drawLeaf(ctx, footX, footY, ang, p.r * 0.6, p.r * 0.22,
            U.rgba(palette.body2, 0.85), U.rgba(palette.accent, 0.65), 0.7);
        } else if (form === 'storm') {
          ctx.strokeStyle = U.rgba(palette.accent, 0.45);
          ctx.lineWidth = 0.9;
          drawLightning(ctx, midX, midY, footX, footY, 3, p.r * 0.2, i + pf.seed,
            U.rgba(palette.accent, 0.5), Math.max(0.7, p.r * 0.06));
        }
        const footAng = Math.atan2(footY - midY, footX - midX);
        ctx.strokeStyle = U.rgba(clawColor, 0.9);
        ctx.lineWidth = Math.max(0.9, p.r * 0.1);
        for (let c = -1; c <= 1; c += 1) {
          const spread = c * 0.34;
          const dx = Math.cos(footAng + spread);
          const dy = Math.sin(footAng + spread);
          ctx.beginPath();
          ctx.moveTo(footX, footY);
          ctx.quadraticCurveTo(footX + dx * p.r * 0.45, footY + dy * p.r * 0.45, footX + dx * p.r * 0.8 * clawReach - p.tx * p.r * 0.25, footY + dy * p.r * 0.8 * clawReach - p.ty * p.r * 0.25);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    _drawDorsalRidge(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.stage < 2 || points.length < 6) return;
      if (pf.kind === 'player') {
        this._formDorsal(ctx, snake, points, time, pf);
        return;
      }
      const palette = pf.pal;
      const color = palette.accent;
      const grow = pf.stage >= 4 ? 1.2 : pf.stage === 3 ? 0.85 : 0.55;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = U.rgba(color, pf.stage >= 4 ? 0.7 : 0.34);
      ctx.lineWidth = Math.max(1.3, snake.radius * 0.18);
      for (let i = 2; i < points.length - 2; i += 4) {
        const p = points[i];
        const side = i % 8 === 2 ? 1 : -1;
        const size = p.r * 0.62 * grow;
        ctx.beginPath();
        ctx.moveTo(p.x + p.nx * side * p.r * 0.2, p.y + p.ny * side * p.r * 0.2);
        ctx.lineTo(p.x - p.tx * size, p.y - p.ty * size);
        ctx.lineTo(p.x + p.nx * side * p.r * 0.55, p.y + p.ny * side * p.r * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawChineseAntlers(ctx, snake, R, time, stage) {
      if (stage < 3) return;
      const palette = artPalette(snake);
      const skin = snake.skin;
      const color = skin ? skin.accent : palette.accent;
      const light = skin ? skin.breathA : palette.light;
      const outline = U.rgba(palette.dark, 0.8);
      ctx.save();
      if (stage === 3) {
        for (const side of [-1, 1]) {
          drawTaperedHorn(ctx, -0.24 * R, side * 0.48 * R, -0.92 * R, side * 0.9 * R, R * 0.08, color, outline);
        }
      } else {
        for (const side of [-1, 1]) {
          drawTaperedHorn(ctx, -0.28 * R, side * 0.5 * R, -0.86 * R, side * 1.22 * R, R * 0.16, color, outline);
          drawTaperedHorn(ctx, -0.8 * R, side * 1.14 * R, -1.36 * R, side * 1.52 * R, R * 0.11, color, outline);
          drawTaperedHorn(ctx, -0.66 * R, side * 1.02 * R, -0.54 * R, side * 1.68 * R, R * 0.08, light, outline);
          drawTaperedHorn(ctx, -1.2 * R, side * 1.38 * R, -1.72 * R, side * 1.76 * R, R * 0.06, light, outline);
        }
        drawTaperedHorn(ctx, 0.18 * R, 0, -0.62 * R, 0, R * 0.08, light, outline);
      }
      ctx.restore();
    },

    _drawDragonBeard(ctx, snake, R, time) {
      const pf = artProfile(snake);
      const stage = pf.stage;
      if (stage < 3) return;
      const palette = pf.pal;
      const skin = snake.skin;
      const color = skin ? skin.accent : palette.accent;
      const light = skin ? skin.breathA : palette.light;
      const strands = stage >= 4 ? 3 : 1;
      const sway = Math.sin(time * 2 + snake.phaseSeed) * R * 0.08;
      ctx.save();
      ctx.globalAlpha = stage >= 4 ? 0.52 : 0.32;
      for (const side of [-1, 1]) {
        for (let i = 0; i < strands; i += 1) {
          const y = side * (0.28 + i * 0.12) * R;
          ctx.strokeStyle = U.rgba(i % 2 ? light : color, 0.8);
          ctx.lineWidth = Math.max(0.8, R * (0.045 - i * 0.008));
          ctx.beginPath();
          ctx.moveTo(1.1 * R, y);
          ctx.bezierCurveTo(0.9 * R, side * (0.95 + i * 0.22) * R, 0.5 * R + sway, side * (1.32 + i * 0.34) * R, 0.2 * R + sway, side * (1.55 + i * 0.4) * R);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    _drawScales(ctx, snake, points, time) {
      const pf = artProfile(snake);
      const palette = pf.pal;
      const stage = pf.stage;
      const form = pf.kind === 'player' ? pf.formId : 'npc';
      const charged = snake.breathCharging || snake.breathActive;
      const n = points.length;
      if (n < 3) return;
      const armored = stage >= 3;
      const full = stage >= 6;
      const scaleDeep = U.mixHex(palette.dark, palette.body2, form === 'atomic' ? 0.12 : 0.22);
      const scaleMid = U.mixHex(palette.body2, palette.dark, 0.28);
      const scaleBase = palette.dark;
      const edgeTint = form === 'forest'
        ? U.mixHex(palette.accent, palette.light, 0.5)
        : form === 'magma'
          ? U.mixHex(palette.accent, palette.light, 0.35)
          : form === 'storm'
            ? palette.light
            : form === 'wraith'
              ? U.mixHex(palette.accent, '#ffffff', 0.3)
              : form === 'atomic'
                ? U.mixHex(palette.accent, '#ffffff', 0.4)
                : palette.light;
      const rows = form === 'wraith' ? (stage >= 5 ? 2 : 1) : (stage >= 2 ? 3 : 1);
      const step = Math.ceil((stage >= 4 ? 3 : stage >= 2 ? 4 : 6) * (this._perf ? 1.3 : 1));
      ctx.save();
      const bodyPath = this._bodyPath(points, 0, 0);
      ctx.clip(bodyPath);

      // 硬质鳞甲：每一片都是独立的盾形鳞板，带高光边与金属暗面。
      for (let i = 2; i < n - 1; i += step) {
        const p = points[i];
        const angle = Math.atan2(p.ty, p.tx);
        const size = p.r * (stage >= 4 ? 0.44 : stage >= 2 ? 0.4 : 0.3);
        for (let row = -1; row <= 1; row += 1) {
          if (Math.abs(row) > rows - 1) continue;
          const offset = row * p.r * 0.48;
          const stagger = row === 0 ? 0 : (row < 0 ? -1 : 1) * p.r * 0.18;
          const cx = p.x + p.nx * offset - p.tx * (p.r * 0.1 + stagger);
          const cy = p.y + p.ny * offset - p.ty * (p.r * 0.1 + stagger);
          const w = size * 0.95;
          const h = size * (0.6 + (1 - Math.abs(row)) * 0.08);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(w, 0);
          ctx.quadraticCurveTo(w * 0.3, -h, -w * 0.82, -h * 0.55);
          ctx.quadraticCurveTo(-w, 0, -w * 0.82, h * 0.55);
          ctx.quadraticCurveTo(w * 0.3, h, w, 0);
          ctx.closePath();
          ctx.fillStyle = row === 0
            ? U.rgba(scaleDeep, armored ? (full ? 0.86 : 0.74) : 0.34)
            : U.rgba(scaleMid, armored ? (full ? 0.6 : 0.48) : 0.22);
          ctx.fill();
          ctx.strokeStyle = U.rgba(U.darken(palette.dark, 0.18), armored ? 0.58 : 0.38);
          ctx.lineWidth = Math.max(0.9, size * 0.1);
          ctx.stroke();
          ctx.strokeStyle = U.rgba(edgeTint, armored ? (full ? 0.88 : 0.72) : 0.32);
          ctx.lineWidth = armored ? Math.max(0.6, size * 0.06) : 0.5;
          ctx.stroke();
          // 金属鳞片的硬高光边，与柔软头部形成质感对比。
          ctx.strokeStyle = U.rgba(edgeTint, armored ? 0.78 : 0.32);
          ctx.lineWidth = Math.max(0.6, size * 0.055);
          ctx.beginPath();
          ctx.moveTo(-w * 0.42, -h * 0.22);
          ctx.lineTo(w * 0.6, -h * 0.42);
          ctx.stroke();
          if (armored) {
            ctx.strokeStyle = U.rgba(palette.accent, 0.24);
            ctx.beginPath();
            ctx.moveTo(-w * 0.66, 0);
            ctx.lineTo(w * 0.35, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 两侧硬质刃鳞：从鳞片边缘直接刺出，越接近神龙越密越长。
      const edgeBladeStep = n > 190 ? 8 : stage >= 4 ? 5 : 7;
      for (let i = 3; i < n - 2; i += edgeBladeStep) {
        const p = points[i];
        const reach = p.r * (stage >= 6 ? 0.72 : stage >= 4 ? 0.48 : 0.32);
        const back = p.r * (stage >= 6 ? 0.5 : 0.34);
        for (const side of [-1, 1]) {
          const bx = p.x + p.nx * side * p.r * 0.78;
          const by = p.y + p.ny * side * p.r * 0.78;
          const tx = bx + p.nx * side * reach - p.tx * back;
          const ty = by + p.ny * side * reach - p.ty * back;
          ctx.beginPath();
          ctx.moveTo(bx - p.tx * p.r * 0.3, by - p.ty * p.r * 0.3);
          ctx.lineTo(tx, ty);
          ctx.lineTo(bx + p.tx * p.r * 0.24, by + p.ty * p.r * 0.24);
          ctx.closePath();
          ctx.fillStyle = U.rgba(palette.dark, stage >= 4 ? 0.82 : 0.42);
          ctx.fill();
          ctx.strokeStyle = U.rgba(edgeTint, stage >= 4 ? 0.68 : 0.34);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      // 硬质横向甲环：把身体切成有厚度的金属节段，强化“蛇身坚硬”的质感。
      const bandStep = full ? 7 : armored ? 10 : 14;
      for (let i = 4; i < n - 2; i += bandStep) {
        const p = points[i];
        ctx.strokeStyle = U.rgba(U.darken(palette.dark, 0.1), 0.6);
        ctx.lineWidth = Math.max(2, p.r * 0.3);
        ctx.beginPath();
        ctx.moveTo(p.x + p.nx * p.r * 0.9, p.y + p.ny * p.r * 0.9);
        ctx.lineTo(p.x - p.nx * p.r * 0.9, p.y - p.ny * p.r * 0.9);
        ctx.stroke();
        ctx.strokeStyle = U.rgba(edgeTint, full ? 0.48 : 0.34);
        ctx.lineWidth = Math.max(0.6, p.r * 0.045);
        ctx.beginPath();
        ctx.moveTo(p.x + p.nx * p.r * 0.78, p.y + p.ny * p.r * 0.78);
        ctx.lineTo(p.x - p.nx * p.r * 0.78, p.y - p.ny * p.r * 0.78);
        ctx.stroke();
      }
      // 左右硬边反光，像金属甲壳的边缘。
      if (armored) {
        for (const side of [-1, 1]) {
          ctx.strokeStyle = U.rgba(edgeTint, full ? 0.45 : 0.26);
          ctx.lineWidth = Math.max(0.8, snake.radius * 0.04);
          ctx.beginPath();
          for (let i = 2; i < n - 1; i += 2) {
            const p = points[i];
            const x = p.x + p.nx * side * p.r * 0.94;
            const y = p.y + p.ny * side * p.r * 0.94;
            if (i === 2) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();

      // 充能时鳞甲缝隙透出龙息光，让硬质身体仍有能量感。
      if (charged) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.1 + (snake.dragonCharge || 0) * 0.13;
        ctx.strokeStyle = snake.skin ? (snake.skin.breathB || pf.aura) : pf.aura;
        ctx.lineWidth = Math.max(2.5, snake.radius * 0.22);
        ctx.stroke(bodyPath);
        ctx.restore();
      }
    },

    _drawMane(ctx, snake, R, time) {
      const palette = snake.palette;
      const stage = snake.evolutionStage || 0;
      const fill = snake.skin ? snake.skin.accent : palette.light;
      const soft = snake.skin ? snake.skin.aura : palette.accent;
      const layers = stage >= 4 ? 3 : stage >= 2 ? 2 : 1;
      const sway = Math.sin(time * 2.2 + snake.phaseSeed) * R * 0.09;
      ctx.save();
      for (let layer = 0; layer < layers; layer += 1) {
        ctx.globalAlpha = (stage >= 4 ? 0.58 : 0.4) - layer * 0.08;
        for (const side of [-1, 1]) {
          const y = side * (0.44 + layer * 0.12) * R;
          const reach = (1.7 + layer * 0.42 + (stage >= 4 ? 0.35 : 0)) * R;
          ctx.beginPath();
          ctx.moveTo(-0.12 * R, y);
          ctx.bezierCurveTo(-0.5 * R, side * (0.96 + layer * 0.16) * R, -1.15 * R, side * 1.1 * R + sway, -reach, side * 0.9 * R + sway);
          ctx.bezierCurveTo(-0.78 * R, side * 0.62 * R, -0.36 * R, side * 0.34 * R, -0.12 * R, y);
          ctx.closePath();
          ctx.fillStyle = U.rgba(layer % 2 ? soft : fill, 0.55);
          ctx.fill();
          ctx.strokeStyle = U.rgba(palette.dark, 0.38);
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    _drawOpenMaw(ctx, snake, R, time) {
      const charge = U.clamp01(snake.dragonCharge || 0);
      const active = !!snake.breathActive;
      const glow = active ? 1 : 0.45 + charge * 0.55;
      const color = snake.skin ? snake.skin.breathA : '#fff0b8';
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0.92 * R, -0.34 * R);
      ctx.quadraticCurveTo(1.7 * R, -0.52 * R, 2.05 * R, 0);
      ctx.quadraticCurveTo(1.7 * R, 0.52 * R, 0.92 * R, 0.34 * R);
      ctx.quadraticCurveTo(1.36 * R, 0, 0.92 * R, -0.34 * R);
      ctx.closePath();
      ctx.fillStyle = 'rgba(8, 10, 8, 0.94)';
      ctx.fill();
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(1.35 * R, 0, 0, 1.35 * R, 0, R * 0.9);
      grad.addColorStop(0, U.rgba('#ffffff', 0.95 * glow));
      grad.addColorStop(0.3, U.rgba(color, 0.8 * glow));
      grad.addColorStop(1, U.rgba(snake.skin ? snake.skin.breathB : '#ffb35c', 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0.7 * R, -R, R * 1.5, R * 2);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 + glow * 0.35;
      ctx.strokeStyle = U.rgba(color, 0.8);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1.02 * R, -0.3 * R);
      ctx.lineTo(1.62 * R, -0.12 * R);
      ctx.moveTo(1.02 * R, 0.3 * R);
      ctx.lineTo(1.62 * R, 0.12 * R);
      ctx.stroke();
      ctx.restore();
    },

    _drawSteam(ctx, snake, time) {
      const life = U.clamp01((snake.breathSteamTimer || 0) / 1.2);
      if (life <= 0) return;
      const palette = snake.palette;
      const head = snake.nodes[0];
      if (!head) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i += 1) {
        const phase = (time * 0.5 + i * 0.37 + snake.phaseSeed) % 1;
        const angle = snake.angle + (i % 2 ? 0.8 : -0.8);
        const dist = snake.headRadius * (1.2 + phase * 2.2);
        const x = head.x + Math.cos(angle) * dist + Math.sin(time * 2 + i) * 4;
        const y = head.y + Math.sin(angle) * dist - phase * snake.headRadius * 1.8;
        ctx.globalAlpha = life * (1 - phase) * 0.16;
        ctx.fillStyle = i % 2 ? '#e9f5ef' : palette.light;
        ctx.beginPath();
        ctx.arc(x, y, snake.headRadius * (0.25 + phase * 0.5), 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawDragonWhiskers(ctx, snake, R, time, stage) {
      const skin = snake.skin;
      const palette = artPalette(snake);
      const accent = skin ? skin.accent : palette.accent;
      const aura = skin ? skin.breathA : palette.light;
      const grow = stage >= 4 ? 1 : stage === 3 ? 0.7 : 0.42;
      const sway = Math.sin(time * 2.2 + snake.phaseSeed) * R * 0.16;
      const reach = R * (2.0 + grow * 1.65);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const side of [-1, 1]) {
        ctx.globalAlpha = 0.72 + grow * 0.24;
        ctx.strokeStyle = U.rgba(aura, 0.55);
        ctx.lineWidth = Math.max(2.4, R * 0.15);
        ctx.beginPath();
        ctx.moveTo(1.28 * R, side * 0.24 * R);
        ctx.bezierCurveTo(1.65 * R, side * 0.64 * R + sway, reach * 0.82, side * 0.98 * R, reach, side * 1.12 * R - sway);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = U.rgba(accent, 0.88);
        ctx.lineWidth = Math.max(0.9, R * 0.05);
        ctx.beginPath();
        ctx.moveTo(1.28 * R, side * 0.24 * R);
        ctx.bezierCurveTo(1.65 * R, side * 0.64 * R + sway, reach * 0.82, side * 0.98 * R, reach, side * 1.12 * R - sway);
        ctx.stroke();
        // 须尾小卷
        ctx.beginPath();
        ctx.moveTo(reach, side * 1.12 * R - sway);
        ctx.quadraticCurveTo(reach + R * 0.28, side * 1.24 * R, reach + R * 0.14, side * 1.48 * R);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawDragonPearl(ctx, snake, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formCore(ctx, snake, time, pf);
        return;
      }
      const head = snake.nodes[0];
      if (!head) return;
      const R = snake.headRadius;
      const palette = pf.pal;
      const color = palette.light;
      const aura = palette.accent;
      const orbit = time * 0.55 + snake.phaseSeed;
      const px = head.x + Math.cos(orbit) * R * 2.5 - Math.sin(snake.angle) * R * 0.7;
      const py = head.y + Math.sin(orbit) * R * 2.5 + Math.cos(snake.angle) * R * 0.7;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(px, py, 0, px, py, R * 1.3);
      halo.addColorStop(0, U.rgba('#ffffff', 0.9));
      halo.addColorStop(0.22, U.rgba(color, 0.7));
      halo.addColorStop(1, U.rgba(aura, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, R * 1.3, 0, U.TAU);
      ctx.fill();
      ctx.fillStyle = U.rgba('#ffffff', 0.86);
      ctx.beginPath();
      ctx.arc(px, py, R * 0.22, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = U.rgba(aura, 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, R * (0.42 + Math.sin(time * 2.2) * 0.05), orbit, orbit + Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
    },

    _drawMainHead(ctx, snake, time) {
      this._drawHead(ctx, snake, {
        x: snake.x,
        y: snake.y,
        angle: snake.angle,
        scale: 1,
        spectral: false,
        time,
      });
    },

    _drawCyberOverlay(ctx, snake, points, time) {
      const stage = snake.evolutionStage || 0;
      if (stage < 1) return;
      const palette = snake.palette;
      const neon = stage >= 5 ? '#66fbff' : '#4be6ff';
      const hot = snake.skin ? snake.skin.breathB : '#ff5ad4';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const path = this._bodyPath(points, 0, 0);
      ctx.strokeStyle = U.rgba(neon, stage >= 4 ? 0.28 : 0.15);
      ctx.lineWidth = Math.max(0.9, snake.radius * 0.07);
      ctx.stroke(path);

      const step = stage >= 4 ? 4 : 6;
      for (let i = 4; i < points.length - 2; i += step) {
        const p = points[i];
        const side = i % 8 === 0 ? 1 : -1;
        const off = p.r * 0.66 * side;
        const x0 = p.x + p.nx * off;
        const y0 = p.y + p.ny * off;
        const x1 = x0 + p.tx * p.r * 0.34;
        const y1 = y0 + p.ty * p.r * 0.34;
        const x2 = x1 + p.tx * p.r * 0.38 + p.nx * p.r * 0.16 * side;
        const y2 = y1 + p.ty * p.r * 0.38 + p.ny * p.r * 0.16 * side;
        const x3 = x2 + p.tx * p.r * 0.3 - p.nx * p.r * 0.1 * side;
        const y3 = y2 + p.ty * p.r * 0.3 - p.ny * p.r * 0.1 * side;
        ctx.strokeStyle = U.rgba(i % 3 === 0 ? hot : neon, stage >= 4 ? 0.78 : 0.52);
        ctx.lineWidth = Math.max(0.75, p.r * (stage >= 4 ? 0.075 : 0.055));
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
        if (i % 8 === 0) {
          ctx.save();
          ctx.translate(x2, y2);
          ctx.rotate(Math.atan2(p.ty, p.tx));
          ctx.fillStyle = U.rgba(neon, 0.68);
          ctx.fillRect(-p.r * 0.07, -p.r * 0.07, p.r * 0.14, p.r * 0.14);
          ctx.restore();
        }
      }

      // 金属装甲片：越接近真龙越密。
      for (let i = stage >= 4 ? 5 : 7; i < points.length - 2; i += stage >= 4 ? 7 : 10) {
        const p = points[i];
        const side = i % 2 === 0 ? 1 : -1;
        const y = p.r * 0.74 * side;
        ctx.fillStyle = U.rgba(palette.light, stage >= 4 ? 0.12 : 0.07);
        ctx.strokeStyle = U.rgba(neon, stage >= 4 ? 0.5 : 0.28);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x - p.tx * p.r * 0.5 + p.nx * y, p.y - p.ty * p.r * 0.5 + p.ny * y);
        ctx.lineTo(p.x + p.tx * p.r * 0.5 + p.nx * y, p.y + p.ty * p.r * 0.5 + p.ny * y);
        ctx.lineTo(p.x + p.tx * p.r * 0.32 + p.nx * y * 1.38, p.y + p.ty * p.r * 0.32 + p.ny * y * 1.38);
        ctx.lineTo(p.x - p.tx * p.r * 0.32 + p.nx * y * 1.2, p.y - p.ty * p.r * 0.32 + p.ny * y * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawCyberHead(ctx, snake, R, time, stage) {
      const palette = snake.palette;
      const neon = stage >= 4 && snake.skin ? snake.skin.breathA : '#5ff6ff';
      const hot = stage >= 4 && snake.skin ? snake.skin.breathB : '#ff5ad4';
      const pulse = 0.58 + Math.sin(time * 3.4 + snake.phaseSeed) * 0.16;
      // 只在柔软头脸上添加贴皮霓虹纹路，不再覆盖硬质面甲。
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.strokeStyle = U.rgba(neon, 0.3 + pulse * 0.24);
        ctx.lineWidth = Math.max(0.7, R * 0.035);
        ctx.beginPath();
        ctx.moveTo(0.08 * R, side * 0.34 * R);
        ctx.bezierCurveTo(0.42 * R, side * 0.5 * R, 0.86 * R, side * 0.42 * R, 1.36 * R, side * 0.18 * R);
        ctx.stroke();
        ctx.strokeStyle = U.rgba(hot, 0.2 + pulse * 0.18);
        ctx.lineWidth = Math.max(0.6, R * 0.022);
        ctx.beginPath();
        ctx.moveTo(0.2 * R, side * 0.5 * R);
        ctx.quadraticCurveTo(0.7 * R, side * 0.56 * R, 1.12 * R, side * 0.26 * R);
        ctx.stroke();
      }
      ctx.strokeStyle = U.rgba(neon, pulse * 0.5);
      ctx.lineWidth = Math.max(0.6, R * 0.025);
      ctx.beginPath();
      ctx.moveTo(-0.42 * R, 0);
      ctx.quadraticCurveTo(0.18 * R, -0.16 * R, 0.86 * R, 0);
      ctx.stroke();
      ctx.restore();
    },

    _drawBladeArmor(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formArmor(ctx, snake, points, time, pf);
        return;
      }
      const stage = pf.stage;
      if (!points.length || stage < 4) return;
      const palette = pf.pal;
      const edge = palette.light;
      const hot = palette.accent;
      const full = stage >= 6;
      const power = full ? 1 : stage >= 5 ? 0.66 : 0.4;
      const step = (full ? 5 : stage >= 5 ? 6 : 8) + (this._perf ? 1 : 0);
      const longBody = points.length > 190;
      ctx.save();
      for (let i = 4; i < points.length - 3; i += longBody ? step + 2 : step) {
        const p = points[i];
        for (const side of (full ? [-1, 1] : [i % 2 ? 1 : -1])) {
          const baseX = p.x + p.nx * side * p.r * 0.76;
          const baseY = p.y + p.ny * side * p.r * 0.76;
          const baseBack = p.r * (0.5 + power * 0.16);
          const baseFront = p.r * (0.26 + power * 0.1);
          const reach = p.r * (0.72 + power * 0.58);
          const tipX = baseX + p.nx * side * reach - p.tx * p.r * (0.18 + power * 0.2);
          const tipY = baseY + p.ny * side * reach - p.ty * p.r * (0.18 + power * 0.2);
          // 宽底三角刃甲：不是细长尖刺，而是贴着身体张开的刀片。
          ctx.beginPath();
          ctx.moveTo(baseX - p.tx * baseBack, baseY - p.ty * baseBack);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(baseX + p.tx * baseFront, baseY + p.ty * baseFront);
          ctx.closePath();
          ctx.fillStyle = U.rgba(U.darken(palette.dark, 0.16), 0.9);
          ctx.fill();
          ctx.strokeStyle = U.rgba(edge, 0.55 + power * 0.22);
          ctx.lineWidth = full ? 1.2 : 0.85;
          ctx.stroke();
          // 刃脊反光。
          ctx.strokeStyle = U.rgba(hot, 0.23 + power * 0.22);
          ctx.lineWidth = Math.max(0.7, p.r * 0.035);
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          // 内侧叠一层暗色小刃，让鳞甲有层次。
          if (full) {
            ctx.beginPath();
            ctx.moveTo(baseX - p.tx * baseBack * 0.55, baseY - p.ty * baseBack * 0.55);
            ctx.lineTo(baseX + p.nx * side * p.r * 0.8, baseY + p.ny * side * p.r * 0.8);
            ctx.lineTo(baseX + p.tx * baseFront * 0.5, baseY + p.ty * baseFront * 0.5);
            ctx.closePath();
            ctx.fillStyle = U.rgba(palette.body2, 0.5);
            ctx.fill();
            ctx.strokeStyle = U.rgba(edge, 0.22);
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
      // 颈肩大刃：像披甲一样向外张开，而不是针状。
      if (stage >= 5) {
        for (let i = 1; i <= (full ? 5 : 2); i += 1) {
          const p = points[Math.min(points.length - 1, i + 1)];
          const side = i % 2 ? 1 : -1;
          const base = p.r * 0.9;
          const tip = p.r * (full ? 1.55 : 1.15);
          const back = p.r * (full ? 0.72 : 0.5);
          const front = p.r * 0.42;
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * base * side - p.tx * back, p.y + p.ny * base * side - p.ty * back);
          ctx.lineTo(p.x + p.nx * tip * side - p.tx * p.r * 0.18, p.y + p.ny * tip * side - p.ty * p.r * 0.18);
          ctx.lineTo(p.x + p.nx * base * 1.08 * side + p.tx * front, p.y + p.ny * base * 1.08 * side + p.ty * front);
          ctx.closePath();
          ctx.fillStyle = U.rgba(palette.dark, 0.92);
          ctx.fill();
          ctx.strokeStyle = U.rgba(edge, 0.72);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    _drawSaintCrown(ctx, snake, R, time) {
      const gold = '#ffd76a';
      const ivory = '#fffbe8';
      const deep = '#5a4218';
      const pulse = 0.82 + Math.sin(time * 2.4 + snake.phaseSeed) * 0.12;
      ctx.save();
      // 背后的圣光环：三重金环 + 放射光。
      ctx.globalCompositeOperation = 'lighter';
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.globalAlpha = (0.22 - ring * 0.05) * pulse;
        ctx.strokeStyle = ring === 1 ? ivory : gold;
        ctx.lineWidth = Math.max(1, R * (0.07 - ring * 0.018));
        ctx.beginPath();
        ctx.ellipse(-0.2 * R, 0, R * (1.35 + ring * 0.32), R * (1.08 + ring * 0.24), 0, 0, U.TAU);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * U.TAU + time * 0.16;
        ctx.globalAlpha = 0.1 + 0.05 * Math.sin(time * 3 + i);
        ctx.strokeStyle = i % 3 ? gold : ivory;
        ctx.lineWidth = Math.max(0.6, R * 0.026);
        ctx.beginPath();
        ctx.moveTo(-0.18 * R + Math.cos(a) * R * 1.35, Math.sin(a) * R * 1.05);
        ctx.lineTo(-0.18 * R + Math.cos(a) * R * 2.0, Math.sin(a) * R * 1.6);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // 黄金圣冠。
      for (let i = -3; i <= 3; i += 1) {
        const baseY = i * 0.2 * R;
        const tipY = i * 0.28 * R;
        ctx.beginPath();
        ctx.moveTo(-0.55 * R, baseY);
        ctx.lineTo(-0.82 * R, tipY);
        ctx.lineTo(-0.36 * R, baseY + 0.03 * R);
        ctx.closePath();
        ctx.fillStyle = U.rgba(deep, 0.8);
        ctx.fill();
        ctx.strokeStyle = U.rgba(gold, 0.86);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      // 额前圣徽。
      ctx.fillStyle = U.rgba(ivory, 0.92);
      ctx.strokeStyle = U.rgba(gold, 0.9);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * U.TAU + time * 0.25;
        const rr = i % 2 ? R * 0.06 : R * 0.14;
        const x = 0.22 * R + Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },

    _drawDivineCrest(ctx, snake, R, time) {
      const cyan = '#9ffcff';
      const magenta = '#ff9df2';
      const gold = '#ffe38a';
      const ivory = '#fffbe8';
      const pulse = 0.82 + Math.sin(time * 2.2 + snake.phaseSeed) * 0.12;
      ctx.save();
      // 多重宇宙神环：交替冷青、洋红和金色，缓慢反向旋转。
      ctx.globalCompositeOperation = 'lighter';
      for (let ring = 0; ring < 5; ring += 1) {
        const color = ring % 3 === 0 ? cyan : ring % 3 === 1 ? magenta : gold;
        ctx.globalAlpha = (0.2 - ring * 0.025) * pulse;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, R * (0.055 - ring * 0.007));
        ctx.beginPath();
        ctx.ellipse(-0.18 * R, 0, R * (1.45 + ring * 0.3), R * (1.08 + ring * 0.2), 0.12 * Math.sin(time * 0.4 + ring), 0, U.TAU);
        ctx.stroke();
        const spin = time * (ring % 2 ? -0.35 : 0.42) + ring;
        ctx.globalAlpha = 0.32 - ring * 0.04;
        ctx.lineWidth = Math.max(0.7, R * 0.02);
        ctx.beginPath();
        ctx.arc(-0.18 * R, 0, R * (1.3 + ring * 0.25), spin, spin + 1.7);
        ctx.stroke();
      }
      // 神龙冠刃：左右各五片，上挑角度更夸张。
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i += 1) {
          const rootX = (-0.05 - i * 0.17) * R;
          const rootY = side * (0.08 + i * 0.115) * R;
          const tipX = (-0.7 - i * 0.3) * R;
          const tipY = side * (0.42 + i * 0.28) * R + Math.sin(time * 2.1 + i) * R * 0.05;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.moveTo(rootX, rootY);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(rootX - R * 0.12, rootY + side * R * 0.1);
          ctx.closePath();
          ctx.fillStyle = U.rgba(i % 2 ? '#06131f' : '#1a2038', 0.9);
          ctx.fill();
          ctx.strokeStyle = U.rgba(i % 3 === 0 ? magenta : i % 3 === 1 ? cyan : gold, 0.9);
          ctx.lineWidth = 1.1;
          ctx.stroke();
          // 冠刃内的星线。
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = U.rgba(ivory, 0.8);
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.moveTo(rootX - R * 0.05, rootY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
        }
      }
      // 额前神辉菱晶。
      ctx.globalAlpha = 0.9;
      const gem = ctx.createRadialGradient(0.24 * R, 0, 0, 0.24 * R, 0, R * 0.23);
      gem.addColorStop(0, ivory);
      gem.addColorStop(0.4, cyan);
      gem.addColorStop(1, U.rgba(magenta, 0));
      ctx.fillStyle = gem;
      ctx.beginPath();
      ctx.arc(0.24 * R, 0, R * 0.2, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = U.rgba(gold, 0.85);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * U.TAU + time * 0.3;
        const rr = i % 2 ? R * 0.055 : R * 0.17;
        const x = 0.24 * R + Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      // 星屑环绕。
      for (let i = 0; i < 14; i += 1) {
        const a = time * 0.2 + i * (U.TAU / 14);
        const radius = R * (1.6 + (i % 3) * 0.45);
        ctx.globalAlpha = (0.12 + (i % 4) * 0.04) * pulse;
        ctx.fillStyle = i % 3 === 0 ? magenta : i % 3 === 1 ? cyan : gold;
        ctx.beginPath();
        ctx.arc(-0.18 * R + Math.cos(a) * radius, Math.sin(a) * radius * 0.82, Math.max(0.6, R * 0.035), 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawSoftNeck(ctx, snake, R, time) {
      const pf = artProfile(snake);
      const palette = pf.pal;
      const warm = pf.kind === 'player' ? pf.aura : palette.light;
      const base = palette.base;
      ctx.save();
      const grad = ctx.createRadialGradient(-0.5 * R, 0, R * 0.08, -0.55 * R, 0, R * 1.35);
      grad.addColorStop(0, U.rgba(warm, pf.stage >= 6 ? 0.44 : 0.34));
      grad.addColorStop(0.46, U.rgba(base, pf.stage >= 6 ? 0.36 : 0.3));
      grad.addColorStop(1, U.rgba(palette.dark, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(-0.52 * R, 0, R * 1.28, R * 0.92, 0, 0, U.TAU);
      ctx.fill();
      // 柔颈褶皱：头部与硬质鳞甲身体之间的软过渡。
      ctx.strokeStyle = U.rgba(palette.light, 0.13);
      ctx.lineWidth = Math.max(0.7, R * 0.025);
      for (let i = 0; i < 2; i += 1) {
        ctx.beginPath();
        ctx.ellipse(-0.42 * R, 0, R * (0.62 + i * 0.2), R * (0.46 + i * 0.14), 0, -1.1, 1.1);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawHead(ctx, snake, options) {
      const o = options;
      const pf = artProfile(snake);
      const evoStage = pf.stage;
      const headStageScale = evoStage >= 7 ? 1.48 : evoStage >= 6 ? 1.38 : evoStage >= 5 ? 1.24 : evoStage >= 4 ? 1.12 : evoStage === 3 ? 1.07 : 1;
      const R = snake.headRadius * (o.scale || 1) * (1 + Math.max(0, evoStage - 2) * 0.045) * headStageScale;
      const palette = pf.pal;
      const skin = snake.skin;
      const time = o.time;
      ctx.save();

      // 阴影与光环放在局部变换之外。
      ctx.save();
      ctx.translate(o.x + R * 0.2, o.y + R * 0.32);
      ctx.rotate(o.angle);
      ctx.fillStyle = 'rgba(1, 9, 7, 0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.25, R * 0.82, 0, 0, U.TAU);
      ctx.fill();
      ctx.restore();

      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle);
      if (o.spectral) ctx.globalAlpha *= 0.88;

      // 眼下/侧面的小光饰，让头部有层次但不破坏轮廓。
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.ellipse(0.24 * R, 0, R * 1.47, R * 1.1, 0, 0, U.TAU);
      ctx.fill();
      ctx.restore();

      const iron = snake.isIronHead && !o.tail && !o.extra;
      const frost = snake.hasBuff('slow');
      const headPath = makeHeadPath(R, pf.headPath);
      const gradient = ctx.createLinearGradient(-R, 0, R * 1.55, 0);
      if (iron) {
        gradient.addColorStop(0, '#2d414f');
        gradient.addColorStop(0.3, '#7993a2');
        gradient.addColorStop(0.62, '#aec3ce');
        gradient.addColorStop(0.84, '#d3e4e9');
        gradient.addColorStop(1, '#93aeb8');
      } else {
        gradient.addColorStop(0, U.darken(palette.body2, 0.28));
        gradient.addColorStop(0.25, palette.base);
        gradient.addColorStop(0.68, palette.body2);
        gradient.addColorStop(1, palette.light);
      }

      // 柔软的颈部先铺一层，和硬质鳞甲身体形成质感分界。
      if (!iron && !o.tail) this._drawSoftNeck(ctx, snake, R, time);

      // 圣龙圣冠 / 神龙神辉冠 / 龙角 / 外鬓 / 颈伞放在头部后方。
      if (pf.kind === 'player') {
        this._formHeadBack(ctx, snake, R, time, pf, o);
      } else {
        if (evoStage >= 7) this._drawDivineCrest(ctx, snake, R, time);
        else if (evoStage === 6) this._drawSaintCrown(ctx, snake, R, time);
        if (evoStage >= 3) this._drawChineseAntlers(ctx, snake, R, time, evoStage);
        if (snake.mane) this._drawMane(ctx, snake, R, time);
        this._drawHeadOrnamentsBack(ctx, snake, R, iron, frost);

        // 眼镜蛇的颈伞。
        if (snake.headStyle === 'cobra') {
          ctx.save();
          ctx.globalAlpha *= 0.42;
          ctx.fillStyle = palette.body2;
          ctx.beginPath();
          ctx.moveTo(-0.7 * R, 0);
          ctx.bezierCurveTo(-1.35 * R, -1.3 * R, 0.25 * R, -1.55 * R, 0.5 * R, -0.78 * R);
          ctx.bezierCurveTo(0.2 * R, -0.58 * R, 0.2 * R, 0.58 * R, 0.5 * R, 0.78 * R);
          ctx.bezierCurveTo(0.25 * R, 1.55 * R, -1.35 * R, 1.3 * R, -0.7 * R, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = U.rgba(palette.dark, 0.44);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
        // NPC 物种角冠 / 背鳍 / 棘刺（低阶才有意义；高阶已进入通用龙化）。
        if (evoStage < 4) this._speciesHeadBack(ctx, snake, R, time, pf);
      }

      if (iron) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 + Math.sin(time * 4.2) * 0.05;
        ctx.strokeStyle = '#bfe9ff';
        ctx.lineWidth = 9;
        ctx.stroke(headPath);
        ctx.restore();
      }
      ctx.fillStyle = gradient;
      ctx.fill(headPath);
      if (!(snake.skin && snake.skin.id === 'atomic')) {
        ctx.strokeStyle = iron
          ? '#f2fbff'
          : pf.stage >= 6
            ? U.rgba(palette.light, 0.85)
            : U.rgba(palette.dark, 0.58);
        ctx.lineWidth = iron ? 3.1 : pf.stage >= 6 ? 1.6 : 1.35;
        ctx.stroke(headPath);
      }
      if (iron) {
        ctx.strokeStyle = 'rgba(121, 189, 222, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke(headPath);
      }

      // 柔软头皮的湿润高光与下颌软肉，和身体的金属鳞甲形成强对比。
      if (!iron) {
        ctx.save();
        ctx.clip(headPath);
        const gloss = ctx.createRadialGradient(0.62 * R, -0.2 * R, R * 0.04, 0.22 * R, 0, R * 1.55);
        gloss.addColorStop(0, U.rgba(palette.light, 0.4));
        gloss.addColorStop(0.34, U.rgba(palette.base, 0.18));
        gloss.addColorStop(1, U.rgba(palette.base, 0));
        ctx.fillStyle = gloss;
        ctx.fillRect(-2.4 * R, -1.4 * R, 4.8 * R, 2.8 * R);
        ctx.strokeStyle = U.rgba(palette.light, 0.16);
        ctx.lineWidth = Math.max(0.7, R * 0.028);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-0.5 * R, side * 0.18 * R);
          ctx.bezierCurveTo(0.1 * R, side * 0.44 * R, 0.86 * R, side * 0.38 * R, 1.42 * R, side * 0.16 * R);
          ctx.stroke();
        }
        ctx.restore();
        // 头部外缘软光，避免像金属一样硬切边。
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.065 + Math.sin(time * 2.2 + snake.phaseSeed) * 0.015;
        ctx.strokeStyle = pf.kind === 'player' ? pf.aura : skin ? skin.aura : palette.light;
        ctx.lineWidth = Math.max(1.5, R * (pf.stage >= 6 ? 0.2 : 0.16));
        ctx.stroke(headPath);
        ctx.restore();
      }

      // 头部暗色顶甲。
      ctx.save();
      ctx.clip(headPath);
      ctx.globalAlpha = iron ? 0.2 : 0.1;
      ctx.fillStyle = iron ? '#1b303c' : palette.dark;
      ctx.beginPath();
      ctx.moveTo(-0.9 * R, 0);
      ctx.quadraticCurveTo(-0.25 * R, -0.42 * R, 1.4 * R, 0);
      ctx.quadraticCurveTo(-0.25 * R, 0.42 * R, -0.9 * R, 0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = iron ? '#ffffff' : palette.light;
      ctx.beginPath();
      ctx.ellipse(0.56 * R, -0.26 * R, R * 0.48, R * 0.2, -0.24, 0, U.TAU);
      ctx.fill();
      ctx.restore();

      // 鳞片纹路 / 顶甲刻线。
      ctx.save();
      ctx.strokeStyle = iron ? 'rgba(240,250,255,0.5)' : U.rgba(palette.light, 0.08);
      ctx.lineWidth = iron ? 1 : 0.65;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        const x = (0.2 - i * 0.22) * R;
        ctx.arc(x, 0, (0.52 + i * 0.06) * R, -0.95, 0.95);
        ctx.stroke();
      }
      ctx.restore();

      // 龙脉专属头面纹路 / 装甲 / 核心（裁剪在头形内部）。
      if (pf.kind === 'player') this._formHeadPattern(ctx, snake, R, time, pf, headPath);

      // 眼镜蛇 / 帝王冠 / 龙角。
      this._drawBrow(ctx, snake, R, iron);

      const eyeColor = iron ? '#e9fbff' : palette.eye || palette.light;
      const eyeShape = pf.eyeShape || 'slit';
      const eyeY = 0.53 * R;
      const eyeX = 0.58 * R;
      for (const side of [-1, 1]) {
        const ey = eyeY * side;
        // 眼眶
        ctx.save();
        ctx.translate(eyeX, ey);
        ctx.rotate(side * 0.09);
        ctx.fillStyle = iron ? 'rgba(12, 25, 32, 0.95)' : U.rgba(palette.dark, 0.95);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.29, R * 0.2, 0, 0, U.TAU);
        ctx.fill();
        ctx.strokeStyle = U.rgba(palette.light, 0.32);
        ctx.lineWidth = 1;
        ctx.stroke();

        // 发光虹膜：不同龙脉 / 物种拥有不同眼型。
        const iris = ctx.createRadialGradient(-0.04 * R, -0.03 * R, R * 0.02, 0, 0, R * 0.23);
        iris.addColorStop(0, '#fff8cf');
        iris.addColorStop(0.4, eyeColor);
        iris.addColorStop(1, U.darken(eyeColor, 0.65));
        ctx.fillStyle = iris;
        ctx.beginPath();
        if (eyeShape === 'diamond') {
          ctx.moveTo(R * 0.2, 0);
          ctx.lineTo(0, -R * 0.175);
          ctx.lineTo(-R * 0.2, 0);
          ctx.lineTo(0, R * 0.175);
          ctx.closePath();
        } else if (eyeShape === 'round' || eyeShape === 'ring') {
          ctx.arc(0, 0, R * 0.17, 0, U.TAU);
        } else {
          ctx.ellipse(0, 0, R * 0.195, R * 0.145, 0, 0, U.TAU);
        }
        ctx.fill();

        // 瞳孔。
        ctx.fillStyle = 'rgba(1, 8, 8, 0.93)';
        if (eyeShape === 'round') {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.8, R * 0.07), 0, U.TAU);
          ctx.fill();
        } else if (eyeShape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(R * 0.09, 0);
          ctx.lineTo(0, -R * 0.055);
          ctx.lineTo(-R * 0.09, 0);
          ctx.lineTo(0, R * 0.055);
          ctx.closePath();
          ctx.fill();
        } else if (eyeShape === 'ring') {
          // 神明吞噬者的青晶机械瞳孔。
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.8, R * 0.085), 0, U.TAU);
          ctx.fill();
          ctx.strokeStyle = U.rgba(palette.accent, 0.9);
          ctx.lineWidth = Math.max(1, R * 0.032);
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.15, 0, U.TAU);
          ctx.stroke();
          ctx.strokeStyle = U.rgba(palette.core || palette.eye, 0.9);
          ctx.lineWidth = Math.max(0.8, R * 0.02);
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.105, time * 2 + side, time * 2 + side + Math.PI * 1.3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(R * 0.015, 0, R * 0.034, R * 0.13, 0, 0, U.TAU);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(-R * 0.08, -R * 0.06, Math.max(0.6, R * 0.035), 0, U.TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fill();
        ctx.restore();

        // 外部眼光。
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = (snake.dragonGlow ? 0.24 : 0.09) + Math.sin(time * 2 + side) * (snake.dragonGlow ? 0.05 : 0.02);
        ctx.globalAlpha = glow;
        ctx.fillStyle = eyeColor;
        ctx.beginPath();
        ctx.arc(eyeX, ey, R * 0.27, 0, U.TAU);
        ctx.fill();
        ctx.restore();
        if (snake.dragonGlow) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.25 + Math.sin(time * 4 + side) * 0.06;
          ctx.strokeStyle = U.rgba(pf.kind === 'player' ? pf.aura : palette.light, 0.9);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(eyeX + 0.12 * R, ey - 0.36 * R);
          ctx.lineTo(eyeX + 0.04 * R, ey - 0.12 * R);
          ctx.moveTo(eyeX + 0.12 * R, ey + 0.36 * R);
          ctx.lineTo(eyeX + 0.04 * R, ey + 0.12 * R);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (evoStage >= 2 && pf.kind !== 'player') this._drawCyberHead(ctx, snake, R, time, evoStage);

      // 15000 真龙：眼睛拖出对应龙脉颜色的长光尾。
      if (snake.dragonGlow && !o.tail && !o.extra) {
        const trailA = pf.kind === 'player' ? palette.light : (snake.divine ? '#9ffcff' : snake.saint ? '#fff0b0' : palette.light);
        const trailB = pf.kind === 'player' ? palette.accent : (snake.divine ? '#ff9df2' : snake.saint ? '#ffd76a' : palette.accent);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          const ey = eyeY * side;
          const sway = Math.sin(time * 3.2 + snake.phaseSeed + side) * R * 0.12;
          const grad = ctx.createLinearGradient(-R * 0.86, ey, -R * 3.0, ey * 2.3 + sway);
          grad.addColorStop(0, U.rgba(trailA, 0.95));
          grad.addColorStop(0.28, U.rgba(trailA, 0.78));
          grad.addColorStop(0.72, U.rgba(trailB, 0.46));
          grad.addColorStop(1, U.rgba(trailB, 0));
          ctx.strokeStyle = grad;
          for (let k = 0; k < 3; k += 1) {
            ctx.lineWidth = Math.max(0.8, R * (0.22 - k * 0.058));
            ctx.globalAlpha = 0.86 - k * 0.18;
            ctx.beginPath();
            ctx.moveTo(-R * 0.86, ey);
            ctx.bezierCurveTo(
              -R * 1.02,
              ey + side * R * 0.12,
              -R * 1.45,
              ey * 1.9 + sway * (0.45 + k * 0.18),
              -R * (2.75 + k * 0.3),
              ey * (2.15 + k * 0.18) + sway
            );
            ctx.stroke();
          }
          // 眼尾起点的小型龙焰。
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = U.rgba(trailB, 0.75);
          ctx.beginPath();
          ctx.ellipse(eyeX - R * 0.08, ey, R * 0.2, R * 0.11, side * 0.2, 0, U.TAU);
          ctx.fill();
          ctx.fillStyle = U.rgba(trailA, 0.9);
          ctx.beginPath();
          ctx.arc(eyeX - R * 0.04, ey, R * 0.075, 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      if ((snake.breathActive || snake.breathCharging) && !o.tail && !o.extra) {
        this._drawOpenMaw(ctx, snake, R, time);
      }

      // 鼻孔。
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(1.48 * R, 0.15 * R * side, R * 0.032, R * 0.05, 0, 0, U.TAU);
        ctx.fillStyle = U.rgba(palette.dark, 0.8);
        ctx.fill();
      }

      // 口腔缝隙。
      ctx.strokeStyle = U.rgba(palette.dark, 0.6);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1.55 * R, 0.02 * R);
      ctx.quadraticCurveTo(1.0 * R, 0.34 * R, 0.68 * R, 0.56 * R);
      ctx.moveTo(1.55 * R, -0.02 * R);
      ctx.quadraticCurveTo(1.0 * R, -0.34 * R, 0.68 * R, -0.56 * R);
      ctx.stroke();

      // 龙须 / 龙髯：玩家按龙脉形态绘制专属触须，NPC 使用通用龙须。
      if (evoStage >= 2 && !o.tail && !o.extra) {
        if (pf.kind === 'player') this._formWhiskers(ctx, snake, R, time, pf);
        else this._drawDragonWhiskers(ctx, snake, R, time, evoStage);
      }
      if (evoStage >= 3 && !o.tail && !o.extra) {
        if (pf.kind === 'player') this._formBeard(ctx, snake, R, time, pf);
        else this._drawDragonBeard(ctx, snake, R, time);
      }

      // 吐信（真龙阶段不再吐蛇信）。
      if (!o.tail && !o.extra && evoStage < 4) {
        const flick = Math.max(0, Math.sin(time * 3.1 + snake.phaseSeed * 1.7));
        if (flick > 0.16) {
          const tongue = R * (0.34 + flick * 0.62);
          const sway = Math.sin(time * 4.5 + snake.phaseSeed) * R * 0.11;
          ctx.save();
          ctx.globalAlpha *= 0.9;
          ctx.strokeStyle = 'rgba(20, 8, 10, 0.7)';
          ctx.lineWidth = Math.max(1.3, R * 0.08);
          ctx.beginPath();
          ctx.moveTo(1.7 * R, 0);
          ctx.quadraticCurveTo(1.7 * R + tongue * 0.6, sway, 1.7 * R + tongue, sway);
          ctx.stroke();
          ctx.strokeStyle = U.rgba(palette.accent, 0.88);
          ctx.lineWidth = Math.max(0.7, R * 0.045);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(1.7 * R + tongue, sway);
          ctx.lineTo(1.7 * R + tongue + R * 0.18, sway - R * 0.09);
          ctx.moveTo(1.7 * R + tongue, sway);
          ctx.lineTo(1.7 * R + tongue + R * 0.18, sway + R * 0.09);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 铁头铆钉。
      if (iron) {
        ctx.fillStyle = '#e9f7ff';
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.arc(0.08 * R, i * 0.35 * R, R * 0.055, 0, U.TAU);
          ctx.fill();
        }
      }

      // 头部体型光边。
      ctx.strokeStyle = U.rgba(palette.light, iron ? 0.55 : 0.2);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-0.6 * R, -0.4 * R);
      ctx.quadraticCurveTo(0.4 * R, -0.72 * R, 1.08 * R, -0.21 * R);
      ctx.stroke();

      ctx.restore();
    },

    _drawHeadOrnamentsBack(ctx, snake, R, iron, frost) {
      const palette = artPalette(snake);
      const royal = snake.royal;
      const drake = snake.headStyle === 'drake';
      const wraith = snake.headStyle === 'wraith';
      if (royal || drake) {
        const hornColor = royal ? '#ffd56d' : U.lighten(palette.light, 0.1);
        const outline = royal ? 'rgba(87, 60, 20, 0.8)' : U.rgba(palette.dark, 0.8);
        drawTaperedHorn(ctx, -0.4 * R, -0.48 * R, -1.06 * R, -0.84 * R, R * 0.12, hornColor, outline);
        drawTaperedHorn(ctx, -0.4 * R, 0.48 * R, -1.06 * R, 0.84 * R, R * 0.12, hornColor, outline);
        if (royal) {
          drawTaperedHorn(ctx, -0.72 * R, 0, -1.48 * R, 0, R * 0.1, U.lighten(hornColor, 0.18), outline);
        }
      }
      if (wraith) {
        ctx.save();
        ctx.globalAlpha *= 0.45;
        ctx.fillStyle = palette.accent;
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.moveTo(-0.6 * R, i * 0.38 * R);
          ctx.lineTo(-1.35 * R, i * 0.78 * R);
          ctx.lineTo(-0.72 * R, i * 0.16 * R);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if ((snake.evolutionStage || 0) >= 4) {
        const aura = snake.skin ? snake.skin.aura : palette.accent;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= 0.7;
        ctx.strokeStyle = U.rgba(aura, 0.72);
        ctx.lineWidth = 1.6;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-0.25 * R, side * 0.42 * R);
          ctx.quadraticCurveTo(-0.78 * R, side * 1.08 * R, -1.68 * R, side * 1.22 * R);
          ctx.quadraticCurveTo(-1.1 * R, side * 0.48 * R, -0.7 * R, side * 0.24 * R);
          ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.globalAlpha *= 0.55;
        ctx.fillStyle = U.rgba(aura, 0.5);
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.moveTo(-0.42 * R, i * 0.3 * R);
          ctx.lineTo(-1.22 * R, i * 0.56 * R);
          ctx.lineTo(-0.64 * R, i * 0.12 * R);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if (snake.spikes) {
        ctx.save();
        ctx.globalAlpha *= 0.5;
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.2;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(-0.7 * R, i * 0.22 * R);
          ctx.lineTo(-1.05 * R, i * 0.3 * R);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (frost) {
        ctx.save();
        ctx.globalAlpha *= 0.3;
        ctx.fillStyle = '#9edcff';
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath();
          ctx.arc((-0.4 + i * 0.28) * R, (i % 2 ? 0.62 : -0.62) * R, R * 0.08, 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    _drawBrow(ctx, snake, R, iron) {
      const pf = artProfile(snake);
      const palette = pf.pal;
      if (iron) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-0.3 * R, -0.34 * R);
        ctx.lineTo(0.45 * R, -0.26 * R);
        ctx.moveTo(-0.3 * R, 0.34 * R);
        ctx.lineTo(0.45 * R, 0.26 * R);
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.save();
      if (pf.kind === 'player') {
        const form = pf.formId;
        if (form === 'forest') {
          // 柔软叶眉 + 金色眼线。
          ctx.fillStyle = U.rgba(palette.accent, 0.36);
          ctx.strokeStyle = U.rgba(palette.accent, 0.5);
          ctx.lineWidth = 0.9;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(-0.06 * R, side * 0.34 * R);
            ctx.quadraticCurveTo(0.42 * R, side * 0.52 * R, 0.78 * R, side * 0.34 * R);
            ctx.quadraticCurveTo(0.34 * R, side * 0.28 * R, -0.06 * R, side * 0.34 * R);
            ctx.fill();
            ctx.stroke();
          }
        } else if (form === 'magma') {
          // 黑曜重眉脊。
          ctx.fillStyle = U.rgba(palette.dark, 0.9);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(-0.1 * R, side * 0.3 * R);
            ctx.quadraticCurveTo(0.44 * R, side * 0.52 * R, 0.82 * R, side * 0.3 * R);
            ctx.quadraticCurveTo(0.36 * R, side * 0.22 * R, -0.1 * R, side * 0.3 * R);
            ctx.fill();
          }
          ctx.strokeStyle = U.rgba(palette.accent, 0.55);
          ctx.lineWidth = 1;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0.02 * R, side * 0.34 * R);
            ctx.lineTo(0.72 * R, side * 0.34 * R);
            ctx.stroke();
          }
        } else if (form === 'storm') {
          // 展开的冰羽眉。
          ctx.strokeStyle = U.rgba(palette.light, 0.55);
          ctx.lineWidth = Math.max(0.9, R * 0.03);
          for (const side of [-1, 1]) {
            for (let i = 0; i < 2; i += 1) {
              ctx.beginPath();
              ctx.moveTo(0.02 * R, side * (0.3 + i * 0.06) * R);
              ctx.quadraticCurveTo(0.46 * R, side * (0.46 + i * 0.08) * R, 0.8 * R, side * (0.3 + i * 0.08) * R);
              ctx.stroke();
            }
          }
          ctx.fillStyle = U.rgba(palette.accent, 0.5);
          ctx.beginPath();
          ctx.moveTo(0.55 * R, -0.42 * R);
          ctx.lineTo(0.7 * R, -0.3 * R);
          ctx.lineTo(0.58 * R, -0.22 * R);
          ctx.closePath();
          ctx.fill();
        } else if (form === 'wraith') {
          // 暗色眼罩 + 霓虹粉描边。
          ctx.fillStyle = U.rgba(palette.dark, 0.55);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(0.12 * R, side * 0.36 * R, R * 0.55, R * 0.2, side * 0.12, 0, TAU);
            ctx.fill();
          }
          ctx.strokeStyle = U.rgba(palette.accent, 0.5);
          ctx.lineWidth = 0.9;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(-0.5 * R, side * 0.26 * R);
            ctx.quadraticCurveTo(0.1 * R, side * 0.58 * R, 0.72 * R, side * 0.36 * R);
            ctx.stroke();
          }
        } else if (form === 'atomic') {
          // 金属眉甲 + 青蓝灯条。
          ctx.fillStyle = U.rgba(palette.dark, 0.96);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(-0.12 * R, side * 0.28 * R);
            ctx.lineTo(0.5 * R, side * 0.44 * R);
            ctx.lineTo(0.78 * R, side * 0.3 * R);
            ctx.lineTo(0.46 * R, side * 0.22 * R);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = U.rgba(palette.accent, 0.6);
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
          ctx.fillStyle = U.rgba(palette.core || palette.eye, 0.85);
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(0.56 * R, side * 0.38 * R, Math.max(0.7, R * 0.035), 0, TAU);
            ctx.fill();
          }
        }
      } else {
        ctx.globalAlpha *= 0.36;
        ctx.fillStyle = palette.accent;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-0.06 * R, side * 0.34 * R);
          ctx.quadraticCurveTo(0.42 * R, side * 0.5 * R, 0.7 * R, side * 0.34 * R);
          ctx.quadraticCurveTo(0.28 * R, side * 0.24 * R, -0.06 * R, side * 0.34 * R);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // =======================================================================
    // 翅膀：玩家按龙脉形态，NPC 沿用原有龙翼 / 圣翼 / 神龙翼。
    // =======================================================================
    _drawWingsBack(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formWings(ctx, snake, points, time, pf, false);
        return;
      }
      if (!snake.winged) return;
      if (pf.stage === 6) this._drawSaintWings(ctx, snake, points, time);
      else if (pf.stage < 6) this._drawDragonWings(ctx, snake, points, time);
    },

    _drawWingsFront(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formWings(ctx, snake, points, time, pf, true);
        return;
      }
      if (pf.stage >= 7) this._drawDivineWingFans(ctx, snake, points, time);
    },

    _formWings(ctx, snake, points, time, pf, front) {
      if (!points.length) return;
      const stage = pf.stage;
      const form = pf.formId;
      const pal = pf.pal;
      const tier = U.clamp(stage - 2, 1, 5);
      const head = points[0];
      const R = snake.headRadius;
      const fx = Math.cos(snake.angle);
      const fy = Math.sin(snake.angle);
      const nx = -fy;
      const ny = fx;
      const perf = this._perf;
      if (stage < 3 && form !== 'wraith') return;
      ctx.save();
      const sideVectors = (out, back) => {
        const x = head.x + nx * out - fx * back;
        const y = head.y + ny * out - fy * back;
        return { x, y };
      };

      if (form === 'forest') {
        const spread = R * (1.05 + tier * 0.5);
        const back = R * (0.85 + tier * 0.42);
        const lobes = stage >= 4 ? 3 : stage >= 3 ? 1 : 0;
        for (const side of [-1, 1]) {
          for (let l = 0; l < lobes; l += 1) {
            const root = sideVectors(side * R * 0.22, R * (0.18 + l * 0.3));
            const tip = sideVectors(side * spread * (0.85 + l * 0.3), back * (0.72 + l * 0.36));
            const w = R * (0.46 + tier * 0.12);
            const grd = ctx.createLinearGradient(root.x, root.y, tip.x, tip.y);
            grd.addColorStop(0, U.rgba(pal.dark, 0.52));
            grd.addColorStop(0.52, U.rgba(pal.body2, 0.46));
            grd.addColorStop(1, U.rgba(pal.light, 0.34));
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            ctx.quadraticCurveTo(
              root.x + side * nx * w - fx * R * 0.4,
              root.y + side * ny * w - fy * R * 0.4,
              tip.x, tip.y
            );
            ctx.quadraticCurveTo(
              root.x + side * nx * w * 0.4 - fx * R * 1.05,
              root.y + side * ny * w * 0.4 - fy * R * 1.05,
              root.x, root.y
            );
            ctx.closePath();
            ctx.fillStyle = grd;
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, stage >= 5 ? 0.7 : 0.4);
            ctx.lineWidth = stage >= 5 ? 1.2 : 0.8;
            ctx.stroke();
            // 主叶脉 + 副叶脉
            const midX = (root.x + tip.x) / 2 - fx * R * 0.28;
            const midY = (root.y + tip.y) / 2 - fy * R * 0.28;
            ctx.strokeStyle = U.rgba(pal.light, 0.42);
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
            ctx.stroke();
            if (!perf) {
              for (let v = 1; v <= 2; v += 1) {
                const t = 0.32 + v * 0.2;
                const bx = root.x + (tip.x - root.x) * t;
                const by = root.y + (tip.y - root.y) * t;
                ctx.beginPath();
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + side * nx * w * 0.7 - fx * R * 0.2, by + side * ny * w * 0.7 - fy * R * 0.2);
                ctx.stroke();
              }
            }
          }
        }
        if (stage >= 6) {
          for (let i = 0; i < (perf ? 8 : 18); i += 1) {
            const a = (i / 18) * TAU + time * 0.28;
            const rr = R * (1.9 + (i % 3) * 0.5);
            ctx.globalAlpha = 0.16;
            ctx.fillStyle = i % 2 ? pal.light : pal.accent;
            ctx.beginPath();
            ctx.arc(head.x + Math.cos(a) * rr, head.y + Math.sin(a) * rr * 0.8, Math.max(0.8, R * 0.05), 0, TAU);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        return;
      }

      if (form === 'magma') {
        const spread = R * (1.25 + tier * 0.6);
        const back = R * (0.95 + tier * 0.5);
        const layers = stage >= 6 ? 2 : 1;
        for (const side of [-1, 1]) {
          for (let l = 0; l < layers; l += 1) {
            const root = sideVectors(side * R * 0.18, R * (0.22 + l * 0.55));
            const tips = [
              sideVectors(side * spread * (0.92 - l * 0.18), back * (0.5 + l * 0.3)),
              sideVectors(side * spread * (0.78 - l * 0.16), back * (1.05 + l * 0.3)),
              sideVectors(side * spread * (0.42 - l * 0.1), back * (1.6 + l * 0.3)),
            ];
            const grd = ctx.createLinearGradient(root.x, root.y, tips[0].x, tips[0].y);
            grd.addColorStop(0, U.rgba(pal.dark, 0.92));
            grd.addColorStop(0.45, U.rgba(pal.body2, 0.72));
            grd.addColorStop(0.82, U.rgba(pal.accent, 0.5));
            grd.addColorStop(1, U.rgba(pal.light, 0.24));
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            for (let i = 0; i < tips.length; i += 1) ctx.lineTo(tips[i].x, tips[i].y);
            ctx.closePath();
            ctx.fillStyle = grd;
            ctx.fill();
            // 翼骨与岩浆裂纹。
            for (let i = 0; i < tips.length; i += 1) {
              ctx.strokeStyle = U.rgba(U.darken(pal.dark, 0.2), 0.95);
              ctx.lineWidth = Math.max(1.4, R * (0.07 - i * 0.012));
              ctx.beginPath();
              ctx.moveTo(root.x, root.y);
              ctx.lineTo(tips[i].x, tips[i].y);
              ctx.stroke();
              ctx.strokeStyle = U.rgba(pal.light, 0.45);
              ctx.lineWidth = 0.7;
              ctx.beginPath();
              ctx.moveTo(root.x, root.y);
              ctx.lineTo(tips[i].x, tips[i].y);
              ctx.stroke();
              if (!perf) {
                drawLightning(ctx, root.x, root.y, tips[i].x, tips[i].y, 4, R * 0.18, i + pf.seed + l * 3,
                  U.rgba(pal.accent, 0.38), Math.max(0.6, R * 0.03));
              }
            }
            ctx.strokeStyle = U.rgba(pal.accent, 0.55);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(tips[0].x, tips[0].y);
            for (let i = 1; i < tips.length; i += 1) ctx.lineTo(tips[i].x, tips[i].y);
            ctx.stroke();
          }
        }
        if (stage >= 6) {
          for (let i = 0; i < (perf ? 5 : 10); i += 1) {
            const a = time * 0.8 + i * 0.63;
            const f = i % 2 ? 1 : -1;
            const x = head.x + Math.cos(a) * R * (2.2 + (i % 3) * 0.5);
            const y = head.y + Math.sin(a) * R * (1.6 + (i % 3) * 0.4);
            ctx.fillStyle = U.rgba(i % 3 ? pal.accent : pal.core || pal.eye, 0.5);
            ctx.beginPath();
            ctx.arc(x, y, Math.max(0.7, R * 0.05), 0, TAU);
            ctx.fill();
            f;
          }
        }
        ctx.restore();
        return;
      }

      if (form === 'storm') {
        const spread = R * (1.0 + tier * 0.55);
        const back = R * (0.8 + tier * 0.46);
        const feathers = Math.max(3, (stage >= 6 ? 9 : stage >= 5 ? 7 : 5) - (perf ? 2 : 0));
        for (const side of [-1, 1]) {
          for (let i = 0; i < feathers; i += 1) {
            const f = i / Math.max(1, feathers - 1);
            const root = sideVectors(side * R * (0.16 + f * 0.5), R * (0.16 + f * 0.5));
            const out = spread * (0.45 + f * 0.75);
            const bk = back * (0.5 + f * 0.8);
            const tipX = root.x + side * nx * out - fx * bk;
            const tipY = root.y + side * ny * out - fy * bk;
            const w = R * (0.16 + (1 - f) * 0.12);
            const grd = ctx.createLinearGradient(root.x, root.y, tipX, tipY);
            grd.addColorStop(0, U.rgba(pal.dark, 0.6));
            grd.addColorStop(0.5, U.rgba(pal.body2, 0.55));
            grd.addColorStop(1, U.rgba(pal.light, 0.5));
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            ctx.quadraticCurveTo(
              root.x + side * nx * out * 0.5 - fx * bk * 0.3 + side * nx * w,
              root.y + side * ny * out * 0.5 - fy * bk * 0.3 + side * ny * w,
              tipX, tipY
            );
            ctx.quadraticCurveTo(
              root.x + side * nx * out * 0.5 - fx * bk * 0.22 - side * nx * w,
              root.y + side * ny * out * 0.5 - fy * bk * 0.22 - side * ny * w,
              root.x, root.y
            );
            ctx.closePath();
            ctx.fillStyle = grd;
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.light, 0.55);
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
        if (stage >= 4 && !perf) {
          for (const side of [-1, 1]) {
            for (let i = 0; i < 2; i += 1) {
              const root = sideVectors(side * spread * 0.8, back * (0.6 + i * 0.4));
              const tip = sideVectors(side * R * 0.4, R * 0.2);
              drawLightning(ctx, root.x, root.y, tip.x, tip.y, 5, R * 0.25, i + pf.seed + (side > 0 ? 4 : 0),
                U.rgba(pal.accent, 0.5), Math.max(0.7, R * 0.035));
            }
          }
        }
        if (stage >= 6) {
          for (let i = 0; i < (perf ? 8 : 16); i += 1) {
            const a = (i / 16) * TAU - time * 0.3;
            const rr = R * (2.0 + (i % 3) * 0.5);
            ctx.globalAlpha = 0.15;
            ctx.fillStyle = i % 2 ? pal.light : pal.accent;
            ctx.beginPath();
            ctx.arc(head.x + Math.cos(a) * rr, head.y + Math.sin(a) * rr * 0.85, Math.max(0.7, R * 0.045), 0, TAU);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        return;
      }

      if (form === 'wraith') {
        // 虚寂冥龙没有翅膀：改用虚空缎带，前层只补一圈破碎光环。
        if (front) {
          if (stage >= 6) {
            const pulse = 0.8 + Math.sin(time * 2.2 + snake.phaseSeed) * 0.2;
            ctx.globalCompositeOperation = 'lighter';
            for (let ring = 0; ring < 2; ring += 1) {
              ctx.globalAlpha = (0.16 - ring * 0.05) * pulse;
              ctx.strokeStyle = ring ? pal.light : pal.accent;
              ctx.lineWidth = Math.max(1, R * 0.03);
              ctx.beginPath();
              ctx.ellipse(head.x, head.y, R * (2.1 + ring * 0.4), R * (1.5 + ring * 0.3), 0.2, 0.3, Math.PI * 1.5);
              ctx.stroke();
            }
          }
          ctx.restore();
          return;
        }
        if (stage < 3) {
          ctx.restore();
          return;
        }
        const sway = Math.sin(time * 1.6 + snake.phaseSeed) * R * 0.3;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 2; i += 1) {
            const root = sideVectors(side * R * 0.3, R * (0.4 + i * 0.5));
            const len = R * (1.8 + tier * 0.55 + i * 0.5);
            const tipX = root.x + side * nx * len * 0.55 - fx * len + (side > 0 ? sway : -sway);
            const tipY = root.y + side * ny * len * 0.55 - fy * len + (side > 0 ? sway : -sway);
            const grad = ctx.createLinearGradient(root.x, root.y, tipX, tipY);
            grad.addColorStop(0, U.rgba(pal.accent, 0.5));
            grad.addColorStop(0.5, U.rgba(pal.body2, 0.28));
            grad.addColorStop(1, U.rgba(pal.accent, 0));
            ctx.strokeStyle = grad;
            ctx.lineWidth = Math.max(1.5, R * (0.16 - i * 0.04));
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            ctx.quadraticCurveTo(
              root.x + side * nx * len * 0.3 - fx * len * 0.4,
              root.y + side * ny * len * 0.3 - fy * len * 0.4,
              tipX, tipY
            );
            ctx.stroke();
          }
        }
        ctx.restore();
        return;
      }

      if (form === 'atomic') {
        if (!front) {
          const spread = R * (1.1 + tier * 0.5);
          const back = R * (0.9 + tier * 0.42);
          const plates = stage >= 6 ? 3 : stage >= 5 ? 2 : 1;
          for (const side of [-1, 1]) {
            for (let l = 0; l < plates; l += 1) {
              const root = sideVectors(side * R * 0.2, R * (0.18 + l * 0.32));
              const tip = sideVectors(side * spread * (0.8 + l * 0.2), back * (0.55 + l * 0.3));
              const grd = ctx.createLinearGradient(root.x, root.y, tip.x, tip.y);
              grd.addColorStop(0, U.rgba(pal.dark, 0.95));
              grd.addColorStop(0.6, U.rgba(pal.body2, 0.8));
              grd.addColorStop(1, U.rgba(pal.accent, 0.28));
              ctx.beginPath();
              ctx.moveTo(root.x, root.y);
              ctx.lineTo(root.x + side * nx * R * 0.22 - fx * R * 0.32, root.y + side * ny * R * 0.22 - fy * R * 0.32);
              ctx.lineTo(tip.x, tip.y);
              ctx.lineTo(tip.x - side * nx * R * 0.28 - fx * R * 0.24, tip.y - side * ny * R * 0.28 - fy * R * 0.24);
              ctx.closePath();
              ctx.fillStyle = grd;
              ctx.fill();
              ctx.strokeStyle = U.rgba(pal.accent, 0.6);
              ctx.lineWidth = 1;
              ctx.stroke();
              // 散热缝与推进器核心。
              ctx.strokeStyle = U.rgba(pal.accent, 0.5);
              ctx.lineWidth = 0.7;
              for (let r = 1; r <= 3; r += 1) {
                const t = r / 4;
                const rx = root.x + (tip.x - root.x) * t;
                const ry = root.y + (tip.y - root.y) * t;
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx - side * nx * R * 0.12, ry - side * ny * R * 0.12);
                ctx.stroke();
              }
              ctx.fillStyle = U.rgba(pal.accent, 0.8);
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, Math.max(1, R * 0.075), 0, TAU);
              ctx.fill();
              ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.95);
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, Math.max(0.6, R * 0.038), 0, TAU);
              ctx.fill();
            }
          }
          ctx.restore();
          return;
        }
        // 神龙：上层展开青蓝能量翼。
        if (stage < 7) {
          ctx.restore();
          return;
        }
        ctx.globalCompositeOperation = 'lighter';
        for (const side of [-1, 1]) {
          const root = sideVectors(side * R * 0.2, R * 0.2);
          const tip = sideVectors(side * R * 4.6, R * 2.4);
          const mid = sideVectors(side * R * 2.3, R * 0.7);
          const grd = ctx.createLinearGradient(root.x, root.y, tip.x, tip.y);
          grd.addColorStop(0, U.rgba(pal.accent, 0.3));
          grd.addColorStop(0.5, U.rgba(pal.accent, 0.16));
          grd.addColorStop(1, U.rgba(pal.accent, 0));
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.moveTo(root.x, root.y);
          ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
          ctx.quadraticCurveTo(
            head.x + side * nx * R * 2.6 - fx * R * 2.9,
            head.y + side * ny * R * 2.6 - fy * R * 2.9,
            root.x, root.y
          );
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, 0.55);
          ctx.lineWidth = 1;
          for (let r = 1; r <= 3; r += 1) {
            const t = r / 4;
            const rx = root.x + (tip.x - root.x) * t;
            const ry = root.y + (tip.y - root.y) * t;
            ctx.beginPath();
            ctx.moveTo(root.x, root.y);
            ctx.lineTo(rx, ry);
            ctx.stroke();
          }
          ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.7);
          for (let i = 0; i < 3; i += 1) {
            const t = 0.35 + i * 0.2;
            ctx.beginPath();
            ctx.arc(root.x + (tip.x - root.x) * t, root.y + (tip.y - root.y) * t, Math.max(1, R * 0.07), 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    },

    // 玩家龙脉的侧鳍 / 触须 / 散热片。
    _formFins(ctx, snake, points, time, pf) {
      const stage = pf.stage;
      if (stage < 1 || points.length < 6) return;
      const pal = pf.pal;
      const style = pf.traits.finStyle;
      const n = points.length;
      const step = n > 120 ? 10 : this._perf ? 9 : 7;
      const grow = stage >= 5 ? 1.5 : stage >= 3 ? 1.1 : 0.72;
      ctx.save();
      for (let i = 5; i < n - 3; i += step) {
        const p = points[i];
        for (const side of [-1, 1]) {
          const nx = p.nx * side;
          const ny = p.ny * side;
          const baseX = p.x + nx * p.r * 0.66;
          const baseY = p.y + ny * p.r * 0.66;
          if (style === 'leaf') {
            const ang = Math.atan2(ny, nx) + Math.atan2(p.ty, p.tx) * 0.25;
            drawLeaf(ctx, baseX, baseY, ang, p.r * 0.66 * grow, p.r * 0.24 * grow,
              U.rgba(pal.body2, 0.55), U.rgba(pal.accent, 0.55), 0.7);
          } else if (style === 'spike') {
            drawShard(ctx, baseX, baseY,
              Math.atan2(ny - p.ty * 0.5, nx - p.tx * 0.5),
              p.r * 0.55 * grow, p.r * 0.14 * grow,
              U.rgba(pal.dark, 0.85), U.rgba(pal.accent, 0.6), U.rgba(pal.core || pal.eye, 0.4));
          } else if (style === 'streamer') {
            const len = p.r * (1.2 + grow * 0.6);
            ctx.strokeStyle = U.rgba(pal.light, 0.5);
            ctx.lineWidth = Math.max(1, p.r * 0.1);
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(
              baseX + nx * len * 0.6 + p.tx * len * 0.2,
              baseY + ny * len * 0.6 + p.ty * len * 0.2,
              baseX + nx * len - p.tx * len * 0.5,
              baseY + ny * len - p.ty * len * 0.5
            );
            ctx.stroke();
            ctx.strokeStyle = U.rgba(pal.accent, 0.4);
            ctx.lineWidth = 0.8;
            ctx.stroke();
          } else if (style === 'tendril') {
            const len = p.r * (1.4 + grow * 0.8);
            const sway = Math.sin(time * 2 + i * 0.4 + side) * p.r * 0.2;
            ctx.strokeStyle = U.rgba(pal.accent, 0.42);
            ctx.lineWidth = Math.max(0.9, p.r * 0.08);
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.bezierCurveTo(
              baseX + nx * len * 0.5 + sway, baseY + ny * len * 0.5 + sway,
              baseX + nx * len * 0.8 - sway, baseY + ny * len * 0.8 - sway,
              baseX + nx * len - p.tx * len * 0.3, baseY + ny * len - p.ty * len * 0.3
            );
            ctx.stroke();
          } else if (style === 'vent') {
            const len = p.r * (0.4 + grow * 0.18);
            const dirAng = Math.atan2(ny - p.ty * 0.4, nx - p.tx * 0.4);
            ctx.save();
            ctx.translate(baseX, baseY);
            ctx.rotate(dirAng);
            ctx.beginPath();
            ctx.rect(0, -p.r * 0.075, len, p.r * 0.15);
            ctx.fillStyle = U.rgba(pal.body2, 0.9);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.6);
            ctx.lineWidth = 0.7;
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    },

    _speciesFins(ctx, snake, points, time, pf) {
      const style = pf.species.fins || 'fin';
      if (style === 'none') return;
      if (style === 'fin' || style === 'spike') {
        this._legacyFins(ctx, snake, points, time, pf.pal);
        return;
      }
      const pal = pf.pal;
      const n = points.length;
      const perf = this._perf;
      const step = n > 120 ? 10 : perf ? 9 : 7;
      ctx.save();
      for (let i = 5; i < n - 3; i += step) {
        const p = points[i];
        for (const side of [-1, 1]) {
          const nx = p.nx * side;
          const ny = p.ny * side;
          const baseX = p.x + nx * p.r * 0.62;
          const baseY = p.y + ny * p.r * 0.62;
          if (style === 'leaf') {
            drawLeaf(ctx, baseX, baseY, Math.atan2(ny, nx) + 0.2, p.r * 0.55, p.r * 0.2,
              U.rgba(pal.body2, 0.5), U.rgba(pal.accent, 0.4), 0.7);
          } else if (style === 'tendril') {
            const len = p.r * 1.1;
            const sway = Math.sin(time * 2 + i * 0.5 + side) * p.r * 0.16;
            ctx.strokeStyle = U.rgba(pal.accent, 0.36);
            ctx.lineWidth = Math.max(0.8, p.r * 0.07);
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(
              baseX + nx * len * 0.5 + sway,
              baseY + ny * len * 0.5 + sway,
              baseX + nx * len - p.tx * len * 0.3,
              baseY + ny * len - p.ty * len * 0.3
            );
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },

    // 背脊：藤蔓 / 熔岩刺 / 冰晶 / 虚空雾鳍 / 原子板。
    _formDorsal(ctx, snake, points, time, pf) {
      const stage = pf.stage;
      if (stage < 2) return;
      const pal = pf.pal;
      const style = pf.traits.dorsalStyle;
      const n = points.length;
      const perf = this._perf;
      const step = n > 120 ? 8 : perf ? 7 : 5;
      ctx.save();
      if (style === 'vine') {
        const line = [];
        for (let i = 1; i < n - 2; i += 2) {
          const p = points[i];
          line.push({ x: p.x - p.tx * p.r * 0.12, y: p.y - p.ty * p.r * 0.12 });
        }
        ctx.lineCap = 'round';
        ctx.strokeStyle = U.rgba(pal.body2, 0.92);
        ctx.lineWidth = Math.max(1.4, snake.radius * 0.16);
        ctx.stroke(smoothOpenPath(new Path2D(), line));
        ctx.strokeStyle = U.rgba(pal.accent, 0.5);
        ctx.lineWidth = 0.9;
        ctx.stroke(smoothOpenPath(new Path2D(), line));
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const ang = Math.atan2(-p.ty, -p.tx) + (i % 2 ? 0.5 : -0.5);
          drawLeaf(ctx, p.x, p.y, ang, p.r * 0.52, p.r * 0.18,
            U.rgba(pal.body2, 0.85), U.rgba(pal.accent, 0.55), 0.6);
        }
      } else if (style === 'magma') {
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const size = p.r * (0.42 + stage * 0.035);
          ctx.beginPath();
          ctx.moveTo(p.x + p.tx * p.r * 0.3, p.y + p.ty * p.r * 0.3);
          ctx.lineTo(p.x - p.tx * size * 1.7, p.y - p.ty * size * 1.7);
          ctx.lineTo(p.x - p.tx * p.r * 0.1 + p.nx * p.r * 0.22, p.y - p.ty * p.r * 0.1 + p.ny * p.r * 0.22);
          ctx.closePath();
          ctx.fillStyle = U.rgba(pal.dark, 0.92);
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, 0.65);
          ctx.lineWidth = 0.8;
          ctx.stroke();
          if (i % 10 === 4) {
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.7);
            ctx.beginPath();
            ctx.arc(p.x - p.tx * size * 0.8, p.y - p.ty * size * 0.8, Math.max(0.7, p.r * 0.07), 0, TAU);
            ctx.fill();
          }
        }
      } else if (style === 'crystal') {
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const ang = Math.atan2(-p.ty, -p.tx);
          drawShard(ctx, p.x, p.y, ang, p.r * (0.55 + stage * 0.04), p.r * 0.16,
            U.rgba(pal.light, 0.55), U.rgba(pal.accent, 0.6), U.rgba('#ffffff', 0.7));
        }
      } else if (style === 'wisp') {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const pulse = 0.4 + Math.sin(time * 2.4 + i * 0.3) * 0.15;
          ctx.fillStyle = U.rgba(pal.accent, 0.1 * pulse + 0.05);
          ctx.beginPath();
          ctx.ellipse(p.x - p.tx * p.r * 0.35, p.y - p.ty * p.r * 0.35, p.r * 0.6, p.r * 0.3, Math.atan2(p.ty, p.tx), 0, TAU);
          ctx.fill();
        }
      } else if (style === 'reactor') {
        for (let i = 4; i < n - 3; i += step) {
          const p = points[i];
          const len = p.r * (0.5 + stage * 0.05);
          const halfW = p.r * 0.34;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.ty, p.tx));
          ctx.beginPath();
          ctx.moveTo(-len * 0.4, -halfW);
          ctx.lineTo(len * 0.6, -halfW * 0.75);
          ctx.lineTo(len * 0.75, 0);
          ctx.lineTo(len * 0.6, halfW * 0.75);
          ctx.lineTo(-len * 0.4, halfW);
          ctx.closePath();
          ctx.fillStyle = U.rgba(pal.body2, 0.95);
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, stage >= 4 ? 0.8 : 0.5);
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
          if (i % 10 === 4) {
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.85);
            ctx.beginPath();
            ctx.arc(p.x - p.tx * len * 0.1, p.y - p.ty * len * 0.1, Math.max(0.9, p.r * 0.1), 0, TAU);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.5);
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(p.x - p.tx * len * 0.1, p.y - p.ty * len * 0.1, Math.max(1.6, p.r * 0.2), 0, TAU);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },

    // 龙脉专属刃甲。
    _formArmor(ctx, snake, points, time, pf) {
      const stage = pf.stage;
      if (stage < 4) return;
      const pal = pf.pal;
      const style = pf.traits.armorStyle;
      const full = stage >= 6;
      const power = full ? 1 : stage >= 5 ? 0.66 : 0.4;
      const step = (full ? 5 : stage >= 5 ? 6 : 8) + (this._perf ? 1 : 0);
      const n = points.length;
      ctx.save();
      for (let i = 4; i < n - 3; i += step) {
        const p = points[i];
        const sides = full ? [-1, 1] : [i % 2 ? 1 : -1];
        for (const side of sides) {
          const baseX = p.x + p.nx * side * p.r * 0.76;
          const baseY = p.y + p.ny * side * p.r * 0.76;
          const reach = p.r * (0.72 + power * 0.58);
          const tipX = baseX + p.nx * side * reach - p.tx * p.r * (0.18 + power * 0.2);
          const tipY = baseY + p.ny * side * reach - p.ty * p.r * (0.18 + power * 0.2);
          if (style === 'bark') {
            const ang = Math.atan2(tipY - baseY, tipX - baseX);
            drawLeaf(ctx, baseX, baseY, ang, p.r * (0.95 + power * 0.5), p.r * (0.3 + power * 0.1),
              U.rgba(pal.body2, 0.92), U.rgba(pal.accent, 0.7), 0.8);
          } else if (style === 'obsidian') {
            ctx.beginPath();
            ctx.moveTo(baseX - p.tx * p.r * 0.5, baseY - p.ty * p.r * 0.5);
            ctx.lineTo(tipX, tipY);
            ctx.lineTo(baseX + p.tx * p.r * 0.3, baseY + p.ty * p.r * 0.3);
            ctx.closePath();
            ctx.fillStyle = U.rgba(pal.dark, 0.94);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.7);
            ctx.lineWidth = 1;
            ctx.stroke();
            if (!this._perf) {
              drawLightning(ctx, baseX, baseY, tipX, tipY, 3, p.r * 0.18, i + pf.seed,
                U.rgba(pal.accent, 0.55), Math.max(0.7, p.r * 0.05));
            }
          } else if (style === 'ice') {
            drawShard(ctx, baseX, baseY, Math.atan2(tipY - baseY, tipX - baseX),
              p.r * (0.95 + power * 0.45), p.r * (0.2 + power * 0.06),
              U.rgba(pal.light, 0.55), U.rgba(pal.accent, 0.75), U.rgba('#ffffff', 0.8));
          } else if (style === 'spectral') {
            ctx.globalAlpha = 0.42 + power * 0.2;
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(
              baseX + p.nx * side * p.r * 0.6 - p.tx * p.r * 0.4,
              baseY + p.ny * side * p.r * 0.6 - p.ty * p.r * 0.4,
              tipX, tipY
            );
            ctx.lineTo(baseX + p.tx * p.r * 0.25, baseY + p.ty * p.r * 0.25);
            ctx.closePath();
            ctx.fillStyle = U.rgba(pal.body2, 0.5);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.55);
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (style === 'plate') {
            // 重装装甲板：厚矩形 + 铆钉 + 青蓝缝。
            ctx.save();
            ctx.translate(baseX, baseY);
            ctx.rotate(Math.atan2(tipY - baseY, tipX - baseX));
            const len = p.r * (0.85 + power * 0.5);
            const half = p.r * (0.24 + power * 0.06);
            ctx.beginPath();
            ctx.moveTo(-len * 0.35, -half);
            ctx.lineTo(len * 0.65, -half * 0.7);
            ctx.lineTo(len * 0.82, 0);
            ctx.lineTo(len * 0.65, half * 0.7);
            ctx.lineTo(-len * 0.35, half);
            ctx.closePath();
            ctx.fillStyle = U.rgba(pal.dark, 0.96);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.7);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.strokeStyle = U.rgba(pal.accent, 0.4);
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(-len * 0.2, 0);
            ctx.lineTo(len * 0.55, 0);
            ctx.stroke();
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.85);
            ctx.beginPath();
            ctx.arc(len * 0.5, 0, Math.max(0.8, p.r * 0.08), 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      // 颈肩重甲。
      if (stage >= 5) {
        for (let i = 1; i <= (full ? 5 : 2); i += 1) {
          const p = points[Math.min(n - 1, i + 1)];
          const side = i % 2 ? 1 : -1;
          const base = p.r * 0.9;
          const tip = p.r * (full ? 1.55 : 1.15);
          const bk = p.r * (full ? 0.72 : 0.5);
          const fr = p.r * 0.42;
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * base * side - p.tx * bk, p.y + p.ny * base * side - p.ty * bk);
          ctx.lineTo(p.x + p.nx * tip * side - p.tx * p.r * 0.18, p.y + p.ny * tip * side - p.ty * p.r * 0.18);
          ctx.lineTo(p.x + p.nx * base * 1.08 * side + p.tx * fr, p.y + p.ny * base * 1.08 * side + p.ty * fr);
          ctx.closePath();
          ctx.fillStyle = style === 'bark' ? U.rgba(pal.body2, 0.9) : U.rgba(pal.dark, 0.95);
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, 0.72);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    // 元素体表（裁剪在身体内）：藤蔓 / 岩浆 / 霜纹 / 霓虹血脉 / 碳纤维回路。
    _formSurface(ctx, snake, points, time, pf) {
      if (pf.kind !== 'player') return;
      const stage = pf.stage;
      if (stage < 2) return;
      const pal = pf.pal;
      const style = pf.traits.crackStyle;
      const n = points.length;
      const perf = this._perf;
      const bodyPath = this._bodyPath(points, 0, 0);
      ctx.save();
      ctx.clip(bodyPath);
      const step = perf ? 12 : 8;
      if (style === 'pollen') {
        const line = [];
        for (let i = 1; i < n - 1; i += 2) {
          const p = points[i];
          line.push({ x: p.x + p.ny * p.r * 0.12, y: p.y - p.nx * p.r * 0.12 });
        }
        ctx.strokeStyle = U.rgba(pal.accent, 0.35);
        ctx.lineWidth = Math.max(1, snake.radius * 0.1);
        ctx.lineCap = 'round';
        ctx.stroke(smoothOpenPath(new Path2D(), line));
        for (let i = 5; i < n - 3; i += step) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          drawLeaf(ctx, p.x + p.nx * p.r * 0.42 * side, p.y + p.ny * p.r * 0.42 * side,
            Math.atan2(p.ty, p.tx) + (side > 0 ? 0.8 : -0.8), p.r * 0.5, p.r * 0.18,
            U.rgba(pal.light, 0.16), U.rgba(pal.accent, 0.4), 0.6);
        }
      } else if (style === 'lava') {
        for (let i = 5; i < n - 3; i += step) {
          const p = points[i];
          if (i % 16 === 5) {
            drawLightning(ctx,
              p.x + p.nx * p.r * 0.9, p.y + p.ny * p.r * 0.9,
              p.x - p.nx * p.r * 0.9, p.y - p.ny * p.r * 0.9,
              4, p.r * 0.3, i + pf.seed,
              U.rgba(pal.accent, 0.75), Math.max(1, p.r * 0.13));
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.8);
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1, p.r * 0.1), 0, TAU);
            ctx.fill();
          }
        }
      } else if (style === 'arc') {
        for (let i = 5; i < n - 3; i += step) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          ctx.fillStyle = U.rgba(pal.light, 0.12);
          ctx.beginPath();
          ctx.ellipse(p.x + p.nx * p.r * 0.4 * side, p.y + p.ny * p.r * 0.4 * side,
            p.r * 0.5, p.r * 0.28, Math.atan2(p.ty, p.tx), 0, TAU);
          ctx.fill();
          if (i % 16 === 5 && !perf) {
            drawLightning(ctx, p.x - p.tx * p.r, p.y - p.ty * p.r, p.x + p.tx * p.r, p.y + p.ty * p.r,
              4, p.r * 0.4, i + pf.seed, U.rgba(pal.accent, 0.45), Math.max(0.7, p.r * 0.05));
          }
        }
      } else if (style === 'neon') {
        ctx.fillStyle = U.rgba(pal.dark, 0.32);
        ctx.fillRect(-4000, -4000, 8000, 8000);
        for (let i = 6; i < n - 3; i += step) {
          const p = points[i];
          const side = i % 2 === 0 ? 1 : -1;
          ctx.strokeStyle = U.rgba(pal.accent, 0.4);
          ctx.lineWidth = Math.max(0.8, p.r * 0.06);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 0.15 * side, p.y + p.ny * p.r * 0.15 * side);
          ctx.quadraticCurveTo(
            p.x + p.nx * p.r * 0.5 * side + p.tx * p.r * 0.3,
            p.y + p.ny * p.r * 0.5 * side + p.ty * p.r * 0.3,
            p.x + p.nx * p.r * 0.8 * side + p.tx * p.r * 0.6,
            p.y + p.ny * p.r * 0.8 * side + p.ty * p.r * 0.6
          );
          ctx.stroke();
        }
      } else if (style === 'nuclear') {
        // 碳纤维斜纹。
        for (let i = 3; i < n - 2; i += perf ? 5 : 4) {
          const p = points[i];
          ctx.strokeStyle = U.rgba(pal.light, 0.07);
          ctx.lineWidth = Math.max(0.7, p.r * 0.08);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 0.8 - p.tx * p.r * 0.3, p.y + p.ny * p.r * 0.8 - p.ty * p.r * 0.3);
          ctx.lineTo(p.x - p.nx * p.r * 0.8 + p.tx * p.r * 0.3, p.y - p.ny * p.r * 0.8 + p.ty * p.r * 0.3);
          ctx.stroke();
        }
        for (let i = 6; i < n - 3; i += step) {
          const p = points[i];
          if (i % 16 === 6) {
            drawLightning(ctx,
              p.x + p.nx * p.r * 0.85, p.y + p.ny * p.r * 0.85,
              p.x - p.nx * p.r * 0.85, p.y - p.ny * p.r * 0.85,
              5, p.r * 0.28, i + pf.seed,
              U.rgba(pal.accent, 0.8), Math.max(0.9, p.r * 0.1));
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.85);
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1, p.r * 0.12), 0, TAU);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },

    _drawEnergyOverlay(ctx, snake, points, time) {
      const pf = artProfile(snake);
      if (pf.kind === 'player') {
        this._formEnergy(ctx, snake, points, time, pf);
        return;
      }
      this._drawCyberOverlay(ctx, snake, points, time);
    },

    _formEnergy(ctx, snake, points, time, pf) {
      const stage = pf.stage;
      if (stage < 1 || !points.length) return;
      const pal = pf.pal;
      const n = points.length;
      const perf = this._perf;
      const path = this._bodyPath(points, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.05 + stage * 0.018;
      ctx.strokeStyle = pf.aura;
      ctx.lineWidth = 3 + stage * 0.7;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
      const style = pf.traits.crackStyle;
      const seed = pf.seed;
      const count = perf ? 4 : 8;
      if (style === 'pollen') {
        for (let i = 0; i < count; i += 1) {
          const p = points[Math.abs(seed + i * 17) % n];
          const phase = (time * 0.3 + i * 0.17) % 1;
          const x = p.x + Math.cos(i * 2.1 + time) * p.r * (1.2 + phase * 1.4);
          const y = p.y + Math.sin(i * 1.7 + time) * p.r * (1.2 + phase * 1.4) - phase * p.r;
          ctx.globalAlpha = (1 - phase) * 0.35;
          ctx.fillStyle = i % 2 ? pal.light : pal.accent;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.7, p.r * 0.07), 0, TAU);
          ctx.fill();
        }
      } else if (style === 'lava') {
        for (let i = 0; i < count; i += 1) {
          const p = points[Math.abs(seed + i * 23) % n];
          const phase = (time * 0.5 + i * 0.21) % 1;
          ctx.globalAlpha = (1 - phase) * 0.45;
          ctx.fillStyle = i % 3 ? pal.accent : pal.core || pal.eye;
          ctx.beginPath();
          ctx.arc(p.x + Math.sin(time * 2 + i) * p.r, p.y - phase * p.r * 3, Math.max(0.7, p.r * 0.06), 0, TAU);
          ctx.fill();
        }
      } else if (style === 'arc') {
        ctx.globalCompositeOperation = 'lighter';
        if (stage >= 2 && !perf) {
          for (let i = 0; i < 2; i += 1) {
            const a = points[Math.abs(seed + i * 31) % Math.max(1, n - 2)];
            const b = points[Math.min(n - 1, Math.abs(seed + i * 31) % Math.max(1, n - 2) + 3)];
            drawLightning(ctx, a.x, a.y, b.x, b.y, 5, a.r * 1.6, i + seed + 5,
              U.rgba(pal.accent, 0.55), Math.max(0.8, a.r * 0.08));
          }
        }
        for (let i = 0; i < count; i += 1) {
          const p = points[Math.abs(seed + i * 13) % n];
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = pal.light;
          ctx.beginPath();
          ctx.arc(p.x + p.nx * p.r, p.y + p.ny * p.r, Math.max(0.6, p.r * 0.05), 0, TAU);
          ctx.fill();
        }
      } else if (style === 'neon') {
        for (let i = 0; i < count; i += 1) {
          const p = points[Math.abs(seed + i * 19) % n];
          const side = i % 2 ? 1 : -1;
          ctx.globalAlpha = 0.18 + Math.sin(time * 2 + i) * 0.05;
          ctx.fillStyle = i % 3 ? pal.accent : pal.light;
          ctx.beginPath();
          ctx.arc(p.x + p.nx * p.r * 0.8 * side, p.y + p.ny * p.r * 0.8 * side, Math.max(0.7, p.r * 0.06), 0, TAU);
          ctx.fill();
        }
      } else if (style === 'nuclear') {
        for (let i = 0; i < count; i += 1) {
          const p = points[Math.abs(seed + i * 29) % n];
          ctx.globalAlpha = 0.16 + Math.sin(time * 3 + i) * 0.04;
          ctx.fillStyle = i % 2 ? pal.accent : pal.core || pal.eye;
          ctx.beginPath();
          ctx.arc(p.x, p.y - p.r * 0.1, Math.max(0.8, p.r * 0.08), 0, TAU);
          ctx.fill();
        }
        if (stage >= 3) {
          const scan = (time * 0.4) % 1;
          const p = points[Math.floor(scan * (n - 1))];
          ctx.globalAlpha = 0.25;
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * p.r * 1.2, p.y + p.ny * p.r * 1.2);
          ctx.lineTo(p.x - p.nx * p.r * 1.2, p.y - p.ny * p.r * 1.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    // 尾饰。
    _formTail(ctx, snake, points, time, pf) {
      if (pf.kind !== 'player' || points.length < 3) return;
      const stage = pf.stage;
      if (stage < 2) return;
      const tail = points[points.length - 1];
      const pal = pf.pal;
      const style = pf.traits.tailStyle;
      const ang = Math.atan2(tail.ty, tail.tx);
      const r = tail.r;
      const grow = 0.6 + stage * 0.14;
      ctx.save();
      ctx.translate(tail.x + tail.tx * r * 0.55, tail.y + tail.ty * r * 0.55);
      ctx.rotate(ang);
      if (style === 'leaf') {
        for (let i = -1; i <= 1; i += 1) {
          drawLeaf(ctx, 0, i * r * 0.12, i * 0.32, r * (1.3 + grow), r * 0.28,
            U.rgba(i % 2 ? pal.light : pal.body2, 0.7), U.rgba(pal.accent, 0.65), 0.7);
        }
        ctx.strokeStyle = U.rgba(pal.accent, 0.6);
        ctx.lineWidth = Math.max(0.9, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 1.4, Math.sin(time * 2 + snake.phaseSeed) * r * 0.4, r * 2.1, 0);
        ctx.stroke();
      } else if (style === 'spear') {
        drawShard(ctx, 0, 0, 0, r * (1.7 + grow * 0.6), r * 0.34,
          U.rgba(pal.dark, 0.95), U.rgba(pal.accent, 0.8), U.rgba(pal.core || pal.eye, 0.8));
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.rgba(pal.accent, 0.45);
        ctx.beginPath();
        ctx.ellipse(r * 1.4, 0, r * (0.5 + grow * 0.2), r * 0.22, 0, 0, TAU);
        ctx.fill();
      } else if (style === 'bolt') {
        drawLightning(ctx, 0, 0, r * 1.6, -r * 0.7, 4, r * 0.5, pf.seed,
          U.rgba(pal.light, 0.85), Math.max(1, r * 0.12));
        drawLightning(ctx, 0, 0, r * 1.6, r * 0.7, 4, r * 0.5, pf.seed + 3,
          U.rgba(pal.accent, 0.75), Math.max(1, r * 0.1));
        ctx.fillStyle = U.rgba(pal.light, 0.9);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, r * 0.16), 0, TAU);
        ctx.fill();
      } else if (style === 'wisp') {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = -1; i <= 1; i += 1) {
          const sway = Math.sin(time * 1.8 + i * 1.7) * r * 0.4;
          ctx.strokeStyle = U.rgba(i ? pal.accent : pal.light, 0.45);
          ctx.lineWidth = Math.max(0.8, r * 0.09);
          ctx.beginPath();
          ctx.moveTo(0, i * r * 0.16);
          ctx.quadraticCurveTo(r * 0.9, i * r * 0.5 + sway, r * (1.9 + grow * 0.5), i * r * 0.8 + sway);
          ctx.stroke();
        }
      } else if (style === 'reactor') {
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.42);
        ctx.lineTo(r * 1.2, -r * 0.3);
        ctx.lineTo(r * 1.45, 0);
        ctx.lineTo(r * 1.2, r * 0.3);
        ctx.lineTo(-r * 0.2, r * 0.42);
        ctx.closePath();
        ctx.fillStyle = U.rgba(pal.dark, 0.97);
        ctx.fill();
        ctx.strokeStyle = U.rgba(pal.accent, 0.8);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.9);
        ctx.beginPath();
        ctx.arc(r * 0.95, 0, Math.max(1, r * 0.16), 0, TAU);
        ctx.fill();
        ctx.strokeStyle = U.rgba(pal.accent, 0.6);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(r * 0.95, 0, Math.max(1.8, r * 0.3), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    },

    // 悬浮龙核 / 反应堆核心。
    _formCore(ctx, snake, time, pf) {
      const head = snake.nodes[0];
      if (!head) return;
      const R = snake.headRadius;
      const pal = pf.pal;
      const form = pf.formId;
      const stage = pf.stage;
      const coreColor = pf.core;
      const aura = pf.aura;
      const orbit = time * 0.55 + snake.phaseSeed;
      const orbitR = R * (2.2 + (stage - 5) * 0.16);
      const px = head.x + Math.cos(orbit) * orbitR - Math.sin(snake.angle) * R * 0.7;
      const py = head.y + Math.sin(orbit) * orbitR + Math.cos(snake.angle) * R * 0.7;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(px, py, 0, px, py, R * 1.4);
      halo.addColorStop(0, U.rgba('#ffffff', 0.9));
      halo.addColorStop(0.22, U.rgba(coreColor, 0.8));
      halo.addColorStop(1, U.rgba(aura, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, R * 1.4, 0, TAU);
      ctx.fill();
      const pulse = 0.85 + Math.sin(time * 2.4) * 0.12;
      // 核心球体。
      ctx.fillStyle = U.rgba('#ffffff', 0.9);
      ctx.beginPath();
      ctx.arc(px, py, R * 0.18 * pulse, 0, TAU);
      ctx.fill();
      ctx.fillStyle = U.rgba(coreColor, 0.7);
      ctx.beginPath();
      ctx.arc(px, py, R * 0.3 * pulse, 0, TAU);
      ctx.fill();
      // 龙脉专属环绕。
      ctx.lineWidth = 1;
      if (form === 'forest') {
        for (let i = 0; i < 3; i += 1) {
          const a = orbit * 1.4 + (i / 3) * TAU;
          drawLeaf(ctx, px + Math.cos(a) * R * 0.55, py + Math.sin(a) * R * 0.55, a + Math.PI / 2,
            R * 0.55, R * 0.16, U.rgba(pal.body2, 0.8), U.rgba(pal.accent, 0.7), 0.7);
        }
        ctx.strokeStyle = U.rgba(pal.accent, 0.6);
        ctx.beginPath();
        ctx.arc(px, py, R * (0.5 + Math.sin(time * 2.2) * 0.05), orbit, orbit + Math.PI * 1.4);
        ctx.stroke();
      } else if (form === 'magma') {
        for (let i = 0; i < 4; i += 1) {
          const a = orbit * 1.6 + (i / 4) * TAU;
          ctx.fillStyle = U.rgba(i % 2 ? pal.accent : coreColor, 0.7);
          ctx.beginPath();
          ctx.ellipse(px + Math.cos(a) * R * 0.62, py + Math.sin(a) * R * 0.62, R * 0.1, R * 0.2, a, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = U.rgba(pal.accent, 0.55);
        ctx.beginPath();
        ctx.arc(px, py, R * 0.55, -time, -time + Math.PI * 1.5);
        ctx.stroke();
      } else if (form === 'storm') {
        for (let i = 0; i < 2; i += 1) {
          const a = orbit + i * Math.PI;
          drawLightning(ctx, px, py, head.x + Math.cos(a) * R * 1.5, head.y + Math.sin(a) * R * 1.5,
            4, R * 0.2, i + pf.seed, U.rgba(pal.accent, 0.55), Math.max(0.8, R * 0.035));
        }
        ctx.strokeStyle = U.rgba(pal.light, 0.7);
        ctx.beginPath();
        ctx.arc(px, py, R * 0.42, orbit * 2, orbit * 2 + Math.PI * 1.6);
        ctx.stroke();
      } else if (form === 'wraith') {
        ctx.fillStyle = 'rgba(3, 2, 8, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, R * 0.26, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = U.rgba(pal.accent, 0.8);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, R * 0.34, orbit, orbit + Math.PI * 1.5);
        ctx.stroke();
        for (let i = 0; i < 2; i += 1) {
          const a = -orbit * 1.3 + i * Math.PI;
          ctx.strokeStyle = U.rgba(pal.light, 0.4);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px + Math.cos(a) * R * 1.2, py + Math.sin(a) * R * 1.2, px + Math.cos(a) * R * 2.0, py + Math.sin(a) * R * 1.6);
          ctx.stroke();
        }
      } else if (form === 'atomic') {
        // 橙红核心 + 青蓝约束环。
        ctx.strokeStyle = U.rgba(pal.accent, 0.75);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(px, py, R * 0.55, R * 0.24, orbit, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(px, py, R * 0.55, R * 0.24, orbit + Math.PI / 2, 0, TAU);
        ctx.stroke();
        for (let i = 0; i < 4; i += 1) {
          const a = orbit * 2.2 + (i / 4) * TAU;
          const ex = px + Math.cos(a) * R * 0.55;
          const ey = py + Math.sin(a) * R * 0.24;
          ctx.fillStyle = U.rgba(pal.accent, 0.9);
          ctx.beginPath();
          ctx.arc(ex, ey, Math.max(1, R * 0.06), 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // 头部后方的角冠 / 兜帽 / 鬓毛 / 圣环（玩家）。
    _formHeadBack(ctx, snake, R, time, pf, o) {
      const stage = pf.stage;
      const pal = pf.pal;
      const form = pf.formId;
      const isMain = !o.extra && !o.tail;
      const outline = U.rgba(pal.dark, 0.82);
      ctx.save();
      if (isMain && stage >= 6) this._formHalos(ctx, snake, R, time, pf);

      if (form === 'forest') {
        this._formManeStrands(ctx, R, time, pal, 'vine');
        if (stage >= 1) {
          const depth = stage >= 5 ? 2 : stage >= 3 ? 1 : 0;
          const len = R * (0.5 + Math.min(stage, 7) * 0.13);
          for (const side of [-1, 1]) {
            drawBranchHorn(ctx, -0.3 * R, side * 0.46 * R, Math.PI + side * 0.5, len,
              R * (0.055 + stage * 0.011), depth,
              stage >= 6 ? pal.light : pal.accent, pal.light, outline,
              stage * 7 + (side > 0 ? 3 : 1));
          }
          if (stage >= 5) drawTaperedHorn(ctx, -0.5 * R, 0, -1.3 * R, 0, R * 0.06, pal.accent, outline);
        }
        if (stage >= 2) {
          for (const side of [-1, 1]) {
            drawLeaf(ctx, -0.54 * R, side * 0.66 * R, Math.PI - side * 0.7,
              R * (0.6 + stage * 0.05), R * 0.2,
              U.rgba(pal.body2, 0.9), U.rgba(pal.accent, 0.7), 0.8);
          }
        }
        if (isMain && stage >= 6) {
          // 世界树枝冠。
          const branches = stage >= 7 ? 5 : 3;
          for (const side of [-1, 1]) {
            for (let i = 0; i < branches; i += 1) {
              const a = Math.PI + side * (0.4 + i * 0.24);
              const len = R * (0.8 + i * 0.14);
              drawBranchHorn(ctx, -0.4 * R, side * 0.5 * R, a, len, R * 0.06, 1,
                U.mixHex(pal.accent, pal.light, 0.4), pal.light, outline, i + 3);
              drawLeaf(ctx, -0.4 * R + Math.cos(a) * len, side * 0.5 * R + Math.sin(a) * len,
                a + 0.4, R * 0.42, R * 0.15, U.rgba(pal.accent, 0.65), null, 0);
            }
          }
        }
      } else if (form === 'magma') {
        this._formManeStrands(ctx, R, time, pal, 'ember');
        if (stage >= 1) {
          const count = stage >= 6 ? 4 : stage >= 4 ? 3 : stage >= 2 ? 2 : 1;
          for (const side of [-1, 1]) {
            for (let i = 0; i < count; i += 1) {
              const by = side * (0.36 + i * 0.2) * R;
              const tipY = side * (0.8 + i * 0.42 + stage * 0.04) * R;
              const tipX = -(0.85 + i * 0.22 + stage * 0.05) * R;
              drawTaperedHorn(ctx, -0.28 * R, by, tipX, tipY,
                R * (0.1 - i * 0.016 + stage * 0.008),
                i % 2 ? pal.dark : U.mixHex(pal.base, pal.dark, 0.4),
                stage >= 5 ? U.rgba(pal.accent, 0.9) : outline);
            }
          }
          if (stage >= 5) drawTaperedHorn(ctx, -0.45 * R, 0, -1.5 * R, 0, R * 0.07, pal.accent, outline);
        }
        if (stage >= 2) {
          // 颊侧黑曜甲。
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0.1 * R, side * 0.62 * R);
            ctx.lineTo(-0.7 * R, side * 0.86 * R);
            ctx.lineTo(-0.5 * R, side * 0.42 * R);
            ctx.closePath();
            ctx.fillStyle = U.rgba(pal.dark, 0.9);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.5);
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      } else if (form === 'storm') {
        this._formManeStrands(ctx, R, time, pal, 'cloud');
        if (stage >= 1) {
          const count = stage >= 5 ? 3 : stage >= 3 ? 2 : 1;
          for (const side of [-1, 1]) {
            for (let i = 0; i < count; i += 1) {
              const bx = (-0.28 - i * 0.1) * R;
              const by = side * (0.42 + i * 0.16) * R;
              const ang = Math.PI + side * (0.55 + i * 0.1);
              const len = R * (0.65 + stage * 0.08 - i * 0.06);
              drawShard(ctx, bx, by, ang, len, R * (0.1 + stage * 0.006 - i * 0.01),
                U.rgba(pal.light, 0.7), U.rgba(pal.accent, 0.7), 'rgba(255,255,255,0.8)');
            }
          }
        }
        if (stage >= 5 && !this._perf) {
          for (const side of [-1, 1]) {
            drawLightning(ctx, -0.9 * R, side * 1.2 * R, -0.3 * R, side * 0.5 * R, 4, R * 0.25,
              pf.seed + (side > 0 ? 2 : 5), U.rgba(pal.accent, 0.55), Math.max(0.8, R * 0.04));
          }
        }
        if (stage >= 2) {
          // 冰晶耳簇。
          for (const side of [-1, 1]) {
            for (let i = 0; i < 2; i += 1) {
              drawShard(ctx, -0.5 * R, side * (0.55 + i * 0.14) * R, Math.PI + side * 0.6,
                R * 0.42, R * 0.07, U.rgba(pal.light, 0.8), U.rgba('#ffffff', 0.8), null);
            }
          }
        }
      } else if (form === 'wraith') {
        this._formManeStrands(ctx, R, time, pal, 'smoke');
        if (stage >= 2) {
          const scale = 0.72 + stage * 0.12;
          drawHoodShape(ctx, R, scale, U.rgba(pal.body2, 0.94), U.rgba(pal.dark, 0.9),
            pal.accent, stage >= 4 ? 0.7 : 0.42, pf.seed);
          // 兜帽内侧高光。
          ctx.strokeStyle = U.rgba(pal.light, 0.24);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(-0.1 * R, 0, R * (0.7 + stage * 0.08), R * (0.9 + stage * 0.12), 0, -1.1, 1.1);
          ctx.stroke();
        }
        if (stage >= 3) {
          for (const side of [-1, 1]) {
            for (let i = 0; i < 2; i += 1) {
              const sway = Math.sin(time * 1.8 + i + side) * R * 0.18;
              ctx.strokeStyle = U.rgba(i ? pal.accent : pal.light, 0.45);
              ctx.lineWidth = Math.max(0.9, R * (0.04 - i * 0.012));
              ctx.beginPath();
              ctx.moveTo(-0.6 * R, side * (0.5 + i * 0.2) * R);
              ctx.bezierCurveTo(-1.2 * R, side * (0.8 + i * 0.2) * R + sway,
                -1.7 * R, side * (1.1 + i * 0.3) * R - sway,
                -2.3 * R, side * (1.3 + i * 0.4) * R + sway);
              ctx.stroke();
            }
          }
        }
        if (isMain && stage >= 6) {
          ctx.strokeStyle = U.rgba(pal.accent, 0.6);
          ctx.lineWidth = Math.max(1, R * 0.03);
          for (let i = 0; i < 5; i += 1) {
            const a = -Math.PI * 0.5 + (i - 2) * 0.32;
            ctx.beginPath();
            ctx.moveTo(-0.2 * R, 0);
            ctx.lineTo(-0.2 * R + Math.cos(a) * R * 1.7, Math.sin(a) * R * 1.7);
            ctx.stroke();
          }
        }
      } else if (form === 'atomic') {
        this._formManeStrands(ctx, R, time, pal, 'vent');
        if (stage >= 2) {
          const plates = stage >= 6 ? 4 : stage >= 4 ? 3 : stage >= 3 ? 2 : 1;
          for (let i = 0; i < plates; i += 1) {
            const bx = (-0.26 - i * 0.22) * R;
            const by = (i % 2 ? 1 : -1) * (0.08 + i * 0.14) * R;
            const w = R * (0.5 + stage * 0.03);
            const h = R * (0.16 + stage * 0.012);
            ctx.save();
            ctx.translate(bx, by);
            ctx.beginPath();
            ctx.moveTo(-w * 0.5, -h);
            ctx.lineTo(w * 0.5, -h * 0.7);
            ctx.lineTo(w * 0.72, 0);
            ctx.lineTo(w * 0.5, h * 0.7);
            ctx.lineTo(-w * 0.5, h);
            ctx.closePath();
            ctx.fillStyle = U.rgba(pal.dark, 0.96);
            ctx.fill();
            ctx.strokeStyle = U.rgba(pal.accent, 0.65);
            ctx.lineWidth = 0.9;
            ctx.stroke();
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.8);
            ctx.beginPath();
            ctx.arc(w * 0.38, 0, Math.max(0.8, R * 0.05), 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
        if (stage >= 4) {
          // 传感器天线。
          for (const side of [-1, 1]) {
            ctx.strokeStyle = U.rgba(pal.accent, 0.65);
            ctx.lineWidth = Math.max(0.8, R * 0.03);
            ctx.beginPath();
            ctx.moveTo(-0.6 * R, side * 0.5 * R);
            ctx.lineTo(-1.5 * R, side * (0.9 + Math.sin(time * 2 + side) * 0.08) * R);
            ctx.stroke();
            ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.9);
            ctx.beginPath();
            ctx.arc(-1.5 * R, side * 0.9 * R, Math.max(0.8, R * 0.045), 0, TAU);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },

    // 圣龙 / 神龙阶段的形态圣环。
    _formHalos(ctx, snake, R, time, pf) {
      const pal = pf.pal;
      const stage = pf.stage;
      const form = pf.formId;
      const pulse = 0.8 + Math.sin(time * 2.3 + snake.phaseSeed) * 0.14;
      const rings = stage >= 7 ? 4 : 3;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rings; i += 1) {
        const t = i / Math.max(1, rings - 1);
        const color = form === 'wraith'
          ? (i % 2 ? pal.accent : pal.light)
          : form === 'atomic'
            ? (i % 2 ? pal.accent : pal.core || pal.eye)
            : (i % 2 ? pal.light : pal.accent);
        ctx.globalAlpha = (0.2 - i * 0.03) * pulse;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, R * (0.055 - i * 0.008));
        ctx.beginPath();
        ctx.ellipse(-0.18 * R, 0, R * (1.35 + i * 0.34), R * (1.05 + i * 0.26), 0, 0, TAU);
        ctx.stroke();
        // 断开的轨道弧。
        ctx.globalAlpha = 0.26 - i * 0.03;
        ctx.beginPath();
        ctx.arc(-0.18 * R, 0, R * (1.28 + i * 0.32), time * (i % 2 ? -0.3 : 0.36) + i, time * (i % 2 ? -0.3 : 0.36) + i + 1.6);
        ctx.stroke();
        t;
      }
      if (stage >= 7) {
        const rot = time * 0.25;
        for (let i = 0; i < (this._perf ? 10 : 20); i += 1) {
          const a = rot + (i / 20) * TAU;
          const rr = R * (2.1 + (i % 3) * 0.5);
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = i % 3 === 0 ? (pal.core || pal.eye) : i % 2 ? pal.accent : pal.light;
          ctx.beginPath();
          ctx.arc(-0.18 * R + Math.cos(a) * rr, Math.sin(a) * rr * 0.85, Math.max(0.7, R * 0.04), 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // 鬓毛 / 火焰 / 云气 / 烟雾 / 散热气流。
    _formManeStrands(ctx, R, time, pal, style) {
      const sway = Math.sin(time * 2 + 0.3) * R * 0.1;
      const perf = this._perf;
      ctx.save();
      if (style === 'vine') {
        for (let i = 0; i < 3; i += 1) {
          for (const side of [-1, 1]) {
            ctx.strokeStyle = U.rgba(i % 2 ? pal.light : pal.body2, 0.68);
            ctx.lineWidth = Math.max(1, R * (0.05 - i * 0.01));
            ctx.beginPath();
            ctx.moveTo(-0.15 * R, side * (0.3 + i * 0.15) * R);
            ctx.bezierCurveTo(-0.6 * R, side * (0.7 + i * 0.2) * R,
              -1.2 * R, side * (0.8 + i * 0.2) * R + sway,
              -1.9 * R, side * (0.7 + i * 0.25) * R + sway);
            ctx.stroke();
            if (!perf) {
              drawLeaf(ctx, -1.9 * R, side * (0.7 + i * 0.25) * R + sway, Math.PI + side * 0.4,
                R * 0.32, R * 0.11, U.rgba(pal.accent, 0.5), null, 0);
            }
          }
        }
      } else if (style === 'ember') {
        for (let i = 0; i < 4; i += 1) {
          for (const side of [-1, 1]) {
            if (perf && i > 1) continue;
            const flick = Math.sin(time * 6 + i * 1.7 + side) * R * 0.06;
            ctx.beginPath();
            ctx.moveTo(-0.2 * R, side * (0.3 + i * 0.13) * R);
            ctx.quadraticCurveTo(-0.8 * R, side * (0.5 + i * 0.22) * R + flick,
              -1.6 * R, side * (0.6 + i * 0.3) * R + sway + flick);
            ctx.quadraticCurveTo(-0.9 * R, side * (0.4 + i * 0.2) * R,
              -0.2 * R, side * (0.3 + i * 0.13) * R);
            ctx.closePath();
            ctx.fillStyle = U.rgba(i % 2 ? pal.accent : (pal.core || pal.eye), 0.3 - i * 0.04);
            ctx.fill();
          }
        }
      } else if (style === 'cloud') {
        for (let i = 0; i < 3; i += 1) {
          for (const side of [-1, 1]) {
            ctx.strokeStyle = U.rgba(i % 2 ? pal.light : pal.body2, 0.5);
            ctx.lineWidth = Math.max(1, R * (0.06 - i * 0.014));
            ctx.beginPath();
            ctx.moveTo(-0.2 * R, side * (0.34 + i * 0.16) * R);
            ctx.bezierCurveTo(-0.7 * R, side * (0.8 + i * 0.2) * R + sway,
              -1.2 * R, side * (0.5 + i * 0.25) * R - sway,
              -1.9 * R, side * (0.8 + i * 0.28) * R + sway);
            ctx.stroke();
          }
        }
      } else if (style === 'smoke') {
        for (let i = 0; i < 3; i += 1) {
          for (const side of [-1, 1]) {
            if (perf && i > 1) continue;
            ctx.strokeStyle = U.rgba(i % 2 ? pal.dark : pal.body2, 0.55);
            ctx.lineWidth = Math.max(1.2, R * (0.07 - i * 0.016));
            ctx.beginPath();
            ctx.moveTo(-0.2 * R, side * (0.3 + i * 0.14) * R);
            ctx.bezierCurveTo(-0.8 * R, side * (0.7 + i * 0.18) * R + sway,
              -1.4 * R, side * (0.9 + i * 0.24) * R - sway,
              -2.0 * R, side * (0.9 + i * 0.3) * R + sway);
            ctx.stroke();
          }
        }
      } else if (style === 'vent') {
        for (let i = 0; i < 3; i += 1) {
          for (const side of [-1, 1]) {
            const ang = Math.PI + side * (0.45 + i * 0.18);
            const len = R * (0.55 + i * 0.16);
            ctx.strokeStyle = U.rgba(pal.accent, 0.3 - i * 0.06);
            ctx.lineWidth = Math.max(1, R * (0.05 - i * 0.01));
            ctx.beginPath();
            ctx.moveTo(-0.25 * R, side * (0.3 + i * 0.15) * R);
            ctx.lineTo(-0.25 * R + Math.cos(ang) * len, side * (0.3 + i * 0.15) * R + Math.sin(ang) * len);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },

    // 头面纹路 / 装甲 / 额心核心。
    _formHeadPattern(ctx, snake, R, time, pf, headPath) {
      const pal = pf.pal;
      const stage = pf.stage;
      const form = pf.formId;
      const perf = this._perf;
      ctx.save();
      ctx.clip(headPath);
      if (form === 'forest') {
        ctx.strokeStyle = U.rgba(pal.accent, 0.4);
        ctx.lineWidth = Math.max(0.7, R * 0.028);
        for (const side of [-1, 1]) {
          for (let i = 0; i < 2; i += 1) {
            ctx.beginPath();
            ctx.moveTo(0.15 * R, side * (0.2 + i * 0.16) * R);
            ctx.quadraticCurveTo(0.7 * R, side * (0.34 + i * 0.16) * R, 1.2 * R, side * (0.1 + i * 0.12) * R);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = U.rgba(pal.light, 0.2);
        ctx.beginPath();
        ctx.moveTo(-0.4 * R, 0);
        ctx.quadraticCurveTo(0.4 * R, -0.1 * R, 1.1 * R, 0);
        ctx.stroke();
      } else if (form === 'magma') {
        ctx.strokeStyle = U.rgba(pal.dark, 0.6);
        ctx.lineWidth = Math.max(2, R * 0.12);
        ctx.beginPath();
        ctx.moveTo(-0.5 * R, 0);
        ctx.quadraticCurveTo(-0.1 * R, -0.3 * R, 0.5 * R, -0.18 * R);
        ctx.stroke();
        for (const side of [-1, 1]) {
          if (!perf) {
            drawLightning(ctx, 0.1 * R, side * 0.32 * R, 1.1 * R, side * 0.12 * R, 4, R * 0.12,
              side + pf.seed, U.rgba(pal.accent, 0.55), Math.max(0.8, R * 0.03));
          }
        }
      } else if (form === 'storm') {
        ctx.strokeStyle = U.rgba(pal.light, 0.35);
        ctx.lineWidth = Math.max(0.8, R * 0.03);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0.1 * R, side * 0.28 * R);
          ctx.lineTo(1.0 * R, side * 0.16 * R);
          ctx.stroke();
        }
        if (stage >= 4 && !perf) {
          drawLightning(ctx, 0.2 * R, -0.3 * R, 0.9 * R, 0.24 * R, 4, R * 0.16, pf.seed,
            U.rgba(pal.accent, 0.4), Math.max(0.6, R * 0.025));
        }
      } else if (form === 'wraith') {
        ctx.strokeStyle = U.rgba(pal.accent, 0.5);
        ctx.lineWidth = Math.max(0.8, R * 0.026);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-0.3 * R, side * 0.2 * R);
          ctx.quadraticCurveTo(0.4 * R, side * 0.5 * R, 1.2 * R, side * 0.32 * R);
          ctx.stroke();
        }
        ctx.fillStyle = U.rgba(pal.dark, 0.5);
        ctx.beginPath();
        ctx.ellipse(0.55 * R, 0, R * 0.55, R * 0.34, 0, 0, TAU);
        ctx.fill();
      } else if (form === 'atomic') {
        // 碳纤维纹 + 青蓝裂纹 + 额心橙核。
        ctx.strokeStyle = U.rgba(pal.light, 0.1);
        ctx.lineWidth = Math.max(0.7, R * 0.024);
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath();
          ctx.moveTo((-0.5 + i * 0.32) * R, -0.7 * R);
          ctx.lineTo((0.1 + i * 0.32) * R, 0.7 * R);
          ctx.stroke();
        }
        if (stage >= 3) {
          if (!perf) {
            drawLightning(ctx, 0.05 * R, -0.55 * R, 1.0 * R, 0.2 * R, 5, R * 0.18, pf.seed + 4,
              U.rgba(pal.accent, 0.55), Math.max(0.8, R * 0.03));
            drawLightning(ctx, 0.1 * R, 0.5 * R, 0.9 * R, 0.1 * R, 4, R * 0.14, pf.seed + 9,
              U.rgba(pal.accent, 0.45), Math.max(0.7, R * 0.025));
          }
          // 额心 / 吻端橙红核心。
          const pulse = 0.75 + Math.sin(time * 3 + snake.phaseSeed) * 0.18;
          ctx.globalCompositeOperation = 'lighter';
          const coreX = 0.35 * R;
          ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.35 * pulse);
          ctx.beginPath();
          ctx.arc(coreX, 0, R * 0.3 * pulse, 0, TAU);
          ctx.fill();
          ctx.fillStyle = U.rgba('#fff4d8', 0.85);
          ctx.beginPath();
          ctx.arc(coreX, 0, R * 0.1, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, 0.7);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(coreX, 0, R * 0.17, 0, TAU);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      ctx.restore();
    },

    // 形态专属龙须：藤须 / 火须 / 雷须 / 虚空须 / 传感天线。
    _formWhiskers(ctx, snake, R, time, pf) {
      const pal = pf.pal;
      const stage = pf.stage;
      const style = pf.traits.barbelStyle;
      const sway = Math.sin(time * 2.2 + snake.phaseSeed) * R * 0.16;
      const grow = stage >= 5 ? 1.6 : stage >= 3 ? 1 : 0.62;
      const reach = R * (1.5 + grow * 1.2);
      ctx.save();
      for (const side of [-1, 1]) {
        if (style === 'vine') {
          for (let i = 0; i < 2; i += 1) {
            ctx.strokeStyle = U.rgba(i ? pal.light : pal.body2, 0.85);
            ctx.lineWidth = Math.max(1, R * (0.055 - i * 0.012));
            ctx.beginPath();
            ctx.moveTo(1.25 * R, side * (0.2 + i * 0.12) * R);
            ctx.bezierCurveTo(1.6 * R, side * (0.6 + i * 0.18) * R + sway,
              reach * 0.8, side * (0.9 + i * 0.2) * R,
              reach, side * (1.05 + i * 0.24) * R - sway);
            ctx.stroke();
            if (!this._perf) {
              drawLeaf(ctx, reach, side * (1.05 + i * 0.24) * R - sway, Math.PI + side * 0.3,
                R * 0.34, R * 0.12, U.rgba(pal.accent, 0.6), null, 0);
            }
          }
        } else if (style === 'ember') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = U.rgba(pal.accent, 0.45);
          ctx.lineWidth = Math.max(2, R * 0.1);
          ctx.beginPath();
          ctx.moveTo(1.25 * R, side * 0.22 * R);
          ctx.bezierCurveTo(1.7 * R, side * 0.6 * R + sway, reach * 0.8, side * 0.95 * R, reach, side * 1.1 * R - sway);
          ctx.stroke();
          ctx.strokeStyle = U.rgba(pal.core || pal.eye, 0.9);
          ctx.lineWidth = Math.max(0.8, R * 0.045);
          ctx.stroke();
        } else if (style === 'spark') {
          ctx.strokeStyle = U.rgba(pal.light, 0.7);
          ctx.lineWidth = Math.max(0.9, R * 0.045);
          ctx.beginPath();
          ctx.moveTo(1.25 * R, side * 0.22 * R);
          ctx.bezierCurveTo(1.65 * R, side * 0.58 * R + sway, reach * 0.8, side * 0.92 * R, reach, side * 1.05 * R - sway);
          ctx.stroke();
          if (!this._perf && stage >= 4) {
            drawLightning(ctx, 1.6 * R, side * 0.6 * R, reach * 0.9, side * 1.0 * R, 4, R * 0.14,
              side + pf.seed, U.rgba(pal.accent, 0.6), Math.max(0.6, R * 0.025));
          }
        } else if (style === 'tendril') {
          ctx.strokeStyle = U.rgba(pal.accent, 0.5);
          ctx.lineWidth = Math.max(0.9, R * 0.04);
          for (let i = 0; i < 2; i += 1) {
            const off = i * R * 0.14;
            ctx.beginPath();
            ctx.moveTo(1.2 * R, side * (0.22 + off / R) * R);
            ctx.bezierCurveTo(1.6 * R, side * 0.6 * R + sway, reach * 0.9, side * 0.9 * R - sway, reach * 1.08, side * 1.1 * R);
            ctx.stroke();
          }
        } else if (style === 'sensor') {
          ctx.strokeStyle = U.rgba(pal.accent, 0.7);
          ctx.lineWidth = Math.max(0.9, R * 0.035);
          ctx.beginPath();
          ctx.moveTo(1.2 * R, side * 0.22 * R);
          ctx.quadraticCurveTo(1.7 * R, side * 0.38 * R + sway, reach, side * 0.52 * R);
          ctx.stroke();
          ctx.fillStyle = U.rgba(pal.core || pal.eye, 0.9);
          ctx.beginPath();
          ctx.arc(reach, side * 0.52 * R, Math.max(0.8, R * 0.045), 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // 形态专属龙髯 / 下颌装饰。
    _formBeard(ctx, snake, R, time, pf) {
      const pal = pf.pal;
      const stage = pf.stage;
      const style = pf.traits.barbelStyle;
      const sway = Math.sin(time * 2 + snake.phaseSeed) * R * 0.08;
      ctx.save();
      for (const side of [-1, 1]) {
        if (style === 'vine') {
          for (let i = 0; i < (stage >= 5 ? 3 : 2); i += 1) {
            drawLeaf(ctx, 1.05 * R, side * (0.3 + i * 0.13) * R,
              Math.PI * 0.72 + side * 0.3, R * (0.9 + stage * 0.05), R * 0.22,
              U.rgba(pal.body2, 0.85), U.rgba(pal.accent, 0.6), 0.7);
          }
        } else if (style === 'ember') {
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 2; i += 1) {
            ctx.strokeStyle = U.rgba(i ? pal.accent : pal.core || pal.eye, 0.65);
            ctx.lineWidth = Math.max(1, R * 0.06);
            ctx.beginPath();
            ctx.moveTo(1.1 * R, side * (0.32 + i * 0.16) * R);
            ctx.quadraticCurveTo(0.85 * R, side * (0.8 + i * 0.2) * R + sway,
              0.7 * R, side * (1.2 + i * 0.22) * R + sway);
            ctx.stroke();
          }
        } else if (style === 'spark') {
          for (let i = 0; i < 2; i += 1) {
            drawShard(ctx, 1.05 * R, side * (0.32 + i * 0.14) * R,
              Math.PI * 0.78 + side * 0.22, R * (0.5 + stage * 0.03), R * 0.08,
              U.rgba(pal.light, 0.75), U.rgba('#ffffff', 0.7), null);
          }
        } else if (style === 'tendril') {
          for (let i = 0; i < 2; i += 1) {
            ctx.strokeStyle = U.rgba(i ? pal.light : pal.accent, 0.4);
            ctx.lineWidth = Math.max(0.8, R * 0.04);
            ctx.beginPath();
            ctx.moveTo(1.15 * R, side * (0.3 + i * 0.16) * R);
            ctx.bezierCurveTo(0.9 * R, side * (0.7 + i * 0.2) * R + sway,
              0.6 * R, side * (1.0 + i * 0.24) * R - sway,
              0.4 * R, side * (1.25 + i * 0.3) * R);
            ctx.stroke();
          }
        } else if (style === 'sensor') {
          ctx.beginPath();
          ctx.moveTo(1.0 * R, side * 0.26 * R);
          ctx.lineTo(1.35 * R, side * 0.5 * R);
          ctx.lineTo(1.15 * R, side * 0.64 * R);
          ctx.lineTo(0.86 * R, side * 0.4 * R);
          ctx.closePath();
          ctx.fillStyle = U.rgba(pal.dark, 0.95);
          ctx.fill();
          ctx.strokeStyle = U.rgba(pal.accent, 0.6);
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.strokeStyle = U.rgba(pal.accent, 0.5);
          ctx.beginPath();
          ctx.moveTo(0.9 * R, side * 0.3 * R);
          ctx.lineTo(1.2 * R, side * 0.48 * R);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    // 玩家头部常态光晕（世界坐标）。
    _formAura(ctx, snake, head, R, time, pf) {
      const stage = pf.stage;
      const pal = pf.pal;
      const form = pf.formId;
      const pulse = 0.14 + Math.sin(time * 3.2 + snake.phaseSeed) * 0.045 + stage * 0.012;
      const aura = pf.aura;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = pulse;
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(head.x, head.y, R * (1.6 + stage * 0.1 + Math.sin(time * 2.5) * 0.1), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = Math.min(0.6, pulse + 0.16);
      ctx.strokeStyle = U.rgba(pal.light, 0.7);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(head.x, head.y, R * (1.5 + stage * 0.06), time * 0.8, time * 0.8 + Math.PI * 1.5);
      ctx.stroke();
      // 形态粒子。
      if (form === 'forest') {
        for (let i = 0; i < 4; i += 1) {
          const a = time * 0.6 + i * 1.7;
          ctx.globalAlpha = 0.25;
          ctx.fillStyle = i % 2 ? pal.light : pal.accent;
          ctx.beginPath();
          ctx.arc(head.x + Math.cos(a) * R * (2.1 + (i % 2) * 0.4), head.y + Math.sin(a * 1.2) * R * 1.7, Math.max(0.7, R * 0.06), 0, TAU);
          ctx.fill();
        }
      } else if (form === 'magma') {
        for (let i = 0; i < 4; i += 1) {
          const a = -time * 1.4 + i * 1.6;
          ctx.globalAlpha = 0.25;
          ctx.fillStyle = i % 2 ? pal.core || pal.eye : pal.accent;
          ctx.beginPath();
          ctx.arc(head.x + Math.cos(a) * R * 1.9, head.y - Math.abs(Math.sin(a)) * R * 2.2, Math.max(0.7, R * 0.06), 0, TAU);
          ctx.fill();
        }
      } else if (form === 'storm') {
        if (!this._perf) {
          drawLightning(ctx, head.x + R * 1.6, head.y - R * 0.8, head.x - R * 1.2, head.y + R * 0.6, 4, R * 0.28,
            pf.seed + 7, U.rgba(pal.accent, 0.35), 0.8);
        }
      } else if (form === 'wraith') {
        for (let i = 0; i < 3; i += 1) {
          const a = -time * 0.8 + i * 2.1;
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = i % 2 ? pal.accent : pal.light;
          ctx.beginPath();
          ctx.arc(head.x + Math.cos(a) * R * 2.1, head.y + Math.sin(a) * R * 1.7, Math.max(0.6, R * 0.05), 0, TAU);
          ctx.fill();
        }
      } else if (form === 'atomic') {
        for (let i = 0; i < 4; i += 1) {
          const a = time * 1.2 + (i / 4) * TAU;
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = i % 2 ? pal.accent : pal.core || pal.eye;
          ctx.beginPath();
          ctx.arc(head.x + Math.cos(a) * R * 2.0, head.y + Math.sin(a) * R * 1.75, Math.max(0.7, R * 0.055), 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // NPC 物种头部角冠 / 冠羽 / 棘刺。
    _speciesHeadBack(ctx, snake, R, time, pf) {
      const type = pf.species.horns || 'none';
      if (type === 'none') return;
      const pal = pf.pal;
      const outline = U.rgba(pal.dark, 0.8);
      const glow = U.rgba(pal.accent, 0.7);
      ctx.save();
      if (type === 'crown') {
        const gold = U.mixHex(pal.accent, '#ffe7a1', 0.5);
        drawTaperedHorn(ctx, -0.35 * R, -0.48 * R, -1.0 * R, -0.9 * R, R * 0.12, gold, outline);
        drawTaperedHorn(ctx, -0.35 * R, 0.48 * R, -1.0 * R, 0.9 * R, R * 0.12, gold, outline);
        drawTaperedHorn(ctx, -0.5 * R, 0, -1.35 * R, 0, R * 0.09, U.mixHex(gold, '#ffffff', 0.3), outline);
        ctx.fillStyle = U.rgba(gold, 0.8);
        ctx.beginPath();
        ctx.arc(-0.2 * R, 0, Math.max(1, R * 0.08), 0, TAU);
        ctx.fill();
      } else if (type === 'crystal') {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 2; i += 1) {
            drawShard(ctx, -0.3 * R, side * (0.42 + i * 0.15) * R, Math.PI + side * (0.55 + i * 0.16),
              R * (0.62 - i * 0.1), R * (0.1 - i * 0.02),
              U.rgba(pal.light, 0.7), U.rgba(pal.accent, 0.7), 'rgba(255,255,255,0.8)');
          }
        }
      } else if (type === 'brow') {
        for (const side of [-1, 1]) {
          drawTaperedHorn(ctx, -0.25 * R, side * 0.45 * R, -0.85 * R, side * 0.68 * R, R * 0.1,
            U.mixHex(pal.dark, pal.light, 0.35), outline);
        }
      } else if (type === 'leaf') {
        for (const side of [-1, 1]) {
          drawLeaf(ctx, -0.45 * R, side * 0.6 * R, Math.PI - side * 0.7, R * 0.75, R * 0.24,
            U.rgba(pal.body2, 0.85), U.rgba(pal.accent, 0.6), 0.7);
        }
      } else if (type === 'fin') {
        ctx.beginPath();
        ctx.moveTo(-0.55 * R, 0);
        ctx.quadraticCurveTo(-1.4 * R, -0.7 * R, -1.9 * R, 0);
        ctx.quadraticCurveTo(-1.4 * R, 0.7 * R, -0.55 * R, 0);
        ctx.closePath();
        ctx.fillStyle = U.rgba(pal.body2, 0.7);
        ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.strokeStyle = U.rgba(pal.light, 0.35);
        ctx.lineWidth = 0.7;
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.moveTo(-0.6 * R, 0);
          ctx.lineTo(-1.55 * R, i * 0.34 * R);
          ctx.stroke();
        }
      } else if (type === 'spike') {
        for (let i = -2; i <= 2; i += 1) {
          drawShard(ctx, (-0.35 - Math.abs(i) * 0.08) * R, i * 0.2 * R,
            Math.PI - 0.25 * i, R * (0.55 - Math.abs(i) * 0.06), R * 0.09,
            U.rgba(pal.dark, 0.9), U.rgba(pal.accent, 0.6), null);
        }
      }
      ctx.restore();
    },

    _drawHeadAuras(ctx, snake, points, time) {
      const head = points[0];
      const R = snake.headRadius;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (snake.spawnShield > 0) {
        const blinkOn = Math.sin(time * 27 + snake.phaseSeed) > -0.2;
        const pulse = blinkOn ? 0.65 : 0.16;
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.globalAlpha = pulse;
        const halo = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 2.4);
        halo.addColorStop(0, 'rgba(255, 244, 196, 0)');
        halo.addColorStop(0.62, 'rgba(255, 232, 154, 0.18)');
        halo.addColorStop(0.82, 'rgba(255, 242, 194, 0.42)');
        halo.addColorStop(1, 'rgba(255, 220, 130, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, R * 2.4, 0, U.TAU);
        ctx.fill();
        ctx.rotate(time * 1.1 + snake.phaseSeed);
        ctx.strokeStyle = 'rgba(255, 243, 191, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.95, 0, U.TAU * 0.64);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 211, 108, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, R * 2.22, Math.PI * 0.9, Math.PI * 1.64);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 247, 207, 0.9)';
        for (let i = 0; i < 6; i += 1) {
          ctx.rotate(U.TAU / 6);
          ctx.beginPath();
          ctx.arc(R * 1.95, 0, R * 0.075, 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      if (snake.isPlayer) {
        const pf = artProfile(snake);
        if (pf.kind === 'player' && (snake.evolutionStage || 0) >= 2) {
          this._formAura(ctx, snake, head, R, time, pf);
        }
      }
      if (snake.isIronHead) {
        ctx.save();
        ctx.translate(head.x, head.y);
        const ironPulse = 0.38 + Math.sin(time * 4.2) * 0.12;
        const ironHalo = ctx.createRadialGradient(0, 0, R * 0.7, 0, 0, R * 2.2);
        ironHalo.addColorStop(0, 'rgba(235, 249, 255, 0.28)');
        ironHalo.addColorStop(0.72, 'rgba(176, 220, 255, 0.12)');
        ironHalo.addColorStop(1, 'rgba(176, 220, 255, 0)');
        ctx.fillStyle = ironHalo;
        ctx.globalAlpha = ironPulse;
        ctx.beginPath();
        ctx.arc(0, 0, R * 2.2, 0, U.TAU);
        ctx.fill();
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = '#eaf8ff';
        ctx.lineWidth = 2;
        ctx.setLineDash([R * 0.45, R * 0.24]);
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.75, time * 1.4, time * 1.4 + Math.PI * 1.7);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(126, 199, 255, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, R * 2.02, -time * 0.8, -time * 0.8 + Math.PI * 1.2);
        ctx.stroke();
        ctx.fillStyle = '#f4fbff';
        for (let i = 0; i < 6; i += 1) {
          const a = time * 1.8 + i * (U.TAU / 6);
          const rr = R * (1.88 + Math.sin(time * 3 + i) * 0.06);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.065, 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      if (snake.hasBuff('frenzy')) {
        ctx.globalAlpha = 0.1;
        ctx.fillStyle = '#ff6655';
        ctx.beginPath();
        ctx.arc(head.x, head.y, R * 1.4 + Math.sin(time * 5) * 2, 0, U.TAU);
        ctx.fill();
      }
      if (snake.hasBuff('chrono')) {
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(-time * 0.9);
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = '#83f5ff';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 12; i += 1) {
          ctx.rotate(U.TAU / 12);
          ctx.beginPath();
          ctx.moveTo(R * 1.5, 0);
          ctx.lineTo(R * (i % 3 === 0 ? 1.76 : 1.66), 0);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (snake.hasBuff('reverse')) {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#d795ff';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.arc(head.x, head.y, R * 1.6, time * 1.3, time * 1.3 + Math.PI * 1.45);
        ctx.stroke();
      }
      if (snake.hasBuff('haste') || snake.hasBuff('frenzy')) {
        const trail = snake.hasBuff('frenzy') ? '#ff7660' : '#88ffe1';
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i += 1) {
          const offset = i * R * 0.18;
          ctx.beginPath();
          ctx.moveTo(head.x - Math.cos(snake.angle) * (R + offset), head.y - Math.sin(snake.angle) * (R + offset));
          ctx.lineTo(head.x - Math.cos(snake.angle) * (R * 2.5 + offset), head.y - Math.sin(snake.angle) * (R * 2.5 + offset));
          ctx.stroke();
        }
      }
      if (snake.hasBuff('tailhead') || snake.extraHeadCount) {
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = '#ffc477';
        ctx.beginPath();
        ctx.arc(head.x, head.y, R * 2.3, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };

  SA.SnakeArtist = SnakeArtist;
})();
