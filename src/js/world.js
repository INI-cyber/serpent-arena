/*
 * world.js — 食物、增益掉落物、生成节奏与世界查询。
 * 地图是连续的，所有物体都存在于世界坐标里。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;

  let nextEntityId = 1;

  class World {
    constructor() {
      this.foods = [];
      this.buffPickups = [];
      this.clusters = [];
      this.time = 0;
      this.foodAccumulator = 0;
      this.buffAccumulator = 0;
      this.cleanupTimer = 0;
      this.foodTarget = CFG.food.initial;
    }

    reset() {
      this.foods.length = 0;
      this.buffPickups.length = 0;
      this.time = 0;
      this.foodAccumulator = 0;
      this.buffAccumulator = 0;
      this.cleanupTimer = 0;
      nextEntityId = 1;
      this._generateClusters();
      this._fillFoods(CFG.food.initial);
      for (let i = 0; i < CFG.buffs.initial; i += 1) this._spawnRandomBuff(null);
    }

    _generateClusters() {
      this.clusters = [];
      const count = 110;
      for (let i = 0; i < count; i += 1) {
        this.clusters.push({
          x: U.randomRange(CFG.world.margin + 120, CFG.world.width - CFG.world.margin - 120),
          y: U.randomRange(CFG.world.margin + 120, CFG.world.height - CFG.world.margin - 120),
          radius: U.randomRange(70, 280),
          rich: U.randomRange(0.8, 1.5),
        });
      }
    }

    _fillFoods(count) {
      while (this.foods.length < count) {
        if (Math.random() < 0.4 && this.clusters.length) {
          const cluster = U.pick(this.clusters);
          const angle = Math.random() * U.TAU;
          const distance = Math.sqrt(Math.random()) * cluster.radius;
          this._spawnFood(
            cluster.x + Math.cos(angle) * distance,
            cluster.y + Math.sin(angle) * distance,
            { qualityBias: cluster.rich }
          );
        } else {
          const p = this.randomPoint(CFG.world.margin + 60);
          this._spawnFood(p.x, p.y);
        }
      }
    }

    randomPoint(padding) {
      const pad = padding == null ? CFG.world.margin + 60 : padding;
      return {
        x: U.randomRange(pad, CFG.world.width - pad),
        y: U.randomRange(pad, CFG.world.height - pad),
      };
    }

    chooseFoodType(qualityBias) {
      const types = CFG.food.types;
      const bias = qualityBias || 1;
      return U.weightedPick(types, (type) => {
        if (type.id === 'mote') return type.weight;
        return type.weight * bias * (type.id === 'relic' ? 0.8 : 1);
      });
    }

    _makeFoodData(x, y, type, overrides) {
      const o = overrides || {};
      const color = type ? U.pick(type.colors) : o.color || '#83ffd7';
      return {
        id: nextEntityId++,
        x: U.clamp(x, CFG.world.margin + 16, CFG.world.width - CFG.world.margin - 16),
        y: U.clamp(y, CFG.world.margin + 16, CFG.world.height - CFG.world.margin - 16),
        vx: o.vx || 0,
        vy: o.vy || 0,
        friction: o.friction == null ? 2.8 : o.friction,
        radius: o.radius == null ? U.randomArrayRange(type.radius) : o.radius,
        value: o.value == null ? U.randomArrayRange(type.value) : o.value,
        growth: o.growth == null ? U.randomArrayRange(type.growth) : o.growth,
        color,
        glow: type ? type.glow : o.glow || color,
        typeId: type ? type.id : o.typeId || 'loot',
        label: type ? type.label : o.label || '遗骸',
        phase: Math.random() * U.TAU,
        isLoot: !!o.isLoot,
        noPlayerPickup: !!o.noPlayerPickup,
        dead: false,
      };
    }

    _spawnFood(x, y, options) {
      const o = options || {};
      const type = this.chooseFoodType(o.qualityBias);
      const data = this._makeFoodData(x, y, type, o);
      this.foods.push(data);
      return data;
    }

    spawnFoodAt(x, y, typeId) {
      const type = CFG.food.types.find((t) => t.id === typeId) || this.chooseFoodType(1);
      const data = this._makeFoodData(x, y, type);
      this.foods.push(data);
      return data;
    }

    /** 冲刺消耗的积分在蛇尾后转化为可食用残渣。 */
    spawnBoostRemains(x, y, value) {
      const amount = Math.max(1, Math.round(value));
      const angle = Math.random() * U.TAU;
      const px = U.clamp(x + Math.cos(angle) * U.randomRange(10, 34), CFG.world.margin + 18, CFG.world.width - CFG.world.margin - 18);
      const py = U.clamp(y + Math.sin(angle) * U.randomRange(10, 34), CFG.world.margin + 18, CFG.world.height - CFG.world.margin - 18);
      const color = U.pick(['#ffd166', '#8dffcf', '#fff1ab']);
      const piece = this._makeFoodData(px, py, null, {
        vx: Math.cos(angle) * U.randomRange(10, 45),
        vy: Math.sin(angle) * U.randomRange(10, 45),
        friction: U.randomRange(2.0, 3.6),
        radius: U.clamp(4 + amount * 0.035, 4.2, 9.5),
        value: amount,
        growth: Math.max(0.8, amount * 0.06),
        color,
        glow: '#ffd166',
        typeId: 'boost',
        isLoot: true,
        label: '冲刺残渣',
      });
      this.foods.push(piece);
      return piece;
    }

    /** 原子吐息把被击中蛇失去的积分转化为可食用核残渣。 */
    spawnAtomicRemains(x, y, value, colors) {
      const amount = Math.max(1, Math.round(value));
      const palette = colors && colors.length ? colors : ['#7dfcff', '#ff8a3c'];
      const angle = Math.random() * U.TAU;
      const distance = U.randomRange(6, 38);
      const px = U.clamp(x + Math.cos(angle) * distance, CFG.world.margin + 18, CFG.world.width - CFG.world.margin - 18);
      const py = U.clamp(y + Math.sin(angle) * distance, CFG.world.margin + 18, CFG.world.height - CFG.world.margin - 18);
      const color = U.pick(palette);
      const piece = this._makeFoodData(px, py, null, {
        vx: Math.cos(angle) * U.randomRange(20, 75),
        vy: Math.sin(angle) * U.randomRange(20, 75),
        friction: U.randomRange(2.2, 4.0),
        radius: U.randomRange(3.4, 6.2),
        value: amount,
        growth: Math.max(0.6, amount * 0.07),
        color,
        glow: color,
        typeId: 'atomic',
        isLoot: true,
        label: '核残渣',
      });
      this.foods.push(piece);
      return piece;
    }

    /** 在指定位置周围生成一小片食物，用于开场觅食区或击杀奖励的前奏。 */
    spawnFoodPatch(x, y, count, radius, qualityBias) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * U.TAU;
        const distance = Math.sqrt(Math.random()) * (radius || 180);
        this._spawnFood(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, {
          qualityBias: qualityBias || 1.1,
        });
      }
    }

    /**
     * 爆出食物。points 可以是身体节点数组；颜色取自死者。
     * 食物有轻微散射速度，会在地面上滑行一小段。
     */
    dropLoot(points, colors, count, power, options) {
      if (!points || !points.length) return;
      const opts = options || {};
      const palette = colors && colors.length ? colors : ['#ffcf86', '#ffe9be'];
      const lootScale = Math.max(0.2, Number(opts.lootScale) || 1);
      const lootValueScale = Math.max(0.2, Number(opts.lootValueScale) || lootScale);
      const total = Math.max(1, Math.round(count));
      for (let i = 0; i < total; i += 1) {
        const point = points[(Math.random() * points.length) | 0];
        const angle = Math.random() * U.TAU;
        const distance = U.randomRange(8, 66);
        const speed = U.randomRange(30, 145) * (power || 1);
        const x = U.clamp(point.x + Math.cos(angle) * distance, CFG.world.margin + 18, CFG.world.width - CFG.world.margin - 18);
        const y = U.clamp(point.y + Math.sin(angle) * distance, CFG.world.margin + 18, CFG.world.height - CFG.world.margin - 18);
        const color = U.pick(palette);
        const radius = U.randomRange(3.2, 6.7) * lootScale;
        const piece = this._makeFoodData(x, y, null, {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          friction: U.randomRange(2.0, 4.2),
          radius,
          value: U.randomRange(
            CFG.combat.lootValueMin == null ? 18 : CFG.combat.lootValueMin,
            CFG.combat.lootValueMax == null ? 38 : CFG.combat.lootValueMax
          ) * lootValueScale,
          growth: U.randomRange(0.85, 1.9) * lootScale,
          color,
          glow: color,
          typeId: 'loot',
          isLoot: true,
          noPlayerPickup: !!opts.noPlayerPickup,
          label: opts.noPlayerPickup ? '分身残片' : '遗骸',
        });
        this.foods.push(piece);
      }
    }

    _spawnRandomBuff(nearSnake) {
      let x;
      let y;
      if (nearSnake && Math.random() < CFG.buffs.nearSnakeChance) {
        const angle = Math.random() * U.TAU;
        const distance = U.randomRange(CFG.buffs.nearSnakeDistance[0], CFG.buffs.nearSnakeDistance[1]);
        x = nearSnake.x + Math.cos(angle) * distance;
        y = nearSnake.y + Math.sin(angle) * distance;
      } else {
        const p = this.randomPoint(CFG.world.margin + 150);
        x = p.x;
        y = p.y;
      }
      const def = SA.randomBuff();
      return this.spawnBuffAt(x, y, def);
    }

    spawnBuffAt(x, y, def) {
      x = U.clamp(x, CFG.world.margin + 60, CFG.world.width - CFG.world.margin - 60);
      y = U.clamp(y, CFG.world.margin + 60, CFG.world.height - CFG.world.margin - 60);
      const buff = def || SA.randomBuff();
      const pickup = {
        id: nextEntityId++,
        x,
        y,
        def: buff,
        phase: Math.random() * U.TAU,
        radius: CFG.buffs.radius,
        dead: false,
      };
      this.buffPickups.push(pickup);
      return pickup;
    }

    seedStarterBuffs(player) {
      if (!player) return;
      const positive = SA.listBuffs('buff');
      const chosen = U.shuffle(positive).slice(0, CFG.buffs.initialStarterCount);
      chosen.forEach((def, index) => {
        const baseAngle = player.angle + (index - 1) * 0.9 + U.randomRange(-0.3, 0.3);
        const distance = U.randomRange(CFG.buffs.starterDistance[0], CFG.buffs.starterDistance[1]);
        this.spawnBuffAt(
          player.x + Math.cos(baseAngle) * distance,
          player.y + Math.sin(baseAngle) * distance,
          def
        );
      });
    }

    findNearestFood(x, y, maxDistance, filter) {
      let best = null;
      let bestDist = maxDistance * maxDistance;
      const foods = this.foods;
      for (let i = 0; i < foods.length; i += 1) {
        const food = foods[i];
        if (food.dead) continue;
        if (filter && !filter(food)) continue;
        const dx = food.x - x;
        const dy = food.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          best = food;
        }
      }
      return best;
    }

    findNearestBuff(x, y, maxDistance, filter) {
      let best = null;
      let bestDist = maxDistance * maxDistance;
      const pickups = this.buffPickups;
      for (let i = 0; i < pickups.length; i += 1) {
        const pickup = pickups[i];
        if (pickup.dead) continue;
        if (filter && !filter(pickup)) continue;
        const dx = pickup.x - x;
        const dy = pickup.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          best = pickup;
        }
      }
      return best;
    }

    /** 磁力 buff 会把附近食物拉向蛇头。 */
    applyMagnet(snake, dt) {
      if (!snake || !snake.alive) return;
      const buffed = snake.hasBuff('magnet');
      const perkRadius = snake.perkMods ? snake.perkMods.magnetRadius || 0 : 0;
      const baseRadius = CFG.food.baseMagnetRadius || 0;
      if (!buffed && perkRadius <= 0 && baseRadius <= 0) return;
      const radius = Math.max(baseRadius, buffed ? SA.BUFF_TUNING.magnet.radius : 0, perkRadius);
      const radiusSq = radius * radius;
      const pull = buffed ? SA.BUFF_TUNING.magnet.pull : (perkRadius > 0 ? 260 : CFG.food.baseMagnetPull || 18);
      const heads = [{ x: snake.nodes[0].x, y: snake.nodes[0].y }];
      const extras = snake.getExtraHeads ? snake.getExtraHeads() : [];
      for (let h = 0; h < extras.length; h += 1) heads.push({ x: extras[h].x, y: extras[h].y });
      const tailHead = snake.getTailHead ? snake.getTailHead() : null;
      if (tailHead) heads.push({ x: tailHead.x, y: tailHead.y });
      const foods = this.foods;
      for (let i = 0; i < foods.length; i += 1) {
        const food = foods[i];
        if (food.dead) continue;
        let bestDx = 0;
        let bestDy = 0;
        let bestD2 = Infinity;
        for (let h = 0; h < heads.length; h += 1) {
          const dx = heads[h].x - food.x;
          const dy = heads[h].y - food.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; bestDx = dx; bestDy = dy; }
        }
        if (bestD2 > radiusSq || bestD2 < 4) continue;
        const d = Math.sqrt(bestD2);
        const strength = (1 - d / radius) * pull + (buffed || perkRadius > 0 ? 95 : 0);
        food.x += (bestDx / d) * strength * dt;
        food.y += (bestDy / d) * strength * dt;
        food.wake = 0.4;
      }
    }

    consumeFood(food) {
      food.dead = true;
    }

    consumeBuff(pickup) {
      pickup.dead = true;
    }

    update(dt, game) {
      this.time += dt;
      this.cleanupTimer += dt;

      // 遗骸散射 / 惯性滑行。
      const foods = this.foods;
      for (let i = 0; i < foods.length; i += 1) {
        const food = foods[i];
        if (food.dead) continue;
        if (food.wake > 0) food.wake -= dt;
        if (food.vx || food.vy) {
          food.x += food.vx * dt;
          food.y += food.vy * dt;
          const damp = Math.max(0, 1 - food.friction * dt);
          food.vx *= damp;
          food.vy *= damp;
          if (Math.abs(food.vx) + Math.abs(food.vy) < 2) {
            food.vx = 0;
            food.vy = 0;
          }
          food.x = U.clamp(food.x, CFG.world.margin + 16, CFG.world.width - CFG.world.margin - 16);
          food.y = U.clamp(food.y, CFG.world.margin + 16, CFG.world.height - CFG.world.margin - 16);
        }
      }

      // 缓慢补足食物，维持地图上的觅食密度。
      if (this.foods.length < this.foodTarget) {
        this.foodAccumulator += dt * CFG.food.respawnPerSecond;
        let spawned = 0;
        while (this.foodAccumulator >= 1 && this.foods.length < this.foodTarget && spawned < CFG.food.maxRespawnBatch) {
          this.foodAccumulator -= 1;
          spawned += 1;
          if (game && game.snakes && game.snakes.length && Math.random() < 0.52) {
            const anchor = U.pick(game.snakes.filter((s) => s.alive)) || game.player;
            if (anchor) {
              const angle = Math.random() * U.TAU;
              const distance = U.randomRange(260, CFG.food.wakeRadius);
              this._spawnFood(anchor.x + Math.cos(angle) * distance, anchor.y + Math.sin(angle) * distance, {
                qualityBias: 1.2,
              });
            } else {
              const p = this.randomPoint();
              this._spawnFood(p.x, p.y);
            }
          } else {
            const p = this.randomPoint();
            this._spawnFood(p.x, p.y);
          }
        }
      } else {
        this.foodAccumulator = Math.min(this.foodAccumulator, 0.9);
      }

      // 补足增益道具；每次只补一个，让拾取有节奏。
      if (this.buffPickups.length < CFG.buffs.targetCount) {
        this.buffAccumulator += dt;
        if (this.buffAccumulator >= CFG.buffs.respawnInterval) {
          this.buffAccumulator = 0;
          const alive = game && game.snakes ? game.snakes.filter((s) => s.alive) : [];
          const anchor = alive.length ? U.pick(alive) : null;
          this._spawnRandomBuff(anchor);
        }
      } else {
        this.buffAccumulator = 0;
      }

      // 每 0.25s 清理一次已拾取的实体与他人尸体。
      if (this.cleanupTimer >= 0.25) {
        this.cleanupTimer = 0;
        this.foods = this.foods.filter((food) => !food.dead);
        this.buffPickups = this.buffPickups.filter((pickup) => !pickup.dead);
      }
    }

    /**
     * 沿完整尸体等距掉落，避免大蛇死亡时随机点采样造成大片空白或掉落实体丢失。
     */
    dropLootAlongBody(points, colors, count, power, options) {
      if (!points || !points.length) return;
      const opts = options || {};
      const palette = colors && colors.length ? colors : ['#ffcf86', '#ffe9be'];
      const lootScale = Math.max(0.2, Number(opts.lootScale) || 1);
      const lootValueScale = Math.max(0.2, Number(opts.lootValueScale) || lootScale);
      const total = Math.max(1, Math.round(count));
      const n = points.length;
      for (let i = 0; i < total; i += 1) {
        const t = total <= 1 ? 0 : (i / (total - 1)) * (n - 1);
        const idx = Math.floor(t);
        const next = Math.min(n - 1, idx + 1);
        const f = t - idx;
        const baseX = points[idx].x + (points[next].x - points[idx].x) * f;
        const baseY = points[idx].y + (points[next].y - points[idx].y) * f;
        const angle = Math.random() * U.TAU;
        const distance = U.randomRange(8, 44);
        const speed = U.randomRange(35, 155) * (power || 1);
        const x = U.clamp(baseX + Math.cos(angle) * distance, CFG.world.margin + 18, CFG.world.width - CFG.world.margin - 18);
        const y = U.clamp(baseY + Math.sin(angle) * distance, CFG.world.margin + 18, CFG.world.height - CFG.world.margin - 18);
        const color = U.pick(palette);
        const piece = this._makeFoodData(x, y, null, {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          friction: U.randomRange(2.0, 4.2),
          radius: U.randomRange(3.2, 6.7) * lootScale,
          value: U.randomRange(
            CFG.combat.lootValueMin == null ? 18 : CFG.combat.lootValueMin,
            CFG.combat.lootValueMax == null ? 38 : CFG.combat.lootValueMax
          ) * lootValueScale,
          growth: U.randomRange(0.85, 1.9) * lootScale,
          color,
          glow: color,
          typeId: 'loot',
          isLoot: true,
          noPlayerPickup: !!opts.noPlayerPickup,
          label: opts.noPlayerPickup ? '分身残片' : '遗骸',
        });
        this.foods.push(piece);
      }
    }

    nearestBuffDirection(x, y, maxDistance) {
      const pickup = this.findNearestBuff(x, y, maxDistance);
      if (!pickup) return null;
      return {
        pickup,
        angle: Math.atan2(pickup.y - y, pickup.x - x),
        distance: U.dist(x, y, pickup.x, pickup.y),
      };
    }
  }

  SA.World = World;
})();
