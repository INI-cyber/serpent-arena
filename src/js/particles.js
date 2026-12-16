/* particles.js — 食物碎屑、加速尾焰、击杀爆裂、飘字等视觉粒子。 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;

  class ParticleSystem {
    constructor(max) {
      this.max = max || 820;
      this.items = [];
      this.time = 0;
    }

    reset() {
      this.items.length = 0;
      this.time = 0;
    }

    spawn(x, y, options) {
      if (this.items.length >= this.max) {
        // 优先回收生命周期所剩无几的粒子。
        this.items.shift();
      }
      const o = options || {};
      const life = o.life == null ? 0.7 : o.life;
      const particle = {
        x,
        y,
        vx: o.vx || 0,
        vy: o.vy || 0,
        life,
        maxLife: life,
        size: o.size == null ? 3 : o.size,
        endSize: o.endSize == null ? null : o.endSize,
        color: o.color || '#7dffd0',
        alpha: o.alpha == null ? 1 : o.alpha,
        drag: o.drag == null ? 1.8 : o.drag,
        gravity: o.gravity || 0,
        angle: o.angle == null ? Math.random() * U.TAU : o.angle,
        spin: o.spin || 0,
        type: o.type || 'dot',
        additive: o.additive !== false,
        grow: o.grow || 0,
        wobble: o.wobble || 0,
        text: o.text || '',
        font: o.font || '600 16px "Microsoft YaHei", sans-serif',
        rotation: o.rotation == null ? 0 : o.rotation,
      };
      this.items.push(particle);
      return particle;
    }

    burst(x, y, color, count, options) {
      const o = options || {};
      for (let i = 0; i < count; i += 1) {
        const angle = o.angle == null ? Math.random() * U.TAU : o.angle + U.randomRange(-(o.spread || Math.PI), o.spread || Math.PI);
        const speed = U.randomRange(o.speedMin == null ? 18 : o.speedMin, o.speedMax == null ? 120 : o.speedMax);
        const type = o.type || (Math.random() < 0.28 ? 'spark' : 'dot');
        this.spawn(x + U.randomRange(-(o.radius || 4), o.radius || 4), y + U.randomRange(-(o.radius || 4), o.radius || 4), {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: U.randomRange(o.lifeMin == null ? 0.25 : o.lifeMin, o.lifeMax == null ? 0.7 : o.lifeMax),
          size: U.randomRange(o.sizeMin == null ? 1.2 : o.sizeMin, o.sizeMax == null ? 3.4 : o.sizeMax),
          color: Math.random() < 0.22 && o.color2 ? o.color2 : color,
          drag: o.drag == null ? 2.2 : o.drag,
          gravity: o.gravity || 0,
          type,
          additive: o.additive !== false,
          angle,
          spin: U.randomRange(-8, 8),
          grow: o.grow || 0,
        });
      }
    }

    ring(x, y, color, radius, options) {
      const o = options || {};
      return this.spawn(x, y, {
        life: o.life || 0.6,
        size: radius,
        endSize: o.endSize || radius * 2.4,
        color,
        alpha: o.alpha == null ? 0.7 : o.alpha,
        type: 'ring',
        drag: 999,
        additive: o.additive !== false,
        lineWidth: o.lineWidth || 2.5,
      });
    }

    floater(x, y, text, color, options) {
      const o = options || {};
      return this.spawn(x, y, {
        life: o.life || 0.95,
        size: o.size || 17,
        color,
        alpha: 1,
        type: 'text',
        text,
        font: o.font || `700 ${o.size || 17}px "Microsoft YaHei", sans-serif`,
        vx: o.vx || 0,
        vy: o.vy == null ? -34 : o.vy,
        drag: 1.8,
        additive: false,
      });
    }

    update(dt) {
      this.time += dt;
      const items = this.items;
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const p = items[i];
        p.life -= dt;
        if (p.life <= 0) {
          items.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damping = Math.max(0, 1 - p.drag * dt);
        p.vx *= damping;
        p.vy *= damping;
        p.vy += p.gravity * dt;
        p.rotation += p.spin * dt;
        if (p.grow) p.size += p.grow * dt * (p.endSize || 1);
      }
    }

    draw(ctx) {
      const items = this.items;
      if (!items.length) return;
      const mobile = !!SA.IS_MOBILE;

      // 发光粒子统一使用 lighter 混合，最后恢复。
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        if (!p.additive) continue;
        const t = U.clamp01(p.life / p.maxLife);
        const alpha = p.alpha * (p.type === 'ring' ? t * t : Math.pow(t, 0.72));
        if (alpha <= 0.003) continue;
        if (p.type === 'ring') {
          const size = p.endSize == null ? p.size : U.lerp(p.size, p.endSize, 1 - t);
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.lineWidth || 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, size), 0, U.TAU);
          ctx.stroke();
        } else if (p.type === 'spark') {
          const speed = Math.hypot(p.vx, p.vy);
          const length = Math.min(22, 3 + speed * 0.025);
          const angle = speed > 1 ? Math.atan2(p.vy, p.vx) : p.angle;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.7, p.size * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - Math.cos(angle) * length, p.y - Math.sin(angle) * length);
          ctx.stroke();
        } else if (p.type === 'shard') {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.7);
          ctx.lineTo(s * 0.8, 0);
          ctx.lineTo(0, s * 1.4);
          ctx.lineTo(-s * 0.7, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (p.type === 'smoke') {
          const size = p.size * (1 + (1 - t) * 2.4);
          ctx.globalAlpha = alpha * 0.32;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, size, 0, U.TAU);
          ctx.fill();
        } else if (p.type === 'text') {
          // 飘字不使用 lighter，留到第二遍绘制。
          continue;
        } else {
          const size = p.size * (0.65 + t * 0.6);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.3, size), 0, U.TAU);
          ctx.fill();
          if (!mobile && p.size > 2.2) {
            ctx.globalAlpha = alpha * 0.35;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(p.x - size * 0.3, p.y - size * 0.32, Math.max(0.2, size * 0.28), 0, U.TAU);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 非叠加层与飘字。
      ctx.save();
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        if (p.additive) continue;
        const t = U.clamp01(p.life / p.maxLife);
        ctx.globalAlpha = p.alpha * Math.pow(t, 0.6);
        if (p.type === 'text') {
          ctx.font = p.font;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(2, 10, 8, 0.72)';
          ctx.strokeText(p.text, p.x, p.y);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        } else {
          ctx.fillStyle = p.color;
          const s = p.size * (0.5 + t * 0.5);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          if (p.type === 'shard') {
            ctx.beginPath();
            ctx.moveTo(0, -s * 1.5);
            ctx.lineTo(s * 0.7, 0);
            ctx.lineTo(0, s * 1.2);
            ctx.lineTo(-s * 0.6, 0);
            ctx.closePath();
            ctx.fill();
          } else if (p.type === 'spark') {
            ctx.fillRect(-s * 1.6, -s * 0.35, s * 3.2, s * 0.7);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, s, 0, U.TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  SA.ParticleSystem = ParticleSystem;
})();
