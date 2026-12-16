/*
 * ultimates.js — 12000 分首次觉醒解锁龙脉终极 / 神明吞噬者专属原子吐息。
 *
 * 四条元素龙脉：万木盘根 / 焚身断尾 / 雷鳞走壁 / 蜕骨留影。
 * 神明吞噬者：按住终极键蓄力，松开释放原子吐息，单次最多持续 5 秒。
 *
 * 所有终极随觉醒阶级成长：觉醒 I(12000) → II(18000) → III(26000) → IV(36000)：
 * 冷却 30 → 24 → 18 → 12 秒，范围、伤害、特效逐阶显著增强。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;

  const A_DEFS = {
    roots: {
      id: 'roots', name: '万木盘根', glyph: '根', color: '#58f0b0', accent: '#e8ffb0',
      desc: '展开木系结界，减速敌人并吸收其损失积分。',
    },
    tail: {
      id: 'tail', name: '焚天火球', glyph: '焰', color: '#ff6b45', accent: '#ffe1a1',
      desc: '蓄力吐出火球，爆炸并留下持续燃烧的地火。',
    },
    scales: {
      id: 'scales', name: '雷霆锁链', glyph: '雷', color: '#63c8ff', accent: '#e8ffff',
      desc: '锁定最近敌人，释放最多连接6人的雷电锁链。',
    },
    shed: {
      id: 'shed', name: '幽影蜕骨', glyph: '影', color: '#b57dff', accent: '#f2dcff',
      desc: '留下残影突进；击杀刷新冷却并叠加冲击伤害。',
    },
    atomicBreath: {
      id: 'atomicBreath', name: '原子吐息', glyph: '原', color: '#54f7ff', accent: '#ff8a3c',
      desc: '蓄力释放核能光柱，持续削减敌人积分。',
    },
  };

  // 四阶成长：分数门槛 / 冷却 / 范围倍率 / 伤害倍率 / 阶名
  const ULTIMATE_CODEX = [
    {
      id: 'roots', name: '万木盘根', glyph: '根', color: '#58f0b0', accent: '#e8ffb0', element: '木灵',
      effect: '展开木系结界。界内敌人减速并持续失去积分，失去的积分全部转给木龙。',
      release: '按 R / 右键 / 手柄 X 释放；结界持续生效。',
      detail: ['界内敌人减速52%，每0.2秒受到55×威力的伤害。', '敌人损失积分100%转移给木龙，不产生食物。', '木龙在界内基础移速×1.2，并持续加速。'],
      tags: ['范围控制', '减速52%', '积分转移'],
      demo: 'roots',
    },
    {
      id: 'tail', name: '焚天火球', glyph: '焰', color: '#ff6b45', accent: '#ffe1a1', element: '焚火',
      effect: '按住蓄力，松开向前吐出火球。火球命中或飞远后爆炸，并留下持续燃烧的地火。',
      release: '按住蓄力，松开释放；蓄力1.2秒达到最大体积。',
      detail: ['火球越大，爆炸范围与射程越大。', 'IV阶一次三发，每发伤害为III阶的60%。', '地火持续4.2秒；滞留火焰只灼烧头部，身体穿过不持续掉分。'],
      tags: ['蓄力爆发', '持续地火', 'IV阶三连发'],
      demo: 'tail',
    },
    {
      id: 'scales', name: '雷霆锁链', glyph: '雷', color: '#63c8ff', accent: '#e8ffff', element: '霜雷',
      effect: '锁定范围内最近的敌人，释放雷电锁链。锁链会以命中者为节点继续跳跃。',
      release: '按 R / 右键 / 手柄 X 释放；锁链自动寻找最近目标。',
      detail: ['最多连接6名敌人，每名敌人只被命中一次。', '首跳基础4800/6400/8200/10500，之后每跳×1.2。', '雷光逐段变粗，并减速命中的敌人；高阶锁链可直接处决2000分以下小蛇。'],
      tags: ['自动索敌', '最多6人', '连锁增伤'],
      demo: 'scales',
    },
    {
      id: 'shed', name: '幽影蜕骨', glyph: '影', color: '#b57dff', accent: '#f2dcff', element: '虚影',
      effect: '留下紫色残影并向前突进。残影延迟爆裂，造成范围伤害。',
      release: '按 R / 右键 / 手柄 X 释放；向输入方向突进。',
      detail: ['突进距离520/602/684/766。', '释放后2秒内任何击杀刷新冷却并叠1层，最多5层。', '下一发消耗层数增伤，满5层为1.8倍；IV阶冷却10秒。'],
      tags: ['位移', '残影爆炸', '击杀刷新'],
      demo: 'shed',
    },
    {
      id: 'atomicBreath', name: '原子吐息', glyph: '原', color: '#54f7ff', accent: '#ff8a3c', element: '核能',
      effect: '按住蓄力，松开释放核能光柱。光柱可穿透多个目标，命中处会产生被阻挡的爆闪。',
      release: '按住蓄力，松开释放；蓄力达到55%可发射。',
      detail: ['I–IV阶身体伤害700/950/1200/1450每秒，头部双倍。', '首个目标满伤；后续目标穿透并逐级衰减，命中特效同步减弱。', '目标越大，受到的伤害比例越低；大蛇更耐打。', '自耗100/130/160/200每秒；头部0.0025%概率秒杀。'],
      tags: ['持续光柱', '可穿透', '衰减爆闪'],
      demo: 'atomic',
    },
  ];

  const FIRE_DAMAGE = [1600, 2300, 3200, 4300];
  const isMobile = () => !!(SA.IS_MOBILE || (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset.device === 'mobile'));

  // 终极阶级跟随觉醒，而不是身体阶段：12000 / 18000 / 26000 / 36000。
  const TIERS = [
    { min: 12000, cd: 30, range: 0.58, power: 0.55, label: 'I', roman: 'I' },
    { min: 18000, cd: 24, range: 0.74, power: 0.72, label: 'II', roman: 'II' },
    { min: 26000, cd: 18, range: 0.92, power: 0.90, label: 'III', roman: 'III' },
    { min: 36000, cd: 12, range: 1.12, power: 1.20, label: 'IV', roman: 'IV' },
  ];

  const ATOMIC = [
    { range: 1080, half: 0.13, bodyDps: 700, tickSeg: 1.2, duration: 2.6, charge: 1.30, drain: 100 },
    { range: 1500, half: 0.15, bodyDps: 950, tickSeg: 1.8, duration: 3.4, charge: 1.10, drain: 130 },
    { range: 1950, half: 0.19, bodyDps: 1200, tickSeg: 2.6, duration: 4.2, charge: 0.90, drain: 160 },
    { range: 2450, half: 0.24, bodyDps: 1450, tickSeg: 3.5, duration: 5.0, charge: 0.70, drain: 200 },
  ];

  class UltimateSystem {
    constructor(game) {
      this.game = game;
      this.effects = [];
    }

    reset() {
      this.effects = [];
      if (this.game) this.game.ultimateScreenFx = null;
      this.cancelAtomic(true);
      const p = this.game && this.game.player;
      if (p) p.ultimateCooldown = 0;
    }

    tierFor(player) {
      if (player && player.developerMode) {
        const idx = Math.max(0, Math.min(TIERS.length - 1, Math.round(Number(player.developerSkillTier) || 0)));
        return TIERS[idx];
      }
      // 12000分首次觉醒解锁终极；之后每次觉醒自动强化一阶。
      // 超爽模式提前解锁I阶。
      const awakening = U.clamp(Math.round(Number(player && player.awakening) || 0), 0, 4);
      const idx = U.clamp(Math.max(1, awakening) - 1, 0, TIERS.length - 1);
      return TIERS[idx];
    }

    tierIndex(player) {
      const tier = this.tierFor(player);
      return TIERS.indexOf(tier);
    }

    defFor(player) {
      if (!player || !player.skin) return null;
      const id = player.skin.ultimateId;
      return A_DEFS[id] || null;
    }

    cooldownFor(player, tier) {
      if (player && player.developerMode) {
        const custom = Number(player.developerUltimateCooldown);
        if (Number.isFinite(custom) && custom > 0) return U.clamp(custom, 0.5, 120);
      }
      if (player && player.superFun) return 2;
      const mul = player && player.perkMods ? player.perkMods.ultimateCooldownMul || 1 : 1;
      let base = tier.cd || 30;
      if (player && player.skin && player.skin.ultimateId === 'shed' && tier.label === 'IV') base = 10;
      return Math.max(8, base * mul);
    }

    onKill(killer, victim, cause) {
      const game = this.game;
      const player = game && game.player;
      if (!player || killer !== player || !player.alive) return;
      if ((game.elapsed || 0) > (player.ghostChainUntil || 0)) return;
      player.ghostChainStacks = Math.min(5, (player.ghostChainStacks || 0) + 1);
      player.ultimateCooldown = 0;
      player.ghostChainUntil = (game.elapsed || 0) + 2;
      const stacks = player.ghostChainStacks;
      const mul = Math.min(1.8, 1 + stacks * 0.16);
      if (game.ui && game.ui.toast) {
        game.ui.toast('幽灵连杀', `${stacks}/5 层 · 下次冲击范围伤害 ×${mul.toFixed(2)}`, {
          tone: 'kill', glyph: '影', color: '#c78cff', duration: 1500,
        });
      }
      if (game.particles) {
        game.particles.burst(player.x, player.y, '#b57dff', 16 + stacks * 3, {
          speedMin: 40, speedMax: 230, lifeMin: 0.2, lifeMax: 0.8,
          sizeMin: 1, sizeMax: 3.4, color2: '#f2dcff', type: 'spark', additive: true,
        });
      }
    }

    chargeMul(player) {
      return player && player.perkMods ? player.perkMods.ultimateChargeMul || 1 : 1;
    }

    damageMul(player) {
      return player && player.perkMods ? player.perkMods.ultimateDamageMul || 1 : 1;
    }

    getInfo(player) {
      const p = player || (this.game && this.game.player);
      if (!p || !p.alive || (!p.superFun && !p.developerMode && (p.awakening || 0) < 1)) return null;
      const def = this.defFor(p);
      if (!def) return null;
      const tier = this.tierFor(p);
      const tIndex = TIERS.indexOf(tier);
      const remaining = Math.max(0, p.ultimateCooldown || 0);
      const cooldown = remaining > 0.01 && p.ultimateCooldownTotal > 0 ? p.ultimateCooldownTotal : this.cooldownFor(p, tier);
      const atomic = def.id === 'atomicBreath';
      const atom = ATOMIC[tIndex];
      const fireCharging = def.id === 'tail' && !!p.fireCharging;
      return {
        id: def.id, name: def.name, glyph: def.glyph, color: def.color, accent: def.accent,
        desc: def.desc, cost: 0, cooldown, remaining, tier: tier.label, tierIndex: tIndex,
        rangeMul: tier.range, powerMul: tier.power,
        atomic, fireCharging, charge: atomic ? U.clamp01(p.atomicCharge || 0) : fireCharging ? U.clamp01((p.fireCharge || 0) / 1.2) : 0,
        state: atomic ? (p.atomicState || 'idle') : fireCharging ? 'charging' : (p.ultimateWindup > 0 ? 'windup' : 'idle'),
        ready: !!p.alive && remaining <= 0.01 && (p.ultimateWindup || 0) <= 0.01 && !fireCharging
          && (!atomic || (p.atomicState || 'idle') === 'idle'),
        maxDuration: atomic ? atom.duration : 0,
        beamTime: atomic ? Math.max(0, p.atomicBeamTime || 0) : 0,
        windup: Math.max(0, p.ultimateWindup || 0),
      };
    }

    activate() {
      const player = this.game && this.game.player;
      if (!player || !player.alive || this.game.state !== 'playing') return false;
      const def = this.defFor(player);
      if (!def || def.id === 'atomicBreath') return false;
      if (!player.superFun && !player.developerMode && (player.awakening || 0) < 1) return false;
      if ((player.ultimateCooldown || 0) > 0.01 || (player.ultimateWindup || 0) > 0.01) return false;
      const tier = this.tierFor(player);
      const c = CFG.ultimate || {};
      player.ultimateCooldown = this.cooldownFor(player, tier);
      player.ultimateCooldownTotal = player.ultimateCooldown;
      player.ultimateWindup = (c.windup || 1.1) * this.chargeMul(player) * (player.element === 'atomic' ? 0.78 : 1);
      player.ultimateWindupTotal = player.ultimateWindup;
      player.ultimateCastId = def.id;
      player.ultimateTier = tier.label;
      if (player.breathActive || player.atomicState !== 'idle') this.cancelAtomic(true);
      if (SA.Sound && SA.Sound.play) SA.Sound.play('evolution');
      if (this.game.ui && this.game.ui.onUltimateStart) this.game.ui.onUltimateStart(player, def, tier);
      return true;
    }

    // ------------------------------------------------------------------
    // 原子吐息：按住蓄力，松开释放；松手过早则取消，不进入冷却。
    // ------------------------------------------------------------------
    beginFireCharge() {
      const player = this.game && this.game.player;
      if (!player || !player.alive || this.game.state !== 'playing') return false;
      const def = this.defFor(player);
      if (!def || def.id !== 'tail') return false;
      if (!player.superFun && !player.developerMode && (player.awakening || 0) < 1) return false;
      if ((player.ultimateCooldown || 0) > 0.01 || player.fireCharging || (player.ultimateWindup || 0) > 0.01) return false;
      const tier = this.tierFor(player);
      player.fireCharging = true;
      player.fireCharge = 0;
      player.fireChargeTier = tier.label;
      player.ultimateTier = tier.label;
      player.breathCharging = false;
      if (SA.Sound && SA.Sound.play) SA.Sound.play('dragonCharge');
      if (this.game.ui && this.game.ui.onUltimateChargeStart) this.game.ui.onUltimateChargeStart(player, def, tier);
      return true;
    }

    endFireCharge() {
      const player = this.game && this.game.player;
      if (!player || !player.fireCharging) return false;
      const tier = this.tierFor(player);
      const tIndex = TIERS.indexOf(tier);
      const ratio = U.clamp01((player.fireCharge || 0) / 1.2);
      player.fireCharging = false;
      player.ultimateCooldown = this.cooldownFor(player, tier);
      player.ultimateCooldownTotal = player.ultimateCooldown;
      player.ultimateTier = tier.label;
      this._releaseFireballs(player, tIndex, tier, ratio);
      if (this.game.input) this.game.input.rumble(0.76, 0.4, 160);
      return true;
    }

    beginAtomicCharge() {
      const player = this.game && this.game.player;
      if (!player || !player.alive || this.game.state !== 'playing') return false;
      if (!player.superFun && !player.developerMode && (player.awakening || 0) < 1) return false;
      const def = this.defFor(player);
      if (!def || def.id !== 'atomicBreath') return false;
      if ((player.ultimateCooldown || 0) > 0.01) return false;
      if (player.atomicState === 'charging' || player.atomicState === 'firing') return false;
      const tier = this.tierFor(player);
      player.atomicState = 'charging';
      player.atomicCharge = 0;
      player.atomicHolding = true;
      player.atomicTier = tier.label;
      player.breathCharging = true;
      player.breathActive = false;
      player.dragonCharge = 0;
      if (SA.Sound && SA.Sound.play) SA.Sound.play('dragonCharge');
      if (this.game.ui && this.game.ui.onAtomicChargeStart) this.game.ui.onAtomicChargeStart(player, tier);
      return true;
    }

    releaseAtomicCharge() {
      const player = this.game && this.game.player;
      if (!player || !player.alive) return false;
      if (player.atomicState !== 'charging') return false;
      player.atomicHolding = false;
      if ((player.atomicCharge || 0) < 0.55) {
        this._cancelAtomicCharge(player);
        if (this.game.ui && this.game.ui.onAtomicCancel) this.game.ui.onAtomicCancel(player);
        return false;
      }
      this._startAtomicBeam(player);
      return true;
    }

    _cancelAtomicCharge(player) {
      player.atomicState = 'idle';
      player.atomicCharge = 0;
      player.atomicHolding = false;
      player.breathCharging = false;
      player.dragonCharge = 0;
    }

    cancelAtomic(silent) {
      const player = this.game && this.game.player;
      if (!player) return;
      if (player.atomicState === 'firing' || player.breathActive) this._endAtomicBeam(player);
      if (player.atomicState === 'charging') {
        this._cancelAtomicCharge(player);
        if (!silent && this.game.ui && this.game.ui.onAtomicCancel) this.game.ui.onAtomicCancel(player);
      }
    }

    _startAtomicBeam(player) {
      const tIndex = this.tierIndex(player);
      const tier = TIERS[tIndex];
      const atom = ATOMIC[tIndex];
      const c = CFG.ultimate || {};
      player.atomicState = 'firing';
      player.atomicTier = tier.label;
      player.breathActive = true;
      player.breathCharging = false;
      player.dragonCharge = 0;
      player.breathActiveTime = 0;
      player.atomicCharge = 1;
      player.atomicBeamMax = atom.duration;
      player.atomicBeamTime = atom.duration;
      player.atomicBeamRange = atom.range * (player.perkMods && player.perkMods.ultimateRangeMul || 1);
      player.atomicBeamHalfAngle = atom.half;
      // 原子吐息压制为每秒400分；其它维度（射程/持续/冷却/特效）仍随阶成长。
      const atomicInterval = CFG.ultimate.tickInterval || 0.2;
      player.atomicTickScore = (atom.bodyDps || 700) * atomicInterval * this.damageMul(player);
      player.atomicTickAccum = 0;
      player.atomicFoodPool = 0;
      player.atomicFoodVictim = null;
      player.atomicFoodX = 0;
      player.atomicFoodY = 0;
      player.atomicFoodTimer = 0;
      player.atomicHitFxTimer = 0;
      player.atomicHeadFxTimer = 0;
      player.atomicHeadMul = 2;
      player.atomicTickSeg = 0.8;
      player.atomicDrain = atom.drain;
      player.atomicBeamHits = [];
      player.atomicPierceCount = 0;
      player.ultimateCooldown = this.cooldownFor(player, tier);
      player.ultimateCooldownTotal = player.ultimateCooldown;
      player.ultimateWindup = 0;
      player.spawnShield = Math.max(player.spawnShield || 0, 0.25);
      if (SA.Sound && SA.Sound.play) SA.Sound.play('dragonBreath');
      if (SA.Sound && SA.Sound.startBreathLoop) SA.Sound.startBreathLoop();
      if (this.game.input) this.game.input.rumble(0.9, 0.52, 240);
      this.game.triggerFlash('#8ffcff', 0.25);
      this.game.camera.addShake(12);
      const skin = player.skin || {};
      this._screenPulse(skin.breathA || '#9ffcff', skin.breathB || '#ff8a3c', tier, 1);
      if (this.game.ui && this.game.ui.onAtomicRelease) this.game.ui.onAtomicRelease(player, tier, atom.duration);
    }

    _endAtomicBeam(player) {
      if (!player) return;
      const was = player.breathActive;
      player.breathActive = false;
      player.breathCharging = false;
      player.atomicState = 'idle';
      player.atomicHolding = false;
      player.breathSteamTimer = (CFG.dragon && CFG.dragon.steamTime) || 1.2;
      player.breathActiveTime = 0;
      player.atomicBeamTime = 0;
      player.atomicBeamHits = [];
      player.atomicPierceCount = 0;
      this._flushAtomicFood(player, true);
      if (was) {
        if (this.game.camera) this.game.camera.addShake(5);
        if (this.game.particles) this.game.particles.burst(player.x, player.y, '#9ffcff', 24, { speedMin: 40, speedMax: 220, lifeMin: 0.2, lifeMax: 0.8, color2: '#ff8a3c' });
      }
      if (SA.Sound && SA.Sound.stopBreathLoop) SA.Sound.stopBreathLoop();
      if (this.game.ui && this.game.ui.onAtomicEnd) this.game.ui.onAtomicEnd(player);
    }

    // ------------------------------------------------------------------
    // 每帧
    // ------------------------------------------------------------------
    update(dt) {
      const game = this.game;
      if (!game) return;
      if (game.ultimateScreenFx) {
        game.ultimateScreenFx.age += dt;
        if (game.ultimateScreenFx.age >= game.ultimateScreenFx.life) game.ultimateScreenFx = null;
      }
      const player = game.player;
      if (player && player.alive) {
        const wasCooling = (player.ultimateCooldown || 0) > 0;
        player.ultimateCooldown = Math.max(0, (player.ultimateCooldown || 0) - dt);
        if (wasCooling && player.ultimateCooldown <= 0) player.ultimateCooldownTotal = 0;
        player.ultimateAuraTimer = Math.max(0, (player.ultimateAuraTimer || 0) - dt);
        player.ultimateSlowTimer = Math.max(0, (player.ultimateSlowTimer || 0) - dt);
        player.ultimateTailTimer = Math.max(0, (player.ultimateTailTimer || 0) - dt);
        player.ultimateFormTimer = Math.max(0, (player.ultimateFormTimer || 0) - dt);

        if (player.atomicState === 'charging') {
          const tIndex = this.tierIndex(player);
          const atom = ATOMIC[tIndex];
          const chargeTime = Math.max(0.25, atom.charge * this.chargeMul(player));
          player.atomicCharge = Math.min(1, (player.atomicCharge || 0) + dt / chargeTime);
          player.dragonCharge = player.atomicCharge;
          player.breathCharging = true;
          if (Math.random() < dt * 18) {
            const a = Math.random() * U.TAU;
            const r = player.headRadius * (2 + Math.random() * 3);
            game.particles.burst(player.x + Math.cos(a) * r, player.y + Math.sin(a) * r, '#9ffcff', 1, { speedMin: 10, speedMax: 60, color2: '#ff8a3c', lifeMin: 0.2, lifeMax: 0.6 });
          }
        }

        if (player.atomicState === 'firing') {
          player.breathActive = true;
          player.breathActiveTime += dt;
          player.atomicBeamTime = Math.max(0, (player.atomicBeamTime || 0) - dt);
          const drain = (player.atomicDrain || 100) * dt;
          if (!player.superFun) player.score = Math.max(0, player.score - drain);
          this._applyAtomicDamage(player, dt);
          game.camera.addShake(0.4 + (player.atomicTier === 'IV' ? 0.7 : 0.25));
          this._atomicParticles(player, dt);
          if (player.atomicBeamTime <= 0 || (!player.superFun && player.score <= 0)) this._endAtomicBeam(player);
          if ((player.ultimateWindup || 0) > 0) player.ultimateWindup = 0;
        }

        if (player.fireCharging) {
          player.fireCharge = Math.min(1.2, (player.fireCharge || 0) + dt);
          if (game.particles && Math.random() < 0.6) {
            const a = player.angle + (Math.random() - 0.5) * 0.8;
            const r = player.headRadius * (1.8 + Math.random() * 2.2);
            game.particles.burst(player.x + Math.cos(player.angle) * player.headRadius, player.y + Math.sin(player.angle) * player.headRadius, '#ff8a3c', 1, {
              speedMin: 10, speedMax: 60, angle: a, spread: 0.5, lifeMin: 0.18, lifeMax: 0.5, sizeMin: 1, sizeMax: 2.8, color2: '#ffe1a1', additive: true,
            });
          }
          if (this.game.camera) this.game.camera.addShake(0.25 + Math.min(1, (player.fireCharge || 0) / 1.2));
        }
        if ((player.ultimateWindup || 0) > 0) {
          player.ultimateWindup = Math.max(0, player.ultimateWindup - dt);
          if (player.ultimateWindup <= 0) this._execute(player);
        }

        // 蓄力震动：原子、火焰与普通终极的蓄力阶段使用不同节奏和上限。
        const charging = player.fireCharging || player.atomicState === 'charging' || (player.ultimateWindup || 0) > 0;
        if (charging && game.input) {
          const progress = player.fireCharging
            ? Math.min(1, (player.fireCharge || 0) / 1.2)
            : player.atomicState === 'charging'
              ? Math.min(1, player.atomicCharge || 0)
              : 1 - Math.min(1, (player.ultimateWindup || 0) / Math.max(0.1, player.ultimateWindupTotal || 1.1));
          this._chargeRumbleTimer = Math.max(0, (this._chargeRumbleTimer || 0) - dt);
          if (this._chargeRumbleTimer <= 0) {
            this._chargeRumbleTimer = 0.18;
            game.input.rumble(0.2 + progress * 0.38, 0.08 + progress * 0.2, 55);
          }
        } else {
          this._chargeRumbleTimer = 0;
          player.ultimateWindupTotal = 0;
        }
      }
      for (let i = this.effects.length - 1; i >= 0; i -= 1) {
        const effect = this.effects[i];
        effect.age += dt;
        effect.hits = (effect.hits || []).filter((h) => (effect.age - h.t) < 0.3);
        if (effect.kind === 'roots') this._updateRoots(effect, dt);
        else if (effect.kind === 'tail') this._updateTail(effect);
        else if (effect.kind === 'scales') this._updateScales(effect, dt);
        else if (effect.kind === 'chain') this._updateChain(effect);
        else if (effect.kind === 'fireball') this._updateFireball(effect, dt);
        else if (effect.kind === 'burning') this._updateBurning(effect, dt);
        else if (effect.kind === 'shed') this._updateShed(effect);
        else if (effect.kind === 'npcAtomic') this._updateNpcAtomic(effect, dt);
        if (effect.age >= effect.duration) {
          if (effect.kind === 'roots' && effect.owner) { effect.owner.woodSpeedBoost = 1; effect.owner.woodSpeedRamp = 0; }
          this.effects.splice(i, 1);
        }
      }
    }

    _execute(player) {
      if (!player || !player.alive) return;
      const id = player.ultimateCastId;
      const def = A_DEFS[id];
      if (!def) return;
      if (player === this.game.player && this.game.input) this.game.input.rumble(0.72, 0.42, 170);
      const tIndex = this.tierIndex(player);
      const tier = TIERS[tIndex];
      const power = tier.power * this.damageMul(player);
      const range = tier.range;
      const c = CFG.ultimate || {};
      player.ultimateCastId = null;
      const pulseColor = def.color;
      if (id === 'roots') {
        const duration = (c.rootsDuration || 3) + tIndex * 0.35;
        this.effects.push({ kind: 'roots', x: player.x, y: player.y, radius: (c.rootsRadius || 850) * range, duration, age: 0, tick: 0, owner: player, color: def.color, power, tier: tier.label, absorbed: 0 });
        player.woodSpeedRamp = 0;
        player.woodSpeedBoost = 1.2;
        player.spawnShield = Math.max(player.spawnShield || 0, 0.55 + range * 0.5);
        player.satiety = Math.min(player.satietyMax, player.satiety + player.satietyMax * 0.15);
      } else if (id === 'tail') {
        this.effects.push({ kind: 'tail', x: player.x, y: player.y, radius: (c.tailRadius || 850) * range, duration: 1.15, age: 0, hit: false, owner: player, color: def.color, power, tier: tier.label });
        player.ultimateTailTimer = 2;
      } else if (id === 'scales') {
        const chainBase = [4800, 6400, 8200, 10500][tIndex] || 4800;
        this._castChainLightning(player, (c.chainRange || 900) * range, chainBase * power, def.color, tier);
      } else if (id === 'shed') {
        const husk = player.nodes.map((n) => ({ x: n.x, y: n.y }));
        // 大幅增加突进距离；IV阶基础冷却固定提高到10秒。
        const dash = 520 + tIndex * 82;
        const fromX = player.x;
        const fromY = player.y;
        const chainStacks = Math.max(0, player.ghostChainStacks || 0);
        const chainMul = chainStacks > 0 ? Math.min(1.8, 1 + chainStacks * 0.16) : 1;
        player.ghostChainStacks = 0;
        player.ghostChainUntil = (this.game.elapsed || 0) + 2;
        player.x = U.clamp(player.x + Math.cos(player.angle) * dash, CFG.world.margin + player.headRadius, CFG.world.width - CFG.world.margin - player.headRadius);
        player.y = U.clamp(player.y + Math.sin(player.angle) * dash, CFG.world.margin + player.headRadius, CFG.world.height - CFG.world.margin - player.headRadius);
        player.nodes[0].x = player.x;
        player.nodes[0].y = player.y;
        player.spawnShield = Math.max(player.spawnShield || 0, 0.6);
        this.effects.push({
          kind: 'shed', x: fromX, y: fromY, fromX, fromY, toX: player.x, toY: player.y,
          radius: (c.shedRadius || 600) * range, duration: 1.6, age: 0, exploded: false,
          owner: player, color: def.color, power, tier: tier.label, husk, chainMul, chainStacks,
        });
        if (this.game.particles) {
          this.game.particles.ring(fromX, fromY, '#b57dff', 50, { life: 0.65, endSize: 260 + tIndex * 55, alpha: 0.55, lineWidth: 3 });
          this.game.particles.burst(fromX, fromY, '#b57dff', 34 + tIndex * 8, {
            speedMin: 60, speedMax: 340, lifeMin: 0.25, lifeMax: 0.9,
            sizeMin: 1.2, sizeMax: 4, color2: '#f2dcff', type: 'spark', additive: true,
          });
        }
      }
      this._burst(player.x, player.y, pulseColor, 30 + tIndex * 8);
      if (this.game.particles) this.game.particles.ring(player.x, player.y, pulseColor, 80, { life: 0.85, endSize: 620 + tIndex * 90, alpha: 0.5, lineWidth: 3 + tIndex });
      this._screenPulse(def.color, def.accent, tier, 1);
      this.game.triggerFlash(pulseColor, 0.2);
      this.game.camera.addShake(9 + tIndex * 2);
      SA.Sound.play('dragonBreath');
      if (this.game.ui && this.game.ui.onUltimateCast) this.game.ui.onUltimateCast(player, def, tier);
    }

    castNpcUltimate(npc, target) {
      if (!npc || !npc.alive || !npc.npcUltimateId) return 12;
      const tIndex = this.tierIndex(npc);
      const tier = TIERS[tIndex];
      const id = npc.npcUltimateId;
      const def = A_DEFS[id];
      if (!def) return 12;
      const colors = npc.npcUltimateColors || { a: '#9ffcff', b: '#ff8a3c', aura: '#8fe6ff', color: '#54f7ff' };
      const power = tier.power * 0.72;
      const range = tier.range * 0.8;
      const c = CFG.ultimate || {};
      const cooldown = Math.max(10, this.cooldownFor(npc, tier) * 1.45);
      const head = npc.nodes[0] || npc;
      const aim = target && target.alive ? Math.atan2(target.y - npc.y, target.x - npc.x) : npc.angle;
      if (id === 'atomicBreath') {
        this.effects.push({
          kind: 'npcAtomic', owner: npc, x: head.x, y: head.y, angle: aim,
          range: (ATOMIC[tIndex].range * 0.78), halfAngle: ATOMIC[tIndex].half,
          duration: 1.8 + tIndex * 0.28, age: 0, tick: 0,
          tickScore: (ATOMIC[tIndex].bodyDps || 850) * 0.5 * (CFG.ultimate.tickInterval || 0.2) * this.damageMul(npc),
          headMul: 2, tickSeg: 0.5,
          color: colors.a, color2: colors.b, tier: tier.label,
        });
      } else if (id === 'roots') {
        this.effects.push({ kind: 'roots', x: npc.x, y: npc.y, radius: (c.rootsRadius || 850) * range, duration: (c.rootsDuration || 3) + tIndex * 0.35, age: 0, tick: 0, owner: npc, color: colors.a, power, tier: tier.label, absorbed: 0 });
        npc.woodSpeedRamp = 0; npc.woodSpeedBoost = 1.2;
      } else if (id === 'tail') {
        npc.angle = aim;
        this._releaseFireballs(npc, tIndex, tier, 0.85, 0.72);
      } else if (id === 'scales') {
        const chainBase = [3200, 4200, 5200, 6400][tIndex] || 3200;
        this._castChainLightning(npc, (c.chainRange || 900) * range, chainBase * power, colors.a, tier);
      } else if (id === 'shed') {
        const husk = npc.nodes.map((n) => ({ x: n.x, y: n.y }));
        const dash = 210;
        npc.x = U.clamp(npc.x + Math.cos(aim) * dash, CFG.world.margin + npc.headRadius, CFG.world.width - CFG.world.margin - npc.headRadius);
        npc.y = U.clamp(npc.y + Math.sin(aim) * dash, CFG.world.margin + npc.headRadius, CFG.world.height - CFG.world.margin - npc.headRadius);
        npc.nodes[0].x = npc.x;
        npc.nodes[0].y = npc.y;
        this.effects.push({ kind: 'shed', x: npc.x - Math.cos(aim) * dash, y: npc.y - Math.sin(aim) * dash, radius: (c.shedRadius || 600) * range, duration: 1.6, age: 0, exploded: false, owner: npc, color: colors.a, power, tier: tier.label, husk });
      }
      const near = this.game.isNearView(npc.x, npc.y, 750);
      if (near) {
        this._screenPulse(colors.a, colors.b, tier, 0.5);
        this.game.triggerFlash(colors.a, 0.12);
        this.game.camera.addShake(5);
        if (SA.Sound && SA.Sound.play) SA.Sound.play('dragonBreath');
      }
      return cooldown;
    }

    _releaseFireballs(player, tIndex, tier, ratio, damageScale) {
      const head = player.nodes[0];
      if (!head) return;
      const count = tIndex >= 3 ? 3 : 1;
      const baseDamage = count === 3 ? FIRE_DAMAGE[2] * 0.6 : FIRE_DAMAGE[tIndex];
      const power = this.damageMul(player) * (damageScale == null ? 1 : damageScale);
      const angle = player.angle;
      for (let i = 0; i < count; i += 1) {
        const spread = count === 3 ? (i - 1) * 0.20 : 0;
        const a = angle + spread;
        const radius = (18 + tIndex * 5) * (0.8 + ratio * 0.55);
        const explosionRadius = (150 + tIndex * 42) * (0.75 + ratio * 0.55);
        const maxDistance = (520 + tIndex * 115) * (0.7 + ratio * 0.55);
        this.effects.push({
          kind: 'fireball', owner: player, x: head.x + Math.cos(a) * (player.headRadius + radius * 0.6), y: head.y + Math.sin(a) * (player.headRadius + radius * 0.6),
          vx: Math.cos(a) * (760 + tIndex * 70), vy: Math.sin(a) * (760 + tIndex * 70), angle: a,
          radius, explosionRadius, maxDistance, traveled: 0, damage: baseDamage * power,
          color: '#ff6b45', accent: '#ffe1a1', tier: tier.label, age: 0, duration: 2.6, exploded: false, trail: 0,
        });
      }
      player.ultimateTailTimer = 0;
      this._burst(head.x + Math.cos(angle) * 30, head.y + Math.sin(angle) * 30, '#ff8a3c', (isMobile() ? 14 : 26) + tIndex * (isMobile() ? 4 : 7));
      this._screenPulse('#ff6b45', '#ffe1a1', tier, 0.8);
      this.game.camera.addShake(10 + tIndex * 2);
      if (SA.Sound && SA.Sound.play) SA.Sound.play('fireLaunch');
    }

    _updateFireball(effect, dt) {
      if (effect.exploded) return;
      effect.x += effect.vx * dt;
      effect.y += effect.vy * dt;
      const moved = Math.hypot(effect.vx, effect.vy) * dt;
      effect.traveled += moved;
      effect.trail = (effect.trail || 0) - dt;
      if (this.game.particles && effect.trail <= 0) {
        effect.trail = isMobile() ? 0.05 : 0.025;
        this.game.particles.burst(effect.x, effect.y, Math.random() < 0.45 ? '#ffe1a1' : '#ff6b45', 2, {
          speedMin: 10, speedMax: 90, angle: effect.angle + Math.PI + (Math.random() - 0.5) * 1.2, spread: 0.7,
          lifeMin: 0.16, lifeMax: 0.48, sizeMin: 1.4, sizeMax: 4.2, color2: '#ff3a1f', additive: true,
        });
      }
      let hit = null;
      for (const victim of this.game.snakes) {
        if (!victim || victim === effect.owner || !victim.alive) continue;
        if (this._anyNodeNear(victim, effect.x, effect.y, effect.radius + victim.radius * 0.6)) { hit = victim; break; }
      }
      if (hit || effect.traveled >= effect.maxDistance || effect.x < 0 || effect.y < 0 || effect.x > CFG.world.width || effect.y > CFG.world.height) {
        this._explodeFireball(effect);
      }
    }

    _explodeFireball(effect) {
      if (effect.exploded) return;
      effect.exploded = true;
      effect.age = effect.duration;
      const owner = effect.owner;
      const power = owner && owner.evolutionStage ? 1 : 1;
      const burningDamage = (45 + (TIERS.indexOf(this.tierFor(owner)) * 8)) * (effect.damage / Math.max(1, FIRE_DAMAGE[TIERS.indexOf(this.tierFor(owner))] || 1));
      if (isMobile()) {
        const oldBurning = this.effects.filter((e) => e.kind === 'burning');
        if (oldBurning.length >= 3) { const oldest = oldBurning[0]; this.effects = this.effects.filter((e) => e !== oldest); }
      }
      this.effects.push({
        kind: 'burning', owner, x: effect.x, y: effect.y, radius: effect.explosionRadius,
        duration: 4.2, age: 0, tick: 0, tickDamage: effect.damage * 0.035,
        color: effect.color, tier: effect.tier, hits: [],
      });
      for (const victim of this.game.snakes) {
        if (!victim || victim === owner || !victim.alive) continue;
        if (!this._anyNodeNear(victim, effect.x, effect.y, effect.explosionRadius)) continue;
        this._damage(owner, victim, effect.damage, 3.5, '#ff8a3c', victim.x, victim.y, 'ultimate');
        victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.35);
        if (victim.score <= 0 && victim.alive) this.game.killSnake(victim, owner, 'ultimate');
      }
      if (this.game.particles) {
        this.game.particles.ring(effect.x, effect.y, '#ffe1a1', effect.radius, { life: 0.55, endSize: effect.explosionRadius * 1.25, alpha: 0.85, lineWidth: 5 });
        this.game.particles.ring(effect.x, effect.y, '#ff4f28', effect.radius * 0.7, { life: 0.85, endSize: effect.explosionRadius * 1.7, alpha: 0.5, lineWidth: 3 });
        this.game.particles.burst(effect.x, effect.y, '#ff6b45', isMobile() ? 22 : 46, {
          speedMin: 80, speedMax: 390, lifeMin: 0.25, lifeMax: 1.0, sizeMin: 1.5, sizeMax: 5.2, color2: '#ffe1a1', gravity: -10, additive: true,
        });
      }
      if (SA.Sound && SA.Sound.play) SA.Sound.play('fireExplosion');
      this.game.camera.addShake(15);
      this.game.triggerFlash('#ff6b45', 0.14);
    }

    _updateBurning(effect, dt) {
      effect.tick += dt;
      const interval = CFG.ultimate.tickInterval || 0.2;
      while (effect.tick >= interval) {
        effect.tick -= interval;
        effect.hits = [];
        for (const victim of this.game.snakes) {
          if (!victim || victim === effect.owner || !victim.alive) continue;
          // 火球爆炸后的滞留火焰只灼烧仍留在火场内的头部，身体穿过火场不再持续掉分。
          const head = victim.nodes && victim.nodes[0];
          if (!head) continue;
          const headR = victim.headRadius || victim.radius || 8;
          if (Math.hypot(head.x - effect.x, head.y - effect.y) > effect.radius + headR * 0.65) continue;
          const lost = this._damage(effect.owner, victim, effect.tickDamage, 2.2, '#ff8a3c', head.x, head.y, 'ultimate');
          victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.18);
          effect.hits.push({ x: head.x, y: head.y, t: effect.age });
          if (lost > 0 && this.game.particles && Math.random() < 0.35) {
            this.game.particles.burst(victim.x, victim.y, '#ff8a3c', 3, {
              speedMin: 20, speedMax: 120, lifeMin: 0.18, lifeMax: 0.5, sizeMin: 1, sizeMax: 2.8, color2: '#ffe1a1', additive: true,
            });
          }
          if (victim.score <= 0 && victim.alive) this.game.killSnake(victim, effect.owner, 'ultimate');
        }
      }
    }

    _castChainLightning(owner, range, baseDamage, color, tier) {
      if (!owner || !owner.alive) return;
      const targets = [];
      const visited = new Set([owner]);
      let fromX = owner.x;
      let fromY = owner.y;
      for (let step = 0; step < 6; step += 1) {
        let best = null;
        let bestD = range;
        for (const victim of this.game.snakes) {
          if (!victim || !victim.alive || victim === owner || visited.has(victim)) continue;
          const d = Math.hypot(victim.x - fromX, victim.y - fromY);
          if (d < bestD) { bestD = d; best = victim; }
        }
        if (!best) break;
        targets.push(best);
        visited.add(best);
        fromX = best.x;
        fromY = best.y;
      }
      if (!targets.length) return;
      const points = [{ x: owner.x, y: owner.y }];
      for (const target of targets) points.push({ x: target.x, y: target.y, target });
      const playerCast = owner === this.game.player;
      if (this.game.triggerFlash) this.game.triggerFlash(color || '#63c8ff', playerCast ? 0.26 + Math.min(0.12, targets.length * 0.018) : 0.12 + Math.min(0.1, targets.length * 0.012));
      if (this.game.camera) this.game.camera.addShake((playerCast ? 13 : 9) + targets.length * 2.2);
      // 全屏雷暴只在玩家施放时出现，避免NPC混战把屏幕刷满。
      if (playerCast || this.game.isNearView(owner.x, owner.y, 420)) {
        this.game.chainSurge = {
          start: this.game.visualTime || 0,
          life: playerCast ? 0.72 : 0.38,
          color: color || '#63c8ff',
          strength: playerCast ? 1 : 0.45,
        };
      }
      if (this.game.particles) {
        this.game.particles.ring(owner.x, owner.y, color || '#63c8ff', 24, {
          life: 0.62, endSize: (playerCast ? 230 : 150), alpha: 0.85, lineWidth: playerCast ? 5 : 3,
        });
        this.game.particles.ring(owner.x, owner.y, '#f0ffff', 12, {
          life: 0.34, endSize: (playerCast ? 125 : 90), alpha: 0.95, lineWidth: 2,
        });
        this.game.particles.burst(owner.x, owner.y, color || '#63c8ff', playerCast ? 34 : 18, {
          speedMin: 80, speedMax: 430, lifeMin: 0.2, lifeMax: 0.76,
          sizeMin: 1.2, sizeMax: 4.2, color2: '#ffffff', type: 'spark', additive: true,
        });
      }
      this.effects.push({
        kind: 'chain', owner, x: owner.x, y: owner.y, points, targets, range,
        baseDamage, color: color || '#63c8ff', tier, age: 0, duration: 1.15,
        damaged: false, hits: [], hitCursor: 0, nextHitAt: 0.06, playerCast,
      });
      if (SA.Sound && SA.Sound.play) SA.Sound.play('thunderChain');
    }

    _updateChain(effect) {
      if (!effect.targets || !effect.targets.length) return;
      if (effect.hitCursor == null) effect.hitCursor = 0;
      if (effect.nextHitAt == null) effect.nextHitAt = 0.06;
      // 锁链按跳跃顺序逐段结算，让每一跳都有单独的命中闪光和顿挫。
      let guard = 0;
      while (effect.hitCursor < effect.targets.length && effect.age >= effect.nextHitAt && guard < 6) {
        guard += 1;
        const i = effect.hitCursor;
        const victim = effect.targets[i];
        effect.hitCursor += 1;
        effect.nextHitAt += 0.055;
        if (!victim || !victim.alive) continue;
        const damage = effect.baseDamage * Math.pow(1.2, i);
        const lost = this._damage(effect.owner, victim, damage, 2.4, effect.color, victim.x, victim.y, 'ultimate');
        victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.52);
        victim.chainShock = Math.max(victim.chainShock || 0, 0.8);
        effect.hits.push({ x: victim.x, y: victim.y, t: effect.age, index: i });
        if (lost > 0 && this.game.particles) {
          this.game.particles.ring(victim.x, victim.y, '#f2ffff', Math.max(18, victim.headRadius * 0.9), {
            life: 0.5, endSize: 118 + i * 10, alpha: 0.9, lineWidth: 3.2,
          });
          this.game.particles.ring(victim.x, victim.y, effect.color, 12, {
            life: 0.72, endSize: 166 + i * 12, alpha: 0.45, lineWidth: 2,
          });
          this.game.particles.burst(victim.x, victim.y, i % 2 ? '#e8ffff' : effect.color, 14 + i * 3, {
            speedMin: 60, speedMax: 360, lifeMin: 0.22, lifeMax: 0.82,
            sizeMin: 1.2, sizeMax: 4.4, color2: '#ffffff', type: 'spark', additive: true,
          });
          if (this.game.camera) this.game.camera.addShake(4 + i * 1.2);
        }
        if (victim.score <= 0 && victim.alive) this.game.killSnake(victim, effect.owner, 'ultimate');
      }
      if (effect.hitCursor >= effect.targets.length && !effect.finishedAt) {
        effect.finishedAt = effect.age;
        this.game.triggerFlash(effect.color, effect.playerCast ? 0.2 : 0.1);
      }
    }

    _updateNpcAtomic(effect, dt) {
      const owner = effect.owner;
      if (!owner || !owner.alive) { effect.age = effect.duration; return; }
      const head = owner.nodes[0];
      if (head) {
        effect.x = head.x;
        effect.y = head.y;
        effect.angle = owner.angle;
      }
      effect.tick += dt;
      const interval = CFG.ultimate.tickInterval || 0.2;
      while (effect.tick >= interval) {
        effect.tick -= interval;
        for (const victim of this.game.snakes) {
          if (!victim || victim === owner || !victim.alive) continue;
          let hitNode = null;
          let hitHead = false;
          for (let i = 0; i < victim.nodes.length; i += 2) {
            const node = victim.nodes[i];
            const dx = node.x - effect.x;
            const dy = node.y - effect.y;
            const d = Math.hypot(dx, dy);
            if (d > effect.range || d < 1) continue;
            const angle = Math.atan2(dy, dx);
            const width = effect.halfAngle + Math.atan2(victim.radius, Math.max(80, d)) * 0.72;
            if (Math.abs(U.angleDelta(effect.angle, angle)) <= width) {
              hitNode = node;
              hitHead = i === 0;
              break;
            }
          }
          if (!hitNode) continue;
          if (hitHead && Math.random() < (CFG.ultimate.headshotChance || 0.000025) * 0.7) {
            this._atomicHeadshot(owner, victim, hitNode);
            continue;
          }
          const damage = effect.tickScore * (hitHead ? (effect.headMul || 2) : 1) * this._atomicTargetMul(victim);
          const lost = this._damage(owner, victim, damage, effect.tickSeg, hitHead ? '#fff1a8' : effect.color, hitNode.x, hitNode.y, 'atomic');
          if (lost > 0) this._atomicFood(victim, lost, hitNode.x, hitNode.y);
          if (victim.score <= 0 && victim.alive) this.game.killSnake(victim, owner, 'atomic');
        }
      }
    }

    _screenPulse(color, accent, tier, strength) {
      if (!this.game) return;
      const tIndex = Math.max(0, TIERS.indexOf(tier));
      this.game.ultimateScreenFx = {
        color: color || '#8fe6ff',
        accent: accent || '#ffffff',
        age: 0,
        life: 0.65 + tIndex * 0.08,
        strength: strength == null ? 1 : strength,
      };
    }

    _updateRoots(effect, dt) {
      const owner = effect.owner;
      if (!owner || !owner.alive) { effect.age = effect.duration; return; }
      const inside = Math.hypot(owner.x - effect.x, owner.y - effect.y) <= effect.radius * 0.92;
      if (inside) {
        owner.woodSpeedRamp = (owner.woodSpeedRamp || 0) + dt * 0.34;
        owner.woodSpeedBoost = 1.2 + owner.woodSpeedRamp;
      } else {
        owner.woodSpeedBoost = 1;
      }
      effect.tick += dt;
      const interval = CFG.ultimate.tickInterval || 0.2;
      while (effect.tick >= interval) {
        effect.tick -= interval;
        effect.hits = [];
        for (const victim of this.game.snakes) {
          if (!victim || victim === owner || !victim.alive) continue;
          if (!this._anyNodeNear(victim, effect.x, effect.y, effect.radius)) continue;
          const damage = this._relativeDamage(owner, victim, 55 * effect.power, true);
          const before = victim.score;
          victim.score = Math.max(0, victim.score - damage);
          const lost = before - victim.score;
          if (lost > 0) {
            owner.score += lost;
            owner.peakScore = Math.max(owner.peakScore || 0, owner.score);
            effect.absorbed = (effect.absorbed || 0) + lost;
          }
          victim.woodSlowTimer = Math.max(victim.woodSlowTimer || 0, 0.55);
          victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.28);
          victim.hitFlash = Math.max(victim.hitFlash || 0, 0.35);
          victim.hitFlashColor = '#ff4e61';
          if (lost > 0 && this.game.isNearView(victim.x, victim.y, 420)) {
            this.game.particles.floater(victim.x, victim.y - victim.headRadius, `-${Math.round(lost)}`, '#ff7b6b', {
              size: 22 + Math.min(16, Math.round(lost / 560)), vy: -42, life: 0.8,
            });
          }
          effect.hits.push({ x: victim.x, y: victim.y, t: effect.age });
          if (victim.score <= 10 && victim.alive) {
            victim.score = 0;
            this.game.killSnake(victim, owner, 'ultimate');
          }
        }
      }
    }

    _updateTail(effect) {
      if (effect.hit || effect.age < 0.28) return;
      effect.hit = true;
      effect.hits = [];
      for (const victim of this.game.snakes) {
        if (!victim || victim === effect.owner || !victim.alive) continue;
        if (!this._anyNodeNear(victim, effect.x, effect.y, effect.radius)) continue;
        this._damage(effect.owner, victim, 15000 * effect.power, 32 * effect.power, effect.color, victim.x, victim.y, 'ultimate');
        victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.45);
        effect.hits.push({ x: victim.x, y: victim.y, t: effect.age });
      }
    }

    _updateScales(effect, dt) {
      effect.x = effect.owner.x;
      effect.y = effect.owner.y;
      effect.tick += dt;
      const interval = CFG.ultimate.tickInterval || 0.2;
      while (effect.tick >= interval) {
        effect.tick -= interval;
        effect.hits = [];
        for (const victim of this.game.snakes) {
          if (!victim || victim === effect.owner || !victim.alive) continue;
          if (!this._anyNodeNear(victim, effect.owner.x, effect.owner.y, effect.radius)) continue;
          this._damage(effect.owner, victim, 900 * effect.power, 2.5 * effect.power, effect.color, victim.x, victim.y, 'ultimate');
          victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 0.25);
          effect.hits.push({ x: victim.x, y: victim.y, t: effect.age });
        }
      }
    }

    _updateShed(effect) {
      if (effect.exploded || effect.age < 1.35) return;
      effect.exploded = true;
      effect.hits = [];
      for (const victim of this.game.snakes) {
        if (!victim || victim === effect.owner || !victim.alive) continue;
        if (!this._anyNodeNear(victim, effect.x, effect.y, effect.radius)) continue;
        this._damage(effect.owner, victim, 15000 * effect.power * 0.8 * (effect.chainMul || 1), 32 * effect.power, effect.color, victim.x, victim.y, 'ultimate');
        victim.ultimateSlowTimer = Math.max(victim.ultimateSlowTimer || 0, 1.4);
        effect.hits.push({ x: victim.x, y: victim.y, t: effect.age });
      }
      this._burst(effect.x, effect.y, effect.color, 44);
      if (this.game.particles) {
        this.game.particles.ring(effect.x, effect.y, '#d7a6ff', 24, { life: 0.8, endSize: effect.radius * 1.9, alpha: 0.65, lineWidth: 4 });
        this.game.particles.burst(effect.x, effect.y, '#b57dff', 48, { speedMin: 50, speedMax: 330, lifeMin: 0.25, lifeMax: 1.0, sizeMin: 1, sizeMax: 4.2, color2: '#f2dcff', type: 'spark', additive: true });
      }
      if (SA.Sound && SA.Sound.play) SA.Sound.play('thunderChain');
      this.game.camera.addShake(13);
    }

    _atomicBeamHit(player, victim, range, half) {
      const origin = player.nodes[0];
      if (!origin || !victim.nodes.length) return null;
      const dx = Math.cos(player.angle);
      const dy = Math.sin(player.angle);
      const nx = -dy;
      const ny = dx;
      const tan = Math.tan(half || 0.15);
      let best = null;
      let headHit = false;
      const testPoint = (x, y, isHead) => {
        const rx = x - origin.x;
        const ry = y - origin.y;
        const t = rx * dx + ry * dy;
        if (t < 0 || t > range) return;
        const radial = Math.abs(rx * nx + ry * ny);
        const allowed = (isHead ? 0 : victim.radius * 0.9) + t * tan + 6;
        if (radial <= allowed) {
          if (isHead) headHit = true;
          if (!best || t < best.t) best = { t, x, y, head: !!isHead };
        }
      };
      // 整个主头/前吻按圆碰撞；毛发、胡须、背饰不参与。
      const headColliders = victim.getHeadColliders ? victim.getHeadColliders() : [victim.mainHeadHit];
      for (let h = 0; h < headColliders.length; h += 1) {
        const c = headColliders[h];
        const rx = c.x - origin.x;
        const ry = c.y - origin.y;
        const t = rx * dx + ry * dy;
        if (t < 0 || t > range) continue;
        const radial = Math.abs(rx * nx + ry * ny);
        const allowed = c.r + t * tan + 6;
        if (radial > allowed) continue;
        headHit = true;
        if (!best || t < best.t) best = { t, x: origin.x + dx * t, y: origin.y + dy * t, head: true };
      }
      // 身体按连续线段碰撞：视觉光束穿过两个节点之间也算命中。
      const nodes = victim.nodes;
      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const ax = a.x - origin.x;
        const ay = a.y - origin.y;
        const bx = b.x - origin.x;
        const by = b.y - origin.y;
        const segX = bx - ax;
        const segY = by - ay;
        const denom = segX * nx + segY * ny;
        const alongA = ax * dx + ay * dy;
        const alongB = bx * dx + by * dy;
        const alongDelta = alongB - alongA;
        const candidates = [0, 1];
        if (Math.abs(denom) > 1e-5) {
          const u = (ax * nx + ay * ny) / -denom;
          if (u > 0 && u < 1) candidates.push(u);
        }
        if (Math.abs(alongDelta) > 1e-5) {
          for (let k = 0; k < 2; k += 1) {
            const bound = k === 0 ? 0 : range;
            const u = (bound - alongA) / alongDelta;
            if (u > 0 && u < 1) candidates.push(u);
          }
        }
        for (let c = 0; c < candidates.length; c += 1) {
          const u = candidates[c];
          const rx = ax + segX * u;
          const ry = ay + segY * u;
          const t = rx * dx + ry * dy;
          if (t < 0 || t > range) continue;
          const radial = Math.abs(rx * nx + ry * ny);
          const allowed = victim.radius * 0.9 + t * tan + 5;
          if (radial > allowed) continue;
          if (!best || t < best.t) best = { t, x: origin.x + dx * t, y: origin.y + dy * t, head: false };
        }
      }
      if (headHit && best) best.head = true;
      return best;
    }

    _flushAtomicFood(player, force) {
      if (!player || !player.atomicFoodPool || player.atomicFoodPool < 0.5) return;
      const value = Math.max(1, Math.round(player.atomicFoodPool));
      const victim = player.atomicFoodVictim || player;
      const x = player.atomicFoodX || player.x;
      const y = player.atomicFoodY || player.y;
      this._atomicFood(victim, value, x, y);
      player.atomicFoodPool = 0;
      player.atomicFoodTimer = 0.14;
      if (force) player.atomicFoodVictim = null;
    }

    _atomicTargetMul(victim) {
      if (!victim) return 1;
      const score = Math.max(0, Number(victim.score) || 0);
      // 小蛇吃满伤害；大蛇体型抗性逐步提高，避免一束吐息直接清空大蛇。
      if (score < 6000) return 1;
      if (score < 15000) return 0.80;
      if (score < 30000) return 0.58;
      return 0.42;
    }

    _applyAtomicDamage(player, dt) {
      if (!player || !player.nodes.length) return;
      const tier = this.tierFor(player);
      const tIndex = TIERS.indexOf(tier);
      const atom = ATOMIC[tIndex] || ATOMIC[ATOMIC.length - 1];
      const rangeMul = player.perkMods ? player.perkMods.ultimateRangeMul || 1 : 1;
      const range = atom.range * rangeMul;
      const half = atom.half;
      const bodyDps = (atom.bodyDps || 700) * this.damageMul(player);
      player.atomicBeamRange = range;
      player.atomicBeamHalfAngle = half;
      player.atomicTickScore = bodyDps * (CFG.ultimate.tickInterval || 0.2);
      // 连续判定：视觉光束每帧覆盖到就造成当帧DPS，不再依赖0.2秒时钟，因此不会出现“穿过去但没伤害”。
      const pTick = CFG.ultimate.headshotChance || 0.000025;
      const pSecond = 1 - Math.pow(1 - pTick, 5);
      const pFrame = 1 - Math.pow(1 - pSecond, Math.max(0, dt));
      const hits = [];
      for (const victim of this.game.snakes) {
        if (!victim || victim === player || !victim.alive) continue;
        const hit = this._atomicBeamHit(player, victim, range, half);
        if (hit) hits.push({ victim, hit });
      }
      // 按光束距离排序：第一个目标满伤，后续目标穿透并逐级衰减。
      hits.sort((a, b) => a.hit.t - b.hit.t);
      player.atomicBeamHits = hits.map((entry, index) => ({
        x: entry.hit.x,
        y: entry.hit.y,
        head: !!entry.hit.head,
        t: entry.hit.t,
        pierce: index,
        mul: index === 0 ? 1 : Math.max(0.24, Math.pow(0.68, index)),
      }));
      player.atomicPierceCount = hits.length;
      const hitAny = hits.length > 0;
      for (let i = 0; i < hits.length; i += 1) {
        const victim = hits[i].victim;
        const hit = hits[i].hit;
        const pierceMul = player.atomicBeamHits[i].mul;
        if (hit.head && Math.random() < pFrame) {
          this._atomicHeadshot(player, victim, hit);
          continue;
        }
        const damage = bodyDps * (hit.head ? (player.atomicHeadMul || 2) : 1) * this._atomicTargetMul(victim) * pierceMul * dt;
        const before = victim.score;
        victim.score = Math.max(0, victim.score - damage);
        const lost = before - victim.score;
        victim.hitFlash = Math.max(victim.hitFlash || 0, 0.55);
        victim.hitFlashColor = '#ff4e61';
        victim.wallFlash = Math.max(victim.wallFlash || 0, 0.45);
        victim.breathTickTimer = 0;
        if (lost > 0) {
          player.atomicFoodPool = (player.atomicFoodPool || 0) + lost;
          player.atomicFoodVictim = victim;
          player.atomicFoodX = hit.x;
          player.atomicFoodY = hit.y;
          victim.atomicFloatLoss = (victim.atomicFloatLoss || 0) + lost;
          if (!(victim.atomicFloatTimer > 0)) victim.atomicFloatTimer = 0.08;
          if (!(player.atomicFoodTimer > 0)) player.atomicFoodTimer = 0.14;
        }
        victim.atomicFloatTimer = Math.max(0, (victim.atomicFloatTimer || 0) - dt);
        if (victim.atomicFloatTimer <= 0 && victim.atomicFloatLoss >= 1) {
          this.game.particles.floater(hit.x, hit.y - victim.headRadius, `-${Math.round(victim.atomicFloatLoss)}`, '#ffd27a', {
            size: 23 + Math.min(18, Math.round(victim.atomicFloatLoss / 520)), vy: -44, life: 0.82,
          });
          victim.atomicFloatLoss = 0;
        }
        if (victim.score <= 0 && victim.alive) {
          this._flushAtomicFood(player, true);
          this.game.killSnake(victim, player, 'atomic');
          break;
        }
        player.atomicHitFxTimer = (player.atomicHitFxTimer || 0) - dt;
        if (player.atomicHitFxTimer <= 0) {
          player.atomicHitFxTimer = 0.07;
          if (this.game.isNearView(hit.x, hit.y, 420)) {
            const fxScale = pierceMul;
            this.game.particles.ring(hit.x, hit.y, '#fff1b0', 12 + i * 2, {
              life: 0.26, endSize: 54 * fxScale + i * 6, alpha: 0.82 * fxScale, lineWidth: 3.2 * fxScale,
            });
            this.game.particles.burst(hit.x, hit.y, hit.head ? '#ffe7a0' : '#9ffcff', Math.max(2, Math.round((hit.head ? 8 : 5) * fxScale)), {
              speedMin: 30, speedMax: 210 * fxScale, lifeMin: 0.16, lifeMax: 0.46,
              sizeMin: 1, sizeMax: 3.2, color2: '#ffffff', type: 'spark', additive: true,
            });
          }
        }
        if (hit.head) {
          player.atomicHeadFxTimer = (player.atomicHeadFxTimer || 0) - dt;
          if (player.atomicHeadFxTimer <= 0) {
            player.atomicHeadFxTimer = 0.2;
            if (this.game.particles) {
              this.game.particles.ring(hit.x, hit.y, '#ffe7a0', Math.max(18, victim.headRadius * 1.1), {
                life: 0.22, endSize: Math.max(28, victim.headRadius * 2.2), alpha: 0.72, lineWidth: 2,
              });
            }
          }
        }
      }
      if (player.atomicFoodTimer > 0) player.atomicFoodTimer = Math.max(0, player.atomicFoodTimer - dt);
      if (player.atomicFoodTimer <= 0 && player.atomicFoodPool >= 1) this._flushAtomicFood(player, false);
      if (!hitAny && player.atomicFoodTimer <= 0) this._flushAtomicFood(player, true);
    }

    _atomicParticles(player, dt) {
      if (!this.game.particles) return;
      this._atomicParticleAcc = (this._atomicParticleAcc || 0) - dt;
      if (this._atomicParticleAcc > 0) return;
      this._atomicParticleAcc = 0.045;
      const head = player.nodes[0];
      if (!head) return;
      const spread = player.atomicBeamHalfAngle || 0.2;
      for (let i = 0; i < 3; i += 1) {
        this.game.particles.burst(head.x + Math.cos(player.angle) * 40, head.y + Math.sin(player.angle) * 40, i % 2 ? '#9ffcff' : '#ff8a3c', 1, {
          speedMin: 120, speedMax: 420, angle: player.angle + (Math.random() - 0.5) * spread * 2,
          spread: spread, lifeMin: 0.15, lifeMax: 0.45, sizeMin: 1, sizeMax: 3, color2: '#ffffff', type: 'spark', additive: true,
        });
      }
    }

    _anyNodeNear(snake, x, y, radius) {
      for (let i = 0; i < snake.nodes.length; i += 2) {
        const n = snake.nodes[i];
        if (Math.hypot(n.x - x, n.y - y) <= radius) return true;
      }
      return false;
    }

    _relativeDamage(attacker, victim, amount, lethalLow) {
      if (!victim || !victim.alive || !(amount > 0)) return 0;
      // 终极伤害按“觉醒差”结算：身体阶段只影响体型与抗性，不再替玩家压技能阶级。
      const aStage = Math.max(0, Math.min(4, Math.round(Number(attacker && attacker.awakening) || 0)));
      const vStage = Math.max(0, Math.min(4, Math.round(Number(victim.awakening) || 0)));
      const rel = aStage - vStage;
      let mul = 0.85;
      if (rel <= -3) mul = 0.42;
      else if (rel === -2) mul = 0.55;
      else if (rel === -1) mul = 0.72;
      else if (rel === 0) mul = 0.85;
      else if (rel === 1) mul = 1.10;
      else if (rel === 2) mul = 1.30;
      else if (rel >= 3) mul = 1.50;
      // 同阶最多打掉28%，高阶目标更耐打；低阶目标可被明显压制但不能一次秒杀。
      let cap;
      if (lethalLow && victim.score <= 2000) {
        // 几百积分的小蛇允许被高阶/高威力技能直接处决。
        cap = 1.0;
      } else if (lethalLow && rel >= 2) {
        cap = 1.0;
      } else if (lethalLow && rel === 1) {
        cap = 0.70;
      } else if (lethalLow) {
        cap = rel === 0 ? 0.28 : 0.18;
      } else {
        // 原子吐息保持原来的体型抗性上限。
        cap = rel > 0 ? 0.50 : rel === 0 ? 0.28 : 0.18;
      }
      return Math.min(amount * mul, Math.max(1, victim.score * cap));
    }

    _damage(player, victim, scoreLoss, segLoss, color, x, y, cause) {
      if (!victim || !victim.alive) return 0;
      const scaled = this._relativeDamage(player, victim, scoreLoss, cause !== 'atomic');
      if (!(scaled > 0)) return 0;
      const beforeScore = victim.score;
      victim.score = Math.max(0, victim.score - scaled);
      const lost = beforeScore - victim.score;
      const isPlayerVictim = victim === this.game.player;
      const heavy = lost >= 900;
      if (player && player !== victim && player.element === 'fire' && lost > 0) {
        victim.fireBurnTimer = Math.max(victim.fireBurnTimer || 0, 2.2);
        victim.fireBurnDps = Math.max(victim.fireBurnDps || 0, lost * 0.13);
        victim.fireBurnSource = player;
      }
      victim.hitFlash = Math.max(victim.hitFlash || 0, heavy ? 1.25 : 0.9);
      // 所有技能命中统一使用红色全身受击闪光，技能颜色只用于命中粒子。
      victim.hitFlashColor = '#ff4e61';
      victim.wallFlash = Math.max(victim.wallFlash || 0, 0.6);
      if (this.game.isNearView(x, y, 420)) {
        this.game.particles.ring(x, y, color || '#ffffff', 6, {
          life: 0.44, endSize: heavy ? 92 : 58, alpha: 0.8, lineWidth: 2.4,
        });
        this.game.particles.burst(x, y, color, heavy ? 20 : 12, {
          speedMin: 45, speedMax: heavy ? 340 : 220, lifeMin: 0.18, lifeMax: 0.6,
          sizeMin: 1.2, sizeMax: heavy ? 4.2 : 3.2, color2: '#ffffff', type: 'spark', additive: true,
        });
        this.game.particles.floater(x, y - victim.headRadius, `-${Math.round(lost)}`, color, {
          size: 21 + Math.min(18, Math.round(lost / 520)), vy: -40, life: 0.82,
        });
        if (this.game.camera) this.game.camera.addShake(1.6 + Math.min(7.5, lost / 800));
      }
      if (isPlayerVictim) {
        if (this.game.input && this.game.input.rumble) {
          this.game.input.rumble(heavy ? 0.82 : 0.5, heavy ? 0.5 : 0.28, heavy ? 170 : 95);
        }
        // 只提示“被敌方技能命中”的玩家反馈；不是全屏闪白，而是边缘细红描边。
        this.game.playerHitFx = {
          start: this.game.visualTime || 0,
          life: 0.62,
          strength: U.clamp(0.45 + lost / 9000, 0.45, 1),
          color: cause === 'atomic' ? '#ff9a5c' : '#ff4e61',
        };
        if (this.game.camera) this.game.camera.addShake(5 + Math.min(8, lost / 800));
      }
      const lethal = cause === 'atomic' ? 0 : 10;
      if (victim.score <= lethal) {
        victim.score = 0;
        this.game.killSnake(victim, player, cause || 'ultimate', { noScore: true });
      }
      return lost;
    }

    _atomicHeadshot(attacker, victim, hitNode) {
      if (!victim || !victim.alive || !this.game) return;
      const x = hitNode ? hitNode.x : victim.x;
      const y = hitNode ? hitNode.y : victim.y;
      if (this.game.particles) {
        this.game.particles.ring(x, y, '#fff7c8', Math.max(28, victim.headRadius * 1.4), {
          life: 0.8, endSize: Math.max(120, victim.headRadius * 5), alpha: 0.95, lineWidth: 4,
        });
        this.game.particles.burst(x, y, '#ffe9a3', 46, {
          speedMin: 60, speedMax: 340, lifeMin: 0.3, lifeMax: 1.0,
          sizeMin: 1.5, sizeMax: 4.5, color2: '#ffffff', additive: true,
        });
      }
      if (this.game.ui && this.game.ui.toast) {
        this.game.ui.toast('原子处决', `头部直击 · 极低概率秒杀 ${victim.name || '目标'}`, {
          tone: 'kill', glyph: '核', color: '#ffe7a0', duration: 2800,
        });
      }
      this.game.triggerFlash('#fff5cc', 0.28);
      this.game.camera.addShake(12);
      this.game.killSnake(victim, attacker, 'atomic');
    }

    _atomicFood(victim, lost, x, y) {
      if (!this.game || !this.game.world || !this.game.world.spawnAtomicRemains) return;
      const colors = victim.palette ? [victim.palette.accent, victim.palette.light, '#7dfcff', '#ff8a3c'] : ['#7dfcff', '#ff8a3c'];
      this.game.world.spawnAtomicRemains(x, y, lost, colors);
    }

    _burst(x, y, color, count) {
      if (!this.game || !this.game.particles) return;
      this.game.particles.burst(x, y, color, count, {
        speedMin: 60, speedMax: 320, lifeMin: 0.3, lifeMax: 1.1,
        sizeMin: 1.2, sizeMax: 4.2, color2: '#ffffff', gravity: -10,
      });
    }


    drawWorldUnder(ctx, game, time) {
      const player = game.player;
      if (player && player.alive) {
        if ((player.ultimateWindup || 0) > 0) {
          const def = this.defFor(player);
          if (def) {
            const tier = this.tierFor(player);
            const pulse = 1 - (player.ultimateWindup / ((CFG.ultimate.windup || 1.1) * this.chargeMul(player)));
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = U.rgba(def.color, 0.45 + pulse * 0.4);
            ctx.lineWidth = 3 + tier.range * 2;
            ctx.beginPath();
            ctx.arc(player.x, player.y, 70 + pulse * 260 * tier.range, 0, U.TAU);
            ctx.stroke();
            ctx.fillStyle = U.rgba(def.color, 0.06 + pulse * 0.06);
            ctx.fill();
            ctx.restore();
          }
        }
        if (player.atomicState === 'charging') {
          const charge = U.clamp01(player.atomicCharge || 0);
          const color = player.skin ? player.skin.breathA : '#9ffcff';
          const hot = player.skin ? player.skin.breathB : '#ff8a3c';
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = U.rgba(color, 0.28 + charge * 0.5);
          ctx.lineWidth = 2.5 + charge * 3;
          ctx.beginPath();
          ctx.arc(player.x, player.y, player.headRadius * (2.6 + charge * 3.2), time * 0.8, time * 0.8 + U.TAU * charge);
          ctx.stroke();
          ctx.strokeStyle = U.rgba(hot, 0.3 * charge);
          ctx.lineWidth = 1.2;
          for (let i = 0; i < 6; i += 1) {
            const a = time * 1.7 + i * U.TAU / 6;
            const r = player.headRadius * (2.2 + charge * 2.8);
            ctx.beginPath();
            ctx.arc(player.x + Math.cos(a) * r, player.y + Math.sin(a) * r, 3 + charge * 6, 0, U.TAU);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (player.fireCharging) {
          const charge = U.clamp01((player.fireCharge || 0) / 1.2);
          const hx = player.x + Math.cos(player.angle) * player.headRadius * 1.5;
          const hy = player.y + Math.sin(player.angle) * player.headRadius * 1.5;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, player.headRadius * (2.2 + charge * 2.6));
          glow.addColorStop(0, U.rgba('#fff3c4', 0.8));
          glow.addColorStop(0.35, U.rgba('#ff8a3c', 0.45 + charge * 0.3));
          glow.addColorStop(1, U.rgba('#ff3a1f', 0));
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(hx, hy, player.headRadius * (2.2 + charge * 2.6), 0, U.TAU); ctx.fill();
          ctx.strokeStyle = U.rgba('#ffd28a', 0.45 + charge * 0.4);
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 7]);
          ctx.beginPath(); ctx.arc(player.x, player.y, player.headRadius * (2.8 + charge * 2.4), -time * 2, -time * 2 + U.TAU * Math.max(0.05, charge)); ctx.stroke();
          ctx.setLineDash([]);
          for (let i = 0; i < 8; i += 1) {
            const a = time * 3 + i * U.TAU / 8;
            const r = player.headRadius * (1.8 + charge * 2.8);
            ctx.fillStyle = U.rgba(i % 2 ? '#ffe1a1' : '#ff6b45', 0.35 + charge * 0.3);
            ctx.beginPath(); ctx.arc(hx + Math.cos(a) * r * 0.35, hy + Math.sin(a) * r * 0.35, 1.5 + charge * 3.5, 0, U.TAU); ctx.fill();
          }
          ctx.restore();
        }
      }
      for (const snake of game.snakes) {
        if (!snake || snake.isPlayer || !snake.alive || !(snake.npcUltimateWindup > 0)) continue;
        const colors = snake.npcUltimateColors || { a: '#8fe6ff', b: '#ff8a3c' };
        const charge = 1 - snake.npcUltimateWindup / 0.95;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = U.rgba(colors.a, 0.4 + charge * 0.4);
        ctx.lineWidth = 2 + charge * 3;
        ctx.beginPath();
        ctx.arc(snake.x, snake.y, snake.headRadius * (2.2 + charge * 2.8), 0, U.TAU);
        ctx.stroke();
        ctx.strokeStyle = U.rgba(colors.b, 0.25 + charge * 0.25);
        ctx.setLineDash([12, 9]);
        ctx.beginPath();
        ctx.arc(snake.x, snake.y, snake.headRadius * (3.5 + charge * 3), -time * 1.5, -time * 1.5 + U.TAU * Math.max(0.1, charge));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      for (const effect of this.effects) {
        if (effect.kind === 'roots') this._drawRoots(ctx, effect, time);
        else if (effect.kind === 'shed') this._drawShed(ctx, effect, time);
      }
    }

    drawWorldOver(ctx, game, time) {
      for (const effect of this.effects) {
        if (effect.kind === 'tail') this._drawTail(ctx, effect, time);
        else if (effect.kind === 'scales') this._drawScales(ctx, effect, time);
        else if (effect.kind === 'chain') this._drawChain(ctx, effect, time);
        else if (effect.kind === 'fireball') this._drawFireball(ctx, effect, time);
        else if (effect.kind === 'burning') this._drawBurning(ctx, effect, time);
        else if (effect.kind === 'npcAtomic') this._drawNpcAtomic(ctx, effect, time);
      }
    }

    _drawNpcAtomic(ctx, effect, time) {
      // 与玩家原子光束共用同一套视觉语言：外辉光、虹彩核心、轨道光点、
      // 冲击环、能量钻石、螺旋电弧与后坐气浪。仅按 NPC 的头部半径缩放。
      const fade = Math.max(0, Math.min(1, 1 - effect.age / effect.duration));
      const R = effect.owner && effect.owner.headRadius ? effect.owner.headRadius : 18;
      const length = effect.range;
      const endWidth = Math.tan(effect.halfAngle || 0.2) * length;
      const startWidth = R * 1.28;
      const beamA = effect.color || '#9ffcff';
      const beamB = effect.color2 || '#ff8a3c';
      const divine = effect.tier === 'IV';
      const atomicTier = effect.tier === 'IV' ? 1 : effect.tier === 'III' ? 0.82 : effect.tier === 'II' ? 0.64 : 0.5;
      const pulse = (0.82 + Math.sin(time * 23) * 0.1) * fade;
      const ox = effect.x + Math.cos(effect.angle) * R * 1.35;
      const oy = effect.y + Math.sin(effect.angle) * R * 1.35;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(effect.angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = pulse;

      const outer = ctx.createLinearGradient(0, 0, length, 0);
      outer.addColorStop(0, U.rgba(beamA, 0.42));
      outer.addColorStop(0.12, U.rgba(beamB, 0.28));
      outer.addColorStop(0.6, U.rgba(beamB, 0.18));
      outer.addColorStop(1, U.rgba(beamB, 0));
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(-startWidth * 0.4, -startWidth);
      ctx.quadraticCurveTo(length * 0.36, -endWidth * 0.66, length, -endWidth);
      ctx.lineTo(length, endWidth);
      ctx.quadraticCurveTo(length * 0.36, endWidth * 0.66, -startWidth * 0.4, startWidth);
      ctx.closePath();
      ctx.fill();

      const coreHalf = divine ? 0.22 : 0.16;
      const corePulse = 1 + Math.sin(time * 19) * 0.1 + Math.sin(time * 31 + 1.7) * 0.045;
      const coreWobble = Math.sin(time * 13) * endWidth * 0.025;
      const corePath = new Path2D();
      corePath.moveTo(-startWidth * 0.12, -startWidth * coreHalf * corePulse);
      corePath.quadraticCurveTo(length * 0.45, -endWidth * coreHalf * 0.68 * corePulse + coreWobble, length * 0.96, -endWidth * coreHalf * corePulse);
      corePath.lineTo(length * 0.96, endWidth * coreHalf * corePulse);
      corePath.quadraticCurveTo(length * 0.45, endWidth * coreHalf * 0.68 * corePulse - coreWobble, -startWidth * 0.12, startWidth * coreHalf * corePulse);
      corePath.closePath();
      if (divine) {
        const prism = ctx.createLinearGradient(0, -startWidth * 0.9, 0, startWidth * 0.9);
        prism.addColorStop(0, U.rgba('#62f9ff', 0.56));
        prism.addColorStop(0.22, U.rgba(beamA, 0.78));
        prism.addColorStop(0.45, U.rgba('#fffbe8', 0.92));
        prism.addColorStop(0.66, U.rgba('#ff9df2', 0.72));
        prism.addColorStop(0.84, U.rgba(beamB, 0.6));
        prism.addColorStop(1, U.rgba('#7d6dff', 0.5));
        ctx.fillStyle = prism;
        ctx.fill(corePath);
        const prismFlow = ctx.createLinearGradient(0, 0, length, 0);
        prismFlow.addColorStop(0, U.rgba('#ffffff', 0.34));
        prismFlow.addColorStop(0.45, U.rgba(beamA, 0.18));
        prismFlow.addColorStop(0.8, U.rgba('#ff9df2', 0.16));
        prismFlow.addColorStop(1, U.rgba(beamB, 0));
        ctx.fillStyle = prismFlow;
        ctx.fill(corePath);
      } else {
        const holy = ctx.createLinearGradient(0, 0, length * 0.96, 0);
        holy.addColorStop(0, 'rgba(255,255,244,0.8)');
        holy.addColorStop(0.38, U.rgba('#fff4cf', 0.58));
        holy.addColorStop(1, U.rgba(beamB, 0.06));
        ctx.fillStyle = holy;
        ctx.fill(corePath);
      }

      for (let i = 0; i < 13; i += 1) {
        const t = ((i / 13) + time * 0.24) % 1;
        const x = t * length * 0.95;
        const orbit = Math.sin(time * (divine ? 5.2 : 3.4) + i * 1.7);
        const y = orbit * startWidth * (0.35 + t * 1.9) * (divine ? 1 : 0.68);
        const rr = Math.max(1.2, (divine ? 5.5 : 3.4) * (0.55 + (1 - t) * 0.8));
        ctx.globalAlpha = (1 - t) * (divine ? 0.62 : 0.4) * fade;
        ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? beamA : beamB;
        ctx.lineWidth = Math.max(0.55, (divine ? 1.2 : 0.8) * (1 - t * 0.35));
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, U.TAU);
        ctx.stroke();
        ctx.globalAlpha *= 0.7;
        ctx.fillStyle = i % 2 ? beamA : beamB;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.6, rr * 0.22), 0, U.TAU);
        ctx.fill();
      }
      for (let i = 0; i < 4; i += 1) {
        const t = ((i / 4) + time * 0.16) % 1;
        const x = t * length * 0.9;
        const ry = startWidth * (0.45 + t * 0.85);
        ctx.globalAlpha = (1 - t) * (divine ? 0.3 : 0.18) * fade;
        ctx.strokeStyle = divine ? (i % 2 ? '#ff9df2' : '#9ffcff') : beamA;
        ctx.lineWidth = divine ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.ellipse(x, 0, Math.max(2, startWidth * 0.16), ry, 0, 0, U.TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = pulse;
      for (let i = 0; i < 20; i += 1) {
        const t = (i / 20 + time * 0.34) % 1;
        const x = t * length;
        const y = Math.sin(i * 4.7 + time * 11) * endWidth * (0.22 + t * 0.72);
        ctx.fillStyle = U.rgba(i % 3 ? beamA : '#ffffff', 0.65 * (1 - t) * fade);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.8, (1.2 + (i % 4)) * (1 - t * 0.5)), 0, U.TAU);
        ctx.fill();
      }

      const flare = ctx.createRadialGradient(0, 0, 0, 0, 0, endWidth * 0.22);
      flare.addColorStop(0, 'rgba(255,255,245,0.68)');
      flare.addColorStop(0.32, U.rgba(beamA, 0.5));
      flare.addColorStop(1, U.rgba(beamB, 0));
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(0, 0, endWidth * 0.22, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = U.rgba('#ffffff', 0.9);
      ctx.lineWidth = Math.max(2.6, startWidth * (0.52 + Math.sin(time * 21) * 0.06));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.5, Math.sin(time * 6) * startWidth * 0.22, length * 0.95, Math.sin(time * 4) * startWidth * 0.14);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const t = (i / 6 + time * 0.42) % 1;
        const fx = t * length * 0.9;
        const fr = startWidth * (0.45 + t * 0.25) * (0.8 + Math.sin(time * 8 + i) * 0.24);
        ctx.globalAlpha = (1 - t) * (divine ? 0.38 : 0.26) * pulse;
        ctx.fillStyle = divine ? (i % 2 ? beamB : beamA) : '#fff6ce';
        ctx.beginPath();
        ctx.ellipse(fx, 0, fr * 2.6, fr, 0, 0, U.TAU);
        ctx.fill();
      }
      ctx.globalAlpha = pulse;

      for (let k = 0; k < 3; k += 1) {
        ctx.strokeStyle = U.rgba(k === 1 ? '#ffffff' : (k === 0 ? beamA : beamB), (0.36 - k * 0.06) * fade);
        ctx.lineWidth = Math.max(0.8, 2.6 - k * 0.55);
        ctx.beginPath();
        const samples = 15;
        for (let j = 0; j <= samples; j += 1) {
          const t = j / samples;
          const x = t * length * 0.97;
          const y = Math.sin(t * 15 + time * (13 + k * 4) + k * 2.1) * endWidth * t * (0.08 + k * 0.045);
          if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 5; i += 1) {
        const t = (i / 5 + time * 0.48) % 1;
        const ringScale = 0.35 + t * 0.75;
        ctx.globalAlpha = (1 - t) * (0.22 + (divine ? 0.1 : 0)) * fade;
        ctx.strokeStyle = i % 2 ? beamA : beamB;
        ctx.lineWidth = Math.max(0.8, 2.4 * (1 - t));
        ctx.beginPath();
        ctx.ellipse(t * length, 0, endWidth * ringScale, startWidth * (0.5 + ringScale * 0.7), 0, 0, U.TAU);
        ctx.stroke();
      }
      if (atomicTier > 0.75) {
        for (let i = 0; i < 4; i += 1) {
          const t = (i / 4 + time * 0.6) % 1;
          ctx.globalAlpha = (1 - t) * 0.22 * fade;
          ctx.strokeStyle = i % 2 ? beamB : beamA;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(t * length * 1.02, 0, endWidth * (0.55 + t * 0.85), startWidth * (0.6 + t * 0.9), 0, 0, U.TAU);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 6; i += 1) {
        const t = (i / 6 + time * 0.52) % 1;
        const x = t * length * 0.94;
        const sz = startWidth * (0.42 + (i % 3) * 0.18) * (1 - t * 0.35);
        ctx.save();
        ctx.translate(x, 0);
        ctx.rotate(Math.PI / 4 + time * 0.8);
        ctx.globalAlpha = (1 - t) * 0.42 * fade;
        ctx.fillStyle = i % 2 ? U.rgba(beamA, 0.65) : U.rgba(beamB, 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -sz); ctx.lineTo(sz, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = U.rgba('#ffffff', 0.55);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 4; i += 1) {
        const t = (i / 4 + time * 0.37) % 1;
        const x = t * length * 0.86;
        const amp = endWidth * (0.18 + t * 0.22);
        ctx.globalAlpha = (1 - t) * 0.35 * fade;
        ctx.strokeStyle = i % 2 ? beamA : '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let j = 0; j <= 7; j += 1) {
          const u = j / 7;
          const px = x + u * endWidth * 0.2;
          const py = Math.sin(u * 18 + time * 25 + i) * amp;
          if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.28 * fade;
      ctx.strokeStyle = beamA;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 6; i += 1) {
        const p = (time * 0.85 + i / 6) % 1;
        ctx.globalAlpha = (1 - p) * 0.26 * fade;
        ctx.beginPath();
        ctx.ellipse(-p * startWidth * 1.8, 0, startWidth * (0.7 + p * 2.1), startWidth * (0.36 + p * 1.1), 0, 0, U.TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.34 * fade;
      for (let i = 0; i < 10; i += 1) {
        const p = (time * 0.65 + i * 0.13) % 1;
        const side = i % 2 ? 1 : -1;
        const bx = -R * 1.4 - p * endWidth * 0.9;
        const by = side * startWidth * (0.35 + p * 0.65);
        ctx.strokeStyle = i % 3 === 0 ? beamB : beamA;
        ctx.globalAlpha = (1 - p) * 0.22 * fade;
        ctx.lineWidth = Math.max(0.5, 1.8 * (1 - p));
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - endWidth * 0.18, by + side * startWidth * 0.24, bx - endWidth * 0.42, by + side * startWidth * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawRoots(ctx, effect, time) {
      const fade = 1 - effect.age / effect.duration;
      const t = effect.tier === 'IV' ? 1 : effect.tier === 'III' ? 0.82 : effect.tier === 'II' ? 0.64 : 0.5;
      const R = effect.radius;
      ctx.save();
      // 地面木系结界：草叶、藤蔓、树根与漂浮叶片
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = U.rgba(effect.color, 0.035 * fade + 0.015);
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, R * (0.92 + Math.sin(time * 1.2) * 0.025), 0, U.TAU);
      ctx.fill();
      // 年轮式根须
      ctx.strokeStyle = U.rgba(effect.color, 0.24 * fade + 0.08);
      ctx.lineWidth = 1.4 + t * 1.2;
      for (let ring = 0; ring < 4 + Math.round(t * 2); ring += 1) {
        const rr = R * (0.22 + ring * 0.15) + Math.sin(time * 1.6 + ring) * 4;
        ctx.beginPath();
        for (let a = 0; a < U.TAU + 0.2; a += 0.16) {
          const wobble = Math.sin(a * 7 + time * 1.3 + ring) * (4 + ring * 2);
          const x = effect.x + Math.cos(a) * (rr + wobble);
          const y = effect.y + Math.sin(a) * (rr + wobble);
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // 从中心向外生长的树根
      const m = isMobile();
      const roots = (m ? 7 : 12) + Math.round(t * (m ? 5 : 10));
      for (let i = 0; i < roots; i += 1) {
        const a = i / roots * U.TAU + Math.sin(time * 0.8 + i * 2.1) * 0.06;
        const r0 = R * 0.08;
        const r1 = R * (0.55 + (i % 5) * 0.09);
        ctx.strokeStyle = U.rgba(i % 3 === 0 ? '#e8ffb0' : effect.color, (0.2 + (i % 2) * 0.09) * fade);
        ctx.lineWidth = 1.2 + (i % 3) * 0.9 + t;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.bezierCurveTo(
          effect.x + Math.cos(a + 0.22) * r1 * 0.44, effect.y + Math.sin(a + 0.22) * r1 * 0.44,
          effect.x + Math.cos(a - 0.18) * r1 * 0.74, effect.y + Math.sin(a - 0.18) * r1 * 0.74,
          effect.x + Math.cos(a) * r1, effect.y + Math.sin(a) * r1
        );
        ctx.stroke();
        // 叶芽
        const lx = effect.x + Math.cos(a) * r1;
        const ly = effect.y + Math.sin(a) * r1;
        ctx.fillStyle = U.rgba(i % 2 ? '#d8ff9a' : effect.color, 0.28 * fade);
        ctx.beginPath();
        ctx.ellipse(lx, ly, 5 + t * 2, 2.2 + t, a + Math.sin(time * 2 + i), 0, U.TAU);
        ctx.fill();
      }
      // 草叶
      const grass = (m ? 10 : 18) + Math.round(t * (m ? 7 : 14));
      for (let i = 0; i < grass; i += 1) {
        const a = i / grass * U.TAU + Math.sin(time * 0.7 + i) * 0.1;
        const rr = R * (0.2 + ((i * 37) % 70) / 100);
        const gx = effect.x + Math.cos(a) * rr;
        const gy = effect.y + Math.sin(a) * rr;
        const sway = Math.sin(time * 2.2 + i * 1.7) * (6 + t * 4);
        ctx.strokeStyle = U.rgba(i % 3 === 0 ? '#f0ffc0' : '#4fe39c', 0.25 * fade);
        ctx.lineWidth = 1.1 + t * 0.5;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + Math.cos(a) * 8 + sway, gy + Math.sin(a) * 8 - 8, gx + Math.cos(a) * 14 + sway, gy + Math.sin(a) * 14 - 17);
        ctx.stroke();
      }
      // 漂浮叶片/灵光
      for (let i = 0; i < (m ? 7 : 12) + Math.round(t * (m ? 4 : 8)); i += 1) {
        const a = time * 0.35 + i * 2.17;
        const rr = R * (0.25 + 0.6 * ((i * 0.37) % 1));
        const x = effect.x + Math.cos(a) * rr;
        const y = effect.y + Math.sin(a * 1.16) * rr * 0.55 - Math.sin(time * 1.3 + i) * 12;
        ctx.fillStyle = U.rgba(i % 2 ? '#eaffb0' : effect.color, 0.35 * fade);
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + t * 2, 1.6 + t, a, 0, U.TAU);
        ctx.fill();
      }
      if (effect.tier === 'IV') {
        ctx.strokeStyle = U.rgba('#ffffff', 0.22 * fade);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(effect.x, effect.y, R * 0.96, 0, U.TAU); ctx.stroke();
      }
      ctx.restore();
    }

    _drawTail(ctx, effect, time) {
      const fade = Math.max(0, 1 - effect.age / effect.duration);
      const a = (effect.owner ? effect.owner.angle : 0) + Math.min(1, effect.age / 0.35) * 3.8;
      const t = effect.tier === 'IV' ? 1 : effect.tier === 'III' ? 0.8 : 0.6;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = U.rgba(effect.color, 0.62 * fade);
      ctx.lineWidth = 18 * fade + 4 + t * 8;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * 0.72, a - 1.15, a + 0.35);
      ctx.stroke();
      ctx.strokeStyle = U.rgba('#fff0ba', 0.55 * fade);
      ctx.lineWidth = 2.5 + t * 2;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * 0.72, a - 1.15, a + 0.35);
      ctx.stroke();
      if (t > 0.7) {
        ctx.strokeStyle = U.rgba('#ffffff', 0.22 * fade);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * 0.8, a - 1.25, a + 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFireball(ctx, effect, time) {
      if (effect.exploded) return;
      const r = effect.radius;
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.rotate(effect.angle);
      // 尾焰
      const m = isMobile();
      for (let i = m ? 3 : 5; i >= 1; i -= 1) {
        const u = i / (m ? 3 : 5);
        const len = r * (2.2 + u * 2.8);
        const wobble = Math.sin(time * 20 + i * 2.4) * r * 0.16;
        const grad = ctx.createLinearGradient(-len, 0, r * 0.4, 0);
        grad.addColorStop(0, U.rgba('#ff3a1f', 0));
        grad.addColorStop(0.55, U.rgba(i % 2 ? '#ff6b45' : '#ff8a3c', 0.18 + u * 0.18));
        grad.addColorStop(1, U.rgba('#ffe1a1', 0.46));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(r * 0.3, 0);
        ctx.bezierCurveTo(-r * 0.8, -r * (0.55 + u * 0.2) + wobble, -len * 0.7, -r * (0.22 + u * 0.12), -len, 0);
        ctx.bezierCurveTo(-len * 0.7, r * (0.22 + u * 0.12), -r * 0.8, r * (0.55 + u * 0.2) + wobble, r * 0.3, 0);
        ctx.fill();
      }
      // 核心与火焰舌
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
      glow.addColorStop(0, U.rgba('#ffffff', 0.98));
      glow.addColorStop(0.25, U.rgba('#ffe1a1', 0.9));
      glow.addColorStop(0.55, U.rgba('#ff8a3c', 0.55));
      glow.addColorStop(1, U.rgba('#ff3a1f', 0));
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, U.TAU); ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r * 0.42, 0, 0, U.TAU); ctx.fill();
      for (let i = 0; i < (m ? 4 : 7); i += 1) {
        const a = i / (m ? 4 : 7) * U.TAU + time * 5;
        const len = r * (1.0 + (i % 3) * 0.35);
        const flick = Math.sin(time * 18 + i * 3.1) * r * 0.2;
        ctx.fillStyle = U.rgba(i % 2 ? '#ffdf9f' : '#ff6b45', 0.5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a + 0.3) * len * 0.6, Math.sin(a + 0.3) * len * 0.6 + flick, Math.cos(a) * len, Math.sin(a) * len);
        ctx.quadraticCurveTo(Math.cos(a - 0.3) * len * 0.6, Math.sin(a - 0.3) * len * 0.6 - flick, 0, 0);
        ctx.fill();
      }
      // 火星
      for (let i = 0; i < (m ? 4 : 8); i += 1) {
        const a = time * 8 + i * 2.1;
        const rr = r * (1.4 + (i % 4) * 0.35);
        ctx.fillStyle = U.rgba(i % 2 ? '#ffe1a1' : '#ff6b45', 0.55);
        ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.65, 1.2 + (i % 3), 0, U.TAU); ctx.fill();
      }
      ctx.restore();
    }

    _drawBurning(ctx, effect, time) {
      const fade = Math.max(0, 1 - effect.age / effect.duration);
      const R = effect.radius;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ground = ctx.createRadialGradient(effect.x, effect.y, R * 0.1, effect.x, effect.y, R);
      ground.addColorStop(0, U.rgba('#ff8a3c', 0.24 * fade));
      ground.addColorStop(0.55, U.rgba('#ff4f28', 0.12 * fade));
      ground.addColorStop(1, U.rgba('#ff3a1f', 0));
      ctx.fillStyle = ground;
      ctx.beginPath(); ctx.arc(effect.x, effect.y, R, 0, U.TAU); ctx.fill();
      ctx.strokeStyle = U.rgba('#ffb066', 0.32 * fade);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(effect.x, effect.y, R * (0.85 + Math.sin(time * 3) * 0.04), 0, U.TAU); ctx.stroke();
      // 火舌
      const m = isMobile();
      const flames = m ? 6 : 10;
      for (let i = 0; i < flames; i += 1) {
        const a = i / flames * U.TAU + Math.sin(time * 0.9 + i) * 0.16;
        const rr = R * (0.18 + ((i * 0.37) % 0.68));
        const x = effect.x + Math.cos(a) * rr;
        const y = effect.y + Math.sin(a) * rr;
        const h = (24 + (i % 4) * 9) * (0.7 + fade * 0.6);
        const w = 8 + (i % 3) * 4;
        const sway = Math.sin(time * 4 + i * 2.2) * 7;
        const grad = ctx.createLinearGradient(x, y + h * 0.5, x, y - h);
        grad.addColorStop(0, U.rgba('#ff8a3c', 0.08 * fade));
        grad.addColorStop(0.55, U.rgba('#ff6b45', 0.42 * fade));
        grad.addColorStop(1, U.rgba('#ffe1a1', 0.03 * fade));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.5, y + 4);
        ctx.bezierCurveTo(x - w * 0.9 + sway, y - h * 0.25, x + w * 0.2 + sway, y - h * 0.65, x + sway * 0.5, y - h);
        ctx.bezierCurveTo(x + w * 0.9 + sway, y - h * 0.3, x + w * 0.8, y + 1, x + w * 0.5, y + 4);
        ctx.closePath(); ctx.fill();
      }
      // 余烬
      for (let i = 0; i < (m ? 8 : 14); i += 1) {
        const a = time * 0.6 + i * 2.3;
        const rr = R * (0.15 + 0.7 * ((i * 0.31) % 1));
        const px = effect.x + Math.cos(a) * rr + Math.sin(time * 3 + i) * 5;
        const py = effect.y + Math.sin(a * 0.8) * rr * 0.6 - ((time * 20 + i * 17) % 50);
        ctx.fillStyle = U.rgba(i % 2 ? '#ffe1a1' : '#ff6b45', 0.35 * fade);
        ctx.beginPath(); ctx.arc(px, py, 1.2 + (i % 3), 0, U.TAU); ctx.fill();
      }
      ctx.restore();
    }

    _drawChain(ctx, effect, time) {
      const fade = Math.max(0, 1 - effect.age / effect.duration);
      if (!effect.points || effect.points.length < 2) return;
      const mobile = isMobile();
      const color = effect.color || '#63c8ff';
      const targets = effect.targets || [];
      const appear = U.clamp01(effect.age / 0.07);
      const pathPoint = (a, b, u, jitter, nx, ny) => ({
        x: a.x + (b.x - a.x) * u + nx * jitter,
        y: a.y + (b.y - a.y) * u + ny * jitter,
      });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 雷场符文：施法者脚下与每个被链接目标脚下都出现电弧刻印。
      for (let i = 0; i < effect.points.length; i += 1) {
        const p = effect.points[i];
        const runeR = (i === 0 ? 62 : 44) + Math.sin(time * 7 + i) * 4;
        ctx.strokeStyle = U.rgba(color, (i === 0 ? 0.28 : 0.2) * fade * appear);
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, runeR * 1.35, 0, U.TAU); ctx.stroke();
        ctx.strokeStyle = U.rgba('#eaffff', 0.3 * fade * appear);
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(p.x, p.y, runeR * 0.82, -time * 1.4, -time * 1.4 + U.TAU * 0.72); ctx.stroke();
        for (let s = 0; s < 8; s += 1) {
          const a = s / 8 * U.TAU + time * 0.9;
          const r0 = runeR * 0.92;
          const r1 = runeR * (1.36 + (s % 2) * 0.18);
          ctx.strokeStyle = U.rgba(s % 2 ? '#ffffff' : color, 0.34 * fade * appear);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
          ctx.lineTo(p.x + Math.cos(a + 0.12) * r1, p.y + Math.sin(a + 0.12) * r1);
          ctx.stroke();
        }
      }

      for (let i = 1; i < effect.points.length; i += 1) {
        const a = effect.points[i - 1];
        const b = effect.points[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const segments = (mobile ? 5 : 9) + Math.min(5, i);
        const jitterAmp = (mobile ? 7 : 13) + i * 0.9;
        const pts = [a];
        for (let s = 1; s <= segments; s += 1) {
          const u = s / segments;
          const jitter = Math.sin(u * 21 + time * 38 + i * 2.7) * jitterAmp * (1 - u * 0.22);
          pts.push(pathPoint(a, b, u, jitter, nx, ny));
        }
        pts[pts.length - 1] = b;
        const drawPath = (width, style, offsetX, offsetY) => {
          ctx.strokeStyle = style;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let k = 0; k < pts.length; k += 1) {
            const px = pts[k].x + offsetX;
            const py = pts[k].y + offsetY;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        };
        // 外辉光 → 电离层 → 白热核心 → 极细白芯；比旧版更宽、更亮。
        drawPath((mobile ? 18 : 27) + i * 2.2, U.rgba('#7b5cff', 0.13 * fade * appear), 0, 0);
        drawPath((mobile ? 9 : 14) + i * 1.25, U.rgba(color, 0.4 * fade * appear), 0, 0);
        drawPath((mobile ? 4 : 6.2) + i * 0.55, U.rgba('#d9ffff', 0.9 * fade * appear), 0, 0);
        drawPath((mobile ? 1.7 : 2.6) + i * 0.16, U.rgba('#ffffff', 0.98 * fade * appear), 0, 0);
        drawPath((mobile ? 1 : 1.5), U.rgba('#ffffff', 0.55 * fade), 0, 0);
        // 高频二次电弧，制造“整条锁链在跳动”的感觉。
        ctx.strokeStyle = U.rgba('#b9f4ff', 0.52 * fade);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let k = 0; k < pts.length; k += 1) {
          const px = pts[k].x + Math.sin(time * 46 + k * 2.1 + i) * 3.2;
          const py = pts[k].y + Math.cos(time * 41 + k * 1.7 + i) * 3.2;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // 递归分叉电弧
        const branchAt = (px, py, angle, length, width, alpha, depth) => {
          const ex = px + Math.cos(angle) * length;
          const ey = py + Math.sin(angle) * length;
          const mx = (px + ex) * 0.5 + Math.cos(angle + 1.5) * Math.sin(time * 34 + px) * 8;
          const my = (py + ey) * 0.5 + Math.sin(angle + 1.5) * Math.sin(time * 34 + px) * 8;
          ctx.strokeStyle = U.rgba('#d8ffff', alpha * fade * appear);
          ctx.lineWidth = Math.max(0.7, width);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(mx, my);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          if (depth > 0 && !mobile) {
            branchAt(ex, ey, angle - 0.55, length * 0.52, width * 0.55, alpha * 0.7, depth - 1);
            branchAt(ex, ey, angle + 0.48, length * 0.44, width * 0.5, alpha * 0.64, depth - 1);
          }
        };
        const branchCount = mobile ? 3 : 6;
        for (let s = 0; s < branchCount; s += 1) {
          const u = 0.12 + s * 0.15;
          const side = s % 2 ? 1 : -1;
          branchAt(a.x + dx * u, a.y + dy * u, Math.atan2(dy, dx) + side * (0.65 + s * 0.11),
            (mobile ? 30 : 48) + i * 4 + s * 7, Math.max(1.1, 1.7 + i * 0.1), 0.55, mobile ? 0 : 2);
        }
        // 沿锁链奔涌的电浆球。
        for (let orb = 0; orb < (mobile ? 1 : 2); orb += 1) {
          const u = (time * (0.9 + orb * 0.2) + i * 0.23 + orb * 0.5) % 1;
          const px = a.x + dx * u + nx * Math.sin(u * 26 + time * 30 + i) * jitterAmp * (1 - u) * 0.7;
          const py = a.y + dy * u + ny * Math.sin(u * 26 + time * 30 + i) * jitterAmp * (1 - u) * 0.7;
          const og = ctx.createRadialGradient(px, py, 0, px, py, mobile ? 13 : 18);
          og.addColorStop(0, U.rgba('#ffffff', 0.95 * fade));
          og.addColorStop(0.35, U.rgba(color, 0.55 * fade));
          og.addColorStop(1, U.rgba(color, 0));
          ctx.fillStyle = og;
          ctx.beginPath(); ctx.arc(px, py, mobile ? 13 : 18, 0, U.TAU); ctx.fill();
        }
      }

      // 命中点：白核闪光、双层冲击环、电弧触须、垂直跳电。
      for (let i = 0; i < targets.length; i += 1) {
        const t = targets[i];
        if (!t) continue;
        const hit = (effect.hits && effect.hits.find((h) => h.index === i)) || { x: t.x, y: t.y };
        const pulse = 0.78 + Math.sin(time * 24 + i) * 0.16;
        const radius = (mobile ? 30 : 42) + i * 5;
        const glow = ctx.createRadialGradient(hit.x, hit.y, 0, hit.x, hit.y, radius * 2.3);
        glow.addColorStop(0, U.rgba('#ffffff', 0.9 * fade * pulse));
        glow.addColorStop(0.18, U.rgba(color, 0.55 * fade * pulse));
        glow.addColorStop(1, U.rgba(color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, radius * 2.3, 0, U.TAU);
        ctx.fill();
        ctx.strokeStyle = U.rgba('#ffffff', 0.82 * fade);
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(hit.x, hit.y, radius * (0.9 + effect.age * 4.2), 0, U.TAU); ctx.stroke();
        ctx.strokeStyle = U.rgba(color, 0.62 * fade);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(hit.x, hit.y, radius * (1.35 + effect.age * 5.8), 0, U.TAU); ctx.stroke();
        ctx.strokeStyle = U.rgba('#d9ffff', 0.78 * fade);
        ctx.lineWidth = 1.6;
        for (let e = 0; e < 8; e += 1) {
          const a = e / 8 * U.TAU + time * 1.2 + i;
          const rr = radius * (1.1 + (e % 2) * 0.45);
          ctx.beginPath();
          ctx.moveTo(hit.x + Math.cos(a) * radius * 0.4, hit.y + Math.sin(a) * radius * 0.4);
          ctx.lineTo(hit.x + Math.cos(a) * rr, hit.y + Math.sin(a) * rr);
          ctx.stroke();
        }
        // 向上的跳电与十字电弧，命中感更重。
        ctx.strokeStyle = U.rgba('#ffffff', 0.72 * fade);
        ctx.lineWidth = 1.2;
        for (let z = 0; z < 3; z += 1) {
          const zx = hit.x + Math.sin(time * 18 + i * 3 + z) * (radius * 0.45);
          const top = hit.y - radius * (1.3 + z * 0.5);
          ctx.beginPath();
          ctx.moveTo(zx, hit.y - radius * 0.2);
          ctx.lineTo(zx + Math.sin(time * 28 + z) * 10, (hit.y + top) * 0.5);
          ctx.lineTo(zx + Math.sin(time * 22 + z) * 6, top);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawScales(ctx, effect, time) {
      const fade = Math.max(0, 1 - effect.age / effect.duration);
      const p = effect.owner;
      const t = effect.tier === 'IV' ? 1 : effect.tier === 'III' ? 0.78 : 0.56;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = U.rgba(effect.color, 0.32 * fade);
      ctx.lineWidth = 2 + t;
      for (let i = 0; i < p.nodes.length; i += 4) {
        const n = p.nodes[i];
        ctx.beginPath();
        ctx.arc(n.x, n.y, 7 + t * 4 + Math.sin(time * 12 + i) * 2, 0, U.TAU);
        ctx.stroke();
      }
      if (effect.hits) {
        for (const hit of effect.hits) {
          ctx.strokeStyle = U.rgba('#ffffff', 0.4 + t * 0.3);
          ctx.lineWidth = 1.5 + t;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(hit.x + Math.sin(time * 20) * (8 + t * 10), hit.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawShed(ctx, effect, time) {
      const fade = Math.max(0, 1 - effect.age / effect.duration);
      const t = effect.tier === 'IV' ? 1 : effect.tier === 'III' ? 0.8 : 0.6;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // 紫色瞬移残影带
      if (effect.fromX != null && effect.toX != null) {
        const dx = effect.toX - effect.fromX;
        const dy = effect.toY - effect.fromY;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const grad = ctx.createLinearGradient(effect.fromX, effect.fromY, effect.toX, effect.toY);
        grad.addColorStop(0, U.rgba('#6d2bff', 0));
        grad.addColorStop(0.35, U.rgba('#b57dff', 0.38 * fade));
        grad.addColorStop(0.72, U.rgba('#e4b8ff', 0.5 * fade));
        grad.addColorStop(1, U.rgba('#8a45ff', 0));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 26 + t * 14;
        ctx.beginPath();
        ctx.moveTo(effect.fromX, effect.fromY);
        ctx.quadraticCurveTo((effect.fromX + effect.toX) / 2 + nx * 28, (effect.fromY + effect.toY) / 2 + ny * 28, effect.toX, effect.toY);
        ctx.stroke();
        for (let i = 0; i < 6; i += 1) {
          const u = (i + 0.5) / 6;
          const px = effect.fromX + dx * u + nx * Math.sin(time * 9 + i) * (10 + i * 2);
          const py = effect.fromY + dy * u + ny * Math.sin(time * 9 + i) * (10 + i * 2);
          ctx.fillStyle = U.rgba(i % 2 ? '#f2dcff' : '#b57dff', 0.12 * fade);
          ctx.beginPath();
          ctx.ellipse(px, py, 28 + i * 5, 12 + i * 2, Math.atan2(dy, dx), 0, U.TAU);
          ctx.fill();
        }
      }
      // 旧身残骸
      ctx.strokeStyle = U.rgba(effect.color, 0.42 * fade);
      ctx.lineWidth = 5 + t * 4;
      ctx.beginPath();
      for (let i = 0; i < effect.husk.length; i += 1) {
        const n = effect.husk[i];
        if (i === 0) ctx.moveTo(n.x, n.y); else ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();
      ctx.strokeStyle = U.rgba('#f3e4ff', 0.35 + t * 0.2);
      ctx.lineWidth = 1.5 + t;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * (0.32 + effect.age * 0.25), 0, U.TAU);
      ctx.stroke();
      // 幽灵触须
      for (let i = 0; i < 9; i += 1) {
        const a = i / 9 * U.TAU + time * 0.7;
        const r0 = effect.radius * (0.08 + i * 0.012);
        const r1 = effect.radius * (0.3 + (i % 4) * 0.08);
        ctx.strokeStyle = U.rgba(i % 2 ? '#b57dff' : '#e4b8ff', 0.2 * fade);
        ctx.lineWidth = 1.2 + t;
        ctx.beginPath();
        ctx.moveTo(effect.x + Math.cos(a) * r0, effect.y + Math.sin(a) * r0);
        ctx.bezierCurveTo(
          effect.x + Math.cos(a + 0.5) * r1 * 0.6, effect.y + Math.sin(a + 0.5) * r1 * 0.6,
          effect.x + Math.cos(a - 0.55) * r1 * 0.85, effect.y + Math.sin(a - 0.55) * r1 * 0.85,
          effect.x + Math.cos(a) * r1, effect.y + Math.sin(a) * r1
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  SA.ULTIMATE_CODEX = ULTIMATE_CODEX;
  SA.UltimateSystem = UltimateSystem;
})();
