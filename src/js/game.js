/*
 * game.js — 世界编排、碰撞判定、计分、重生、状态机与主循环。
 * 这里是玩法逻辑的入口；视觉渲染在 renderer.js，界面在 ui.js。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;
  const FIXED_STEP = 1 / 60;
  const CAUSE_LABELS = {
    body: '身体绞杀',
    hydra: '副首撕咬',
    tail: '尾首回斩',
    iron: '铁颚冲撞',
    dragon: '哥斯拉吐息',
    breath: '龙息焚尽',
    ultimate: '龙脉终极',
    atomic: '原子吐息',
  };

  class BodyHash {
    constructor(cellSize) {
      this.cellSize = cellSize || 150;
      this.cells = new Map();
      this.entries = [];
    }

    clear() {
      this.cells.clear();
      this.entries.length = 0;
    }

    _key(cx, cy) {
      return `${cx},${cy}`;
    }

    build(snakes) {
      this.clear();
      const size = this.cellSize;
      for (let s = 0; s < snakes.length; s += 1) {
        const snake = snakes[s];
        if (!snake.alive) continue;
        const nodes = snake.nodes;
        for (let i = 1; i < nodes.length; i += 1) {
          const node = nodes[i];
          const radius = snake.bodyRadiusAt(i) * CFG.snake.collisionForgiveness;
          const entry = { snake, node, index: i, radius };
          this.entries.push(entry);
          const cx = Math.floor(node.x / size);
          const cy = Math.floor(node.y / size);
          const key = this._key(cx, cy);
          let bucket = this.cells.get(key);
          if (!bucket) {
            bucket = [];
            this.cells.set(key, bucket);
          }
          bucket.push(entry);
        }
      }
    }

    forEachNearby(x, y, radius, callback) {
      const size = this.cellSize;
      const minX = Math.floor((x - radius) / size);
      const maxX = Math.floor((x + radius) / size);
      const minY = Math.floor((y - radius) / size);
      const maxY = Math.floor((y + radius) / size);
      for (let cx = minX; cx <= maxX; cx += 1) {
        for (let cy = minY; cy <= maxY; cy += 1) {
          const bucket = this.cells.get(this._key(cx, cy));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i += 1) {
            callback(bucket[i]);
          }
        }
      }
    }
  }

  class Game {
    constructor(canvas, minimap, input) {
      this.canvas = canvas;
      this.minimap = minimap;
      this.input = input;
      this.ui = null;
      this.state = 'boot';
      this.world = new SA.World();
      this.particles = new SA.ParticleSystem(SA.IS_MOBILE ? Math.min(420, CFG.particles.max) : CFG.particles.max);
      this.camera = new SA.Camera();
      this.renderer = new SA.Renderer(canvas, minimap, this.camera, this);
      this.ultimates = SA.UltimateSystem ? new SA.UltimateSystem(this) : null;
      this.bodyHash = new BodyHash(155);
      this.snakes = [];
      this.clones = [];
      this.player = null;
      this.projectiles = [];
      this.respawnQueue = [];
      this.accumulator = 0;
      this.lastFrame = 0;
      this.fps = 60;
      this._fpsFrames = 0;
      this._fpsAccum = 0;
      this.adaptiveScale = 1;
      this._lowFpsTime = 0;
      this._highFpsTime = 0;
      this.targetFps = 60;
      this.performanceMode = false;
      this._nextRenderAt = 0;
      this.simplifiedUi = false;
      this.elapsed = 0;
      this.runElapsed = 0;
      this.dyingTimer = 0;
      this.flashAlpha = 0;
      this.flashColor = '#ff5f66';
      this.hitStop = 0;
      this.playerHitFx = null;
      this.chainSurge = null;
      this.effectsMode = 'full';
      this.worldEvents = [];
      this.snakeKing = null;
      this.foodTide = null;
      this._kingTimer = 0;
      this._tideTimer = 0;
      this._npcCastCooldown = 0;
      this._npcWarningCooldown = 0;
      this.result = null;
      this.playerDeath = null;
      this.runSkin = null;
      this.nickname = '';
      this.skinPreference = 'random';
      this.victoryTimer = 0;
      this.defeated = [];
      this._perkQueue = [];
      this._activePerk = null;
      this._perkOpen = false;
      this._victoryTimeout = null;
      this._playerRespawnTimeout = null;
      this._playerRespawnPending = false;
      this.superFun = false;
      this.gameMode = 'normal';
      this.developerMode = false;
      this.devStartScore = 0;
      this.devRespawnScore = 0;
      this.devSkillTier = 0;
      this.devUltimateCooldown = 0;
      this.devNpcCount = 10;
      this.devEnemyAverageScore = 0;
      this.devEnemyUseDefaultAverage = true;
      this.playerDeaths = 0;
      this.running = false;
      this.visualTime = 0;
      this.lastKillSoundAt = 0;
      this._chargeParticleTimer = 0;
      this._breathParticleTimer = 0;
      this.debug = new URLSearchParams(window.location.search).has('debug');
      this.loop = this.loop.bind(this);
      this._lastPlayerRank = 0;
      this._lastNpcCount = 0;
      this.skinPreference = this._loadSkinPreference();
    }

    _syncGameMode() {
      const s = this.ui && this.ui.controlSettings ? this.ui.controlSettings : null;
      if (!s) return;
      this.gameMode = ['normal', 'super'].includes(s.gameMode) ? s.gameMode : 'normal';
      this.developerMode = false;
      this.superFun = this.gameMode === 'super';
      this.devStartScore = Math.max(0, Math.round(Number(s.devStartScore) || 0));
      this.devRespawnScore = Math.max(0, Math.round(Number(s.devRespawnScore) || 0));
      this.devSkillTier = Math.max(0, Math.min(3, Math.round(Number(s.devSkillTier) || 0)));
      this.devUltimateCooldown = this._normalizeDevUltimateCooldown(s.devUltimateCooldown);
      this.devNpcCount = U.clamp(Math.round(Number(s.devEnemyCount) || 10), 1, 15);
      this.devEnemyAverageScore = Math.max(0, Math.round(Number(s.devEnemyAverageScore) || 0));
      this.devEnemyUseDefaultAverage = s.devEnemyUseDefaultAverage !== false;
    }

    _normalizeDevUltimateCooldown(value) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return Math.round(U.clamp(n, 0.5, 120) * 10) / 10;
    }

    npcTargetCount() {
      return this.developerMode
        ? U.clamp(Math.round(Number(this.devNpcCount) || 10), 1, 15)
        : CFG.npc.count;
    }

    _loadSkinPreference() {
      if (!SA.PlayerSkins) return 'random';
      const stored = U.safeStorage.get(CFG.storage.skinKey, 'random') || 'random';
      if (stored === 'random' || SA.PlayerSkins.get(stored)) return stored;
      return 'random';
    }

    _chooseRunSkin() {
      if (!SA.PlayerSkins) return null;
      if (this.skinPreference !== 'random') {
        return SA.PlayerSkins.get(this.skinPreference) || SA.PlayerSkins.random();
      }
      return SA.PlayerSkins.random();
    }

    setSelectedSkin(id) {
      const next = id === 'random' ? 'random' : (SA.PlayerSkins && SA.PlayerSkins.get(id) ? id : 'random');
      this.skinPreference = next;
      U.safeStorage.set(CFG.storage.skinKey, next);
      if (this.ui && this.ui.updateSkinPicker) this.ui.updateSkinPicker();
      return next;
    }

    attachUI(ui) {
      this.ui = ui;
      if (ui) ui.game = this;
    }

    // =====================================================================
    // 世界生成
    // =====================================================================
    createWorld(attract) {
      if (this._deathTimeout) {
        clearTimeout(this._deathTimeout);
        this._deathTimeout = null;
      }
      if (this._victoryTimeout) {
        clearTimeout(this._victoryTimeout);
        this._victoryTimeout = null;
      }
      if (this._playerRespawnTimeout) {
        clearTimeout(this._playerRespawnTimeout);
        this._playerRespawnTimeout = null;
      }
      this._playerRespawnPending = false;
      this._syncGameMode();
      this.victoryTimer = 0;
      this.defeated.length = 0;
      this.projectiles.length = 0;
      SA.Sound.stopBreathLoop();
      this.respawnQueue.length = 0;
      this.ultimateScreenFx = null;
      this.playerHitFx = null;
      this.chainSurge = null;
      this.worldEvents.length = 0;
      this.snakeKing = null;
      this.foodTide = null;
      this._kingTimer = this._randomEventDelay(CFG.events.snakeKing.firstDelay);
      this._tideTimer = this._randomEventDelay(CFG.events.foodTide.firstDelay);
      this._npcCastCooldown = 0;
      this._npcWarningCooldown = 0;
      this.snakes.length = 0;
      this.clones.length = 0;
      this.elapsed = 0;
      this.runElapsed = 0;
      this.dyingTimer = 0;
      this.playerDeath = null;
      this.result = null;
      this.flashAlpha = 0;
      this.accumulator = 0;
      this.particles.reset();
      SA.Snake.resetIds();
      this.world.reset();
      this.bodyHash.clear();

      this.player = this._createPlayer(attract);
      this.snakes.push(this.player);

      const count = this.npcTargetCount();
      const largeSlot = U.randomInt(Math.min(2, count - 1), Math.max(2, count - 1));
      for (let i = 0; i < count; i += 1) {
        this.spawnNpc({
          initial: true,
          attract: !!attract,
          forceLarge: i === largeSlot && U.chance(0.9),
          initialIndex: i,
        });
      }

      this.world.spawnFoodPatch(this.player.x, this.player.y, attract ? 18 : 24, attract ? 320 : 260, 1.35);
      this.world.seedStarterBuffs(this.player);
      this.bodyHash.build(this.snakes);
      this.camera.snapTo(this.player);
      if (attract) this.camera.zoom *= 0.92;
    }

    forEachNearbyBody(x, y, radius, callback) {
      if (!this.bodyHash) return;
      this.bodyHash.forEachNearby(x, y, radius, callback);
    }

    _createPlayer(attract) {
      const x = CFG.world.width / 2 + U.randomRange(-520, 520);
      const y = CFG.world.height / 2 + U.randomRange(-360, 360);
      const angle = attract ? -0.38 + U.randomRange(-0.25, 0.25) : U.randomRange(-Math.PI, Math.PI);
      const skin = this._chooseRunSkin();
      this.runSkin = skin;
      const juvenilePalette = U.pick(SA.PALETTES);
      const juvenileHeadStyle = U.pick(SA.HEAD_STYLES);
      const snake = new SA.Snake({
        isPlayer: true,
        skin,
        juvenilePalette,
        juvenileHeadStyle,
        name: this.nickname || CFG.player.name,
        title: '凡鳞幼蛇',
        x,
        y,
        angle,
        segments: CFG.player.segments,
        girth: CFG.player.girth,
        speedScale: CFG.player.speedScale,
        turnScale: CFG.player.turnScale,
        palette: juvenilePalette,
        headStyle: juvenileHeadStyle,
        pattern: 'scales',
        spikes: false,
        fins: false,
        barbels: false,
        royal: false,
        aggression: 0.5,
        score: CFG.player.startScore,
        spawnShield: CFG.player.spawnShield,
      });
      this._applySpecialMode(snake, false);
      this._syncPlayerElement(snake);
      return snake;
    }

    _syncPlayerElement(snake) {
      if (!snake || !snake.skin) return;
      const byUltimate = {
        roots: 'wood',
        tail: 'fire',
        scales: 'storm',
        shed: 'void',
        atomicBreath: 'atomic',
      };
      const elementId = byUltimate[snake.skin.ultimateId] || 'storm';
      snake.element = elementId;
      snake.elementInfo = SA.ELEMENT_MAP ? (SA.ELEMENT_MAP[elementId] || null) : null;
    }

    _randomEventDelay(range) {
      const [a, b] = Array.isArray(range) ? range : [30, 50];
      return U.randomRange(a, b);
    }

    _applySpecialMode(snake, respawn) {
      if (!snake) return;
      snake.superFun = this.gameMode === 'super';
      snake.developerMode = this.gameMode === 'developer';
      if (snake.superFun) {
        snake.ultimateCooldown = 0;
        snake.ultimateCooldownTotal = 0;
        snake.breathUnlocked = true;
        snake.breathLockedOut = false;
      }
      if (!snake.developerMode) return;
      snake.developerSkillTier = Math.max(0, Math.min(3, Math.round(Number(this.devSkillTier) || 0)));
      snake.developerUltimateCooldown = this._normalizeDevUltimateCooldown(this.devUltimateCooldown);
      snake.ultimateCooldown = 0;
      snake.ultimateCooldownTotal = 0;
      snake.breathUnlocked = true;
      snake.breathLockedOut = false;
      if (!respawn) {
        const startScore = Math.max(0, Math.floor(Number(this.devStartScore) || 0));
        snake.score = startScore;
        snake.peakScore = startScore;
        snake.segments = U.clamp(
          snake.bodyBaseSegments + startScore * CFG.snake.bodySegmentsPerScore,
          CFG.snake.minSegments,
          CFG.snake.maxSegments
        );
        snake.syncNodeCount(true);
        snake._initBody();
        if (SA.PlayerSkins) {
          const stage = SA.PlayerSkins.getStage(startScore);
          const progress = SA.PlayerSkins.getProgress(startScore);
          snake.evolutionStage = stage;
          snake.evolutionProgress = progress;
          if (snake._applyEvolutionVisual) snake._applyEvolutionVisual(stage, progress);
        }
      }
    }

    _pickNpcName() {
      const used = new Set(
        this.snakes
          .filter((s) => s && !s.isPlayer && s.alive)
          .map((s) => s.name)
      );
      const free = SA.NPC_NAMES.filter((name) => !used.has(name));
      return free.length ? U.pick(free) : U.pick(SA.NPC_NAMES);
    }

    _pickNpcPalette() {
      const used = new Set(
        this.snakes
          .filter((s) => s && s.alive && !s.isPlayer)
          .map((s) => s.palette.id)
      );
      let candidates = SA.PALETTES.filter((p) => !used.has(p.id));
      if (!candidates.length) candidates = SA.PALETTES;
      return U.pick(candidates);
    }

    _findSpawnPoint(minPlayerDistance, attract, range) {
      const player = this.player;
      const padding = 520;
      const minOtherDistance = attract ? 260 : 290;
      const anchorX = player ? player.x : CFG.world.width / 2;
      const anchorY = player ? player.y : CFG.world.height / 2;
      for (let attempt = 0; attempt < 54; attempt += 1) {
        const angle = Math.random() * U.TAU;
        const distance = attract
          ? U.randomRange(470, 1650)
          : U.randomRange(range ? range[0] : minPlayerDistance, range ? range[1] : 2850);
        let x = anchorX + Math.cos(angle) * distance;
        let y = anchorY + Math.sin(angle) * distance;
        if (x < padding || x > CFG.world.width - padding || y < padding || y > CFG.world.height - padding) {
          x = U.randomRange(padding, CFG.world.width - padding);
          y = U.randomRange(padding, CFG.world.height - padding);
          if (player && U.dist(x, y, player.x, player.y) < minPlayerDistance) continue;
        }
        if (player && U.dist(x, y, player.x, player.y) < minPlayerDistance) continue;
        let tooClose = false;
        for (let i = 0; i < this.snakes.length; i += 1) {
          const other = this.snakes[i];
          if (!other.alive) continue;
          if (U.dist(x, y, other.x, other.y) < minOtherDistance) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) return { x, y };
      }
      // 保底：仍然避免直接叠在玩家身上。
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const x = U.randomRange(padding, CFG.world.width - padding);
        const y = U.randomRange(padding, CFG.world.height - padding);
        if (!player || U.dist(x, y, player.x, player.y) > minPlayerDistance * 0.82) return { x, y };
      }
      return { x: CFG.world.margin + 900, y: CFG.world.margin + 900 };
    }

    applyDeveloperOptions(options) {
      if (!this.developerMode) return null;
      const o = options || {};
      this.devNpcCount = U.clamp(Math.round(Number(o.enemyCount ?? this.devNpcCount) || 10), 1, 15);
      if (o.enemyAverageScore != null) {
        this.devEnemyAverageScore = Math.max(0, Math.round(Number(o.enemyAverageScore) || 0));
      }
      if (o.useDefaultAverage != null) this.devEnemyUseDefaultAverage = !!o.useDefaultAverage;
      if (o.respawnScore != null) this.devRespawnScore = Math.max(0, Math.round(Number(o.respawnScore) || 0));
      if (o.nextStartScore != null) this.devStartScore = Math.max(0, Math.round(Number(o.nextStartScore) || 0));
      if (o.skillTier != null) this.devSkillTier = U.clamp(Math.round(Number(o.skillTier) || 0), 0, 3);
      if (o.ultimateCooldown != null) this.devUltimateCooldown = this._normalizeDevUltimateCooldown(o.ultimateCooldown);

      const player = this.player;
      if (player && player.alive && o.playerScore != null) {
        const score = Math.max(0, Math.round(Number(o.playerScore) || 0));
        player.score = score;
        player.peakScore = score;
        player.segments = U.clamp(
          player.bodyBaseSegments + score * CFG.snake.bodySegmentsPerScore,
          CFG.snake.minSegments,
          CFG.snake.maxSegments
        );
        player.syncNodeCount(true);
        player._initBody();
        if (SA.PlayerSkins) {
          const stage = SA.PlayerSkins.getStage(score);
          const progress = SA.PlayerSkins.getProgress(score);
          player.evolutionStage = stage;
          player.evolutionProgress = progress;
          if (player._applyEvolutionVisual) player._applyEvolutionVisual(stage, progress);
        }
        player._lastBodyScore = score;
      }
      if (player) {
        player.developerSkillTier = this.devSkillTier;
        player.developerUltimateCooldown = this._normalizeDevUltimateCooldown(this.devUltimateCooldown);
        player.breathUnlocked = true;
        player.breathLockedOut = false;
        player.ultimateCooldown = 0;
        player.ultimateCooldownTotal = 0;
      }

      const npcTarget = this.npcTargetCount();
      let npcs = this.snakes.filter((s) => s && !s.isPlayer && !s.isClone && s.alive);
      if (npcs.length > npcTarget) {
        const extra = npcs.slice(npcTarget);
        for (const npc of extra) npc.alive = false;
        this.snakes = this.snakes.filter((s) => !extra.includes(s));
        npcs = npcs.slice(0, npcTarget);
      }
      while (npcs.length < npcTarget) {
        const npc = this.spawnNpc({ initial: false });
        if (!npc) break;
        npcs.push(npc);
      }
      if (!this.devEnemyUseDefaultAverage) {
        const avg = Math.max(0, Number(this.devEnemyAverageScore) || 0);
        for (const npc of npcs) {
          if (!npc || !npc.alive) continue;
          npc.score = Math.max(0, Math.round(avg * U.randomRange(0.92, 1.08)));
          npc.peakScore = Math.max(npc.peakScore || 0, npc.score);
          // 积分重设后同步重算长度基数与当前体型，避免“积分高但蛇很短”。
          npc.bodyBaseSegments = CFG.npc.minSegments;
          npc.segments = U.clamp(
            CFG.npc.minSegments + npc.score * CFG.snake.bodySegmentsPerScore,
            CFG.npc.minSegments,
            CFG.snake.maxSegments
          );
          npc.syncNodeCount();
          npc._lastBodyScore = npc.score;
        }
      }
      if (this.bodyHash) this.bodyHash.build(this.snakes);
      if (this.ui && this.ui.updateHud) this.ui.updateHud(this, true);
      return { count: npcs.length, target: npcTarget, average: this.devEnemyAverageScore };
    }

    spawnNpc(options) {
      const o = options || {};
      const aliveNpcs = this.snakes.filter((s) => s && !s.isPlayer && !s.isClone && s.alive && !s.isSnakeKing).length;
      if (!o.initial && !o.elite && aliveNpcs >= this.npcTargetCount()) return null;

      const closeSpawn = !o.attract && o.initial && this.player && (o.initialIndex === 0 || o.initialIndex === 1);
      let segments;
      if (closeSpawn) segments = U.randomRange(20, 33);
      else if (o.forceLarge) segments = U.randomRange(48, CFG.npc.maxSegments);
      else if (U.chance(CFG.npc.largeChance)) segments = U.randomRange(44, CFG.npc.maxSegments);
      else segments = U.randomRange(CFG.npc.minSegments, 42);
      segments = Math.round(segments);

      const palette = this._pickNpcPalette();
      const aggression = U.clamp(U.randomRange(0.2, 0.94) + (o.attract ? -0.05 : 0), 0.12, 0.97);
      let range = null;
      if (!o.attract) {
        if (o.initial) {
          const slot = o.initialIndex || 0;
          if (slot === 0) range = [560, 840];
          else if (slot === 1) range = [680, 1040];
          else if (slot === 2) range = [920, 1460];
          else if (slot === 3) range = [1100, 1760];
          else range = [1500, 3000];
        } else {
          range = [1120, 3000];
        }
      }
      let size;
      let angle;
      if (closeSpawn) {
        // 首局开场保证两名掠食者在玩家附近入镜；它们的身躯朝外，不会一出生就围死玩家。
        const right = o.initialIndex === 0;
        size = {
          x: U.clamp(this.player.x + (right ? 248 : -258) + U.randomRange(-14, 14), 620, CFG.world.width - 620),
          y: U.clamp(this.player.y + (right ? -142 : 158) + U.randomRange(-14, 14), 620, CFG.world.height - 620),
        };
        angle = Math.atan2(size.y - this.player.y, size.x - this.player.x) + U.randomRange(-0.38, 0.38);
      } else {
        size = this._findSpawnPoint(o.attract ? 360 : 560, !!o.attract, range);
        const towardPlayer = this.player && U.chance(0.38 + aggression * 0.4);
        angle = towardPlayer
          ? Math.atan2(this.player.y - size.y, this.player.x - size.x) + U.randomRange(-0.7, 0.7)
          : U.randomRange(-Math.PI, Math.PI);
      }
      const name = this._pickNpcName();
      const girth = U.randomRange(0.8, 1.24);
      const taper = U.randomRange(CFG.snake.taperMin, CFG.snake.taperMax);
      const title = segments > 54 ? '缄默巨物' : aggression > 0.74 ? '弑首者' : aggression < 0.35 ? '觅食者' : U.pick(SA.NPC_TITLES);
      let score =
        (segments - CFG.npc.minSegments) * CFG.npc.initialScorePerSegment +
        Math.random() * CFG.npc.initialScoreRandom;
      if (this.developerMode && !this.devEnemyUseDefaultAverage) {
        const avg = Math.max(0, Number(this.devEnemyAverageScore) || 0);
        score = Math.max(0, Math.round(avg * U.randomRange(0.92, 1.08)));
        // 自定义积分时，体型必须跟着积分走，不能沿用随机长度。
        segments = U.clamp(
          Math.round(CFG.npc.minSegments + score * CFG.snake.bodySegmentsPerScore),
          CFG.npc.minSegments,
          CFG.snake.maxSegments
        );
      }
      const snake = new SA.Snake({
        name,
        title,
        x: size.x,
        y: size.y,
        angle,
        segments,
        girth,
        taper,
        speedScale: U.randomRange(0.9, 1.1),
        turnScale: U.randomRange(0.88, 1.12),
        palette,
        headStyle: U.pick(SA.HEAD_STYLES),
        pattern: U.pick(SA.PATTERNS),
        spikes: U.chance(0.36),
        fins: U.chance(0.5),
        barbels: U.chance(0.3),
        eyeGlow: palette.eye,
        aggression,
        score,
        spawnShield: CFG.npc.spawnShield,
      });
      // 每条 NPC 都有一条属性龙脉与对应终极；属性按肤色分组，避免外观和技能完全脱节。
      const elementId = (SA.ELEMENT_BY_PALETTE && SA.ELEMENT_BY_PALETTE[palette.id]) || U.pick(SA.ELEMENTS).id;
      const element = SA.ELEMENT_MAP ? SA.ELEMENT_MAP[elementId] : null;
      snake.element = elementId;
      snake.elementInfo = element;
      snake.npcUltimateId = element ? element.ultimateId : U.pick(SA.ELEMENTS).ultimateId;
      snake.npcUltimateStyle = elementId;
      snake.npcUltimateColors = element ? {
        a: element.glow,
        b: element.color,
        aura: element.color,
        color: element.glow,
      } : {
        a: '#9ffcff',
        b: '#ff8a3c',
        aura: '#8fe6ff',
        color: '#54f7ff',
      };
      snake.npcUltimateCooldown = U.randomRange(2.5, 8);
      snake.npcUltimateDecision = U.randomRange(0.7, 2.2);
      // NPC 会主动交技能；觉醒后每个决策窗都有三成以上概率起手。
      snake.npcUltimateChance = 0.24 + aggression * 0.16;
      this.snakes.push(snake);
      return snake;
    }

    // =====================================================================
    // 状态切换
    // =====================================================================
    showMenu() {
      this.state = 'menu';
      this.input.setEnabled(false);
      SA.Sound.stopBreathLoop();
      if (SA.Sound.setMusicIntensity) SA.Sound.setMusicIntensity(0);
      if (SA.Sound.setMusicTheme) SA.Sound.setMusicTheme(0);
      this.createWorld(true);
      if (this.ui) {
        this.ui.hidePerkChoice();
        this.ui.showMenu(this);
      }
    }

    startRun() {
      this.state = 'playing';
      this.playerDeaths = 0;
      this._syncGameMode();
      this.createWorld(false);
      this.input.reset();
      this.input.setEnabled(true);
      this._perkQueue = [];
      this._activePerk = null;
      this._perkOpen = false;
      this._lastPlayerRank = 0;
      if (this.ultimates) this.ultimates.reset();
      this.lastFrame = performance.now();
      if (SA.Sound.setMusicIntensity) SA.Sound.setMusicIntensity(0);
      if (this.ui) {
        this.ui.showPlaying(this);
        this.ui.updateHud(this, true);
        this.ui.toast('闪烁护盾展开', '1.5 秒无敌：不会被其他蛇的头部或身体击杀', {
          tone: 'info',
          glyph: '护',
          duration: 2.2,
        });
        if (this.runSkin) {
          this.ui.toast(`${this.runSkin.name} · ${this.runSkin.dragonName}`, '持续进食维持饱食度 · 12000 分首次觉醒并解锁龙脉终极', {
            tone: 'info',
            glyph: this.runSkin.glyph,
            color: this.runSkin.choiceColor,
            duration: 2.8,
          });
        }
      }
      SA.Sound.play('spawn');
    }

    pauseForRecovery() {
      if (this.state !== 'playing') return;
      this._recoveryResume = true;
      this.state = 'paused';
      this.input.setEnabled(false);
    }

    resumeFromRecovery() {
      if (!this._recoveryResume) return;
      this._recoveryResume = false;
      this.state = 'playing';
      if (this.player && this.player.alive) this.player.spawnShield = Math.max(this.player.spawnShield || 0, 1.8);
      this.input.reset();
      this.input.setEnabled(true);
      this.lastFrame = performance.now();
      this.accumulator = 0;
    }

    pause() {
      if (this.state !== 'playing') return;
      if (this.player && this.player.breathActive) this._endBreath(this.player, false);
      this.state = 'paused';
      this.input.setEnabled(false);
      if (this.ui) this.ui.showPause(this);
    }

    resume() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      this.input.reset();
      this.input.setEnabled(true);
      this.lastFrame = performance.now();
      if (this.ui) this.ui.hidePause();
    }

    togglePause() {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
    }

    returnToMenu() {
      this.state = 'menu';
      this.input.setEnabled(false);
      if (this.ui) this.ui.hideAllOverlays();
      this.showMenu();
    }

    finishRun() {
      if (this.state === 'over' || this.state === 'won') return;
      if (this._deathTimeout) {
        clearTimeout(this._deathTimeout);
        this._deathTimeout = null;
      }
      this.state = 'over';
      this.input.setEnabled(false);
      SA.Sound.stopBreathLoop();
      const result = this.getResult(false);
      this.result = result;
      if (this.ui) {
        this.ui.updateHud(this, true);
        this.ui.showGameOver(result);
      }
    }

    beginVictory() {
      if (this.state !== 'playing') return;
      this.state = 'victory';
      this.victoryTimer = CFG.dragon.victoryDelay;
      this.respawnQueue.length = 0;
      if (this.player && this.player.breathActive) this._endBreath(this.player, false);
      this.input.setEnabled(false);
      this.camera.addShake(12);
      this.triggerFlash('#ffe29a', 0.22);
      SA.Sound.play('victory');
      if (SA.Sound.setMusicIntensity) SA.Sound.setMusicIntensity(6);
      if (this._victoryTimeout) clearTimeout(this._victoryTimeout);
      this._victoryTimeout = window.setTimeout(() => {
        if (this.state === 'victory') this.finishVictory();
      }, (this.victoryTimer + 0.25) * 1000);
      if (this.ui && this.ui.onVictoryPending) this.ui.onVictoryPending(this.player);
    }

    finishVictory() {
      if (this.state === 'won') return;
      if (this._victoryTimeout) {
        clearTimeout(this._victoryTimeout);
        this._victoryTimeout = null;
      }
      this.state = 'won';
      this.input.setEnabled(false);
      const result = this.getResult(true);
      this.result = result;
      if (this.ui) {
        this.ui.updateHud(this, true);
        this.ui.showVictory(result);
      }
    }

    getVictoryLeaderboard() {
      const current = this.getLeaderboard().find((entry) => entry.isPlayer);
      const board = [];
      if (current) board.push({ ...current, rank: 1, alive: true, isPlayer: true });
      const seen = new Set();
      (this.defeated || [])
        .filter((entry) => {
          const key = `${entry.name}:${entry.score}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 14)
        .forEach((entry, index) => board.push({ ...entry, rank: (current ? 2 : 1) + index, alive: false, isPlayer: false }));
      return board;
    }

    getResult(victory) {
      const won = !!victory;
      const player = this.player;
      const leaderboard = won ? this.getVictoryLeaderboard() : this.getLeaderboard();
      const rank = won ? 1 : Math.max(1, leaderboard.findIndex((entry) => entry.isPlayer) + 1);
      const rawScore = Math.max(0, Math.floor(player ? player.score : 0));
      const previousBest = Number(U.safeStorage.get(CFG.storage.bestScoreKey, '0')) || 0;
      const isNewBest = rawScore > previousBest;
      if (isNewBest) U.safeStorage.set(CFG.storage.bestScoreKey, rawScore);
      return {
        score: rawScore,
        rank,
        kills: player ? player.kills : 0,
        length: player ? player.displayLength : 0,
        survived: this.runElapsed,
        best: Math.max(previousBest, rawScore),
        isNewBest,
        isVictory: won,
        victory: won,
        deathMessage: won ? '所有竞争者都已彻底消亡，蛇域属于你。' : this.getDeathMessage(),
        deathCause: won ? 'victory' : (this.playerDeath ? this.playerDeath.cause : 'unknown'),
        killerName: !won && this.playerDeath && this.playerDeath.killer ? this.playerDeath.killer.name : null,
        leaderboard,
        totalSnakes: leaderboard.length,
      };
    }

    getDeathMessage() {
      const info = this.playerDeath;
      if (!info || !info.killer) return '你沉入了无光之海。';
      const name = info.killer.name;
      switch (info.cause) {
        case 'body':
          return `你撞上了「${name}」的身体。`;
        case 'hydra':
          return `「${name}」的副首咬穿了你的咽喉。`;
        case 'tail':
          return `「${name}」的尾首划过了你的逆鳞。`;
        case 'iron':
          return `「${name}」用铁颚撞碎了你的头骨。`;
        default:
          return `你败给了「${name}」。`;
      }
    }

    // =====================================================================
    // 主循环
    // =====================================================================
    _updatePerformanceGovernor(dt) {
      if (!this.renderer || !this.renderer.setAdaptiveScale || this.state !== 'playing') return;
      const target = Math.min(120, this.targetFps || 60);
      const fps = this.fps || target;
      if (fps < target * 0.82) this._lowFpsTime += dt;
      else this._lowFpsTime = Math.max(0, this._lowFpsTime - dt * 2);
      if (fps > target * 0.96) this._highFpsTime += dt;
      else this._highFpsTime = 0;
      if ((this._lowFpsTime > 1.1 || fps < target * 0.55) && this.adaptiveScale > 0.65) {
        this.adaptiveScale = Math.max(0.65, this.adaptiveScale - 0.1);
        this.renderer.setAdaptiveScale(this.adaptiveScale);
        this._lowFpsTime = 0;
      }
      if (this._highFpsTime > 6 && this.adaptiveScale < 1) {
        this.adaptiveScale = Math.min(1, this.adaptiveScale + 0.05);
        this.renderer.setAdaptiveScale(this.adaptiveScale);
        this._highFpsTime = 0;
      }
    }

    setTargetFps(fps) {
      const next = U.clamp(Math.round(Number(fps) || 60), 30, 120);
      this.targetFps = next;
      this.performanceMode = next >= 90;
      this._nextRenderAt = 0;
    }

    setResolution(height) {
      this.resolution = Number(height) >= 1440 ? 1440 : Number(height) >= 1080 ? 1080 : 720;
      if (this.renderer && this.renderer.setResolutionHeight) this.renderer.setResolutionHeight(this.resolution);
    }

    startLoop() {
      if (this.running) return;
      this.running = true;
      this.lastFrame = performance.now();
      this._nextRenderAt = 0;
      requestAnimationFrame(this.loop);
    }

    loop(now) {
      requestAnimationFrame(this.loop);
      // 目标帧率节流：用下一帧时间累计，避免 144Hz 等非整倍刷新率跑偏。
      if (this.targetFps) {
        const interval = 1000 / this.targetFps;
        if (!this._nextRenderAt) this._nextRenderAt = now;
        if (now + 0.5 < this._nextRenderAt) return;
        this._nextRenderAt += interval;
        if (this._nextRenderAt < now - interval * 2) this._nextRenderAt = now + interval;
      }
      if (!this.lastFrame) this.lastFrame = now;
      let realDt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      if (!Number.isFinite(realDt) || realDt < 0) realDt = 0;
      realDt = Math.min(realDt, 0.06);
      this.visualTime += realDt;

      if (this.state === 'playing') {
        this.accumulator += realDt;
        let steps = 0;
        while (this.accumulator >= FIXED_STEP && steps < 4 && this.state === 'playing') {
          this.step(FIXED_STEP);
          this.accumulator -= FIXED_STEP;
          steps += 1;
        }
        if (steps >= 4) this.accumulator = 0;
        if (this.state === 'playing' && !this._perkOpen && this._perkQueue.length) this._openNextPerk();
      } else if (this.state === 'dying') {
        this.dyingTimer -= realDt;
        this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 0.9);
        this.particles.update(realDt);
        this.camera.update(realDt, null);
        if (this.dyingTimer <= 0) this.finishRun();
      } else if (this.state === 'victory') {
        this.victoryTimer -= realDt;
        this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 0.75);
        if (this.player) this.player.breathSteamTimer = Math.max(0, this.player.breathSteamTimer - realDt);
        this.particles.update(realDt);
        this.camera.update(realDt, null);
        if (this.victoryTimer <= 0) this.finishVictory();
      } else if (this.state === 'over' || this.state === 'won' || this.state === 'paused') {
        this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 1.4);
      }

      this._fpsFrames += 1;
      this._fpsAccum += realDt;
      this._updatePerformanceGovernor(realDt);
      if (this._fpsAccum >= 0.35) {
        this.fps = this._fpsFrames / this._fpsAccum;
        this._fpsFrames = 0;
        this._fpsAccum = 0;
      }
      this.renderer.render(this, realDt, now);
      if (this.ui) this.ui.update(this, realDt);
    }

    // =====================================================================
    // 固定帧逻辑
    // =====================================================================
    step(dt) {
      if (this.state !== 'playing') return;
      this.elapsed += dt;
      this.runElapsed += dt;
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.3);

      this._updatePlayerControl();
      this._updateClones(dt);

      // 动态生态：记录场上最高分蛇，供饱食被动增长与防超车使用。
      let leaderSnake = null;
      let leaderScore = 0;
      for (const snake of this.snakes) {
        if (!snake || !snake.alive || snake.isClone) continue;
        if (snake.score > leaderScore) { leaderScore = snake.score; leaderSnake = snake; }
      }
      this.leaderSnake = leaderSnake;
      this.leaderScore = leaderScore;
      this._updateWorldEvents(dt);

      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive || snake.isPlayer || snake.isClone) continue;
        if (snake.brain) snake.brain.update(this, dt);
      }

      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (snake.alive) snake.update(dt, this);
      }

      if (this.ultimates) this.ultimates.update(dt);
      this._updateNpcUltimates(dt);
      this._applyBurnStatuses(dt);
      this._applyWoodRegen(dt);

      this.bodyHash.build(this.snakes);
      this._resolveBodyDeaths();
      this._resolveHeadAttacks();

      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (snake.alive) this.world.applyMagnet(snake, dt);
      }
      this._resolvePickups();

      this.world.update(dt, this);
      this.particles.update(dt);
      this.camera.update(dt, this.player);

      this._cleanupDead();
      if (this.state === 'playing' && this.player && this.player.alive && this.aliveNpcs.length === 0 && this.respawnQueue.length === 0) {
        this.beginVictory();
        return;
      }
      if (this.state === 'playing') this._updateRespawns(dt);
    }

    _updateWorldEvents(dt) {
      const ev = CFG.events || {};
      const kingCfg = ev.snakeKing || {};
      const tideCfg = ev.foodTide || {};

      if (this.snakeKing && (!this.snakeKing.alive || this.snakeKing.isSnakeKing === false)) {
        this.snakeKing = null;
        this.worldEvents = this.worldEvents.filter((event) => event.kind !== 'snakeKing');
      }
      if (this.snakeKing) {
        const king = this.snakeKing;
        king.eventTimeLeft = Math.max(0, (king.eventTimeLeft || 0) - dt);
        king.score = Math.min(kingCfg.maxScore || 25000, king.score);
        king.peakScore = Math.min(kingCfg.maxScore || 25000, Math.max(king.peakScore || 0, king.score));
        const event = this.worldEvents.find((item) => item.kind === 'snakeKing');
        if (event) event.timeLeft = king.eventTimeLeft;
        if (king.eventTimeLeft <= 0) this._explodeSnakeKing();
      } else {
        this._kingTimer = Math.max(0, (this._kingTimer || 0) - dt);
        if (this._kingTimer <= 0) this._spawnSnakeKing();
      }

      if (this.foodTide) {
        const tide = this.foodTide;
        tide.timeLeft = Math.max(0, tide.timeLeft - dt);
        tide.pulseTimer = Math.max(0, (tide.pulseTimer || 0) - dt);
        if (tide.pulseTimer <= 0) {
          tide.pulseTimer = tideCfg.pulseInterval || 0.55;
          const angle = U.randomRange(0, U.TAU);
          const radius = Math.random() * Math.max(1, tide.radius * 0.72);
          this.world.spawnFoodPatch(
            tide.x + Math.cos(angle) * radius,
            tide.y + Math.sin(angle) * radius,
            10,
            180,
            tideCfg.qualityBias || 1.4
          );
          if (this.isNearView(tide.x, tide.y, 900)) {
            this.particles.ring(tide.x, tide.y, '#9dff8a', 40, {
              life: 0.7, endSize: tide.radius * 0.55, alpha: 0.16, lineWidth: 1.5,
            });
          }
        }
        const event = this.worldEvents.find((item) => item.kind === 'foodTide');
        if (event) event.timeLeft = tide.timeLeft;
        if (tide.timeLeft <= 0) this._endFoodTide();
      } else {
        this._tideTimer = Math.max(0, (this._tideTimer || 0) - dt);
        if (this._tideTimer <= 0) this._startFoodTide();
      }
    }

    _pushWorldEvent(event) {
      this.worldEvents = this.worldEvents.filter((item) => item.id !== event.id);
      this.worldEvents.push(event);
      if (this.ui && this.ui.onWorldEvent) this.ui.onWorldEvent(event, 'start');
    }

    _removeWorldEvent(id, reason) {
      const event = this.worldEvents.find((item) => item.id === id);
      this.worldEvents = this.worldEvents.filter((item) => item.id !== id);
      if (event) {
        event.reason = reason || 'end';
        if (this.ui && this.ui.onWorldEvent) this.ui.onWorldEvent(event, event.reason);
      }
    }

    _spawnSnakeKing() {
      if (this.snakeKing && this.snakeKing.alive) return null;
      const cfg = CFG.events.snakeKing;
      const king = this.spawnNpc({ elite: true });
      if (!king) {
        this._kingTimer = 4;
        return null;
      }
      const point = this._findSpawnPoint(1000, false, [1900, 5200]);
      const leaderScore = this.leaderScore || this.snakes.reduce(
        (best, snake) => Math.max(best, snake.score || 0),
        this.player ? this.player.score || 0 : 0
      );
      const score = U.clamp(
        Math.max(cfg.scoreMin, leaderScore + cfg.scoreLead),
        cfg.scoreMin,
        cfg.scoreMax
      );
      king.isSnakeKing = true;
      king.name = `蛇王 · ${U.pick(['荒主', '赤冠', '无昼', '裂城'])}`;
      king.title = '限时精英';
      king.x = point.x;
      king.y = point.y;
      king.angle = U.randomRange(-Math.PI, Math.PI);
      king.score = Math.min(cfg.maxScore, score);
      king.peakScore = king.score;
      king.bodyBaseSegments = CFG.npc.minSegments;
      king.girth *= 1.12;
      king.spawnShield = cfg.initialShield || 1.8;
      king.awakening = 4;
      king.npcUltimateCooldown = 2.2;
      king.npcUltimateChance = 0.68;
      king.eventTimeLeft = U.randomRange(cfg.lifetime[0], cfg.lifetime[1]);
      king.kingMaxScore = cfg.maxScore;
      king.segments = U.clamp(
        CFG.npc.minSegments + king.score * CFG.snake.bodySegmentsPerScore + 34,
        cfg.segments[0],
        Math.min(CFG.snake.maxSegments, cfg.segments[1] + 30)
      );
      king.syncNodeCount(true);
      king._initBody();
      king._updateEvolution(this);
      this.snakeKing = king;
      this._pushWorldEvent({
        id: 'snake-king',
        kind: 'snakeKing',
        title: '蛇王降临',
        sub: '限时精英 · 斩首夺分，超时自爆',
        glyph: '王',
        color: '#ffd27a',
        timeLeft: king.eventTimeLeft,
        duration: king.eventTimeLeft,
        x: king.x,
        y: king.y,
        radius: Math.max(260, king.headRadius * 3),
      });
      if (SA.Sound && SA.Sound.play) SA.Sound.play('eventHorn');
      return king;
    }

    _explodeSnakeKing() {
      const king = this.snakeKing;
      if (!king || !king.alive) { this.snakeKing = null; return; }
      const cfg = CFG.events.snakeKing;
      const x = king.x;
      const y = king.y;
      king.alive = false;
      king.deathAt = this.elapsed;
      king.deathCause = 'kingExplode';
      this.snakeKing = null;
      this._kingTimer = this._randomEventDelay(cfg.respawnDelay);
      this._removeWorldEvent('snake-king', 'explode');
      this.world.spawnFoodPatch(x, y, cfg.burstFood, cfg.burstRadius, 1.65);
      this.particles.burst(x, y, '#ffd27a', 70, {
        speedMin: 60, speedMax: 480, lifeMin: 0.35, lifeMax: 1.4, sizeMin: 2, sizeMax: 8,
        color2: '#fff6d4', type: 'spark', additive: true,
      });
      this.particles.ring(x, y, '#ffcf73', 50, { life: 1.2, endSize: 620, alpha: 0.7, lineWidth: 3 });
      this.camera.addShake(14);
      if (SA.Sound && SA.Sound.play) SA.Sound.play('eventBoom');
    }

    _startFoodTide() {
      const cfg = CFG.events.foodTide;
      let x = 0;
      let y = 0;
      for (let i = 0; i < 18; i += 1) {
        x = U.randomRange(900, CFG.world.width - 900);
        y = U.randomRange(900, CFG.world.height - 900);
        if (!this.player || U.dist(x, y, this.player.x, this.player.y) > 720) break;
      }
      const radius = U.randomRange(cfg.radius[0], cfg.radius[1]);
      this.foodTide = {
        id: 'food-tide',
        kind: 'foodTide',
        x,
        y,
        radius,
        timeLeft: U.randomRange(cfg.duration[0], cfg.duration[1]),
        duration: 0,
        pulseTimer: 0,
      };
      this.foodTide.duration = this.foodTide.timeLeft;
      this.world.spawnFoodPatch(x, y, Math.round(cfg.count * 0.42), radius, cfg.qualityBias);
      this._pushWorldEvent({
        id: 'food-tide',
        kind: 'foodTide',
        title: '食物潮',
        sub: '随机区域食物喷涌 · 前往绿圈',
        glyph: '潮',
        color: '#9dff8a',
        timeLeft: this.foodTide.timeLeft,
        duration: this.foodTide.timeLeft,
        x,
        y,
        radius,
      });
      if (SA.Sound && SA.Sound.play) SA.Sound.play('eventTide');
    }

    _endFoodTide() {
      const tide = this.foodTide;
      if (!tide) return;
      this.foodTide = null;
      this._tideTimer = this._randomEventDelay(CFG.events.foodTide.interval);
      this._removeWorldEvent('food-tide', 'end');
    }

    _applyBurnStatuses(dt) {
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake || !snake.alive || snake.isClone || !(snake.fireBurnTimer > 0)) continue;
        snake.fireBurnTimer = Math.max(0, snake.fireBurnTimer - dt);
        const loss = Math.max(0, (snake.fireBurnDps || 0) * dt);
        snake.score = Math.max(0, snake.score - loss);
        if (snake.fireBurnTimer <= 0) {
          snake.fireBurnDps = 0;
          snake.fireBurnSource = null;
        }
        if (snake.score <= 0.5 && snake.alive) {
          this.killSnake(snake, snake.fireBurnSource || null, 'burn');
        }
      }
    }

    _applyWoodRegen(dt) {
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake || !snake.alive || snake.isClone || snake.element !== 'wood') continue;
        let touching = false;
        const radius = Math.max(60, snake.headRadius + 62);
        this.bodyHash.forEachNearby(snake.x, snake.y, radius, (entry) => {
          if (touching) return;
          if (entry.snake && entry.snake !== snake && entry.snake.alive && !this._sameSide(snake, entry.snake)) {
            touching = true;
          }
        });
        if (touching) {
          snake.score += (snake.isPlayer ? 24 : 9) * dt;
        }
      }
    }

    _tryVoidDodge(victim, killer, cause) {
      if (!victim || victim.isClone || victim.element !== 'void' || !victim.voidDodgeReady) return false;
      const peak = Math.max(victim.peakScore || 0, victim.score || 0);
      if (victim.score > Math.max(1200, peak * 0.22)) return false;
      victim.voidDodgeReady = false;
      victim.voidDodgeFx = 1;
      victim.alive = true;
      victim.score = Math.max(600, Math.floor(peak * 0.09));
      victim.peakScore = Math.max(victim.peakScore || 0, victim.score);
      victim.spawnShield = Math.max(victim.spawnShield || 0, 1.15);
      victim.fireBurnTimer = 0;
      victim.fireBurnDps = 0;
      victim.fireBurnSource = null;
      if (this.isNearView(victim.x, victim.y, 500)) {
        this.particles.ring(victim.x, victim.y, '#d6b0ff', victim.headRadius, {
          life: 0.7, endSize: 210, alpha: 0.7, lineWidth: 3,
        });
        this.particles.burst(victim.x, victim.y, '#d6b0ff', 24, {
          speedMin: 30, speedMax: 210, lifeMin: 0.2, lifeMax: 0.8, sizeMin: 1, sizeMax: 3,
          color2: '#fff2ff', type: 'spark', additive: true,
        });
      }
      if (victim.isPlayer && this.ui && this.ui.toast) {
        this.ui.toast('残影替死', '幽系被动抵消了这次致命伤害，迅速脱离', {
          tone: 'warning', glyph: '影', color: '#d6b0ff', duration: 2600,
        });
      }
      return true;
    }

    _updatePlayerControl() {
      const player = this.player;
      if (!player || !player.alive) return;
      const headScreen = {
        x: (player.x - this.camera.x) * this.camera.zoom + this.camera.width / 2 + this.camera.shakeX,
        y: (player.y - this.camera.y) * this.camera.zoom + this.camera.height / 2 + this.camera.shakeY,
      };
      const control = this.input.getControl(headScreen);
      if (control.angle != null) player.setDesiredAngle(control.angle);
      player.wantBoost = !!control.boost;
    }

    // =====================================================================
    // 碰撞
    // =====================================================================
    _resolveBodyDeaths() {
      const snakes = this.snakes;
      for (let i = 0; i < snakes.length; i += 1) {
        const snake = snakes[i];
        if (!snake.alive || snake.isShielded || snake.isPhased) continue;
        let killer = null;
        let hitEntry = null;
        const headColliders = snake.getHeadColliders ? snake.getHeadColliders() : [snake.mainHeadHit];
        for (let hc = 0; hc < headColliders.length && !killer; hc += 1) {
          const head = headColliders[hc];
          this.bodyHash.forEachNearby(head.x, head.y, Math.max(145, head.r + 90), (entry) => {
            if (killer) return;
            const owner = entry.snake;
            if (!owner || !owner.alive || owner === snake || this._sameSide(snake, owner)) return;
            if (owner.isShielded || entry.index < 2) return;
            const dx = head.x - entry.node.x;
            const dy = head.y - entry.node.y;
            const range = head.r + entry.radius;
            if (dx * dx + dy * dy < range * range) {
              killer = owner;
              hitEntry = entry;
            }
          });
        }
        if (!killer) continue;
        if (snake.isIronHead) {
          if (this.elapsed - (this._lastIronSparkAt || 0) > 0.18) {
            this._lastIronSparkAt = this.elapsed;
            if (this.isNearView(snake.x, snake.y, 300)) {
              this.particles.ring(snake.x, snake.y, '#e2f1ff', snake.headRadius, {
                life: 0.4,
                endSize: snake.headRadius * 2.1,
                alpha: 0.6,
                lineWidth: 2.5,
              });
              this.particles.burst(snake.x, snake.y, '#d9efff', 9, {
                speedMin: 20,
                speedMax: 100,
                lifeMax: 0.4,
                sizeMax: 2.5,
                type: 'spark',
              });
              this.camera.addShake(1.4);
            }
            if (snake.isPlayer) SA.Sound.play('block');
          }
          continue;
        }
        this.killSnake(snake, killer, 'body');
      }
    }

    _resolveHeadAttacks() {
      const snakes = this.snakes;
      for (let i = 0; i < snakes.length; i += 1) {
        const attacker = snakes[i];
        if (!attacker.alive) continue;

        const attacks = [];
        if (attacker.isIronHead) {
          attacks.push({
            kind: 'iron',
            x: attacker.x,
            y: attacker.y,
            r: attacker.mainHeadHit.r * 0.95,
          });
        }
        const extras = attacker.getExtraHeads();
        for (let e = 0; e < extras.length; e += 1) {
          attacks.push({
            kind: 'hydra',
            x: extras[e].x,
            y: extras[e].y,
            r: extras[e].r * CFG.combat.extraHeadKillRadius,
          });
        }
        const tail = attacker.getTailHead();
        if (tail) {
          attacks.push({
            kind: 'tail',
            x: tail.x,
            y: tail.y,
            r: tail.r * CFG.combat.tailHeadKillRadius,
          });
        }
        if (!attacks.length) continue;

        for (let j = 0; j < snakes.length; j += 1) {
          const victim = snakes[j];
          if (!victim.alive || victim === attacker || this._sameSide(attacker, victim) || victim.isShielded || victim.isPhased) continue;
          const targets = victim.getHeadColliders ? victim.getHeadColliders() : [victim.mainHeadHit];
          let hitHead = false;
          for (let k = 0; k < attacks.length && !hitHead; k += 1) {
            const attack = attacks[k];
            for (let t = 0; t < targets.length; t += 1) {
              const target = targets[t];
              const dx = attack.x - target.x;
              const dy = attack.y - target.y;
              const range = attack.r + target.r;
              if (dx * dx + dy * dy > range * range) continue;
              hitHead = true;
              if (victim.isIronHead) {
                if (this.isNearView(target.x, target.y, 260)) {
                  this.particles.burst(target.x, target.y, '#f1f8ff', 14, {
                    speedMin: 40,
                    speedMax: 150,
                    lifeMin: 0.2,
                    lifeMax: 0.55,
                    type: 'spark',
                    sizeMax: 2.7,
                  });
                  this.camera.addShake(1.2);
                }
                break;
              }
              this.killSnake(victim, attacker, attack.kind);
              break;
            }
          }
        }
      }
    }

    // =====================================================================
    // 湮光 / 激光
    // =====================================================================
    _updateLasers(dt) {
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive || !snake.hasBuff('laser') || snake.laserCooldown > 0) continue;
        const target = this._findLaserTarget(snake);
        if (!target) continue;
        const head = snake.nodes[0];
        const dx = target.x - head.x;
        const dy = target.y - head.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const travel = distance / CFG.combat.laserBoltSpeed;
        const aimX = target.x + Math.cos(target.angle) * (target.speed || 0) * travel * 0.72;
        const aimY = target.y + Math.sin(target.angle) * (target.speed || 0) * travel * 0.72;
        const angle = Math.atan2(aimY - head.y, aimX - head.x);
        const startX = head.x + Math.cos(angle) * snake.headRadius * 0.9;
        const startY = head.y + Math.sin(angle) * snake.headRadius * 0.9;
        this.projectiles.push({
          id: `bolt-${this.elapsed.toFixed(2)}-${i}`,
          owner: snake,
          x: startX,
          y: startY,
          px: startX,
          py: startY,
          vx: Math.cos(angle) * CFG.combat.laserBoltSpeed,
          vy: Math.sin(angle) * CFG.combat.laserBoltSpeed,
          life: CFG.combat.laserBoltLife,
          radius: CFG.combat.laserBoltRadius,
          color: '#ff7a96',
          glow: '#ffe0df',
        });
        snake.laserCooldown = CFG.combat.laserCooldown;
        if (this.isNearView(head.x, head.y, 260)) {
          this.particles.burst(startX, startY, '#ffb1c1', 8, {
            angle,
            spread: 0.35,
            speedMin: 40,
            speedMax: 150,
            lifeMax: 0.3,
            type: 'spark',
            sizeMax: 2.4,
          });
          this.camera.addShake(1.5);
          SA.Sound.play('laser');
        }
      }

      for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
        const bolt = this.projectiles[i];
        if (!bolt.owner || !bolt.owner.alive) {
          this.projectiles.splice(i, 1);
          continue;
        }
        bolt.px = bolt.x;
        bolt.py = bolt.y;
        bolt.x += bolt.vx * dt;
        bolt.y += bolt.vy * dt;
        bolt.life -= dt;
        if (bolt.life <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }
        if (
          bolt.x < CFG.world.margin ||
          bolt.y < CFG.world.margin ||
          bolt.x > CFG.world.width - CFG.world.margin ||
          bolt.y > CFG.world.height - CFG.world.margin
        ) {
          this.projectiles.splice(i, 1);
          continue;
        }

        let hit = null;
        for (let s = 0; s < this.snakes.length; s += 1) {
          const victim = this.snakes[s];
          if (!victim.alive || victim === bolt.owner) continue;
          const target = victim.mainHeadHit;
          const d = this._segmentPointDistance(bolt.px, bolt.py, bolt.x, bolt.y, target.x, target.y);
          if (d < bolt.radius + target.r) {
            hit = victim;
            break;
          }
        }
        if (!hit) continue;
        this.projectiles.splice(i, 1);
        if (hit.isShielded || hit.isPhased) {
          if (this.isNearView(hit.x, hit.y, 260)) {
            this.particles.ring(hit.x, hit.y, hit.isShielded ? '#fff0c4' : '#cbb4ff', hit.headRadius, {
              life: 0.35,
              endSize: hit.headRadius * 2.2,
              alpha: 0.55,
            });
          }
          continue;
        }
        if (hit.isIronHead) {
          if (this.isNearView(hit.x, hit.y, 260)) {
            this.particles.burst(hit.x, hit.y, '#f0f8ff', 16, {
              speedMin: 50,
              speedMax: 180,
              lifeMax: 0.5,
              type: 'spark',
              sizeMax: 2.8,
            });
          }
          if (hit.isPlayer) SA.Sound.play('block');
          continue;
        }
        this.killSnake(hit, bolt.owner, 'laser');
      }
    }

    _findLaserTarget(snake) {
      let best = null;
      let bestDistance = CFG.combat.laserRange * CFG.combat.laserRange;
      for (let i = 0; i < this.snakes.length; i += 1) {
        const other = this.snakes[i];
        if (!other.alive || other === snake) continue;
        if (other.isShielded || other.isPhased || other.isIronHead) continue;
        const dx = other.x - snake.x;
        const dy = other.y - snake.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistance) {
          bestDistance = d2;
          best = other;
        }
      }
      return best;
    }

    _segmentPointDistance(ax, ay, bx, by, px, py) {
      const abx = bx - ax;
      const aby = by - ay;
      const lengthSq = abx * abx + aby * aby;
      if (lengthSq <= 0.0001) return U.dist(ax, ay, px, py);
      let t = ((px - ax) * abx + (py - ay) * aby) / lengthSq;
      t = U.clamp01(t);
      return U.dist(ax + abx * t, ay + aby * t, px, py);
    }

    // =====================================================================
    // 食物 / buff 拾取
    // =====================================================================
    _resolvePickups() {
      const world = this.world;
      const snakes = this.snakes;
      for (let s = 0; s < snakes.length; s += 1) {
        const snake = snakes[s];
        if (!snake.alive || snake.isClone) continue;
        const head = snake.nodes[0];
        const heads = [{ x: head.x, y: head.y, r: snake.headRadius }];
        const extras = snake.getExtraHeads();
        for (let h = 0; h < extras.length; h += 1) {
          heads.push({ x: extras[h].x, y: extras[h].y, r: extras[h].r });
        }
        const tailHead = snake.getTailHead ? snake.getTailHead() : null;
        if (tailHead) heads.push({ x: tailHead.x, y: tailHead.y, r: tailHead.r });

        const foods = world.foods;
        for (let i = 0; i < foods.length; i += 1) {
          const food = foods[i];
          if (food.dead) continue;
          if (food.noPlayerPickup && snake.isPlayer) continue;
          let eater = null;
          for (let h = 0; h < heads.length; h += 1) {
            const dx = food.x - heads[h].x;
            const dy = food.y - heads[h].y;
            const range = heads[h].r * 0.85 + food.radius + CFG.food.pickupPadding;
            if (dx * dx + dy * dy <= range * range) { eater = heads[h]; break; }
          }
          if (!eater) continue;
          food.dead = true;
          const pm = snake.perkMods || null;
          snake.applyGrowth(food.growth * (pm ? pm.foodGrowthMul : 1));
          snake.feed(food);
          snake.stats.foodEaten += 1;
          const foodScoreMul = snake.isPlayer ? (CFG.player.foodScoreGainMul || 1) : 1;
          snake.addScore(food.value * (pm ? pm.foodScoreMul : 1) * foodScoreMul, this, false);
          if (this.isNearView(food.x, food.y, 150)) {
            this._foodBurst(food, snake);
          }
          if (snake.isPlayer) {
            SA.Sound.play(food.value > 20 ? 'bigEat' : 'eat', {
              pitch: U.clamp((food.value - 2) / 24, 0, 1),
            });
            if (food.value > 17) {
              this.particles.floater(food.x, food.y - 8, `+${Math.round(food.value * snake.scoreMultiplier)}`, food.color, {
                size: 13,
                life: 0.8,
              });
            }
          }
          snake.hitFlash = Math.max(snake.hitFlash, 0.08);
        }

        const pickups = world.buffPickups;
        for (let i = 0; i < pickups.length; i += 1) {
          const pickup = pickups[i];
          if (pickup.dead) continue;
          let pickupHead = null;
          for (let h = 0; h < heads.length; h += 1) {
            const dx = pickup.x - heads[h].x;
            const dy = pickup.y - heads[h].y;
            const range = heads[h].r + pickup.radius + CFG.buffs.pickupPadding;
            if (dx * dx + dy * dy <= range * range) { pickupHead = heads[h]; break; }
          }
          if (!pickupHead) continue;
          pickup.dead = true;
          snake.addBuff(pickup.def.id, this);
          snake.addScore(12, this, false);
          if (snake.isPlayer) {
            this.particles.burst(pickup.x, pickup.y, pickup.def.color, 12, {
              speedMin: 30,
              speedMax: 160,
              lifeMin: 0.3,
              lifeMax: 0.8,
              sizeMin: 1.5,
              sizeMax: 3.5,
            });
          }
        }
      }
    }

    _foodBurst(food, snake) {
      const isLoot = food.isLoot;
      this.particles.burst(food.x, food.y, food.color, isLoot ? 5 : 3, {
        speedMin: 10,
        speedMax: isLoot ? 90 : 50,
        lifeMin: 0.15,
        lifeMax: 0.5,
        sizeMin: 1,
        sizeMax: isLoot ? 3.3 : 2.2,
        color2: food.glow,
      });
    }

    // =====================================================================
    // 事件 / 击杀 / 重生
    // =====================================================================
    onBuffApplied(snake, def, refreshed) {
      if (!snake || !def) return;
      if (def.id === 'mini' && !snake.isClone) this._spawnClones(snake);
      if (this.isNearView(snake.x, snake.y, 350)) {
        this.particles.ring(snake.x, snake.y, def.color, snake.headRadius, {
          life: 0.7,
          endSize: snake.headRadius * 3.2,
          alpha: 0.55,
          lineWidth: 2.2,
        });
        this.particles.burst(snake.x, snake.y, def.glow || def.color, 16, {
          speedMin: 30,
          speedMax: 160,
          lifeMin: 0.25,
          lifeMax: 0.8,
          sizeMin: 1.2,
          sizeMax: 3.2,
        });
      }
      if (snake.isPlayer) {
        SA.Sound.play(def.kind === 'buff' ? 'buff' : 'debuff');
        this.camera.addShake(def.kind === 'buff' ? 2.2 : 4);
        this.triggerFlash(def.color, def.kind === 'buff' ? 0.12 : 0.22);
        if (this.ui) this.ui.onBuff(snake, def, refreshed);
        if (navigator.vibrate) {
          try { navigator.vibrate(def.kind === 'buff' ? 16 : [35, 30, 45]); } catch (err) { /* noop */ }
        }
      }
    }

    _queueAwakeningRewards(snake, previous, level) {
      if (!snake || !snake.isPlayer || !snake.awakeningClaimed) return;
      for (let l = Math.max(1, previous + 1); l <= level; l += 1) {
        if (snake.awakeningClaimed[l]) continue;
        if (this._perkQueue.some((item) => item && item.level === l)) continue;
        this._perkQueue.push({ level: l });
      }
    }

    _updateNpcUltimates(dt) {
      if (!this.ultimates) return;
      const snakes = this.snakes;
      this._npcCastCooldown = Math.max(0, (this._npcCastCooldown || 0) - dt);
      let activeWindups = 0;
      for (let i = 0; i < snakes.length; i += 1) {
        const n = snakes[i];
        if (n && n.alive && !n.isPlayer && !n.isClone && n.npcUltimateWindup > 0) activeWindups += 1;
      }
      const activeNpcEffects = (this.ultimates.effects || []).filter(
        (effect) => effect.owner && !effect.owner.isPlayer && effect.age < effect.duration
      ).length;
      for (let i = 0; i < snakes.length; i += 1) {
        const npc = snakes[i];
        if (!npc || npc.isPlayer || npc.isClone || !npc.alive || !npc.npcUltimateId) continue;
        npc.npcUltimateCooldown = Math.max(0, (npc.npcUltimateCooldown || 0) - dt);
        npc.npcUltimateDecision = Math.max(0, (npc.npcUltimateDecision || 0) - dt);
        if (npc.npcUltimateWindup > 0) {
          npc.npcUltimateWindup = Math.max(0, npc.npcUltimateWindup - dt);
          if (npc.npcUltimateWindup <= 0) {
            const cd = this.ultimates.castNpcUltimate(npc, npc.npcUltimateTarget);
            npc.npcUltimateCooldown = cd;
          }
          continue;
        }
        if ((npc.awakening || 0) < 1 || npc.npcUltimateCooldown > 0 || npc.npcUltimateDecision > 0) continue;
        if (activeWindups + activeNpcEffects >= 2 || this._npcCastCooldown > 0) {
          npc.npcUltimateDecision = U.randomRange(0.4, 0.9);
          continue;
        }
        npc.npcUltimateDecision = U.randomRange(0.75, 1.65);
        const chance = npc.npcUltimateChance != null ? npc.npcUltimateChance : 0.1;
        if (!U.chance(chance)) continue;
        let best = null;
        let bestDist = 1e9;
        for (let j = 0; j < snakes.length; j += 1) {
          const other = snakes[j];
          if (!other || other === npc || !other.alive || other.isClone) continue;
          const d = U.dist(npc.x, npc.y, other.x, other.y);
          if (d < bestDist && d < 1450) { bestDist = d; best = other; }
        }
        if (!best) continue;
        npc.npcUltimateTarget = best;
        npc.npcUltimateAim = Math.atan2(best.y - npc.y, best.x - npc.x);
        const windup = U.randomRange(0.65, 0.95) * (npc.element === 'atomic' ? 0.78 : 1);
        npc.npcUltimateWindup = windup;
        npc.npcUltimateWindupTotal = windup;
        activeWindups += 1;
        this._npcCastCooldown = 0.95;
        if (this.isNearView(npc.x, npc.y, 760)) {
          this.camera.addShake(2);
          if (SA.Sound && SA.Sound.play) SA.Sound.play('npcWarn');
          this.particles.ring(npc.x, npc.y, npc.npcUltimateColors ? npc.npcUltimateColors.a : '#8fe6ff', npc.headRadius * 1.4, {
            life: 0.55, endSize: 180, alpha: 0.45, lineWidth: 2,
          });
        }
      }
    }

    activateUltimate() {
      const ok = this.ultimates ? this.ultimates.activate() : false;
      if (ok && this.input && this.input.rumble) this.input.rumble(0.48, 0.22, 100);
      return ok;
    }

    beginUltimatePress() {
      if (!this.ultimates) return false;
      const p = this.player;
      if (p && p.skin && p.skin.ultimateId === 'atomicBreath') return this.ultimates.beginAtomicCharge();
      if (p && p.skin && p.skin.ultimateId === 'tail') return this.ultimates.beginFireCharge();
      return this.activateUltimate();
    }

    endUltimatePress() {
      if (!this.ultimates) return false;
      if (this.player && this.player.skin && this.player.skin.ultimateId === 'tail') return this.ultimates.endFireCharge();
      return this.ultimates.releaseAtomicCharge();
    }

    getUltimateInfo() {
      return this.ultimates ? this.ultimates.getInfo(this.player) : null;
    }

    _openNextPerk() {
      const player = this.player;
      if (!player || !player.alive || this.state !== 'playing') return;
      while (this._perkQueue.length) {
        const item = this._perkQueue.shift();
        const level = item && typeof item === 'object' ? item.level : item;
        const key = item && typeof item === 'object' && item.key ? item.key : `awakening-${level}`;
        if (!level || player.awakeningClaimed[key]) continue;
        const pool = SA.PERK_ORDER.filter((id) => !player.perkSeen[id]);
        if (!pool.length) {
          player.awakeningClaimed[key] = true;
          continue;
        }
        // 洗牌后取 3 个；所有出现过的选项本局不再出现。
        for (let i = pool.length - 1; i > 0; i -= 1) {
          const j = (Math.random() * (i + 1)) | 0;
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
        const ids = pool.slice(0, 3);
        for (const id of ids) player.perkSeen[id] = true;
        const choices = ids.map((id) => SA.getPerk(id)).filter(Boolean);
        if (!choices.length) {
          player.awakeningClaimed[key] = true;
          continue;
        }
        this._perkOpen = true;
        this._activePerk = { level, key, ids };
        this.state = 'perk';
        this.input.setEnabled(false);
        if (player.breathActive) this._endBreath(player, false);
        if (SA.Sound.setMusicDucked) SA.Sound.setMusicDucked(true);
        const awakenName = SA.Awakening
          ? `${SA.Awakening.nameFor(level)} · ${SA.Awakening.labelFor(level)}阶`
          : `觉醒 ${level} 阶`;
        if (this.ui && this.ui.showPerkChoice) {
          this.ui.showPerkChoice(choices, level, awakenName);
        }
        return;
      }
    }

    selectPerk(id) {
      if (this.state !== 'perk' || !this._activePerk || !this.player) return;
      if (!this._activePerk.ids.includes(id)) return;
      const player = this.player;
      const level = this._activePerk.level || 1;
      const key = this._activePerk.key || `awakening-${level}`;
      const def = player.applyPerk(id, this);
      player.awakeningClaimed[key] = true;
      player.awakeningBranches[level] = id;
      this._activePerk = null;
      this._perkOpen = false;
      this.state = 'playing';
      this.input.reset();
      this.input.setEnabled(true);
      this.lastFrame = performance.now();
      this.accumulator = 0;
      if (SA.Sound.setMusicDucked) SA.Sound.setMusicDucked(false);
      player.spawnShield = Math.max(player.spawnShield, 0.8);
      if (this.ui) {
        this.ui.hidePerkChoice();
        requestAnimationFrame(() => this.ui.restoreTouchControls && this.ui.restoreTouchControls());
        setTimeout(() => this.ui.restoreTouchControls && this.ui.restoreTouchControls(), 150);
        if (def && this.ui.toast) {
          const awakenName = SA.Awakening ? SA.Awakening.nameFor(level) : '觉醒';
          this.ui.toast(`觉醒分支 · ${def.name}`, `${awakenName}：${def.tip}`, {
            tone: 'buff',
            glyph: def.glyph,
            color: def.color,
            duration: 2600,
          });
        }
        this.ui.updateHud(this, true);
      }
      SA.Sound.play('buff');
      if (this._perkQueue.length) this._openNextPerk();
    }

    onPlayerEvolution(snake, stage, previous) {
      if (!snake) return;
      const color = snake.isPlayer && snake.skin ? snake.skin.aura : snake.palette.accent;
      const near = this.isNearView(snake.x, snake.y, 520);
      if (near) {
        this.particles.ring(snake.x, snake.y, color, snake.headRadius * 1.2, {
          life: 0.9,
          endSize: snake.headRadius * (4 + stage * 1.5),
          alpha: 0.66,
          lineWidth: 3,
        });
        this.particles.burst(snake.x, snake.y, color, 22 + stage * 9, {
          speedMin: 40,
          speedMax: 220,
          lifeMin: 0.3,
          lifeMax: 1.2,
          sizeMin: 1.3,
          sizeMax: 4.2,
          color2: snake.isPlayer && snake.skin ? snake.skin.breathA : snake.palette.light,
          gravity: -10,
        });
      }
      if (!snake.isPlayer) return;
      if (SA.Sound) {
        SA.Sound.play('evolution');
        SA.Sound.setMusicIntensity(stage);
        SA.Sound.setMusicTheme(stage);
      }
      const trueGod = stage >= (CFG.evolution.thresholds.length - 1);
      const flashColor = trueGod ? '#fff3bd' : color;
      this.camera.addShake(trueGod ? 34 : stage >= 7 ? 24 : stage >= 6 ? 18 : stage >= 5 ? 13 : 4 + stage * 2.2);
      this.triggerFlash(flashColor, trueGod ? 0.58 : stage >= 7 ? 0.4 : stage >= 6 ? 0.34 : stage >= 5 ? 0.3 : 0.16);
      if (trueGod && near) {
        for (let i = 0; i < 3; i += 1) {
          this.particles.ring(snake.x, snake.y, i % 2 ? '#fff4c8' : '#99fff0', snake.headRadius * 1.5, {
            life: 1.2 + i * 0.22,
            endSize: snake.headRadius * (8 + i * 2.2),
            alpha: 0.72 - i * 0.16,
            lineWidth: 3 - i * 0.55,
          });
        }
        this.chainSurge = {
          start: this.visualTime,
          life: 1.05,
          color: '#ffe6a3',
          strength: 0.9,
        };
      }
      if (snake.perkMods && snake.perkMods.evolveShield > 0) {
        snake.spawnShield = Math.max(snake.spawnShield, snake.perkMods.evolveShield * (snake.perkMods.shieldMul || 1));
      }
      if (this.ui && this.ui.onEvolution) this.ui.onEvolution(snake, stage, previous);
    }

    onPlayerAwakening(snake, level, previous) {
      if (!snake || !snake.isPlayer) return;
      if (level <= previous) return;
      const color = snake.skin ? snake.skin.aura : '#ffd77a';
      this._queueAwakeningRewards(snake, previous, level);
      if (this.ui && this.ui.onAwakening) this.ui.onAwakening(snake, level, previous);
      if (this.isNearView(snake.x, snake.y, 620)) {
        this.particles.ring(snake.x, snake.y, color, snake.headRadius * 1.1, {
          life: 1.05,
          endSize: snake.headRadius * 7.5,
          alpha: 0.8,
          lineWidth: 4,
        });
        this.particles.ring(snake.x, snake.y, '#f4edff', snake.headRadius * 0.7, {
          life: 0.8,
          endSize: snake.headRadius * 4.8,
          alpha: 0.5,
          lineWidth: 2,
        });
      }
      this.camera.addShake(8 + level * 2.4);
      this.triggerFlash(color, 0.16 + level * 0.035);
      if (SA.Sound) {
        SA.Sound.play('evolution');
        if (SA.Sound.setMusicIntensity) SA.Sound.setMusicIntensity(4 + level);
        if (SA.Sound.setMusicTheme) SA.Sound.setMusicTheme(4 + level);
      }
    }

    onPlayerDeEvolution(snake) {
      if (!snake || !snake.isPlayer) return;
      if (SA.Sound.setMusicIntensity) SA.Sound.setMusicIntensity(snake.evolutionStage);
      if (SA.Sound.setMusicTheme) SA.Sound.setMusicTheme(snake.evolutionStage);
    }

    onPlayerStarving(player) {
      if (!player || !player.isPlayer) return;
      if (this.ui && this.ui.onStarving) this.ui.onStarving(player);
      this.camera.addShake(3);
      this.triggerFlash('#d8a15a', 0.1);
    }

    _dragonChargeParticles(player, dt) {
      if (!player || !player.skin) return;
      this._chargeParticleTimer -= dt;
      if (this._chargeParticleTimer > 0) return;
      this._chargeParticleTimer = 0.045;
      const skin = player.skin;
      const mouthX = player.x + Math.cos(player.angle) * player.headRadius * 1.18;
      const mouthY = player.y + Math.sin(player.angle) * player.headRadius * 1.18;
      for (let i = 0; i < 2; i += 1) {
        const angle = Math.random() * U.TAU;
        const radius = player.headRadius * U.randomRange(1.2, 2.9);
        const px = mouthX + Math.cos(angle) * radius;
        const py = mouthY + Math.sin(angle) * radius;
        this.particles.spawn(px, py, {
          vx: (mouthX - px) * 4.4 + U.randomRange(-12, 12),
          vy: (mouthY - py) * 4.4 + U.randomRange(-12, 12),
          life: U.randomRange(0.16, 0.34),
          size: U.randomRange(1, 2.5),
          color: Math.random() < 0.3 ? skin.breathA : skin.aura,
          type: 'spark',
          drag: 1.2,
          additive: true,
        });
      }
    }

    _updateDragonBreath(dt) {
      const player = this.player;
      if (!player || !player.alive) return;
      const D = CFG.dragon;
      // 四条元素龙脉在 30000 分获得专属终极后，龙息让位给终极；曜息龙保留完整吐息。
      const skillId = player.skin && player.skin.ultimateId;
      if (skillId && skillId !== 'breath' && (player.awakening || 0) >= 4) {
        if (player.breathActive) this._endBreath(player, false);
        player.breathCharging = false;
        player.dragonCharge = 0;
        return;
      }

      if (player.breathActive) {
        if (!player.superFun) player.score = Math.max(0, player.score - D.selfScoreDrain * (player.perkMods ? player.perkMods.breathCostMul : 1) * dt);
        this._applyBreathDamage(player, dt);
        this.camera.addShake(player.divine ? 0.65 : player.saint ? 0.5 : 0.35);
        player.breathActiveTime += dt;
        this._breathImpactParticles(player, dt);
        if (!player.superFun && player.score < D.keepScore) {
          this._endBreath(player, true);
          return;
        }
        if (!player.boosting || player.stamina <= 0.5) {
          this._endBreath(player, false);
          return;
        }
        return;
      }

      const canUnlock = player.score >= D.unlockScore
        || (!player.breathLockedOut && player.peakScore >= D.unlockScore && player.score >= D.keepScore);
      if (canUnlock && !player.breathUnlocked) {
        player.breathUnlocked = true;
        player.breathLockedOut = false;
        if (this.ui && this.ui.onBreathReady) this.ui.onBreathReady(player);
      }
      if (player.breathUnlocked && player.score <= D.keepScore) {
        player.breathUnlocked = false;
        player.breathLockedOut = true;
        player.dragonCharge = 0;
        player.breathCharging = false;
        if (this.ui && this.ui.onBreathLocked) this.ui.onBreathLocked(player);
        return;
      }
      if (!player.breathUnlocked) {
        player.dragonCharge = 0;
        player.breathCharging = false;
        return;
      }

      if (player.boosting && player.stamina > 0.5) {
        if (player.dragonCharge <= 0.001) {
          SA.Sound.play('dragonCharge');
          if (this.ui && this.ui.onDragonCharge) this.ui.onDragonCharge(player);
        }
        player.breathCharging = true;
        const chargeTime = D.chargeTime * (player.perkMods ? player.perkMods.chargeMul : 1);
        player.dragonCharge = Math.min(1, player.dragonCharge + dt / Math.max(0.15, chargeTime));
        this._dragonChargeParticles(player, dt);
        if (player.dragonCharge >= 1) this._startBreath(player);
      } else {
        player.breathCharging = false;
        player.dragonCharge = Math.max(0, player.dragonCharge - dt * 3.2);
      }
    }

    _startBreath(player) {
      if (!player || player.breathActive) return;
      const skin = player.skin || SA.PLAYER_SKINS[0];
      player.breathActive = true;
      player.breathCharging = false;
      player.breathActiveTime = 0;
      this._chargeParticleTimer = 0;
      SA.Sound.play('dragonBreath');
      if (SA.Sound.startBreathLoop) SA.Sound.startBreathLoop();
      this.triggerFlash(skin.breathA, 0.28);
      this.camera.addShake(17);
      const head = player.nodes[0];
      const mouthX = head.x + Math.cos(player.angle) * player.headRadius * 1.45;
      const mouthY = head.y + Math.sin(player.angle) * player.headRadius * 1.45;
      this.particles.ring(mouthX, mouthY, skin.breathA, player.headRadius, {
        life: 0.65,
        endSize: player.headRadius * 5,
        alpha: 0.7,
        lineWidth: 3,
      });
      this.particles.burst(mouthX, mouthY, skin.breathB, 32, {
        speedMin: 120,
        speedMax: 430,
        angle: player.angle,
        spread: CFG.dragon.halfAngle,
        lifeMin: 0.2,
        lifeMax: 0.8,
        sizeMin: 1.2,
        sizeMax: 3.4,
        color2: skin.breathA,
        type: 'spark',
        drag: 0.8,
      });
      if (this.ui && this.ui.onDragonBreathStart) this.ui.onDragonBreathStart(player);
    }

    _endBreath(player, exhausted) {
      if (!player) return;
      const wasActive = player.breathActive;
      player.breathActive = false;
      player.breathCharging = false;
      player.dragonCharge = 0;
      player.breathActiveTime = 0;
      player.breathSteamTimer = CFG.dragon.steamTime;
      player.atomicState = 'idle';
      player.atomicHolding = false;
      player.atomicCharge = 0;
      player.atomicBeamTime = 0;
      if (SA.Sound.stopBreathLoop) SA.Sound.stopBreathLoop();
      if (wasActive) {
        this._spawnSteam(player, 22);
        this.camera.addShake(5);
      }
      if (exhausted) {
        player.breathUnlocked = false;
        player.breathLockedOut = true;
        if (this.ui && this.ui.onBreathLocked) this.ui.onBreathLocked(player);
      }
      if (this.ui && this.ui.onBreathEnd) this.ui.onBreathEnd(player, exhausted);
    }

    _spawnSteam(player, count) {
      if (!player || !player.nodes || !player.nodes.length) return;
      const colors = ['#f6fbf6', '#dcebe3', '#ffffff', '#cbdcd4'];
      count = Math.max(count, 34);
      for (let i = 0; i < count; i += 1) {
        const node = player.nodes[U.randomInt(0, player.nodes.length - 1)] || player;
        this.particles.spawn(node.x + U.randomRange(-player.headRadius, player.headRadius), node.y + U.randomRange(-player.headRadius, player.headRadius), {
          vx: U.randomRange(-26, 26),
          vy: U.randomRange(-58, -12),
          life: U.randomRange(0.65, 1.5),
          size: U.randomRange(3, 8),
          color: colors[i % colors.length],
          type: 'spark',
          drag: 1.1,
          alpha: 0.56,
        });
      }
    }

    _breathImpactParticles(player, dt) {
      this._breathParticleTimer = (this._breathParticleTimer || 0) - dt;
      if (this._breathParticleTimer > 0) return;
      this._breathParticleTimer = 0.06;
      if (!player.skin) return;
      const fx = Math.cos(player.angle);
      const fy = Math.sin(player.angle);
      const mouthX = player.x + fx * player.headRadius * 1.6;
      const mouthY = player.y + fy * player.headRadius * 1.6;
      for (let i = 0; i < 3; i += 1) {
        const t = Math.random() * CFG.dragon.range * 0.65;
        const spread = U.randomRange(-0.35, 0.35) * t * 0.12;
        this.particles.spawn(mouthX + fx * t - fy * spread, mouthY + fy * t + fx * spread, {
          vx: fx * U.randomRange(120, 420) + U.randomRange(-50, 50),
          vy: fy * U.randomRange(120, 420) + U.randomRange(-50, 50),
          life: U.randomRange(0.18, 0.48),
          size: U.randomRange(1, 2.8),
          color: i % 2 ? player.skin.breathA : player.skin.breathB,
          type: 'spark',
          additive: true,
          drag: 0.8,
        });
      }
    }

    _applyBreathDamage(player, dt) {
      const D = CFG.dragon;
      const head = player.nodes[0];
      const pm = player.perkMods || {};
      const range = D.range * (pm.breathRangeMul || 1);
      const half = D.halfAngle * (pm.breathAngleMul || 1);
      const tickScore = D.npcScorePerTick * (pm.breathDamageMul || 1);
      const tickSegments = D.npcSegmentPerTick * (pm.breathDamageMul || 1);
      const victims = this.snakes.filter((snake) => snake && !snake.isPlayer && snake.alive);
      for (let v = 0; v < victims.length; v += 1) {
        const victim = victims[v];
        if (!victim.alive) continue;
        let hitNode = null;
        for (let i = 0; i < victim.nodes.length; i += 2) {
          const node = victim.nodes[i];
          const dx = node.x - head.x;
          const dy = node.y - head.y;
          const dist = Math.hypot(dx, dy);
          if (dist > range || dist < 1) continue;
          const angle = Math.atan2(dy, dx);
          const width = half + Math.atan2(victim.radius, Math.max(80, dist)) * 0.72;
          if (Math.abs(U.angleDelta(player.angle, angle)) <= width) {
            hitNode = node;
            break;
          }
        }
        if (!hitNode) {
          victim.breathTickTimer = 0;
          continue;
        }

        victim.breathTickTimer = (victim.breathTickTimer || 0) + dt;
        victim.hitFlash = 0.6;
        victim.wallFlash = Math.max(victim.wallFlash, 0.5);
        while (victim.breathTickTimer >= D.npcTickInterval && victim.alive) {
          victim.breathTickTimer -= D.npcTickInterval;
          victim.score = Math.max(0, victim.score - tickScore);
          victim.segments = Math.max(CFG.snake.minSegments, victim.segments - tickSegments);
          if (victim.targetNodeCount !== victim.nodes.length) victim.syncNodeCount();
          if (this.isNearView(hitNode.x, hitNode.y, 320)) {
            this.particles.burst(hitNode.x, hitNode.y, player.skin ? player.skin.breathB : '#ffb14b', 8, {
              speedMin: 30,
              speedMax: 140,
              lifeMin: 0.16,
              lifeMax: 0.4,
              sizeMin: 1,
              sizeMax: 3,
              color2: player.skin ? player.skin.breathA : '#fff0b8',
              type: 'spark',
              additive: true,
            });
            this.particles.floater(hitNode.x, hitNode.y - victim.headRadius, `-${Math.round(tickScore)}`, player.skin ? player.skin.breathA : '#fff0b8', {
              size: 11,
              vy: -28,
              life: 0.55,
            });
          }
          if (victim.score <= 0) {
            this.killSnake(victim, player, 'breath', { noScore: true });
          }
        }
      }
    }

    _spawnClones(owner, options) {
      if (!owner || !owner.alive || owner.isClone) return;
      const o = options || {};
      const permanent = !!o.permanent;
      const T = SA.BUFF_TUNING && SA.BUFF_TUNING.mini ? SA.BUFF_TUNING.mini : { count: 2, segments: 14, girth: 0.5 };
      for (const old of this.clones.filter((c) => c.cloneOwner === owner && !!c.perkClone === permanent)) old.alive = false;
      this.clones = this.clones.filter((c) => c.alive);
      const bonus = owner.perkMods ? owner.perkMods.cloneBonus || 0 : 0;
      const count = o.count || ((T.count || 2) + (permanent ? 0 : bonus));
      for (let i = 0; i < count; i += 1) {
        const side = i % 2 ? 1 : -1;
        const angle = owner.angle + side * (Math.PI / 2 + 0.28);
        const dist = owner.headRadius * 5 + 90 + i * 24;
        const x = U.clamp(owner.x + Math.cos(angle) * dist, CFG.world.margin + 40, CFG.world.width - CFG.world.margin - 40);
        const y = U.clamp(owner.y + Math.sin(angle) * dist, CFG.world.margin + 40, CFG.world.height - CFG.world.margin - 40);
        const clone = new SA.Snake({
          isClone: true,
          cloneOwner: owner,
          name: '小分身',
          title: '幻影',
          x,
          y,
          angle: owner.angle + side * 0.3,
          segments: T.segments || 14,
          girth: T.girth || 0.5,
          skin: owner.skin || null,
          speedScale: 1.72,
          turnScale: 1.55,
          palette: owner.palette,
          headStyle: owner.headStyle,
          pattern: owner.pattern,
          eyeGlow: owner.eyeGlow,
          aggression: 0,
          score: 0,
          spawnShield: 1.2,
          perkClone: permanent,
        });
        clone.evolutionStage = owner.evolutionStage;
        clone.trueGod = !!owner.trueGod;
        clone.evolutionProgress = owner.evolutionProgress;
        clone.peakScore = owner.peakScore;
        clone.awakening = owner.awakening || 0;
        clone._applyEvolutionVisual(owner.evolutionStage, owner.evolutionProgress);
        clone.palette = owner.palette;
        clone.eyeGlow = owner.eyeGlow;
        clone.headStyle = owner.headStyle;
        if (owner.evolutionStage >= 7) clone.headStyle = 'divine';
        else if (owner.evolutionStage >= 6) clone.headStyle = 'saint';
        else if (owner.evolutionStage >= 5) clone.headStyle = 'loong';
        this.snakes.push(clone);
        this.clones.push(clone);
      }
      this.camera.addShake(2.5);
      if (this.isNearView(owner.x, owner.y, 420)) {
        this.particles.ring(owner.x, owner.y, '#8fe6ff', owner.headRadius, {
          life: 0.65,
          endSize: owner.headRadius * 4,
          alpha: 0.6,
          lineWidth: 2,
        });
      }
      SA.Sound.play('buff');
    }

    spawnPerkClones(owner, count) {
      if (!owner || !owner.alive) return;
      this._spawnClones(owner, { permanent: true, count: Math.max(1, count || 3) });
    }

    _updateClones(dt) {
      if (!this.clones.length) return;
      for (let i = 0; i < this.clones.length; i += 1) {
        const clone = this.clones[i];
        if (!clone || !clone.alive) continue;
        const owner = clone.cloneOwner;
        if (!owner || !owner.alive || (!clone.perkClone && !owner.hasBuff('mini'))) {
          clone.alive = false;
          continue;
        }
        if (clone.evolutionStage !== owner.evolutionStage || clone.awakening !== owner.awakening) {
          clone.evolutionStage = owner.evolutionStage;
          clone.trueGod = !!owner.trueGod;
          clone.evolutionProgress = owner.evolutionProgress;
          clone.peakScore = owner.peakScore;
          clone.awakening = owner.awakening || 0;
          clone._applyEvolutionVisual(owner.evolutionStage, owner.evolutionProgress);
          clone.palette = owner.palette;
          clone.eyeGlow = owner.eyeGlow;
          clone.headStyle = owner.headStyle;
          if (owner.evolutionStage >= 7) clone.headStyle = 'divine';
          else if (owner.evolutionStage >= 6) clone.headStyle = 'saint';
          else if (owner.evolutionStage >= 5) clone.headStyle = 'loong';
        }
        const side = i % 2 ? 1 : -1;
        const fx = Math.cos(owner.angle);
        const fy = Math.sin(owner.angle);
        const nx = -fy;
        const ny = fx;
        const back = owner.headRadius * 1.2 + 30 + i * 10;
        const targetX = owner.x - fx * back + nx * side * (owner.headRadius * 4 + 90);
        const targetY = owner.y - fy * back + ny * side * (owner.headRadius * 4 + 90);
        const dx = targetX - clone.x;
        const dy = targetY - clone.y;
        const dist = Math.hypot(dx, dy);
        clone.setDesiredAngle(Math.atan2(dy, dx));
        clone.wantBoost = dist > 260 || owner.boosting;
      }
      this.clones = this.clones.filter((c) => c && c.alive);
    }

    _sameSide(a, b) {
      if (!a || !b) return false;
      if (a === b) return true;
      if (a.isClone && a.cloneOwner === b) return true;
      if (b.isClone && b.cloneOwner === a) return true;
      if (a.isClone && b.isClone && a.cloneOwner === b.cloneOwner) return true;
      return false;
    }

    killSnake(victim, killer, cause, options) {
      if (!victim || !victim.alive) return;
      const o = options || {};
      if (this.ultimates && this.ultimates.onKill) this.ultimates.onKill(killer, victim, cause);
      if (victim.isClone) {
        victim.alive = false;
        victim.deathAt = this.elapsed;
        const bodyPoints = victim.nodes.map((node) => ({ x: node.x, y: node.y }));
        const colors = [victim.palette.base, victim.palette.light, victim.palette.accent, victim.palette.belly, '#8fe6ff'];
        this.world.dropLoot(bodyPoints, colors, Math.max(8, Math.round(victim.segments * 0.6)), 1.0, { noPlayerPickup: true });
        if (this.isNearView(victim.x, victim.y, 360)) {
          this.particles.burst(victim.x, victim.y, '#8fe6ff', 22, {
            speedMin: 25, speedMax: 170, lifeMin: 0.2, lifeMax: 0.7, sizeMin: 1, sizeMax: 3.2, color2: '#e0fbff', type: 'spark', additive: true,
          });
          this.camera.addShake(2.4);
        }
        const owner = victim.cloneOwner;
        if (owner && owner.alive && owner.perkMods && owner.perkMods.cloneShield > 0) {
          owner.spawnShield = Math.max(owner.spawnShield, owner.perkMods.cloneShield * (owner.perkMods.shieldMul || 1));
        }
        this.clones = this.clones.filter((c) => c !== victim);
        return;
      }
      if (this._tryVoidDodge(victim, killer, cause)) return;
      const wasSnakeKing = !!victim.isSnakeKing;
      if (wasSnakeKing) {
        this.snakeKing = null;
        this._kingTimer = this._randomEventDelay(CFG.events.snakeKing.respawnDelay);
        this._removeWorldEvent('snake-king', 'beheaded');
      }
      victim.alive = false;
      victim.deathAt = this.elapsed;
      victim.deathCause = cause;
      if (victim.isPlayer && this.input && this.input.rumble) {
        this.input.rumble(1, 0.82, 650);
      } else if (killer && killer.isPlayer && this.input && this.input.rumble) {
        this.input.rumble(victim.isSnakeKing ? 0.95 : 0.56, victim.isSnakeKing ? 0.62 : 0.26, victim.isSnakeKing ? 260 : 110);
      }
      victim.lastKiller = killer || null;
      let bonus = 0;
      if (killer && killer !== victim && killer.alive) {
        if (o.noScore) {
          killer.kills += 1;
        } else {
          bonus = killer.addKill(victim, this);
        }
      }
      // 击杀带正面 buff 的蛇，继承其剩余正面增益（诅咒不继承）。
      if (killer && killer !== victim && killer.alive && !killer.isClone) {
        const inherited = [];
        for (const buffId of Object.keys(victim.activeBuffs || {})) {
          const remaining = victim.activeBuffs[buffId];
          if (!remaining || remaining <= 0) continue;
          const def = SA.getBuff(buffId);
          if (!def || def.kind !== 'buff') continue;
          const transferDuration = killer.perkMods && killer.perkMods.inheritFull ? def.duration : remaining;
          killer.addBuff(buffId, this, { duration: transferDuration, silent: false });
          inherited.push(def.name);
        }
        if (inherited.length && killer.isPlayer && this.ui && this.ui.toast) {
          this.ui.toast('继承增益', inherited.slice(0, 4).join(' · '), {
            tone: 'buff',
            glyph: '继',
            color: killer.skin ? killer.skin.breathB : '#8fe6ff',
            duration: 2200,
          });
        }
      }

      if (killer && killer.isPlayer && killer.alive && killer.perkMods && killer.perkMods.killShield > 0) {
        killer.spawnShield = Math.max(killer.spawnShield, killer.perkMods.killShield * (killer.perkMods.shieldMul || 1));
      }
      if (killer && killer.isPlayer && killer.alive && killer.perkMods && killer.perkMods.killRush) {
        killer.killRushTimer = Math.max(killer.killRushTimer || 0, killer.perkMods.killRush);
      }

      const divineBodyKill = !!(killer && killer !== victim && killer.alive && killer.evolutionStage >= 7 && killer.score >= 40000 && cause === 'body');
      // 真神龙的技能裁决：所有由真神龙造成的技能击杀都跳过 NPC 复活队列。
      // 玩家死亡仍走原有的“保留 1/4 积分重生”，获胜条件不会被改写。
      const trueGodKill = !!(
        killer && killer !== victim && killer.alive && killer.trueGod &&
        !victim.isPlayer && cause !== 'body'
      );
      const permanentKill = divineBodyKill || trueGodKill;
      if (!victim.isPlayer) {
        this.defeated.push({
          name: victim.name,
          score: Math.max(0, Math.floor(victim.score)),
          kills: victim.kills,
          length: victim.displayLength,
          color: victim.palette.base,
          title: victim.title || '游猎者',
          alive: false,
          permanent: permanentKill,
          isPlayer: false,
        });
        if (this.defeated.length > 24) this.defeated.shift();
      }

      const bodyPoints = victim.nodes.map((node) => ({ x: node.x, y: node.y }));
      const dropCount = U.clamp(
        Math.round(CFG.combat.killDropsBase + victim.segments * CFG.combat.killDropsPerSegment),
        10,
        CFG.combat.killDropMax
      );
      const segmentNorm = U.clamp01(
        (victim.segments - CFG.npc.minSegments) /
        Math.max(1, CFG.snake.maxSegments - CFG.npc.minSegments)
      );
      const scoreNorm = U.clamp01(victim.score / 30000);
      const sizeNorm = Math.max(segmentNorm, scoreNorm);
      // 尸体食物尺寸与单块积分都随体型线性提升；大蛇爆得更粗、更值钱。
      const lootScale = 0.65 + sizeNorm * 1.35;
      const lootValueScale = lootScale;
      const lootOptions = { lootScale, lootValueScale };
      const colors = [
        victim.palette.base,
        victim.palette.light,
        victim.palette.accent,
        victim.palette.belly,
        '#ffe5af',
      ];
      if (this.world.dropLootAlongBody) this.world.dropLootAlongBody(bodyPoints, colors, dropCount, 1.2, lootOptions);
      else this.world.dropLoot(bodyPoints, colors, dropCount, 1.2, lootOptions);
      this.world.dropLoot([{ x: victim.x, y: victim.y }], colors, Math.ceil(dropCount * 0.22), 1.6, lootOptions);

      const near = this.isNearView(victim.x, victim.y, 420);
      if (near) {
        this.particles.burst(victim.x, victim.y, victim.palette.accent, 34, {
          speedMin: 50,
          speedMax: 260,
          lifeMin: 0.3,
          lifeMax: 1.1,
          sizeMin: 1.4,
          sizeMax: 4.5,
          color2: victim.palette.base,
          gravity: 20,
        });
        this.particles.ring(victim.x, victim.y, victim.palette.light, victim.headRadius, {
          life: 0.8,
          endSize: victim.headRadius * 5,
          alpha: 0.8,
          lineWidth: 3,
        });
        this.camera.addShake(5 + Math.min(7, victim.radius * 0.25));
      }

      const now = performance.now();
      const relevant = near || (killer && killer.isPlayer) || victim.isPlayer;
      if (relevant) {
        if (victim.isPlayer) {
          SA.Sound.play('death');
        } else if (now - this.lastKillSoundAt > 130) {
          this.lastKillSoundAt = now;
          SA.Sound.play('kill');
        }
      }

      if (victim.isPlayer) {
        victim.fireCharging = false;
        victim.fireCharge = 0;
        if (victim.breathActive) this._endBreath(victim, false);
        SA.Sound.stopBreathLoop();
        this.playerDeath = { killer: killer || null, cause };
        this.playerDeaths += 1;
        this.input.setEnabled(false);
        victim.score = this.developerMode
          ? Math.max(0, Math.floor(Number(this.devRespawnScore) || 0))
          : Math.max(0, Math.floor(victim.score * (CFG.player.respawnScoreKeep || 0.25)));
        victim.peakScore = victim.score;
        this.triggerFlash('#ff3f4f', 0.42);
        this.camera.addShake(16);
        if (this.ui && this.ui.toast) {
          const keepText = '积分保留 1/4';
          this.ui.toast('重伤重生', `${keepText} · ${Math.round(victim.score)} 分，即将在随机位置复活`, {
            tone: 'info', glyph: '烬', color: '#ffb36b', duration: 2400,
          });
        }
        this._schedulePlayerRespawn(victim);
      } else if (!o.noRespawn && !permanentKill && !wasSnakeKing) {
        this.respawnQueue.push({
          timer: U.randomRange(CFG.npc.respawnMin, CFG.npc.respawnMax),
        });
      }

      if (this.ui && !o.silent) {
        this.ui.onKill({
          killer,
          victim,
          cause,
          causeLabel: CAUSE_LABELS[cause] || '致命绞杀',
          bonus,
          permanent: permanentKill,
          trueGodKill,
          isSnakeKing: wasSnakeKing,
          isPlayerKill: !!(killer && killer.isPlayer),
          isPlayerDown: victim.isPlayer,
          isNpcFight: !(killer && killer.isPlayer) && !victim.isPlayer,
        });
      }
    }

    _schedulePlayerRespawn(player) {
      if (!player) return;
      this._playerRespawnPending = true;
      if (this._playerRespawnTimeout) clearTimeout(this._playerRespawnTimeout);
      const delay = Math.max(180, (CFG.player.respawnDelay || 0.75) * 1000);
      this._playerRespawnTimeout = window.setTimeout(() => {
        this._playerRespawnTimeout = null;
        if (this.state === 'playing' || this.state === 'paused') this.respawnPlayer(player);
      }, delay);
    }

    respawnPlayer(player) {
      if (!player || player.alive) return;
      const point = this._findSpawnPoint(900, false, [1600, 4200]);
      player.x = point.x;
      player.y = point.y;
      player.angle = U.randomRange(-Math.PI, Math.PI);
      player.alive = true;
      player.deathAt = 0;
      player.deathCause = null;
      player.lastKiller = null;
      player.score = this.developerMode
        ? Math.max(0, Math.floor(Number(this.devRespawnScore) || 0))
        : Math.max(0, Math.floor(player.score));
      player.peakScore = player.score;
      player.activeBuffs = Object.create(null);
      player.breathActive = false;
      player.breathCharging = false;
      player.voidDodgeFx = 0;
      player.fireBurnTimer = 0;
      player.fireBurnDps = 0;
      player.fireBurnSource = null;
      player.atomicState = 'idle';
      player.atomicHolding = false;
      player.atomicCharge = 0;
      player.atomicBeamTime = 0;
      player.ultimateCooldown = 0;
      player.ultimateCooldownTotal = 0;
      player.ultimateWindup = 0;
      player.boosting = false;
      player.wantBoost = false;
      player.staminaMax = CFG.player.staminaMax;
      player.stamina = player.staminaMax;
      player.staminaLocked = false;
      player.satiety = player.satietyMax || CFG.hunger.max;
      player.noFoodTime = 0;
      player.starving = false;
      const pm = player.perkMods || {};
      player.spawnShield = Math.max(CFG.player.spawnShield || 1.5, pm.respawnShield || 0) * (pm.shieldMul || 1);
      player.respawnSpeedTimer = pm.respawnRush || 0;
      player.syncNodeCount(true);
      player._initBody();
      player._updateEvolution(this);
      this._syncPlayerElement(player);
      this._applySpecialMode(player, true);
      this.bodyHash.build(this.snakes);
      this.camera.snapTo(player);
      this.input.reset();
      this.input.setEnabled(true);
      this._playerRespawnPending = false;
      this.state = 'playing';
      if (this.ui) {
        this.ui.toast('涅槃再临', '已在随机猎场位置复活 · 护盾展开', {
          tone: 'buff', glyph: '生', color: '#8dffd0', duration: 2600,
        });
        this.ui.updateHud(this, true);
      }
      SA.Sound.play('spawn');
    }

    _updateRespawns(dt) {
      if (!this.respawnQueue.length) return;
      for (let i = this.respawnQueue.length - 1; i >= 0; i -= 1) {
        const entry = this.respawnQueue[i];
        entry.timer -= dt;
        if (entry.timer > 0) continue;
        this.respawnQueue.splice(i, 1);
        if (this.snakes.filter((s) => s && !s.isPlayer && !s.isClone && s.alive).length < this.npcTargetCount()) {
          this.spawnNpc({ initial: false });
        }
      }
    }

    _cleanupDead() {
      this.snakes = this.snakes.filter((snake) => snake.alive || snake.isPlayer);
      this._lastNpcCount = this.snakes.filter((s) => !s.isPlayer && !s.isClone && s.alive).length;
    }

    // =====================================================================
    // 计分板 / 工具
    // =====================================================================
    getChronoMultiplier(target) {
      let multiplier = 1;
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake || snake === target || !snake.alive) continue;
        if (snake.hasBuff('chrono')) multiplier *= SA.BUFF_TUNING.chrono.otherSpeed;
      }
      return Math.max(0.52, multiplier);
    }

    getLeaderboard() {
      const list = this.snakes.filter((snake) => snake && snake.alive && !snake.isClone);
      if (this.player && !list.includes(this.player)) list.push(this.player);
      list.sort((a, b) => b.score - a.score);
      return list.map((snake, index) => ({
        snake,
        rank: index + 1,
        isPlayer: snake.isPlayer,
        name: snake.name,
        score: Math.floor(snake.score),
        kills: snake.kills,
        length: snake.displayLength,
        color: snake.palette.base,
        title: snake.title,
        alive: snake.alive,
      }));
    }

    getPlayerRank() {
      const board = this.getLeaderboard();
      const found = board.find((entry) => entry.isPlayer);
      return found ? found.rank : board.length + 1;
    }

    isNearView(x, y, padding) {
      if (!this.camera) return true;
      const view = this.camera.viewBounds(padding || 0);
      return x >= view.left && x <= view.right && y >= view.top && y <= view.bottom;
    }

    triggerFlash(color, alpha) {
      this.flashColor = color || '#ff5f66';
      this.flashAlpha = Math.max(this.flashAlpha, alpha || 0.2);
    }

    giveBuff(id) {
      if (!this.player || !this.player.alive) return false;
      return this.player.addBuff(id, this);
    }

    setPausedByUser() {
      this.pause();
    }

    get aliveNpcs() {
      return this.snakes.filter((s) => s && !s.isPlayer && !s.isClone && s.alive);
    }

    get currentLeader() {
      const board = this.getLeaderboard();
      return board.length ? board[0] : null;
    }
  }

  SA.Game = Game;
})();
