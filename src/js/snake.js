/*
 * snake.js — 蛇的核心机制：运动、身体节点、成长、增益、额外蛇头与计分。
 * 角色（玩家 / NPC）共用同一套物理和状态，只由控制来源区分。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;
  const SC = CFG.snake;

  let nextSnakeId = 1;

  class Snake {
    constructor(options) {
      const o = options || {};
      this.id = o.id || `snake-${nextSnakeId++}`;
      this.name = o.name || '无名之蛇';
      this.title = o.title || '游猎者';
      this.isPlayer = !!o.isPlayer;
      this.isBot = !!o.isBot;
      this.isClone = !!o.isClone;
      this.cloneOwner = o.cloneOwner || null;
      this.perkClone = !!o.perkClone;
      this.skin = o.skin || null;
      this.juvenilePalette = o.juvenilePalette || o.palette || SA.JUVENILE_PALETTE;
      this.juvenileHeadStyle = o.juvenileHeadStyle || o.headStyle || 'python';
      this.evolutionStage = 0;
      this.trueGod = false;
      this.element = o.element || null;
      this.elementInfo = null;
      this.evolutionProgress = 0;
      this.evolutionPaletteFactor = 0;
      this.peakScore = 0;
      this.mane = false;
      this.scaled = false;
      this.winged = false;
      this.dragonGlow = false;
      this.dragonHorns = false;
      this.dragonCharge = 0;
      this.breathUnlocked = false;
      this.breathLockedOut = false;
      this.breathActive = false;
      this.breathCharging = false;
      this.breathSteamTimer = 0;
      this.breathActiveTime = 0;
      this.ultimateId = (o.skin && o.skin.ultimateId) || null;
      this.ultimateCooldown = 0;
      this.ultimateCooldownTotal = 0;
      this.ultimateWindup = 0;
      this.ultimateCastId = null;
      this.ultimateAuraTimer = 0;
      this.ultimateSlowTimer = 0;
      this.woodSlowTimer = 0;
      this.woodSpeedBoost = 1;
      this.woodSpeedRamp = 0;
      this.killRushTimer = 0;
      this.ultimateTailTimer = 0;
      this.ultimateFormTimer = 0;
      this.ultimateFormStage = 0;
      this.npcUltimateId = null;
      this.npcUltimateCooldown = 0;
      this.npcUltimateWindup = 0;
      this.npcUltimateDecision = 0;
      this.npcUltimateColors = null;
      this.npcUltimateTier = 'I';
      this.npcUltimateTarget = null;
      this.npcUltimateAim = 0;
      this._evolutionVisualKey = '';
      this.alive = true;
      this.age = 0;
      this.score = Math.max(0, o.score || 0);
      this.peakScore = this.score;
      this._lastBodyScore = this.score;
      this.kills = 0;
      this.segments = Math.max(SC.minSegments, o.segments || CFG.player.segments);
      this.bodyBaseSegments = this.segments - this.score * SC.bodySegmentsPerScore;
      this.girth = o.girth || 1;
      this.taper = o.taper == null ? 0.56 : o.taper;
      this.speedScale = o.speedScale || 1;
      this.turnScale = o.turnScale || 1;
      this.palette = o.palette || SA.PLAYER_VISUAL.palette;
      this.headStyle = o.headStyle || 'viper';
      this.pattern = o.pattern || 'bands';
      this.spikes = !!o.spikes;
      this.fins = !!o.fins;
      this.barbels = !!o.barbels;
      this.royal = !!o.royal;
      this.aggression = o.aggression == null ? 0.5 : o.aggression;
      this.eyeGlow = o.eyeGlow || this.palette.eye || '#ffe9a3';
      this.phaseSeed = Math.random() * U.TAU;

      this.x = o.x == null ? CFG.world.width / 2 : o.x;
      this.y = o.y == null ? CFG.world.height / 2 : o.y;
      this.angle = o.angle == null ? -Math.PI / 2 : o.angle;
      this.desiredAngle = this.angle;
      this.speed = 0;
      this.vx = 0;
      this.vy = 0;
      this.boosting = false;
      this.wantBoost = false;
      this.turnRate = 0;
      this.turnAssist = 1;
      this.spawnShield = o.spawnShield == null ? (this.isPlayer ? CFG.player.spawnShield : CFG.npc.spawnShield) : o.spawnShield;
      this.hitFlash = 0;
      this.wallFlash = 0;
      this.boundaryTouching = false;
      this.boundaryFlash = 0;
      this.boostParticleTimer = 0;
      this.boostFoodAccum = 0;
      this.boostFoodTimer = 0;
      this.age = 0;
      this.activeBuffs = Object.create(null);
      this.perks = Object.create(null);
      this.perkIds = [];
      this.perkSeen = Object.create(null);
      this.awakeningClaimed = Object.create(null);
      this.awakeningBranches = Object.create(null);
      this.awakening = 0;
      this.respawnSpeedTimer = 0;
      this.fireBurnTimer = 0;
      this.fireBurnDps = 0;
      this.fireBurnSource = null;
      this.voidDodgeReady = true;
      this.voidDodgeFx = 0;
      this.perkMods = {
        scoreMul: 1, passiveMul: 1, killMul: 1, foodGrowthMul: 1, foodScoreMul: 1,
        speedMul: 1, turnMul: 1, boostSpeedMul: 1, boostCostMul: 1,
        ultimateCooldownMul: 1, ultimateDamageMul: 1, ultimateChargeMul: 1,
        killRush: 0, killRushSpeed: 0,
        shieldMul: 1, hungerMul: 1, graceBonus: 0, magnetRadius: 0, buffDurationMul: 1,
        sharpAdd: 0, lowScoreSpeed: 0, killShield: 0, evolveShield: 0, cloneShield: 0,
        cloneBonus: 0, extraHeads: 0, bodyGirthMul: 1, inheritFull: false,
        respawnShield: 0, respawnSpeedMul: 1, respawnRush: 0,
      };
      this.staminaMax = this.isPlayer ? CFG.player.staminaMax : CFG.npc.staminaMax;
      this.stamina = this.staminaMax;
      this.staminaLocked = false;
      this.satiety = this.isPlayer ? CFG.hunger.start : 0;
      this.satietyMax = CFG.hunger.max;
      this.noFoodTime = 0;
      this.starving = false;
      this.deathAt = 0;
      this.deathCause = null;
      this.lastKiller = null;

      this.nodes = [];
      this._trail = null;
      this.syncNodeCount(true);
      this._initBody();
      this.stats = {
        foodEaten: 0,
        distance: 0,
      };

      if (SA.PlayerSkins) {
        this.evolutionStage = SA.PlayerSkins.getStage(this.peakScore);
        this.evolutionProgress = SA.PlayerSkins.getProgress(this.peakScore);
        this._applyEvolutionVisual(this.evolutionStage, this.evolutionProgress);
      }
      this.awakening = SA.Awakening ? SA.Awakening.levelFor(this.peakScore) : 0;

      this.brain = o.brain || null;
      if (!this.isPlayer && !this.isClone && !this.brain && SA.AIBrain) {
        this.brain = new SA.AIBrain(this, {
          aggression: this.aggression,
          speed: this.speedScale,
          turn: this.turnScale,
        });
      }
    }

    // ---------------------------------------------------------------------
    // 体形 / 节点
    // ---------------------------------------------------------------------
    get radius() {
      const grown = Math.pow(Math.max(0, this.segments - SC.minSegments), SC.radiusGrowthPower);
      const girthMul = this.perkMods ? this.perkMods.bodyGirthMul : 1;
      return Math.min(SC.maxRadius || 32, this.girth * girthMul * (SC.baseRadius + grown * SC.radiusGrowthScale));
    }

    get headRadius() {
      return this.radius * SC.headRadiusScale;
    }

    get spacing() {
      return U.clamp(this.radius * SC.spacingRadiusScale + SC.spacingBase, SC.minSpacing, SC.maxSpacing);
    }

    get displayLength() {
      return Math.max(1, Math.floor(this.segments));
    }

    get targetNodeCount() {
      return U.clamp(
        Math.round(this.segments * SC.nodeCountFactor),
        SC.minNodes,
        SC.maxNodes
      );
    }

    bodyRadiusAt(index) {
      if (!this.nodes.length) return this.radius;
      const t = U.clamp01(index / Math.max(1, this.nodes.length - 1));
      const minFactor = 1 - this.taper;
      const shaped = minFactor + (1 - minFactor) * Math.pow(1 - t, 0.82);
      const neck = 1 + Math.max(0, 0.07 - t) * 1.8;
      return this.radius * shaped * neck;
    }

    syncNodeCount(initial) {
      const target = this.targetNodeCount;
      while (this.nodes.length < target) {
        const last = this.nodes[this.nodes.length - 1];
        const prev = this.nodes[this.nodes.length - 2];
        let x;
        let y;
        if (last && prev) {
          const dx = last.x - prev.x;
          const dy = last.y - prev.y;
          const length = Math.hypot(dx, dy) || 1;
          x = last.x + (dx / length) * this.spacing;
          y = last.y + (dy / length) * this.spacing;
        } else if (last) {
          x = last.x - Math.cos(this.angle) * this.spacing;
          y = last.y - Math.sin(this.angle) * this.spacing;
        } else {
          x = this.x - Math.cos(this.angle) * this.spacing * this.nodes.length;
          y = this.y - Math.sin(this.angle) * this.spacing * this.nodes.length;
        }
        this.nodes.push({ x, y });
      }
      while (this.nodes.length > target) this.nodes.pop();
      if (initial) {
        this.nodes.length = 0;
        for (let i = 0; i < target; i += 1) {
          this.nodes.push({
            x: this.x - Math.cos(this.angle) * this.spacing * i,
            y: this.y - Math.sin(this.angle) * this.spacing * i,
          });
        }
      }
    }

    _initBody() {
      if (!this.nodes.length) this.syncNodeCount(true);
      this.nodes[0].x = this.x;
      this.nodes[0].y = this.y;
      for (let i = 1; i < this.nodes.length; i += 1) {
        const node = this.nodes[i];
        const prev = this.nodes[i - 1];
        node.x = prev.x - Math.cos(this.angle) * this.spacing;
        node.y = prev.y - Math.sin(this.angle) * this.spacing;
      }
      this._resetTrail();
    }

    // ---------------------------------------------------------------------
    // 龙脉进化
    // ---------------------------------------------------------------------
    _applyEvolutionVisual(stage, progress) {
      if (!SA.PlayerSkins) return;
      const st = Math.max(0, Math.min(7, stage | 0));
      const factor = SA.PlayerSkins.stageFactor(st, progress);
      this.evolutionPaletteFactor = factor;
      this.mane = st >= 1;
      this.scaled = st >= 2;
      this.winged = st >= 3;
      this.dragonGlow = st >= 5;
      this.dragonHorns = st >= 4;
      this.saint = st >= 6;
      this.divine = st >= 7;
      this.cyber = st >= 2;
      this.cyberLevel = st;
      this.royal = false;
      if (this.isPlayer && this.skin) {
        this.palette = SA.PlayerSkins.blendPalette(this.juvenilePalette || SA.JUVENILE_PALETTE, this.skin.palette, factor);
        this.eyeGlow = this.palette.eye;
        this.pattern = st >= 2 ? this.skin.pattern : 'scales';
        this.headStyle = st < 4 ? (this.juvenileHeadStyle || 'python') : st === 4 ? 'cyber' : st === 5 ? 'loong' : st === 6 ? 'saint' : 'divine';
        this.fins = false;
        this.spikes = false;
        this.barbels = st >= 1;
        this.title = st >= 5 ? this.skin.dragonName : SA.PlayerSkins.stageName(st);
      } else if (st >= 4) {
        this.headStyle = st >= 7 ? 'divine' : st >= 6 ? 'saint' : st >= 5 ? 'loong' : 'cyber';
      }
      this._evolutionVisualKey = `${st}:${Math.round(progress * 30)}`;
    }

    _updateEvolution(game) {
      if (!SA.PlayerSkins) return;
      this.peakScore = Math.max(this.peakScore, this.score);
      let stage = SA.PlayerSkins.getStage(this.score);
      // 释放终极后的短暂神龙余韵：花费积分可能跌破 40000，但技能释放期间保留神龙形态。
      if (this.isPlayer && (this.ultimateFormTimer || 0) > 0) stage = Math.max(stage, this.ultimateFormStage || 7);
      const previous = this.evolutionStage;
      this.evolutionStage = stage;
      this.trueGod = stage >= (SA.CONFIG.evolution.thresholds.length - 1);
      this.elementInfo = this.element && SA.ELEMENT_MAP ? (SA.ELEMENT_MAP[this.element] || null) : null;
      this.evolutionProgress = SA.PlayerSkins.getProgress(this.score);
      const visualKey = `${stage}:${Math.round(this.evolutionProgress * 30)}`;
      if (visualKey !== this._evolutionVisualKey) {
        this._applyEvolutionVisual(stage, this.evolutionProgress);
      }
      if (stage !== previous && game) {
        if (stage > previous) game.onPlayerEvolution(this, stage, previous);
        else if (this.isPlayer && game.onPlayerDeEvolution) game.onPlayerDeEvolution(this, stage, previous);
      }

      // 觉醒按历史最高分结算：到过节点就永久保留，不会因为花积分掉回未觉醒。
      const previousAwakening = this.awakening || 0;
      const nextAwakening = SA.Awakening ? SA.Awakening.levelFor(this.peakScore) : 0;
      this.awakening = nextAwakening;
      if (nextAwakening !== previousAwakening && game && game.onPlayerAwakening) {
        game.onPlayerAwakening(this, nextAwakening, previousAwakening);
      }
    }

    get isDragon() {
      return this.evolutionStage >= 5;
    }

    getEvolutionInfo() {
      if (!SA.PlayerSkins) return null;
      const thresholds = CFG.evolution.thresholds;
      const stage = this.evolutionStage;
      const next = stage >= thresholds.length - 1 ? null : thresholds[stage + 1];
      const awakening = this.awakening || 0;
      return {
        stage,
        trueGod: !!this.trueGod,
        element: this.element || null,
        progress: this.evolutionProgress,
        stageName: SA.PlayerSkins.stageName(stage),
        stageTitle: SA.PlayerSkins.stageTitle(stage),
        next,
        awakening,
        awakeningLabel: SA.Awakening ? SA.Awakening.labelFor(awakening) : 'I',
        awakeningName: SA.Awakening ? SA.Awakening.nameFor(awakening) : '初醒',
        awakeningNext: SA.Awakening ? SA.Awakening.nextFor(awakening) : null,
        skin: this.skin,
        factor: this.evolutionPaletteFactor,
        dragonCharge: this.dragonCharge,
        breathActive: this.breathActive,
        breathUnlocked: this.breathUnlocked,
        peakScore: this.peakScore,
      };
    }

    // ---------------------------------------------------------------------
    // 增益
    // ---------------------------------------------------------------------
    hasBuff(id) {
      return (this.activeBuffs[id] || 0) > 0;
    }

    buffTime(id) {
      return this.activeBuffs[id] || 0;
    }

    get scoreMultiplier() {
      const frenzy = this.hasBuff('frenzy') ? SA.BUFF_TUNING.frenzy.score : 1;
      return frenzy * (this.perkMods ? this.perkMods.scoreMul : 1);
    }

    get extraHeadCount() {
      let count = 0;
      if (this.hasBuff('triple')) count = 2;
      else if (this.hasBuff('twin')) count = 1;
      if (this.perkMods) count += Math.min(2, this.perkMods.extraHeads || 0);
      return Math.min(4, count);
    }

    get hasTailHead() {
      return this.hasBuff('tailhead');
    }

    get isPhased() {
      return this.hasBuff('phase');
    }

    get isIronHead() {
      return this.hasBuff('ironhead');
    }

    get isShielded() {
      return this.spawnShield > 0;
    }

    applyPerk(id, game) {
      const def = SA.getPerk ? SA.getPerk(id) : null;
      if (!def || this.perks[id]) return null;
      this.perks[id] = true;
      this.perkIds.push(id);
      const mods = def.mods || {};
      for (const key of Object.keys(mods)) {
        if (key === 'extraHeads') {
          this.perkMods.extraHeads = Math.min(2, (this.perkMods.extraHeads || 0) + mods[key]);
        } else if (key.endsWith('Mul')) {
          this.perkMods[key] = (this.perkMods[key] || 1) * mods[key];
        } else {
          this.perkMods[key] = (this.perkMods[key] || 0) + mods[key];
        }
      }
      if (def.id === 'evolveShield') {
        this.spawnShield = Math.max(this.spawnShield, this.perkMods.evolveShield * (this.perkMods.shieldMul || 1));
      }
      if (def.special === 'inheritFull') this.perkMods.inheritFull = true;
      if (def.special === 'threeClones' && game && game.spawnPerkClones) {
        game.spawnPerkClones(this, 3);
      }
      return def;
    }

    addBuff(id, game, options) {
      const def = SA.getBuff(id);
      if (!def) return false;
      const o = options || {};
      const previous = this.activeBuffs[id] || 0;
      const baseDuration = o.duration != null ? Math.max(0.2, o.duration) : def.duration;
      const duration = baseDuration * (this.perkMods ? this.perkMods.buffDurationMul : 1);
      this.activeBuffs[id] = Math.max(previous, duration);

      if (id === 'shrink') {
        this._applyShrink(game);
      }

      if (!o.silent) {
        if (game) game.onBuffApplied(this, def, previous > 0);
      }
      return true;
    }

    _applyShrink(game) {
      const loss = Math.max(2, Math.round(this.segments * SA.BUFF_TUNING.shrink.segmentLoss));
      const beforeNodes = this.nodes.slice(Math.max(1, this.nodes.length - 12));
      const scoreLoss = loss / Math.max(0.0001, SC.bodySegmentsPerScore);
      this.score = Math.max(0, this.score - scoreLoss);
      if (game && game.world) {
        const colors = [this.palette.dark, this.palette.base, this.palette.light];
        game.world.dropLoot(beforeNodes, colors, Math.max(4, Math.round(loss * 0.7)), 0.55);
      }
      this.hitFlash = 0.4;
    }

    updateBuffTimers(dt) {
      const buffs = this.activeBuffs;
      Object.keys(buffs).forEach((id) => {
        buffs[id] -= dt;
        if (buffs[id] <= 0) delete buffs[id];
      });
    }

    // ---------------------------------------------------------------------
    // 速度与移动
    // ---------------------------------------------------------------------
    getSizeSpeedPenalty() {
      return 1 - SC.speedSizePenalty * U.clamp01((this.segments - 26) / 140);
    }

    getBuffStats() {
      let speed = 1;
      let turn = 1;
      if (this.hasBuff('haste')) {
        speed *= SA.BUFF_TUNING.haste.speed;
        turn *= SA.BUFF_TUNING.haste.turn;
      }
      if (this.hasBuff('frenzy')) speed *= SA.BUFF_TUNING.frenzy.speed;
      if (this.hasBuff('slow')) {
        speed *= SA.BUFF_TUNING.slow.speed;
        turn *= SA.BUFF_TUNING.slow.turn;
      }
      if (this.hasBuff('shrink')) speed *= SA.BUFF_TUNING.shrink.speed;
      return { speed, turn };
    }

    setDesiredAngle(angle) {
      if (angle == null || !Number.isFinite(angle)) return;
      if (this.hasBuff('reverse')) {
        const delta = U.angleDelta(this.angle, angle);
        angle = U.normalizeAngle(this.angle - delta);
      }
      this.desiredAngle = angle;
    }

    _updateStamina(dt, wantedBoost, game) {
      const previousBoosting = this.boosting;
      const staminaMul = this.element === 'storm' ? 0.82 : 1;
      if (this.isPlayer) {
        // 玩家体力：满体力最多连续冲刺10秒；体力耗尽后需回充到门槛。
        if (this.stamina <= 0.5) this.staminaLocked = true;
        if (this.stamina >= CFG.player.boostMinGate + 12) this.staminaLocked = false;
        const boostCost = this.getBoostScoreCost();
        const canAfford = this.score >= boostCost * 0.25;
        const canBoost = !!wantedBoost && !this.staminaLocked && this.stamina > 0.5 && canAfford;
        this.boosting = !!canBoost;
        if (this.boosting) {
          this.stamina = Math.max(0, this.stamina - CFG.player.staminaDrain * staminaMul * dt);
          if (this.stamina <= 0.5) {
            this.boosting = false;
            this.staminaLocked = true;
          }
        } else {
          this.stamina = Math.min(this.staminaMax, this.stamina + CFG.player.staminaRegen * dt);
        }
        if (!previousBoosting && this.boosting) {
          SA.Sound.play('boost');
          if (game && game.input) game.input.rumble(0.34, 0.14, 70);
        }
        return this.boosting;
      }
      if (this.stamina <= 0.5) this.staminaLocked = true;
      if (this.stamina >= CFG.player.boostMinGate + 12) this.staminaLocked = false;
      const boostCost = this.getBoostScoreCost();
      const canAfford = this.score >= boostCost * 0.25;
      const canBoost = wantedBoost && !this.staminaLocked && this.stamina > 0.5 && canAfford;
      this.boosting = !!canBoost;
      if (this.boosting) {
        const drain = (this.isPlayer ? CFG.player.staminaDrain : CFG.npc.staminaDrain) * staminaMul;
        this.stamina = Math.max(0, this.stamina - drain * dt);
        if (this.stamina <= 0.5) {
          this.boosting = false;
          this.staminaLocked = true;
        }
      } else {
        const regen = this.isPlayer ? CFG.player.staminaRegen : CFG.npc.staminaRegen;
        this.stamina = Math.min(this.staminaMax, this.stamina + regen * dt);
      }
      if (!previousBoosting && this.boosting && this.isPlayer) SA.Sound.play('boost');
      return this.boosting;
    }

    update(dt, game) {
      if (!this.alive) return;
      this.peakScore = Math.max(this.peakScore || 0, this.score);
      this.age += dt;
      this.spawnShield = Math.max(0, this.spawnShield - dt);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
      this.chainShock = Math.max(0, (this.chainShock || 0) - dt * 2.4);
      this.wallFlash = Math.max(0, this.wallFlash - dt * 2.2);
      this.boundaryFlash = Math.max(0, this.boundaryFlash - dt * 2.4);
      this.breathSteamTimer = Math.max(0, this.breathSteamTimer - dt);
      this.ultimateSlowTimer = Math.max(0, (this.ultimateSlowTimer || 0) - dt);
      this.woodSlowTimer = Math.max(0, (this.woodSlowTimer || 0) - dt);
      this.respawnSpeedTimer = Math.max(0, (this.respawnSpeedTimer || 0) - dt);
      this.killRushTimer = Math.max(0, (this.killRushTimer || 0) - dt);
      this.updateBuffTimers(dt);
      this.voidDodgeFx = Math.max(0, (this.voidDodgeFx || 0) - dt * 2.1);

      const buff = this.getBuffStats();
      const chronoFactor = game && game.getChronoMultiplier ? game.getChronoMultiplier(this) : 1;
      const baseSpeed = this.isPlayer ? CFG.player.baseSpeed : CFG.npc.baseSpeed;
      let speed =
        baseSpeed *
        this.speedScale *
        this.getSizeSpeedPenalty() *
        buff.speed *
        chronoFactor *
        (this.perkMods ? this.perkMods.speedMul : 1);
      if (this.isPlayer && this.perkMods && this.score < 8000) {
        speed *= 1 + this.perkMods.lowScoreSpeed;
      }
      const boosting = this._updateStamina(dt, this.wantBoost, game);
      const evo = this.evolutionStage || 0;
      const evoT = Math.min(1, evo / 7);
      const largeT = U.clamp01((this.segments - SC.largeBodyStart) / Math.max(1, SC.largeBodyFull - SC.largeBodyStart));
      // 大体型蛇随进化获得更高的机动性，弥补体长带来的转向与移速惩罚。
      const largeEvoSpeed = (this.isPlayer ? CFG.player.largeBodyEvoSpeedBonus : CFG.npc.largeBodyEvoSpeedBonus) || 0;
      const largeEvoTurn = (this.isPlayer ? CFG.player.largeBodyEvoTurnBonus : CFG.npc.largeBodyEvoTurnBonus) || 0;
      const largeEvoFlatTurn = (this.isPlayer ? CFG.player.largeBodyEvoFlatTurnBonus : CFG.npc.largeBodyEvoFlatTurnBonus) || 0;
      const largeEvoBoostSpeed = (this.isPlayer ? CFG.player.largeBoostEvoSpeedBonus : CFG.npc.largeBoostEvoSpeedBonus) || 0;
      const largeEvoBoostTurn = (this.isPlayer ? CFG.player.largeBoostEvoTurnBonus : CFG.npc.largeBoostEvoTurnBonus) || 0;
      speed *= 1 + largeEvoSpeed * largeT * (0.35 + evoT * 0.65);
      if (boosting) {
        const baseBoost = this.isPlayer ? CFG.player.boostMultiplier : CFG.npc.boostMultiplier;
        const largeBonus = (this.isPlayer ? CFG.player.largeBoostSpeedBonus : CFG.npc.largeBoostSpeedBonus) * largeT
          + largeEvoBoostSpeed * largeT * evoT;
        const perkBoost = this.perkMods ? this.perkMods.boostSpeedMul : 1;
        speed *= (baseBoost + largeBonus) * perkBoost;
        if (this.element === 'storm') speed *= 1.1;
      }
      if (this.ultimateSlowTimer > 0) speed *= 0.65;
      if (this.woodSlowTimer > 0) {
        const slowResist = this.element === 'wood' ? 0.35 : 0;
        speed *= 1 - (1 - 0.52) * (1 - slowResist);
      }
      if (this.woodSpeedBoost && this.woodSpeedBoost > 1) speed *= this.woodSpeedBoost;
      if (this.respawnSpeedTimer > 0) speed *= (this.perkMods ? this.perkMods.respawnSpeedMul || 1 : 1);
      if (this.killRushTimer > 0) speed *= 1 + (this.perkMods ? this.perkMods.killRushSpeed || 0.12 : 0.12);
      if (!Number.isFinite(speed)) speed = baseSpeed;
      this.speed = U.clamp(speed, 20, 1800);

      let turnBoost = boosting ? SC.turnBoostPenalty : 1;
      if (boosting) {
        const largeTurn = this.isPlayer ? CFG.player.largeBoostTurnBonus : CFG.npc.largeBoostTurnBonus;
        turnBoost = (this.isPlayer ? 1 : SC.turnBoostPenalty) + largeTurn * largeT
          + largeEvoBoostTurn * largeT * evoT;
      }
      this.turnRate =
        SC.turnBase *
        Math.pow(14 / Math.max(14, this.radius), SC.turnSizePower) *
        this.turnScale *
        buff.turn *
        turnBoost *
        (this.perkMods ? this.perkMods.turnMul : 1);
      this.turnRate *= 1 + largeEvoTurn * largeT + largeEvoFlatTurn * largeT * evoT;
      if (this.isPlayer && Number.isFinite(this.desiredAngle)) {
        const sharp = Math.abs(U.angleDelta(this.angle, this.desiredAngle));
        this.turnRate *= 1 + (CFG.player.sharpTurnBonus + (this.perkMods ? this.perkMods.sharpAdd : 0)) * U.clamp01(sharp / 1.6);
      }
      if (this.ultimateSlowTimer > 0) this.turnRate *= 0.8;
      if (this.element === 'atomic') this.turnRate *= 0.92;
      if (!Number.isFinite(this.turnRate)) this.turnRate = SC.turnBase;
      this.turnRate = U.clamp(this.turnRate * (this.turnAssist || 1), 0.5, 18);

      if (Number.isFinite(this.desiredAngle)) {
        this.angle = U.turnToward(this.angle, this.desiredAngle, this.turnRate * dt);
      }

      const move = this.speed * dt;
      this.vx = Math.cos(this.angle) * this.speed;
      this.vy = Math.sin(this.angle) * this.speed;
      if (!Number.isFinite(this.angle)) this.angle = 0;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (!Number.isFinite(this.x) || !Number.isFinite(this.y)) {
        this.x = CFG.world.width / 2;
        this.y = CFG.world.height / 2;
      }
      this.stats.distance += move;

      this._resolveWalls(game);
      if (this.boundaryTouching) {
        const boundaryLoss = (CFG.world.boundaryDps || 400) * dt;
        this.score = Math.max(0, this.score - boundaryLoss);
        this.boundaryFlash = 1;
        if (this.isPlayer && game && game.ui && game.ui.onBoundaryDamage) game.ui.onBoundaryDamage(this, boundaryLoss);
      }
      this._followBody(dt);

      // 被动得分由体型决定；玩家还需要维持饱食度，否则积分与身体会萎缩。
      let passive =
        (SC.passiveScoreBase + this.segments * SC.passiveScoreSegment + this.radius * SC.passiveScoreRadius) *
        this.scoreMultiplier *
        (this.perkMods ? this.perkMods.passiveMul : 1);
      if (this.isPlayer) passive *= CFG.player.passiveScoreGainMul || 1;
      if (this.isClone) {
        // 分身不参与积分、饥饿与进化，只负责跟随与诱敌。
      } else if (this.isPlayer) {
        this._updateHunger(dt, game, passive);
        if (boosting) {
          const boostCost = this.perkMods ? this.perkMods.boostCostMul : 1;
          const spend = Math.min(this.score, this.getBoostScoreCost() * boostCost * dt);
          this.score = Math.max(0, this.score - spend);
          this._spawnBoostFood(spend, game, dt);
        }
      } else {
        let npcPassive = passive;
        if (game && game.leaderSnake && game.leaderSnake !== this && game.leaderScore > 0 && this.score >= game.leaderScore * 0.9) {
          npcPassive *= 0.62;
        }
        this.score += npcPassive * dt;
        if (boosting) {
          const spend = Math.min(this.score, this.getBoostScoreCost() * (this.perkMods ? this.perkMods.boostCostMul : 1) * dt);
          this.score = Math.max(0, this.score - spend);
          this._spawnBoostFood(spend, game, dt);
        }
      }

      // 身体长度严格由积分线性决定：分数上升变长，分数下降变短。
      if (!this.isClone && !this.isMini) {
        const targetSegments = U.clamp(this.bodyBaseSegments + this.score * SC.bodySegmentsPerScore, SC.minSegments, SC.maxSegments);
        if (Math.abs(targetSegments - this.segments) > 0.001) {
          this.segments = targetSegments;
          if (this.targetNodeCount !== this.nodes.length) this.syncNodeCount();
        }
        this._lastBodyScore = this.score;
      }

      if (boosting && game && game.particles) {
        this.boostParticleTimer -= dt;
        if (this.boostParticleTimer <= 0) {
          this.boostParticleTimer = this.isPlayer ? 0.035 : 0.07;
          const tail = this.nodes[this.nodes.length - 1];
          const tailPrev = this.nodes[Math.max(0, this.nodes.length - 2)];
          const dir = Math.atan2(tail.y - tailPrev.y, tail.x - tailPrev.x);
          game.particles.spawn(tail.x + U.randomRange(-4, 4), tail.y + U.randomRange(-4, 4), {
            vx: Math.cos(dir) * U.randomRange(20, 70) + U.randomRange(-18, 18),
            vy: Math.sin(dir) * U.randomRange(20, 70) + U.randomRange(-18, 18),
            life: U.randomRange(0.2, 0.48),
            size: U.randomRange(1.2, 3.2),
            color: this.palette.accent,
            type: 'spark',
            drag: 2.5,
          });
        }
      }

      if (!this.isClone) this._updateEvolution(game);
    }

    feed(food) {
      if (!this.isPlayer || !food) return;
      const feedMul = this.perkMods ? this.perkMods.foodGrowthMul || 1 : 1;
      const gain = (food.growth * CFG.hunger.growthFeed + food.value * CFG.hunger.valueFeed) * feedMul;
      this.satiety = Math.min(this.satietyMax, this.satiety + gain);
      this.noFoodTime = 0;
      this.starving = false;
    }

    _updateHunger(dt, game, passive) {
      const H = CFG.hunger;
      const pm = this.perkMods || {};
      const hungerMul = pm.hungerMul || 1;
      const grace = H.graceTime + (pm.graceBonus || 0);
      this.satiety = Math.max(0, this.satiety - H.drain * hungerMul * dt);
      this.noFoodTime += dt;
      const ratio = this.satiety / H.max;
      const wasStarving = this.starving;
      this.starving = this.noFoodTime >= grace;
      if (!this.starving) {
        // 饱食状态自然增长明显减缓；越接近饿透，被动回复才略微提高。
        let passiveFactor = 0.14 + (1 - ratio) * 0.16;
        const top = Math.max(0, Number(game && game.leaderScore) || this.score);
        const tempo = 1 + Math.min(1.15, Math.log10(1 + top / 5000) * 0.38);
        const leadRatio = top > 0 ? Math.min(1, this.score / top) : 1;
        const leaderMul = this.score >= top * 0.995 ? 1.28 : 0.78 + 0.42 * leadRatio;
        passiveFactor *= tempo * leaderMul;
        this.score += passive * dt * passiveFactor;
      } else {
        // 0.34：连续 8 秒未进食后按当前积分比例流失，并用上限兜底；大小蛇的体感一致。
        const hungerPct = H.scoreDrainPct || 0;
        const drainAmount = hungerPct > 0
          ? Math.min(H.scoreDrainMax || Infinity, this.score * hungerPct)
          : H.scoreDrain;
        this.score = Math.max(0, this.score - drainAmount * hungerMul * dt);
      }
      if (this.starving && !wasStarving && game && game.onPlayerStarving) {
        game.onPlayerStarving(this);
      }
    }

    getBoostScoreCost() {
      const costs = CFG.player.boostScoreByStage || [CFG.player.boostScoreDrain || 125];
      const stage = U.clamp(Math.round(this.evolutionStage || 0), 0, costs.length - 1);
      const ratio = U.clamp01((this.stamina || 0) / Math.max(1, this.staminaMax || 1));
      const lowMul = 1 + (1 - ratio) * (CFG.player.boostLowStaminaCostMul || 0.9);
      return costs[stage] * lowMul;
    }

    _spawnBoostFood(amount, game, dt) {
      if (!(amount > 0) || !game || !game.world || !game.world.spawnBoostRemains) return;
      this.boostFoodAccum += amount;
      this.boostFoodTimer += dt;
      if (this.boostFoodTimer < 0.18) return;
      const nodes = this.nodes;
      let x = this.x;
      let y = this.y;
      let dx = -Math.cos(this.angle);
      let dy = -Math.sin(this.angle);
      if (nodes.length > 1) {
        const last = nodes[nodes.length - 1];
        const prev = nodes[nodes.length - 2];
        dx = last.x - prev.x;
        dy = last.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        x = last.x + dx * this.spacing * 1.35;
        y = last.y + dy * this.spacing * 1.35;
      } else {
        x -= Math.cos(this.angle) * this.spacing;
        y -= Math.sin(this.angle) * this.spacing;
      }
      const value = this.boostFoodAccum;
      this.boostFoodAccum = 0;
      this.boostFoodTimer = 0;
      game.world.spawnBoostRemains(x, y, value);
    }

    _shrinkFromHunger(amount) {
      if (amount <= 0 || this.segments <= SC.minSegments) return;
      this.segments = Math.max(SC.minSegments, this.segments - amount);
      if (this.targetNodeCount !== this.nodes.length) this.syncNodeCount();
    }

    _resolveWalls(game) {
      const margin = CFG.world.margin + this.headRadius * 0.5;
      let bounced = false;
      // 玩家撞墙不再自动反弹：可以自己把蛇头压回场内，否则会持续受到边界侵蚀。
      // NPC 仍自动向内反弹，避免 AI 被边界卡死。
      const playerWall = !!this.isPlayer;
      if (this.x < margin) {
        this.x = margin;
        if (!playerWall && Math.cos(this.angle) < 0) {
          this.angle = U.normalizeAngle(Math.PI - this.angle);
        }
        bounced = true;
      } else if (this.x > CFG.world.width - margin) {
        this.x = CFG.world.width - margin;
        if (!playerWall && Math.cos(this.angle) > 0) {
          this.angle = U.normalizeAngle(Math.PI - this.angle);
        }
        bounced = true;
      }
      if (this.y < margin) {
        this.y = margin;
        if (!playerWall && Math.sin(this.angle) < 0) {
          this.angle = -this.angle;
        }
        bounced = true;
      } else if (this.y > CFG.world.height - margin) {
        this.y = CFG.world.height - margin;
        if (!playerWall && Math.sin(this.angle) > 0) {
          this.angle = -this.angle;
        }
        bounced = true;
      }
      const edgeBand = this.headRadius * 0.55 + 10;
      this.boundaryTouching = Math.min(
        this.x - margin,
        this.y - margin,
        CFG.world.width - margin - this.x,
        CFG.world.height - margin - this.y
      ) <= edgeBand;
      if (bounced) {
        if (!playerWall) this.desiredAngle = this.angle;
        this.wallFlash = 1;
        if (this.isPlayer && this.boundaryFlash < 0.35) {
          if (game && game.camera) game.camera.addShake(2.4);
          if (game && game.particles) {
            game.particles.ring(this.x, this.y, this.palette.accent, this.headRadius, {
              life: 0.45,
              endSize: this.headRadius * 2.4,
              alpha: 0.45,
            });
          }
        }
      }
    }

    _resetTrail() {
      const spacing = this.spacing || 8;
      const trail = [{ x: this.x, y: this.y }];
      const count = Math.max((this.nodes ? this.nodes.length : 0) + 8, 16);
      for (let i = 1; i < count; i += 1) {
        trail.push({
          x: this.x - Math.cos(this.angle) * spacing * i,
          y: this.y - Math.sin(this.angle) * spacing * i,
        });
      }
      this._trail = trail;
    }

    _followBody(dt) {
      const nodes = this.nodes;
      if (!nodes.length) return;
      const spacing = this.spacing;
      const head = nodes[0];
      head.x = this.x;
      head.y = this.y;

      let trail = this._trail;
      if (!trail || trail.length < 2) {
        this._resetTrail();
        trail = this._trail;
      }
      const hx = trail[0].x;
      const hy = trail[0].y;
      const jump = Math.hypot(head.x - hx, head.y - hy);
      // 瞬移/冲刺造成的巨大跳变直接重置路径，普通高速移动不会触发。
      if (jump > Math.max(80, spacing * 8)) {
        this._resetTrail();
        trail = this._trail;
      } else if (jump > 0.01) {
        trail.unshift({ x: head.x, y: head.y });
      } else {
        trail[0].x = head.x;
        trail[0].y = head.y;
      }
      trail[0].x = head.x;
      trail[0].y = head.y;

      // 只保留足够覆盖整条蛇的路径长度，避免无限增长。
      const maxLength = (nodes.length + 6) * spacing;
      let keep = trail.length;
      let length = 0;
      for (let i = 1; i < trail.length; i += 1) {
        length += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
        if (length > maxLength) { keep = i + 1; break; }
      }
      if (keep < trail.length) trail.length = keep;

      // 一次性沿蛇头走过的路径等距取点，所有体节同帧更新；
      // 不再用“上一节向下一节追赶”的链式修正，因此不会出现某段断开或滞后。
      let segIndex = 1;
      let segStart = 0;
      let segLen = trail.length > 1
        ? Math.hypot(trail[1].x - trail[0].x, trail[1].y - trail[0].y)
        : 0;
      let walked = 0;
      for (let i = 1; i < nodes.length; i += 1) {
        const target = i * spacing;
        while (segIndex < trail.length && walked + segLen < target) {
          walked += segLen;
          segIndex += 1;
          if (segIndex < trail.length) {
            segLen = Math.hypot(trail[segIndex].x - trail[segIndex - 1].x, trail[segIndex].y - trail[segIndex - 1].y);
          }
        }
        if (segIndex >= trail.length || segLen <= 0.0001) {
          const last = trail[trail.length - 1];
          const prev = trail[Math.max(0, trail.length - 2)];
          const dx = last.x - prev.x;
          const dy = last.y - prev.y;
          const d = Math.hypot(dx, dy) || 1;
          const remaining = target - walked;
          nodes[i].x = last.x + (dx / d) * remaining;
          nodes[i].y = last.y + (dy / d) * remaining;
          continue;
        }
        const t = U.clamp01((target - walked) / segLen);
        const a = trail[segIndex - 1];
        const b = trail[segIndex];
        nodes[i].x = a.x + (b.x - a.x) * t;
        nodes[i].y = a.y + (b.y - a.y) * t;
      }
      const tail = nodes[nodes.length - 1];
      const beforeTail = nodes[Math.max(0, nodes.length - 2)];
      this.tailAngle = Math.atan2(tail.y - beforeTail.y, tail.x - beforeTail.x);
    }

    // ---------------------------------------------------------------------
    // 成长 / 受伤 / 计分
    // ---------------------------------------------------------------------
    applyGrowth(amount) {
      // 体长不再由食物成长值单独增加，严格由积分增长推算。
      if (amount <= 0) return;
    }

    addScore(amount, game, showText) {
      const gained = amount * this.scoreMultiplier;
      this.score += gained;
      if (showText && game && game.particles) {
        game.particles.floater(this.x, this.y - this.headRadius * 1.4, `+${Math.round(gained)}`, this.palette.accent, {
          size: 14,
          vy: -42,
          life: 0.9,
        });
      }
      return gained;
    }

    addKill(victim, game) {
      this.kills += 1;
      const killMul = this.perkMods ? this.perkMods.killMul : 1;
      const bonus =
        (SC.killScoreBase +
          Math.min(1800, victim.score * SC.killScoreVictimPercent) +
          victim.segments * SC.killScoreVictimSegment) * killMul;
      this.addScore(bonus, game, false);
      this.hitFlash = 0.5;
      return bonus;
    }

    // ---------------------------------------------------------------------
    // 攻击蛇头 / 特殊状态
    // ---------------------------------------------------------------------
    get mainHeadHit() {
      return {
        x: this.nodes[0].x,
        y: this.nodes[0].y,
        r: this.headRadius * 0.95,
      };
    }

    // 整个主体头部都参与碰撞；只覆盖头中心和前吻，不包含毛发/胡须/背后特效。
    getHeadColliders() {
      const head = this.nodes[0];
      if (!head) return [];
      const fx = Math.cos(this.angle);
      const fy = Math.sin(this.angle);
      const r = this.headRadius;
      return [
        { x: head.x, y: head.y, r: r * 0.95 },
        { x: head.x + fx * r * 0.58, y: head.y + fy * r * 0.58, r: r * 0.62 },
      ];
    }

    getExtraHeads() {
      const count = this.extraHeadCount;
      if (!count || !this.nodes.length) return [];
      const heads = [];
      const r = this.headRadius;
      const sway = Math.sin(this.age * 2.1 + this.phaseSeed) * r * 0.08;
      const slots = count === 1 ? [1] : count === 2 ? [-1, 1] : count === 3 ? [-1.7, 0, 1.7] : [-2.1, -0.75, 0.75, 2.1];
      for (let i = 0; i < count; i += 1) {
        const slot = slots[i] || 0;
        const side = slot === 0 ? (i === 0 ? -1 : 1) : Math.sign(slot);
        const angle = this.angle + slot * 0.16;
        const back = r * 0.72;
        const lateral = r * 1.85 * slot + sway * side;
        const x =
          this.x -
          Math.cos(this.angle) * back +
          Math.cos(this.angle + Math.PI / 2) * lateral;
        const y =
          this.y -
          Math.sin(this.angle) * back +
          Math.sin(this.angle + Math.PI / 2) * lateral;
        heads.push({
          x,
          y,
          angle,
          r: this.headRadius * 0.72,
          side,
          index: i,
        });
      }
      return heads;
    }

    getTailHead() {
      if (!this.hasTailHead || this.nodes.length < 3) return null;
      const tail = this.nodes[this.nodes.length - 1];
      const prev = this.nodes[this.nodes.length - 2];
      const angle = Math.atan2(tail.y - prev.y, tail.x - prev.x);
      return {
        x: tail.x + Math.cos(angle) * this.radius * 0.32,
        y: tail.y + Math.sin(angle) * this.radius * 0.32,
        angle,
        r: this.headRadius * 0.56,
      };
    }

    getActiveBuffEntries() {
      return Object.keys(this.activeBuffs)
        .map((id) => ({ def: SA.getBuff(id), remaining: this.activeBuffs[id] }))
        .filter((entry) => entry.def)
        .sort((a, b) => b.remaining - a.remaining);
    }

    // ---------------------------------------------------------------------
    // 便捷查询
    // ---------------------------------------------------------------------
    get headScreenData() {
      return this.nodes.length ? this.nodes[0] : { x: this.x, y: this.y };
    }

    distanceToHead(x, y) {
      return U.dist(this.x, this.y, x, y);
    }

    isDangerous() {
      return this.alive && this.score > 0;
    }

    killInfo() {
      return {
        x: this.nodes[0] ? this.nodes[0].x : this.x,
        y: this.nodes[0] ? this.nodes[0].y : this.y,
        radius: this.radius,
        palette: this.palette,
      };
    }

    static resetIds() {
      nextSnakeId = 1;
    }
  }

  SA.Snake = Snake;
})();
