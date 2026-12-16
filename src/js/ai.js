/*
 * ai.js — NPC 蛇的感知与决策（强化版）。
 *
 * 设计目标：在“连续空间 + 多蛇混战 + 大体型 + 墙壁 / 边界侵蚀 + buff / 进化阶段”
 * 的条件下，做一个尽量接近经典强贪吃蛇 AI 的混合决策器。它参考了网格贪吃蛇里
 * 的几类主流思路，并做了连续空间适配：
 *
 *   1. 哈密顿 / 空间填充思想 → 连续空间里没有固定回路，改用“局部占据栅格 +
 *      BFS 连通域 + 距离近似”来评估“我还能活动多大空间”，避免被敌方身体和
 *      边界围死（对应网格 AI 的 flood-fill / 自陷检测）。
 *   2. A* / BFS 寻路思想 → 每次思考从蛇头做一次有上限的 BFS，得到可食用资源的
 *      “真实绕行距离”和“第一段转向”，而不是只看直线距离（食物在身体墙后面时
 *      不会被无脑撞墙）。
 *   3. 束搜索 / rollout → 先生成多目标的候选航向做浅层推演，再对最有希望的几条
 *      做深层多步推演；推演里会同时考虑敌方蛇头未来轨迹、敌方身体拖尾、边界反弹。
 *   4. minimax / 危险时空地图 → 对每条附近的敌蛇预测未来若干帧的蛇头位置，
 *      并把它“过去经过的位置”当作会持续存在的身体拖尾，做“时间对齐”的碰撞判断：
 *      我们早到 = 切线封路，我们迟到 = 撞上敌方身体。
 *   5. Voronoi / 领地控制 → 用局部 BFS 面积 + 多方向余量（openness）近似“我控制
 *      的活动空间”，空间被压缩时优先回到自己的身体 / 蛇尾附近保命。
 *   6. 围猎与诱饵 → 预判目标蛇头的未来落点，绕到侧前方用身体封住航线（切线），
 *      目标贴边时加成（逼边）；多个 NPC 会通过轻量共享登记表从不同侧包夹。
 *
 * 并且专门利用了本作独特的机制：
 *   - 蛇头撞到敌方身体才会死；头对头本身不致命（除非对方有铁颚 / 副首 / 尾首）。
 *     因此“敌方蛇头”不是绝对威胁，“敌方身体”才是；有铁颚 / 虚化时甚至能穿身强攻。
 *   - 自己的蛇身不会撞死自己，所以“贴着自己的身体绕圈 / 跟尾”是安全的保命手段。
 *   - 击杀收益远大于吃食物（45 + 17% 受害者积分 + 1.6 × 段数），所以会主动围猎。
 *
 * 性能约束：
 *   - 所有 16 条 NPC 共享一份“食物空间索引”，避免每条蛇每次思考都扫描 2000+ 食物。
 *   - 每次思考只做一次局部身体扫描；碰撞推演走局部哈希；空间评估走小栅格 + 上限 BFS。
 *   - 按设备（手机 / 低特效 / 120 帧）分档；并按实测思考耗时自适应升降采样量。
 *   - 每帧只做低成本的“应急避险”，不重复做完整思考。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;
  const W = CFG.world;
  const SC = CFG.snake;
  const TAU = U.TAU;

  // 敌方蛇头未来轨迹的预测步长（秒）。0.12 × 8 ≈ 0.96 秒的“时空危险地图”。
  const PRED_DT = 0.12;
  // 最多同时详细跟踪的威胁数量（更远的只做粗略关注）。
  const MAX_THREATS = 7;
  // 局部身体哈希单元尺寸（像素）。
  const BODY_HASH_CELL = 96;
  // 共享食物索引的单元尺寸（像素）。
  const FOOD_CELL = 340;

  const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const clamp = U.clamp;
  const clamp01 = U.clamp01;
  const dist = U.dist;

  // ==========================================================================
  // 模块级共享缓存 1：食物空间索引
  // 16 条 NPC 共用。任何一条蛇思考时触发“过期重建”，其余蛇直接复用。
  // ==========================================================================
  const foodGrid = {
    game: null,
    cells: new Map(),
    builtAt: -1,
    count: -1,
  };

  function rebuildFoodGrid(game) {
    foodGrid.cells.clear();
    foodGrid.game = game;
    foodGrid.builtAt = game && game.elapsed ? game.elapsed : 0;
    foodGrid.count = 0;
    const world = game && game.world;
    if (!world || !world.foods) return;
    const foods = world.foods;
    for (let i = 0; i < foods.length; i += 1) {
      const food = foods[i];
      if (!food || food.dead) continue;
      const cx = (food.x / FOOD_CELL) | 0;
      const cy = (food.y / FOOD_CELL) | 0;
      const key = cx * 128 + cy;
      let bucket = foodGrid.cells.get(key);
      if (!bucket) {
        bucket = [];
        foodGrid.cells.set(key, bucket);
      }
      bucket.push(food);
      foodGrid.count += 1;
    }
  }

  function ensureFoodGrid(game) {
    if (!game || !game.world) return;
    const t = game.elapsed || 0;
    const foods = game.world.foods;
    const stale = !foodGrid.game || foodGrid.game !== game || t < foodGrid.builtAt ||
      t - foodGrid.builtAt > 0.22 || Math.abs((foods ? foods.length : 0) - foodGrid.count) > 120;
    if (stale) rebuildFoodGrid(game);
  }

  /** 查询附近食物，写入复用数组 out（避免每次思考创建新数组）。 */
  function queryFoodsNear(x, y, radius, out) {
    out.length = 0;
    if (!foodGrid.cells.size) return out;
    const minX = ((x - radius) / FOOD_CELL) | 0;
    const maxX = ((x + radius) / FOOD_CELL) | 0;
    const minY = ((y - radius) / FOOD_CELL) | 0;
    const maxY = ((y + radius) / FOOD_CELL) | 0;
    for (let cx = minX; cx <= maxX; cx += 1) {
      const base = cx * 128;
      for (let cy = minY; cy <= maxY; cy += 1) {
        const bucket = foodGrid.cells.get(base + cy);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const food = bucket[i];
          if (!food || food.dead) continue;
          out.push(food);
        }
      }
    }
    return out;
  }

  // ==========================================================================
  // 模块级共享缓存 2：轻量“围猎协同登记表”
  // 让多条 NPC 不会都从同一侧切同一个目标，而是分成左右两翼包夹。
  // ==========================================================================
  const huntBoard = {
    game: null,
    time: 0,
    map: new Map(),
  };

  function huntBoardTick(game) {
    const t = game.elapsed || 0;
    if (huntBoard.game !== game || t < huntBoard.time - 0.5) {
      huntBoard.map.clear();
      huntBoard.game = game;
    }
    huntBoard.time = t;
    // 惰性清理过期登记，避免长局累积。
    if (huntBoard.map.size > 48) {
      huntBoard.map.forEach((entry, key) => {
        if (!entry || t - entry.at > 3) huntBoard.map.delete(key);
      });
    }
  }

  /** 同一目标已有猎手时选择相反侧；否则随机，或由目标转向 / 贴墙方向决定。 */
  function pickFlankSide(brain, target) {
    const snake = brain.snake;
    let balance = 0;
    let partners = 0;
    huntBoard.map.forEach((entry) => {
      if (!entry || entry.targetId !== target.id) return;
      if (entry.snakeId === snake.id) return;
      if (huntBoard.time - entry.at > 3) return;
      balance += entry.side;
      partners += 1;
    });
    if (partners > 0) return balance >= 0 ? -1 : 1;
    // 目标正在朝哪边转？从转向反侧切过去更容易封住航线。
    const turn = U.angleDelta(target.angle, Number.isFinite(target.desiredAngle) ? target.desiredAngle : target.angle);
    if (Math.abs(turn) > 0.22) return turn > 0 ? -1 : 1;
    return Math.random() < 0.5 ? -1 : 1;
  }

  function registerHunt(brain, target, side) {
    const snake = brain.snake;
    huntBoard.map.set(`${snake.id}:${target.id}`, {
      snakeId: snake.id,
      targetId: target.id,
      side,
      at: huntBoard.time,
    });
  }

  // ==========================================================================
  // 主脑
  // ==========================================================================
  class AIBrain {
    constructor(snake, options) {
      const o = options || {};
      this.snake = snake;

      // ---- 性格 ----------------------------------------------------------
      this.aggression = clamp01(o.aggression == null ? 0.5 : o.aggression);
      this.grudge = Math.random() * 0.8;                 // 对玩家的执念（0~0.8）
      this.riskTolerance = 0.55 + this.aggression * 0.7 + Math.random() * 0.2;
      this.huntBias = 0.3 + this.aggression * 0.75 + Math.random() * 0.2;
      this.boostBoldness = 0.32 + Math.random() * 0.5;
      this.sight = CFG.npc.aiSightBase + this.aggression * CFG.npc.aiSightAggression;

      // ---- 决策节拍 ------------------------------------------------------
      this.thinkInterval = U.randomRange(CFG.npc.aiThinkMin, CFG.npc.aiThinkMax) * (SA.IS_MOBILE ? 1.12 : 1);
      this._baseThinkInterval = this.thinkInterval;
      this.decisionTimer = U.randomRange(0.02, this.thinkInterval);

      // ---- 计划输出（每帧被 update 使用）---------------------------------
      this.planAngle = Number.isFinite(snake.angle) ? snake.angle : 0;
      this.baseAngle = this.planAngle;
      this.planBoost = false;
      this.mode = 'wander';
      this.target = null;
      this.urgency = 0;
      this.lastPathRisk = 0;
      this.lastThinkMs = 0;

      // ---- 漫游 / 闪避状态 ----------------------------------------------
      this.wanderAngle = U.normalizeAngle(snake.angle + U.randomRange(-1.2, 1.2));
      this.wanderTimer = U.randomRange(1.5, 4.2);
      this.avoidSide = Math.random() < 0.5 ? -1 : 1;
      this.avoidSideTimer = U.randomRange(1.5, 4);
      this.dodgeTimer = 0;
      this.dodgeSide = this.avoidSide;
      this.huntTimer = 0;
      this.huntCooldown = 0;

      // ---- 感知缓存（全部复用，避免每帧分配）-----------------------------
      this._grid = {
        cs: 0, n: 0, half: 0, ox: 0, oy: 0,
        occ: null, cache: null, dist: null, queue: null,
      };
      this._hash = { cs: BODY_HASH_CELL, x0: 0, y0: 0, cells: new Map() };
      this._bucketPool = [];
      this._nearBody = [];
      this._threats = [];
      this._zones = [];
      this._goals = [];
      this._foods = [];
      this._attackPts = [];
      for (let i = 0; i < 8; i += 1) this._attackPts.push({ x: 0, y: 0, r: 0, cap: false });
      this._candidates = [];
      for (let i = 0; i < 26; i += 1) {
        this._candidates.push({
          angle: 0, goal: null, score: 0, stage: 0, death: false, deathT: 0,
          soft: 0, wall: 0, turn: 0, cut: 0, leafX: 0, leafY: 0, goalDist: 0,
        });
      }
      this._top = [];
      this._path = new Float32Array(12 * 4);
      this._profile = {};
      this._state = {};
      this._avoid = { turn: 0, urgency: 0, dodgeBoost: false };
      this._ea = { game: null, colSelf: 0, vx: 0, vy: 0, speed: 0, look: 0 };
      this._scanCtx = null;
      this._thinkCost = 0.7;
      this._quality = 1;
      this._budgetMs = 1.2;
      this._warned = false;
      this._game = null;
      this._searchCount = 0;

      // ---- 运动学 / 能力（每次思考刷新）---------------------------------
      this._planSpeed = CFG.npc.baseSpeed;
      this._planTurn = SC.turnBase;
      this._bodyCollider = 10;
      this._bodyImmune = false;
      this._headImmune = false;
      this._vulnerable = true;
      this._turnRadius = 60;
      this._bodyCoverTime = 1.2;
      this._attackMain = false;
      this._attackMainR = 0;
      this._attackExtras = 0;
      this._attackTail = false;
      this._canKill = false;
      this._huntTarget = null;
      this._huntAmbush = 0;

      // ---- 供调试 / 测试读取的只读快照 ----------------------------------
      this.debugInfo = {
        mode: 'wander', thinkCost: 0, quality: 1, rank: 0, space: 1,
        prey: null, cut: 0, candidates: 0, traps: 0,
      };

      // 绑定一次回调，避免每帧创建闭包。
      this._onBodyNear = this._onBodyNear.bind(this);
      this._onAvoidBody = this._onAvoidBody.bind(this);
    }

    // =====================================================================
    // 每帧入口：思考节流 + 连续应急避险 + 输出控制量
    // =====================================================================
    update(game, dt) {
      const snake = this.snake;
      if (!snake.alive || !game) return;

      this.avoidSideTimer -= dt;
      if (this.avoidSideTimer <= 0) {
        this.avoidSideTimer = U.randomRange(2, 5);
        this.avoidSide = Math.random() < 0.5 ? -1 : 1;
      }
      this.huntCooldown = Math.max(0, this.huntCooldown - dt);
      this.huntTimer = Math.max(0, this.huntTimer - dt);
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      this.urgency = Math.max(0, this.urgency - dt * 2.2);

      this.decisionTimer -= dt;
      if (this.decisionTimer <= 0) {
        const t0 = nowMs();
        try {
          this._think(game);
        } catch (err) {
          // 单条 AI 的异常不应该拖垮整局：回退到“保持当前朝向 + 急转避障”。
          if (!this._warned) {
            this._warned = true;
            if (window.console && console.warn) console.warn('[AI] 决策回退：', err && err.message ? err.message : err);
          }
          this._fallbackPlan();
        }
        const cost = nowMs() - t0;
        this.lastThinkMs = cost;
        this._sampleCost(cost);
        this.decisionTimer = this.thinkInterval + Math.random() * 0.04;
      }

      // 连续避障每帧都做：计划是 6~10Hz 的，但身体和敌方蛇头是逐帧移动的。
      const emergency = this._continuousAvoidance(game);
      let angle = U.normalizeAngle(this.planAngle + emergency.turn);
      if (this.dodgeTimer > 0) {
        // 已经选定闪避侧时短暂保持，避免在威胁两侧来回抖。
        angle = U.normalizeAngle(angle + this.dodgeSide * 0.3);
      }
      snake.turnAssist = emergency.urgency > 0.74 || this.dodgeTimer > 0
        ? 1.65
        : emergency.urgency > 0.36 ? 1.32 : 1;
      snake.setDesiredAngle(angle);

      const canBoost = snake.stamina > 18 && !snake.staminaLocked;
      let wantBoost = this.planBoost;
      if (emergency.dodgeBoost) wantBoost = true;
      if (emergency.urgency > 0.8) wantBoost = false;   // 生死关头先把弯转过来
      if (snake.stamina < 22) wantBoost = false;
      snake.wantBoost = wantBoost && canBoost;
    }

    _fallbackPlan() {
      this.planAngle = this.snake.angle;
      this.planBoost = false;
      this.mode = 'fallback';
    }

    // =====================================================================
    // 思考主流程
    // =====================================================================
    _think(game) {
      this._game = game;
      const profile = this._buildProfile(game);
      const state = this._state;

      this._evaluateBasicState(game, state);
      this._estimateKinematics(state);
      this._prepareGrid(profile);
      this._scanBodies(game, profile);
      this._markWalls();
      this._bfsSpace(game, profile, state);
      this._collectThreats(game, profile);
      this._collectHazards(game);
      this._buildGoals(game, state, profile);

      const best = this._search(game, state, profile);
      this._applyPlan(best, game, state, profile);

      this.debugInfo.mode = this.mode;
      this.debugInfo.rank = state.rank;
      this.debugInfo.space = Math.round(state.spaceNorm * 100) / 100;
      this.debugInfo.prey = this.target ? this.target.name : null;
      this.debugInfo.thinkCost = Math.round(this._thinkCost * 1000) / 1000;
      this.debugInfo.quality = Math.round(this._quality * 100) / 100;
      this.debugInfo.traps = state.trapped ? 1 : 0;
      this.debugInfo.candidates = this._searchCount || 0;
    }

    /** 根据设备 / 帧率 / 实测耗时，决定本次思考的采样量。 */
    _buildProfile(game) {
      const p = this._profile;
      const mobile = !!SA.IS_MOBILE;
      const perf = !!(game && (game.lowFx || game.performanceMode));
      const q = this._quality;

      p.mobile = mobile;
      p.gridCell = mobile ? 56 : 44;
      p.radius = Math.round((mobile ? 1080 : 1380) * (0.9 + q * 0.1));
      p.hashRadius = p.radius + 120;
      p.maxNearEntries = mobile ? 900 : 1700;
      p.bfsCap = mobile ? 520 : 900;
      p.primaryCands = Math.max(4, Math.round((mobile ? 6 : 7) * q));
      p.secondaryCands = Math.max(2, Math.round((mobile ? 3 : 4) * q));
      p.tertiaryCands = Math.max(2, Math.round((mobile ? 2 : 3) * q));
      p.deepCount = Math.max(2, Math.round((mobile ? 2 : (perf ? 3 : 4)) * q));
      p.steps1 = mobile ? 2 : 3;
      p.dt1 = 0.16;
      p.steps2 = mobile ? 5 : (perf ? 6 : 7);
      p.dt2 = 0.1;
      p.predSteps = mobile ? 6 : 8;
      p.sight = this.sight;
      p.horizon = p.steps1 * p.dt1;
      p.deepHorizon = p.steps2 * p.dt2;
      p.budgetMs = mobile ? 0.6 : (perf ? 0.8 : 0.95);
      this._budgetMs = p.budgetMs;
      return p;
    }

    _sampleCost(cost) {
      this._thinkCost = this._thinkCost * 0.8 + cost * 0.2;
      const budget = this._budgetMs || 1.2;
      const mobile = !!SA.IS_MOBILE;
      if (this._thinkCost > budget * 1.25) {
        this._quality = Math.max(0.55, this._quality * 0.9);
        if (mobile) this.thinkInterval = Math.min(this._baseThinkInterval * 1.3, this.thinkInterval * 1.05);
      } else if (this._thinkCost < budget * 0.55) {
        this._quality = Math.min(1.0, this._quality * 1.05);
        this.thinkInterval = Math.max(this._baseThinkInterval * 0.85, this.thinkInterval * 0.985);
      }
    }

    // =====================================================================
    // 局势评估（排名 / 体型 / 体力 / 阶段），不涉及空间查询，成本极低
    // =====================================================================
    _evaluateBasicState(game, state) {
      const snake = this.snake;
      let alive = 0;
      let rank = 1;
      let avgScore = 0;
      const snakes = game.snakes;
      for (let i = 0; i < snakes.length; i += 1) {
        const other = snakes[i];
        if (!other || !other.alive || other.isClone) continue;
        alive += 1;
        avgScore += Math.max(0, other.score || 0);
        if (other !== snake && (other.score || 0) > (snake.score || 0)) rank += 1;
      }
      avgScore = alive > 0 ? avgScore / alive : 0;

      state.alive = alive;
      state.rank = rank;
      state.leader = alive > 2 && rank === 1;
      state.underdog = rank >= Math.max(2, Math.ceil(alive * 0.7));
      state.avgScore = avgScore;
      state.relScore = avgScore > 1 ? (snake.score || 0) / avgScore : 1;
      state.sizeT = clamp01(((snake.segments || 20) - 26) / 170);
      state.scoreT = clamp01((snake.score || 0) / 20000);
      state.stage = snake.evolutionStage || 0;
      state.weak = (snake.score || 0) < 600 && state.alive > 2;
      state.stamina = snake.stamina;
      state.staminaT = snake.staminaMax > 0 ? snake.stamina / snake.staminaMax : 1;
      state.foodNeed = clamp01(1.05 - state.relScore * 0.55);
      state.invulnerable = !!(snake.spawnShield > 0.05 || snake.isPhased || snake.isIronHead);
      // 攻击性会随 buff / 局势漂移：更强的武器更敢打，领跑者更保守，体力见底更怂。
      let aggressionNow = this.aggression +
        (snake.hasBuff('phase') ? 0.24 : 0) +
        (snake.hasBuff('ironhead') ? 0.3 : 0) +
        (snake.hasBuff('frenzy') ? 0.12 : 0) +
        (snake.hasBuff('triple') || snake.hasBuff('twin') ? 0.2 : 0) +
        (snake.hasBuff('tailhead') ? 0.06 : 0) -
        (state.leader ? 0.12 : 0) -
        (state.staminaT < 0.22 ? 0.12 : 0) -
        (state.weak ? 0.1 : 0);
      state.aggressionNow = clamp01(aggressionNow);
      state.spaceNorm = 0.5;
      state.trapped = false;
      state.cramped = false;
      state.nearestThreat = Infinity;
      state.nearestAttack = Infinity;
      state.threatPressure = 0;
    }

    /** 预估速度 / 转向 / 免疫 / 攻击能力。 */
    _estimateKinematics(state) {
      const snake = this.snake;
      const speed = snake.speed > 20 ? snake.speed : (snake.isPlayer ? CFG.player.baseSpeed : CFG.npc.baseSpeed);
      const turn = snake.turnRate > 0.2 ? snake.turnRate : SC.turnBase;
      const boosted = snake.boosting ? (snake.isPlayer ? CFG.player.boostMultiplier : CFG.npc.boostMultiplier) : 1;
      this._planSpeed = speed;
      // 推演时略高于普通转向（危机会开 turnAssist），但不能过于乐观。
      this._planTurn = turn * 1.12;
      this._turnRadius = speed / Math.max(0.4, turn);
      this._bodyCollider = snake.headRadius * 0.84;
      this._bodyImmune = !!(snake.spawnShield > 0.05 || snake.isPhased || snake.isIronHead);
      this._headImmune = !!(snake.spawnShield > 0.05 || snake.isPhased || snake.isIronHead);
      this._vulnerable = !this._bodyImmune;
      this._attackMain = !!snake.isIronHead;
      this._attackMainR = snake.headRadius * 0.84 * 0.95;
      this._attackExtras = Math.min(4, snake.extraHeadCount || 0);
      this._attackTail = !!snake.hasTailHead;
      this._canKill = this._attackMain || this._attackExtras > 0 || this._attackTail;
      this._bodyLength = Math.max(1, (snake.nodes.length - 1) * snake.spacing);
      this._bodyCoverTime = clamp(this._bodyLength / Math.max(80, speed), 0.4, 6);
      this._boostedSpeed = speed * boosted;
      state.headRadius = snake.headRadius;
    }

    // =====================================================================
    // 局部空间感知：占据栅格 + 身体哈希 + 有限 BFS
    // =====================================================================
    _prepareGrid(profile) {
      const cs = profile.gridCell;
      const half = Math.ceil(profile.radius / cs);
      const n = half * 2 + 1;
      const g = this._grid;
      if (g.n !== n || g.cs !== cs) {
        g.cs = cs;
        g.n = n;
        g.half = half;
        g.occ = new Uint8Array(n * n);
        g.cache = new Int16Array(n * n);
        g.dist = new Int16Array(n * n);
        g.queue = new Int32Array(n * n);
      } else {
        g.occ.fill(0);
      }
      g.cache.fill(-1);
      g.dist.fill(-1);
      g.ox = this.snake.x - half * cs;
      g.oy = this.snake.y - half * cs;
    }

    /** 一次扫描附近身体节点：填充平面列表 + 局部哈希（精确碰撞）+ 占据栅格（空间评估）。 */
    _scanBodies(game, profile) {
      if (!game.forEachNearbyBody) return;
      const h = this._hash;
      h.cells.clear();
      h.x0 = this.snake.x - profile.hashRadius;
      h.y0 = this.snake.y - profile.hashRadius;
      const near = this._nearBody;
      near.length = 0;
      const ctx = this._scanCtx || (this._scanCtx = {});
      ctx.near = near;
      ctx.h = h;
      ctx.pool = this._bucketPool;
      ctx.used = 0;
      ctx.g = this._grid;
      ctx.idx = 0;
      ctx.game = game;
      ctx.self = this.snake;
      ctx.bodyImmune = this._bodyImmune;
      ctx.cell = profile.gridCell;
      ctx.maxEntries = profile.maxNearEntries;
      ctx.headCol = this._bodyCollider;
      game.forEachNearbyBody(this.snake.x, this.snake.y, profile.hashRadius, this._onBodyNear);
    }

    _onBodyNear(entry) {
      const ctx = this._scanCtx;
      if (!ctx || !entry) return;
      const near = ctx.near;
      if (near.length >= ctx.maxEntries) return;
      if (!entry.snake || entry.snake === ctx.self || !entry.snake.alive) return;
      if (!entry.node || entry.index < 2) return; // 只有 index >= 2 的身体节点能撞死蛇头
      if (ctx.game._sameSide && ctx.game._sameSide(ctx.self, entry.snake)) return;
      near.push(entry);

      // 局部哈希：用于推演中的精确身体碰撞。
      const cs = BODY_HASH_CELL;
      const cx = ((entry.node.x - ctx.h.x0) / cs) | 0;
      const cy = ((entry.node.y - ctx.h.y0) / cs) | 0;
      if (cx < 0 || cy < 0 || cx > 63 || cy > 63) return;
      const key = cx * 64 + cy;
      let bucket = ctx.h.cells.get(key);
      if (!bucket) {
        if (ctx.used >= ctx.pool.length) ctx.pool.push([]);
        bucket = ctx.pool[ctx.used];
        ctx.used += 1;
        bucket.length = 0;
        ctx.h.cells.set(key, bucket);
      }
      bucket.push(entry);

      // 占据栅格：身体抽稀一半即可（身体节点间距很小，栅格又比节点粗）。
      if ((ctx.idx & 1) === 0 && !ctx.bodyImmune) {
        this._markOccCircle(
          entry.node.x,
          entry.node.y,
          entry.radius + ctx.headCol + ctx.cell * 0.5
        );
      }
      ctx.idx += 1;
    }

    _markOccCircle(x, y, radius) {
      const g = this._grid;
      if (!g.occ) return;
      const cs = g.cs;
      const minCx = Math.max(0, Math.floor((x - radius - g.ox) / cs));
      const maxCx = Math.min(g.n - 1, Math.floor((x + radius - g.ox) / cs));
      const minCy = Math.max(0, Math.floor((y - radius - g.oy) / cs));
      const maxCy = Math.min(g.n - 1, Math.floor((y + radius - g.oy) / cs));
      if (minCx > maxCx || minCy > maxCy) return;
      const r2 = radius * radius;
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const row = cy * g.n;
        const cellY = g.oy + cy * cs + cs * 0.5 - y;
        const yy = cellY * cellY;
        for (let cx = minCx; cx <= maxCx; cx += 1) {
          const cellX = g.ox + cx * cs + cs * 0.5 - x;
          if (cellX * cellX + yy <= r2) g.occ[row + cx] = 1;
        }
      }
    }

    _markWalls() {
      const g = this._grid;
      if (!g.occ) return;
      const margin = W.margin + this.snake.headRadius * 0.5;
      const cs = g.cs;
      // 局部栅格完全位于地图内部时直接跳过，省掉每帧 n² 的无效扫描。
      if (g.ox >= margin && g.oy >= margin &&
        g.ox + g.n * cs <= W.width - margin && g.oy + g.n * cs <= W.height - margin) return;
      for (let cy = 0; cy < g.n; cy += 1) {
        const row = cy * g.n;
        const y = g.oy + cy * cs + cs * 0.5;
        const yWall = y < margin || y > W.height - margin;
        for (let cx = 0; cx < g.n; cx += 1) {
          if (yWall) {
            g.occ[row + cx] = 1;
            continue;
          }
          const x = g.ox + cx * cs + cs * 0.5;
          if (x < margin || x > W.width - margin) g.occ[row + cx] = 1;
        }
      }
    }

    /**
     * 蛇头出发的有限宽度 BFS：
     *   - 访问格数 ≈ 可活动空间面积（撞到上限说明空间开阔）；
     *   - dist 数组顺便提供食物 / buff 的“真实绕行距离”和方向。
     */
    _bfsSpace(game, profile, state) {
      const g = this._grid;
      if (!g.occ) return;
      const snake = this.snake;
      const n = g.n;
      const cs = g.cs;
      let sx = Math.floor((snake.x - g.ox) / cs);
      let sy = Math.floor((snake.y - g.oy) / cs);
      if (sx < 0) sx = 0; else if (sx >= n) sx = n - 1;
      if (sy < 0) sy = 0; else if (sy >= n) sy = n - 1;
      let start = sy * n + sx;
      // 头格被保守标记时，向附近找一个空起点。
      if (g.occ[start] === 1) {
        let found = -1;
        for (let r = 1; r <= 3 && found < 0; r += 1) {
          for (let dx = -r; dx <= r && found < 0; dx += 1) {
            for (let dy = -r; dy <= r && found < 0; dy += 1) {
              const cx = sx + dx;
              const cy = sy + dy;
              if (cx < 0 || cy < 0 || cx >= n || cy >= n) continue;
              if (g.occ[cy * n + cx] === 0) found = cy * n + cx;
            }
          }
        }
        if (found < 0) {
          state.spaceNorm = 0;
          state.trapped = true;
          state.cramped = true;
          state.spaceArea = 0;
          return;
        }
        start = found;
      }

      const q = g.queue;
      let head = 0;
      let tail = 0;
      q[tail] = start;
      tail += 1;
      g.dist[start] = 0;
      const cap = profile.bfsCap;
      let visited = 0;
      while (head < tail && visited < cap) {
        const idx = q[head];
        head += 1;
        visited += 1;
        const cx = idx % n;
        const cy = (idx - cx) / n;
        const nd = g.dist[idx] + 1;
        if (cx > 0) {
          const ni = idx - 1;
          if (g.dist[ni] < 0 && g.occ[ni] === 0) { g.dist[ni] = nd; q[tail] = ni; tail += 1; }
        }
        if (cx < n - 1) {
          const ni = idx + 1;
          if (g.dist[ni] < 0 && g.occ[ni] === 0) { g.dist[ni] = nd; q[tail] = ni; tail += 1; }
        }
        if (cy > 0) {
          const ni = idx - n;
          if (g.dist[ni] < 0 && g.occ[ni] === 0) { g.dist[ni] = nd; q[tail] = ni; tail += 1; }
        }
        if (cy < n - 1) {
          const ni = idx + n;
          if (g.dist[ni] < 0 && g.occ[ni] === 0) { g.dist[ni] = nd; q[tail] = ni; tail += 1; }
        }
      }

      state.spaceArea = visited * cs * cs;
      state.spaceOpen = visited >= cap;
      const ref = Math.PI * Math.pow(this._turnRadius * 2.2 + snake.headRadius * 2.0, 2);
      state.spaceRef = clamp(ref, 4.0e4, 2.6e5);
      state.spaceNorm = state.spaceOpen ? 1 : clamp01(state.spaceArea / state.spaceRef);
      state.headClear = this._clearancePx(snake.x, snake.y);
      state.trapped = !state.spaceOpen && state.spaceNorm < 0.55;
      state.cramped = state.headClear < snake.headRadius * 1.6 + 12 || state.spaceNorm < 0.34;
    }

    /**
     * 到最近障碍（身体 / 墙）的近似余量，单位像素。
     * 环扫描 + 本次思考内的格子缓存：绝大多数查询只需 1~2 圈就命中。
     */
    _clearancePx(x, y) {
      const g = this._grid;
      if (!g.occ || !g.n) return 240;
      const n = g.n;
      const cs = g.cs;
      const cx = Math.floor((x - g.ox) / cs);
      const cy = Math.floor((y - g.oy) / cs);
      if (cx < 0 || cy < 0 || cx >= n || cy >= n) return 260;
      const ci = cy * n + cx;
      const cached = g.cache[ci];
      if (cached >= 0) return cached;
      if (g.occ[ci] === 1) {
        g.cache[ci] = 0;
        return 0;
      }
      const maxRing = 4;
      let result = maxRing * cs;
      for (let r = 1; r <= maxRing; r += 1) {
        const top = cy - r;
        const bottom = cy + r;
        const left = cx - r;
        const right = cx + r;
        let hit = false;
        for (let d = -r; d <= r; d += 1) {
          const xx = cx + d;
          if (xx >= 0 && xx < n) {
            if (top >= 0 && g.occ[top * n + xx] === 1) { hit = true; break; }
            if (bottom < n && g.occ[bottom * n + xx] === 1) { hit = true; break; }
          }
        }
        if (!hit) {
          for (let d = -r; d <= r; d += 1) {
            const yy = cy + d;
            if (yy >= 0 && yy < n) {
              if (left >= 0 && g.occ[yy * n + left] === 1) { hit = true; break; }
              if (right < n && g.occ[yy * n + right] === 1) { hit = true; break; }
            }
          }
        }
        if (hit) {
          result = Math.max(0, (r - 0.6) * cs);
          break;
        }
      }
      g.cache[ci] = result;
      return result;
    }

    /** 局部身体哈希精确碰撞：蛇头中心 vs 敌方身体节点。 */
    _collisionAt(x, y) {
      if (this._bodyImmune) return false;
      const h = this._hash;
      if (!h.cells.size) return false;
      const cs = h.cs;
      const cx = ((x - h.x0) / cs) | 0;
      const cy = ((y - h.y0) / cs) | 0;
      const col = this._bodyCollider;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const bucket = h.cells.get((cx + ox) * 64 + (cy + oy));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i += 1) {
            const entry = bucket[i];
            const dx = x - entry.node.x;
            const dy = y - entry.node.y;
            const rr = col + entry.radius;
            if (dx * dx + dy * dy <= rr * rr) return true;
          }
        }
      }
      return false;
    }

    // =====================================================================
    // 时空威胁：敌方蛇头 / 副首 / 尾首的未来轨迹
    // =====================================================================
    _collectThreats(game, profile) {
      const threats = this._threats;
      threats.length = 0;
      const snake = this.snake;
      const range = Math.min(2100, profile.radius + 240);
      const snakes = game.snakes;
      for (let i = 0; i < snakes.length; i += 1) {
        const other = snakes[i];
        if (!other || other === snake || !other.alive) continue;
        if (game._sameSide && game._sameSide(snake, other)) continue;
        const d = dist(snake.x, snake.y, other.x, other.y);
        if (d > range) continue;

        const steps = profile.predSteps;
        const futX = new Float32Array(steps + 1);
        const futY = new Float32Array(steps + 1);
        const futA = new Float32Array(steps + 1);
        let x = other.x;
        let y = other.y;
        let a = Number.isFinite(other.angle) ? other.angle : 0;
        let v = other.speed > 20 ? other.speed : (other.isPlayer ? CFG.player.baseSpeed : CFG.npc.baseSpeed);
        const w = other.turnRate > 0.2 ? other.turnRate : SC.turnBase;
        const targetA = Number.isFinite(other.desiredAngle) ? other.desiredAngle : a;
        futX[0] = x;
        futY[0] = y;
        futA[0] = a;
        const margin = W.margin + other.headRadius * 0.5;
        for (let k = 1; k <= steps; k += 1) {
          const da = U.angleDelta(a, targetA);
          const maxStep = w * PRED_DT;
          a = U.normalizeAngle(a + clamp(da, -maxStep, maxStep));
          x += Math.cos(a) * v * PRED_DT;
          y += Math.sin(a) * v * PRED_DT;
          // 边界反弹近似（NPC 会被世界柔和弹回）。
          if (x < margin) { x = margin; if (Math.cos(a) < 0) a = U.normalizeAngle(Math.PI - a); }
          else if (x > W.width - margin) { x = W.width - margin; if (Math.cos(a) > 0) a = U.normalizeAngle(Math.PI - a); }
          if (y < margin) { y = margin; if (Math.sin(a) < 0) a = -a; }
          else if (y > W.height - margin) { y = W.height - margin; if (Math.sin(a) > 0) a = -a; }
          futX[k] = x;
          futY[k] = y;
          futA[k] = a;
        }

        const threat = {
          snake: other,
          dist: d,
          speed: v,
          steps,
          futX,
          futY,
          futA,
          headR: other.headRadius * 0.84,
          mainR: other.isIronHead ? other.headRadius * 0.84 * 0.95 : 0,
          extraOffsets: null,
          tail: null,
        };
        // 副首：记录相对头部的位置偏移，未来按预测头姿旋转，近似其时空轨迹。
        const extraCount = other.extraHeadCount || 0;
        if (extraCount > 0 && other.getExtraHeads) {
          const extras = other.getExtraHeads();
          if (extras && extras.length) {
            const list = [];
            const hR = other.headRadius;
            for (let e = 0; e < extras.length; e += 1) {
              const ex = extras[e];
              // 从实际坐标反推相对偏移，避免和 snake.js 的排布公式强耦合。
              const dx = ex.x - other.x;
              const dy = ex.y - other.y;
              list.push({
                lateral: -Math.sin(other.angle) * dx + Math.cos(other.angle) * dy,
                back: -(Math.cos(other.angle) * dx + Math.sin(other.angle) * dy),
                r: ex.r * CFG.combat.extraHeadKillRadius,
                hR,
              });
            }
            threat.extraOffsets = list;
          }
        }
        if (other.hasTailHead && other.getTailHead) {
          const tail = other.getTailHead();
          if (tail) {
            threat.tail = {
              x: tail.x,
              y: tail.y,
              r: tail.r * CFG.combat.tailHeadKillRadius,
            };
          }
        }
        threats.push(threat);
      }
      if (threats.length > MAX_THREATS) {
        threats.sort((a, b) => a.dist - b.dist);
        threats.length = MAX_THREATS;
      }
      // 汇总威胁压力，供目标选择使用。
      let nearest = Infinity;
      let nearestAttack = Infinity;
      for (let i = 0; i < threats.length; i += 1) {
        const th = threats[i];
        if (th.dist < nearest) nearest = th.dist;
        const attack = th.mainR > 0 || th.tail || th.extraOffsets;
        if (attack && th.dist < nearestAttack) nearestAttack = th.dist;
      }
      const state = this._state;
      state.nearestThreat = nearest;
      state.nearestAttack = nearestAttack;
      state.threatPressure = clamp01(1 - nearest / 720) * (nearestAttack < 460 ? 1.15 : 0.55);
    }

    /** 玩家龙息 / 终极技能留下的危险区域。 */
    _collectHazards(game) {
      const zones = this._zones;
      zones.length = 0;
      const ult = game.ultimates;
      const effects = ult && ult.effects;
      if (!effects || !effects.length) return;
      for (let i = 0; i < effects.length; i += 1) {
        const fx = effects[i];
        if (!fx) continue;
        let r = 0;
        let lethal = false;
        if (fx.kind === 'roots' || fx.kind === 'scales') r = fx.radius;
        else if (fx.kind === 'tail') { r = fx.radius; lethal = true; }
        else if (fx.kind === 'shed') { r = fx.radius; lethal = true; }
        if (r > 0) zones.push({ x: fx.x, y: fx.y, r, lethal });
      }
    }

    /**
     * 时间对齐的敌方攻击判定：给定我方未来位置(x,y)与时间t，
     * 返回 0（安全）/ 0~1（软风险）/ 2（命中致命攻击）。
     */
    _attackDangerAt(threat, x, y, t) {
      const idx = Math.min(threat.steps, Math.max(0, Math.round(t / PRED_DT)));
      const fx = threat.futX[idx];
      const fy = threat.futY[idx];
      const selfR = this._bodyCollider * 0.82;
      let danger = 0;
      if (threat.mainR > 0) {
        const dx = x - fx;
        const dy = y - fy;
        const d = Math.sqrt(dx * dx + dy * dy);
        const kill = threat.mainR + selfR;
        if (d < kill + 5) return 2;
        if (d < kill + 55) danger = (kill + 55 - d) / 55;
      }
      const extras = threat.extraOffsets;
      if (extras) {
        const ca = Math.cos(threat.futA[idx]);
        const sa = Math.sin(threat.futA[idx]);
        for (let i = 0; i < extras.length; i += 1) {
          const eo = extras[i];
          const ex = fx - ca * eo.back - sa * eo.lateral;
          const ey = fy - sa * eo.back + ca * eo.lateral;
          const dx = x - ex;
          const dy = y - ey;
          const d = Math.sqrt(dx * dx + dy * dy);
          const kill = eo.r + selfR;
          if (d < kill + 4) return 2;
          if (d < kill + 42) {
            const soft = (kill + 42 - d) / 42;
            if (soft > danger) danger = soft;
          }
        }
      }
      if (threat.tail) {
        const dx = x - threat.tail.x;
        const dy = y - threat.tail.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const kill = threat.tail.r + selfR;
        if (d < kill + 4) return 2;
      }
      return danger;
    }

    // =====================================================================
    // 围猎目标选择与拦截点规划
    // =====================================================================
    _pickHuntGoal(game, state, profile) {
      const snake = this.snake;
      const threats = this._threats;
      let best = null;
      for (let i = 0; i < threats.length; i += 1) {
        const th = threats[i];
        const other = th.snake;
        if (!other || !other.alive || other.isClone) continue;
        if (other.spawnShield > 0 || other.isPhased || other.isIronHead) continue; // 打不死的不追
        if (th.dist > this.sight * 1.2) continue;

        const killValue = 45 + Math.min(1800, (other.score || 0) * 0.17) + (other.segments || 20) * 1.6;
        let value = killValue;
        if (other.isPlayer) value *= 1.15 + this.grudge * 0.35;    // 对玩家有执念
        if (this._hasPositiveBuff(other)) value *= 1.12;           // 带 buff 的更“肥”
        if ((other.evolutionStage || 0) >= 5) value *= 1.08;
        const wallGap = Math.min(
          other.x - W.margin, other.y - W.margin,
          W.width - W.margin - other.x, W.height - W.margin - other.y
        );
        const pin = wallGap < 900 ? 1 + (1 - wallGap / 900) * 0.32 : 1;  // 逼边加成
        let danger = 1;
        if (other.extraHeadCount > 0) danger *= 1.45;
        if (other.hasTailHead) danger *= 1.12;
        if ((other.segments || 20) > snake.segments + 80) danger *= 1.25;

        const plan = this._planIntercept(other, th, state, profile);
        let base = (value / 480) / (1 + th.dist / 560) * pin / danger;
        if (!plan.feasible) base *= 0.3;
        else base *= 0.55 + plan.quality * 0.9;
        if (state.leader) base *= 0.82;        // 领跑者不轻易犯险
        if (state.underdog) base *= 1.18;      // 落后者更愿意搏命
        if (state.weak) base *= 0.6;
        if (state.invulnerable) base *= 1.25;  // 无敌 / 铁头 / 虚化时更强硬
        if (base < 0.07) continue;
        if (!best || base > best.base) {
          best = {
            kind: 'hunt',
            base,
            util: base,
            x: plan.x,
            y: plan.y,
            angle: plan.angle,
            dist: plan.dist,
            targetSnake: other,
            flank: plan.flank,
            wallPin: wallGap < 760,
            quality: plan.quality,
          };
        }
      }
      if (!best) {
        this._huntTarget = null;
        return null;
      }
      // 诱饵 / 伏击判断：敌蛇未来的航线是否本来就会撞上我们现在的身体。
      best.ambush = this._ambushScore(best.targetSnake);
      this._huntTarget = best.targetSnake;
      this._huntAmbush = best.ambush;
      registerHunt(this, best.targetSnake, best.flank);
      return best;
    }

    /**
     * 计算拦截点：遍历目标未来轨迹，找到“我们能比它早到、且身体能在它到达时封住”的落点。
     * 经典做法是把目标未来位置当成移动靶，按“我方绕行距离 / 速度”反推到达时间。
     */
    _planIntercept(other, threat, state, profile) {
      const plan = this._planOut || (this._planOut = { feasible: false, x: 0, y: 0, angle: 0, dist: 0, flank: 1, quality: 0 });
      plan.feasible = false;
      if (!threat || !threat.futX) return plan;
      const snake = this.snake;
      const v = Math.max(80, this._planSpeed);
      const cutLead = 0.22 + state.sizeT * 0.18 + snake.radius * 0.004;
      let bestCost = Infinity;
      let bestIndex = -1;
      for (let k = 2; k <= threat.steps; k += 1) {
        const tE = k * PRED_DT;
        const ex = threat.futX[k];
        const ey = threat.futY[k];
        // 不要选择贴墙的拦截点
        if (ex < W.margin + 140 || ey < W.margin + 140 ||
          ex > W.width - W.margin - 140 || ey > W.height - W.margin - 140) continue;
        const pathD = this._pathDistanceTo(ex, ey);
        const tUs = pathD / v;
        const gap = tE - tUs;                     // 我们比目标早到多久
        if (gap < 0.06) continue;                 // 赶不上，放弃这个落点
        const cost = Math.abs(gap - cutLead) + Math.abs(tE - 0.58) * 0.18;
        if (cost < bestCost) {
          bestCost = cost;
          bestIndex = k;
        }
      }
      if (bestIndex < 0) return plan;

      let flank = pickFlankSide(this, other);
      // 如果目标已经很贴墙，从“靠地图中心的一侧”切过去，逼它撞墙。
      const wallGap = Math.min(
        other.x - W.margin, other.y - W.margin,
        W.width - W.margin - other.x, W.height - W.margin - other.y
      );
      if (wallGap < 620) {
        const dirX = Math.cos(other.angle);
        const dirY = Math.sin(other.angle);
        const perpX = -dirY;
        const perpY = dirX;
        const probe = 520;
        const wallSideA = Math.min(
          other.x + perpX * probe - W.margin,
          other.y + perpY * probe - W.margin,
          W.width - W.margin - (other.x + perpX * probe),
          W.height - W.margin - (other.y + perpY * probe)
        );
        const wallSideB = Math.min(
          other.x - perpX * probe - W.margin,
          other.y - perpY * probe - W.margin,
          W.width - W.margin - (other.x - perpX * probe),
          W.height - W.margin - (other.y - perpY * probe)
        );
        flank = wallSideA < wallSideB ? 1 : -1;
      }

      const tE = bestIndex * PRED_DT;
      const ex = threat.futX[bestIndex];
      const ey = threat.futY[bestIndex];
      const heading = threat.futA[bestIndex];
      const px = -Math.sin(heading);
      const py = Math.cos(heading);
      const offset = (snake.radius + other.headRadius * 0.84 + 10) * 0.35 * flank;
      const x = ex + px * offset;
      const y = ey + py * offset;
      const d = Math.max(60, dist(snake.x, snake.y, x, y));
      plan.feasible = true;
      plan.x = x;
      plan.y = y;
      plan.angle = Math.atan2(y - snake.y, x - snake.x);
      plan.dist = d;
      plan.flank = flank;
      plan.quality = clamp01(1 - (bestCost - 0.08) / 0.9) * clamp01(1.15 - tE / 1.6);
      return plan;
    }

    /** 目标未来 0.9 秒的蛇头航线，是否本来就会撞上我们现在的身体。 */
    _ambushScore(other) {
      const threat = this._findThreatFor(other);
      if (!threat) return 0;
      const snake = this.snake;
      const nodes = snake.nodes;
      if (!nodes || nodes.length < 4) return 0;
      const stride = Math.max(3, Math.floor(nodes.length / 36));
      const rr = snake.radius * 0.82 + other.headRadius * 0.84;
      const rr2 = rr * rr;
      let best = 0;
      for (let k = 1; k <= threat.steps; k += 1) {
        const ex = threat.futX[k];
        const ey = threat.futY[k];
        for (let i = 1; i < nodes.length; i += stride) {
          const node = nodes[i];
          const dx = ex - node.x;
          const dy = ey - node.y;
          if (dx * dx + dy * dy < rr2) {
            const quality = clamp01(1 - (k * PRED_DT) / 1.2);
            if (quality > best) best = quality;
            break;
          }
        }
      }
      return best;
    }

    // =====================================================================
    // 资源目标：食物 / buff
    // =====================================================================
    _pickBuffGoal(game, state, profile) {
      const world = game.world;
      if (!world || !world.buffPickups) return null;
      const snake = this.snake;
      const pickups = world.buffPickups;
      let best = null;
      for (let i = 0; i < pickups.length; i += 1) {
        const pickup = pickups[i];
        if (!pickup || pickup.dead || !pickup.def) continue;
        const def = pickup.def;
        if (def.kind !== 'buff') continue; // 诅咒一律不碰
        const d = dist(snake.x, snake.y, pickup.x, pickup.y);
        if (d > this.sight * 1.25) continue;
        let value = this._buffValue(def.id, snake, state);
        if (value <= 0) continue;
        const pathD = this._pathDistanceTo(pickup.x, pickup.y, d);
        let util = (value / 30) / (1 + pathD / 460);
        if (state.nearestAttack < 520) util *= 0.8;
        if (state.weak) util *= 1.15;
        if (!best || util > best.base) {
          best = {
            kind: 'buff',
            base: util,
            util,
            x: pickup.x,
            y: pickup.y,
            angle: Math.atan2(pickup.y - snake.y, pickup.x - snake.x),
            dist: d,
            pathDist: pathD,
            pickup,
            label: def.name,
          };
        }
      }
      return best;
    }

    _buffValue(id, snake, state) {
      const table = {
        phase: 34, ironhead: 33, triple: 30, twin: 25, tailhead: 22,
        haste: 22, chrono: 20, frenzy: 20, magnet: 14, mini: 12,
      };
      let value = table[id] || 8;
      if (snake.hasBuff(id)) value *= 0.35;               // 只剩刷时长，收益低
      if (id === 'haste' || id === 'chrono') value += state.staminaT < 0.4 ? 8 : 0;
      if (id === 'phase' || id === 'ironhead') value += state.weak ? 8 : 0;
      if (id === 'magnet') value += state.foodNeed * 6;
      return value;
    }

    _pickFoodGoal(game, state, profile) {
      ensureFoodGrid(game);
      const snake = this.snake;
      const radius = Math.min(this.sight + 160, 1080);
      const foods = this._foods;
      queryFoodsNear(snake.x, snake.y, radius, foods);
      let best = null;
      const threatMul = state.nearestAttack < 460 ? 0.68 : state.nearestThreat < 620 ? 0.86 : 1;
      for (let i = 0; i < foods.length; i += 1) {
        const food = foods[i];
        if (!food || food.dead) continue;
        const d = dist(snake.x, snake.y, food.x, food.y);
        if (d > radius || d < 2) continue;
        // 价值 = 积分 + 成长。领跑者更看重积分，落后者更看重成长（变大才更安全）。
        let value = (food.value || 4) + (food.growth || 1) * 5.5 + (food.isLoot ? 2 : 0);
        if (state.leader) value += (food.value || 0) * 0.35;
        else value += (food.growth || 0) * 2.2;
        const pathD = this._pathDistanceTo(food.x, food.y, d);
        let util = (value / 14) / (1 + pathD / 520) * threatMul;
        // 贴边的食物价值略降，避免为了几粒孢子把自己送到墙角。
        const wallGap = Math.min(food.x - W.margin, food.y - W.margin, W.width - W.margin - food.x, W.height - W.margin - food.y);
        if (wallGap < 260) util *= 0.85;
        if (state.trapped) util *= 0.65;
        if (!best || util > best.base) {
          best = {
            kind: 'food',
            base: util,
            util,
            x: food.x,
            y: food.y,
            angle: this._pathAngleTo(food.x, food.y),
            dist: d,
            pathDist: pathD,
            food,
          };
        }
      }
      return best;
    }

    /** 跟随自己的身体 / 蛇尾——没有空间时的保命选项。 */
    _pickOrbitGoal(game, state) {
      const nodes = this.snake.nodes;
      if (!nodes || nodes.length < 6) return null;
      const idx = clamp(Math.floor(nodes.length * 0.55), 2, nodes.length - 2);
      const node = nodes[idx];
      const d = dist(this.snake.x, this.snake.y, node.x, node.y);
      let base = state.trapped ? 1.0 : state.cramped ? 0.66 : state.nearestAttack < 520 ? 0.56 : 0.34;
      base /= 1 + Math.max(0, d - 520) / 800;
      return {
        kind: 'orbit',
        base,
        util: base,
        x: node.x,
        y: node.y,
        angle: Math.atan2(node.y - this.snake.y, node.x - this.snake.x),
        dist: d,
      };
    }

    /** 朝最开阔方向移动：逃生 / 无目标时的巡游。 */
    _pickOpenGoal(game, state, profile) {
      const snake = this.snake;
      const probes = 16;
      let bestA = Number.isFinite(snake.angle) ? snake.angle : 0;
      let bestScore = -Infinity;
      const centerX = W.width / 2;
      const centerY = W.height / 2;
      for (let i = 0; i < probes; i += 1) {
        const a = (i / probes) * TAU;
        let score = 0;
        for (let k = 1; k <= 3; k += 1) {
          const dd = k * 170;
          const c = this._clearancePx(snake.x + Math.cos(a) * dd, snake.y + Math.sin(a) * dd);
          score += Math.min(c, 280) * (1.15 - k * 0.22);
        }
        // 轻微朝地图中心回正，避免长期贴边。
        const cx = snake.x + Math.cos(a) * 620;
        const cy = snake.y + Math.sin(a) * 620;
        const centerOff = dist(cx, cy, centerX, centerY) / 9000;
        score -= centerOff * 55;
        if (score > bestScore) {
          bestScore = score;
          bestA = a;
        }
      }

      // 漫游漂移让巡游不机械；被威胁 / 被困时关闭漂移，优先直线逃命。
      this.wanderTimer -= this.thinkInterval;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = U.randomRange(1.8, 4.6);
        this.wanderAngle = U.normalizeAngle(this.wanderAngle + U.randomRange(-0.9, 0.9));
      }
      if (!state.trapped && state.threatPressure < 0.4 && state.nearestAttack > 620) {
        const drift = clamp(U.angleDelta(bestA, this.wanderAngle), -0.8, 0.8) * 0.3;
        bestA = U.normalizeAngle(bestA + drift);
      }
      const pressure = state.trapped ? 1 : state.cramped ? 0.66 : state.nearestAttack < 520 ? 0.6 : 0.28;
      return {
        kind: 'open',
        base: 0.2 + pressure * 0.5,
        util: 0.2 + pressure * 0.5,
        x: snake.x + Math.cos(bestA) * 460,
        y: snake.y + Math.sin(bestA) * 460,
        angle: bestA,
        dist: 460,
      };
    }

    /** 从最危险的攻击型敌蛇方向脱离。 */
    _pickFleeGoal(game, state) {
      if (!(state.nearestAttack < 560) || !this._threats.length) return null;
      const snake = this.snake;
      let worst = null;
      let worstDist = Infinity;
      for (let i = 0; i < this._threats.length; i += 1) {
        const th = this._threats[i];
        const attack = th.mainR > 0 || th.tail || th.extraOffsets;
        if (!attack) continue;
        if (th.dist < worstDist) {
          worstDist = th.dist;
          worst = th;
        }
      }
      if (!worst) return null;
      // 反向逃生角度，再和开阔方向做一点混合，避免笔直撞进别的身体。
      let away = Math.atan2(snake.y - worst.snake.y, snake.x - worst.snake.x);
      const openA = this._openDirectionFrom(snake.x, snake.y, away);
      away = U.normalizeAngle(away + U.angleDelta(away, openA) * 0.35);
      return {
        kind: 'flee',
        base: 0.4 + clamp01(1 - worstDist / 560) * 1.5,
        util: 1.2,
        x: snake.x + Math.cos(away) * 420,
        y: snake.y + Math.sin(away) * 420,
        angle: away,
        dist: 420,
        threat: worst,
      };
    }

    /** 在“远离危险”的方向附近找最开阔的偏转。 */
    _openDirectionFrom(x, y, preferred) {
      let bestA = preferred;
      let best = -Infinity;
      for (let i = -3; i <= 3; i += 1) {
        const a = U.normalizeAngle(preferred + i * 0.36);
        const c1 = this._clearancePx(x + Math.cos(a) * 150, y + Math.sin(a) * 150);
        const c2 = this._clearancePx(x + Math.cos(a) * 300, y + Math.sin(a) * 300);
        const score = Math.min(c1, c2) - Math.abs(i) * 12;
        if (score > best) {
          best = score;
          bestA = a;
        }
      }
      return bestA;
    }

    // =====================================================================
    // 目标汇总：所有目标按局势加权排序
    // =====================================================================
    _buildGoals(game, state, profile) {
      huntBoardTick(game);
      const goals = this._goals;
      goals.length = 0;

      const hunt = this._pickHuntGoal(game, state, profile);
      const buff = this._pickBuffGoal(game, state, profile);
      const food = this._pickFoodGoal(game, state, profile);
      const orbit = this._pickOrbitGoal(game, state);
      const open = this._pickOpenGoal(game, state, profile);
      const flee = this._pickFleeGoal(game, state);

      const danger = clamp01(1 - state.nearestAttack / 520);
      if (hunt) {
        // 击杀收益远大于几粒食物，所以围猎权重要能真正压过日常觅食；
        // 同时保留性格差异：好斗 / 弱势 / 手握攻击 buff 的蛇更愿意开战。
        hunt.util = clamp(
          hunt.base * (1.8 + this.huntBias * 2.0) * (0.8 + state.aggressionNow * 0.9) *
          (state.invulnerable ? 1.2 : 1) * (1 - danger * 0.55),
          0.08,
          2.2
        );
        goals.push(hunt);
      }
      if (flee) {
        flee.util = flee.base;
        goals.push(flee);
      }
      if (buff) {
        buff.util = clamp(buff.base * 1.2 * (0.8 + (1 - state.staminaT) * 0.3), 0.05, 1.6);
        goals.push(buff);
      }
      if (food) {
        food.util = clamp(food.base * (0.8 + state.foodNeed * 0.45), 0.05, 1.35);
        goals.push(food);
      }
      if (orbit) {
        // 被困 / 没目标时，跟自己的身体是最稳的保命动作。
        orbit.util = clamp(orbit.base + (state.trapped ? 0.7 : 0) + (goals.length === 0 ? 0.4 : 0), 0.08, 1.5);
        goals.push(orbit);
      }
      if (open) {
        open.util = clamp(open.base + (goals.length === 0 ? 0.6 : 0), 0.08, 1.2);
        goals.push(open);
      }

      // 危险逼近时逃命优先；领跑者更看重生存，落后者更愿意抢资源。
      if (state.leader) {
        for (let i = 0; i < goals.length; i += 1) {
          if (goals[i].kind === 'hunt') goals[i].util *= 0.85;
        }
      }
      goals.sort((a, b) => b.util - a.util);
      if (goals.length > 4) goals.length = 4;
    }

    // =====================================================================
    // 分层 rollout 搜索
    // =====================================================================
    _search(game, state, profile) {
      const cands = this._candidates;
      const goals = this._goals;
      const snake = this.snake;
      let count = 0;
      const counts = [profile.primaryCands, profile.secondaryCands, profile.tertiaryCands, 2];
      this._searchCount = 0;

      for (let gi = 0; gi < goals.length && count < cands.length; gi += 1) {
        const goal = goals[gi];
        const want = Math.min(counts[gi] || 2, cands.length - count);
        const delta = U.angleDelta(snake.angle, goal.angle);
        for (let k = 0; k < want; k += 1) {
          let target;
          if (k === 0) target = snake.angle + delta * 0.5;
          else if (k === 1) target = goal.angle;
          else if (k === 2) target = snake.angle + delta * 0.78;
          else {
            const side = (k & 1) ? 1 : -1;
            const mag = 0.28 + Math.floor((k - 3) / 2) * 0.34;
            target = U.normalizeAngle(goal.angle + side * mag);
          }
          const cand = cands[count];
          cand.angle = U.normalizeAngle(target);
          cand.goal = goal;
          cand.death = false;
          cand.stage = 0;
          count += 1;
        }
      }
      // 极端情况（没有任何目标）：用最开阔方向兜底。
      if (count === 0) {
        const fallback = this._pickOpenGoal(game, state, profile) || {
          kind: 'open', angle: snake.angle, x: snake.x, y: snake.y, dist: 400, util: 0.5,
        };
        const cand = cands[count];
        cand.angle = fallback.angle;
        cand.goal = fallback;
        cand.death = false;
        cand.stage = 0;
        count = 1;
      }
      this._searchCount = count;

      // ---- 第一阶段：所有候选浅层推演（便宜、只做即时安全 + 目标进度）----
      let bestStage1 = -Infinity;
      let bestStageCand = cands[0];
      for (let i = 0; i < count; i += 1) {
        const cand = cands[i];
        this._rollout(cand, profile, false);
        cand.stage = this._stageScore(cand, state, profile);
        if (cand.stage > bestStage1) {
          bestStage1 = cand.stage;
          bestStageCand = cand;
        }
      }

      // ---- 选出最有希望的前 K 条做深层推演 ----
      const top = this._top;
      top.length = 0;
      const K = Math.min(profile.deepCount || (SA.IS_MOBILE ? 2 : 4), count);
      for (let pick = 0; pick < K; pick += 1) {
        let bestI = -1;
        let bestScore = -Infinity;
        for (let i = 0; i < count; i += 1) {
          const cand = cands[i];
          if (cand.stage === -Infinity) continue;
          if (top.indexOf(cand) >= 0) continue;
          if (cand.stage > bestScore) {
            bestScore = cand.stage;
            bestI = i;
          }
        }
        if (bestI < 0) break;
        top.push(cands[bestI]);
      }
      // 如果所有候选都“当场死亡”，至少保留第一阶段最好的那条。
      if (!top.length) top.push(bestStageCand);

      // ---- 第二阶段：深层推演 + 时空切线 + 叶子空间评估 ----
      let best = null;
      let bestScore = -Infinity;
      for (let i = 0; i < top.length; i += 1) {
        const cand = top[i];
        this._rollout(cand, profile, true);
        const score = this._scoreCandidate(cand, state, profile);
        cand.stage = score;
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      // 保险：如果深层推演发现“最有希望的分支其实都会撞死”，
      // 再补测一条第一阶段高分、但被前 K 名挤掉的候选，避免全军尽墨。
      if (best && best.death && count > top.length) {
        let alt = null;
        let altStage = -Infinity;
        for (let i = 0; i < count; i += 1) {
          const cand = cands[i];
          if (top.indexOf(cand) >= 0) continue;
          if (cand.stage > altStage) {
            altStage = cand.stage;
            alt = cand;
          }
        }
        if (alt) {
          this._rollout(alt, profile, true);
          const altScore = this._scoreCandidate(alt, state, profile);
          alt.stage = altScore;
          if (altScore > bestScore) {
            best = alt;
            bestScore = altScore;
          }
        }
      }
      if (!best) best = bestStageCand;
      best.score = bestScore;
      return best;
    }

    _stageScore(cand, state, profile) {
      if (cand.death) {
        return -500 + clamp01(cand.deathT / Math.max(0.2, profile.horizon)) * 180 - cand.soft * 3;
      }
      let score = -cand.soft * 5.5 - cand.wall * 3.2 - cand.turn * 0.4;
      const goal = cand.goal;
      if (goal) {
        const leafD = dist(cand.leafX, cand.leafY, goal.x, goal.y);
        const move = Math.max(50, this._planSpeed * profile.horizon);
        const progress = goal.dist > 1 ? clamp01((goal.dist - leafD) / move) : 0;
        score += progress * 6 * (goal.util || 0.4);
        score += this._clearancePx(cand.leafX, cand.leafY) * 0.02;
      }
      return score;
    }

    /**
     * 单条候选航向的推演。
     * 浅层：只看即时身体 / 墙 / 攻击头 + 目标进度。
     * 深层：额外做“时间对齐”的敌方拖尾碰撞、切线判定、叶子空间评估。
     */
    _rollout(cand, profile, deep) {
      const snake = this.snake;
      const dt = deep ? profile.dt2 : profile.dt1;
      const steps = deep ? profile.steps2 : profile.steps1;
      const desired = cand.angle;
      const v = this._planSpeed;
      const w = this._planTurn;
      const path = this._path;
      let x = snake.x;
      let y = snake.y;
      let a = snake.angle;
      let soft = 0;
      let wall = 0;
      let turn = 0;
      let death = false;
      let deathT = steps * dt;
      const threats = this._threats;
      const wallMargin = W.margin + snake.headRadius * 0.5;
      const clearWant = snake.headRadius * 1.25 + 40;
      path[0] = 0;
      path[1] = x;
      path[2] = y;
      path[3] = a;

      for (let i = 1; i <= steps; i += 1) {
        const stepLen = w * dt;
        const da = U.angleDelta(a, desired);
        const step = Math.abs(da) <= stepLen ? da : (da > 0 ? stepLen : -stepLen);
        a = U.normalizeAngle(a + step);
        turn += Math.abs(step);
        x += Math.cos(a) * v * dt;
        y += Math.sin(a) * v * dt;
        const t = i * dt;

        // 边界：模拟 NPC 的柔和反弹，同时给“贴边”重罚。
        let bounce = false;
        if (x < wallMargin) { x = wallMargin; if (Math.cos(a) < 0) { a = U.normalizeAngle(Math.PI - a); bounce = true; } }
        else if (x > W.width - wallMargin) { x = W.width - wallMargin; if (Math.cos(a) > 0) { a = U.normalizeAngle(Math.PI - a); bounce = true; } }
        if (y < wallMargin) { y = wallMargin; if (Math.sin(a) < 0) { a = -a; bounce = true; } }
        else if (y > W.height - wallMargin) { y = W.height - wallMargin; if (Math.sin(a) > 0) { a = -a; bounce = true; } }
        if (bounce) wall += 6;
        const edge = Math.min(x - wallMargin, y - wallMargin, W.width - wallMargin - x, W.height - wallMargin - y);
        const edgeBand = 200 + snake.headRadius;
        if (edge < edgeBand) wall += (1 - edge / edgeBand) * (deep ? 2.1 : 1.1);

        // 身体碰撞（有护盾 / 铁头 / 虚化时不判定）。
        if (!this._bodyImmune && this._collisionAt(x, y)) {
          death = true;
          deathT = t;
          break;
        }
        // 软风险：贴身体的余量。
        const clr = this._clearancePx(x, y);
        if (clr < clearWant) soft += (1 - clr / clearWant) * (deep ? 1.0 : 0.55);
        // 终极危险区。
        const zones = this._zones;
        for (let z = 0; z < zones.length; z += 1) {
          const zone = zones[z];
          const zd = dist(x, y, zone.x, zone.y);
          if (zd < zone.r) soft += zone.lethal ? 2.4 : 0.9;
        }
        // 敌方攻击头（时间对齐）。
        if (!this._headImmune) {
          for (let k = 0; k < threats.length; k += 1) {
            const danger = this._attackDangerAt(threats[k], x, y, t);
            if (danger >= 2) { death = true; deathT = t; break; }
            if (danger > 0) soft += danger * (deep ? 1.2 : 0.7);
          }
        }
        if (death) break;
        // 头对头安全距离：普通蛇头不会致死，但保持距离更像“会玩”的 AI，也避免无意义互换。
        for (let k = 0; k < threats.length; k += 1) {
          const th = threats[k];
          const idx = Math.min(th.steps, Math.round(t / PRED_DT));
          const hd = dist(x, y, th.futX[idx], th.futY[idx]);
          const keep = this._bodyCollider + th.headR;
          if (hd < keep * 2.6) soft += (1 - hd / (keep * 2.6)) * 0.35;
        }
        // 玩家龙息锥（会持续扣分 / 低分时可能被烧死）。
        const player = this._game ? this._game.player : null;
        const breath = this._breathPenaltyAt(player, x, y);
        if (breath > 0) soft += breath * (deep ? 1.6 : 0.8);

        const p = i * 4;
        path[p] = t;
        path[p + 1] = x;
        path[p + 2] = y;
        path[p + 3] = a;
      }

      let cut = 0;
      if (deep && !death) {
        const result = this._evaluateSpaceTime(cand, profile);
        if (result.deathT < deathT) {
          death = true;
          deathT = result.deathT;
        }
        cut = result.cut;
      }

      cand.death = death;
      cand.deathT = deathT;
      cand.soft = soft;
      cand.wall = wall;
      cand.turn = turn;
      cand.cut = cut;
      cand.leafX = x;
      cand.leafY = y;
      cand.goalDist = cand.goal ? dist(x, y, cand.goal.x, cand.goal.y) : 0;
    }

    /**
     * 时空切线判定（只读“我们已推演出的路径”和“敌方预测轨迹”，O(steps²)）：
     *   1) 我方蛇头在未来某时刻撞上敌蛇“更早经过的位置”（= 它的身体拖尾）→ 死亡；
     *   2) 敌方蛇头未来经过我方“更早经过的位置”（= 我们的身体）→ 切线封路，围猎加分；
     *   3) 我方铁头 / 副首在时间对齐时覆盖敌方蛇头 → 直接击杀机会。
     */
    _evaluateSpaceTime(cand, profile) {
      const path = this._path;
      const steps = profile.steps2;
      const dt = profile.dt2;
      const snake = this.snake;
      const threats = this._threats;
      const myHeadCol = this._bodyCollider;
      // 我方身体节点的有效半径接近自身半径；敌方身体 / 蛇头同理。
      const ourBodyR = Math.max(5, snake.radius * 0.9);
      const hunt = this._huntTarget;
      let deathT = Infinity;
      let cut = 0;

      for (let ti = 0; ti < threats.length; ti += 1) {
        const th = threats[ti];
        const other = th.snake;
        const otherVulnerable = !(other.spawnShield > 0 || other.isPhased || other.isIronHead);
        const isHunt = hunt && other === hunt;
        const theirBodyR = Math.max(4, other.radius * 0.9);
        const lethalOurHead = myHeadCol + theirBodyR;

        // 1) 我方蛇头 vs 敌方身体拖尾（敌方更早经过的位置）。
        if (!this._bodyImmune) {
          for (let j = 0; j < th.steps; j += 1) {
            const tE = j * PRED_DT;
            const ex = th.futX[j];
            const ey = th.futY[j];
            for (let i = 1; i <= steps; i += 1) {
              const t = i * dt;
              if (tE > t - 0.10) break; // 敌人还没经过这里，它的身体还没到
              const dx = path[i * 4 + 1] - ex;
              const dy = path[i * 4 + 2] - ey;
              if (dx * dx + dy * dy < lethalOurHead * lethalOurHead) {
                if (t < deathT) deathT = t;
                break;
              }
            }
          }
        }

        // 2) 敌方蛇头 vs 我方身体（切线 / 围猎）。
        if (!isHunt && ti > 1) continue; // 只对当前猎杀目标 + 最近威胁做切线评估
        if (!otherVulnerable) continue;
        const cover = this._bodyCoverTime;
        const ourBodyKill = ourBodyR + other.headRadius * 0.84;
        for (let j = 1; j <= th.steps; j += 1) {
          const tE = j * PRED_DT;
          const ex = th.futX[j];
          const ey = th.futY[j];
          for (let i = 0; i <= steps; i += 1) {
            const t = i * dt;
            const gap = tE - t;
            if (gap < 0.12 || gap > Math.max(0.6, cover)) continue;
            const dx = ex - path[i * 4 + 1];
            const dy = ey - path[i * 4 + 2];
            const d2 = dx * dx + dy * dy;
            if (d2 > ourBodyKill * ourBodyKill) continue;
            const near = 1 - Math.sqrt(d2) / ourBodyKill;
            const timing = clamp01(1 - Math.abs(gap - 0.3) / Math.max(0.7, cover));
            const quality = near * (0.55 + 0.45 * timing);
            if (quality > cut) cut = quality;
          }
        }

        // 3) 我方铁头 / 副首在时间对齐时覆盖敌方蛇头 → 击杀机会。
        if (this._canKill && otherVulnerable) {
          const killR = this._attackMainR + other.headRadius * 0.84 * 0.82;
          for (let i = 1; i <= steps; i += 1) {
            const t = i * dt;
            const j = Math.min(th.steps, Math.max(1, Math.round(t / PRED_DT)));
            const px = path[i * 4 + 1];
            const py = path[i * 4 + 2];
            const ex = th.futX[j];
            const ey = th.futY[j];
            const dx = ex - px;
            const dy = ey - py;
            const d2 = dx * dx + dy * dy;
            if (this._attackMain && d2 < killR * killR) {
              const quality = clamp01(1 - Math.sqrt(d2) / killR) * clamp01(1.1 - Math.abs(t - j * PRED_DT) * 2);
              if (quality > cut) cut = quality;
            }
            if (this._attackExtras > 0) {
              // 用我方推演轨迹的朝向近似副首位置。
              const ca = Math.cos(path[i * 4 + 3]);
              const sa = Math.sin(path[i * 4 + 3]);
              const hR = snake.headRadius;
              for (let e = 0; e < this._attackExtras; e += 1) {
                const lateral = hR * 1.85 * (e === 0 ? -1 : e === 1 ? 1 : e === 2 ? -1.7 : 1.7);
                const exx = px - ca * hR * 0.72 - sa * lateral;
                const eyy = py - sa * hR * 0.72 + ca * lateral;
                const ddx = ex - exx;
                const ddy = ey - eyy;
                const rr = hR * 0.64 * CFG.combat.extraHeadKillRadius + other.headRadius * 0.84 * 0.82;
                if (ddx * ddx + ddy * ddy < rr * rr) {
                  const quality = 0.9 * clamp01(1.1 - Math.abs(t - j * PRED_DT) * 2);
                  if (quality > cut) cut = quality;
                }
              }
            }
          }
        }
      }
      cand.deathT = Math.min(cand.deathT, deathT);
      if (deathT < Infinity) cand.death = true;
      return { deathT, cut };
    }

    /** 叶子节点综合打分：空间 > 目标收益 > 风险。 */
    _scoreCandidate(cand, state, profile) {
      if (cand.death) {
        // 死亡是最后手段：越晚死越好，同时尽量别死在软风险里。
        return -600 + clamp01(cand.deathT / Math.max(0.2, profile.deepHorizon)) * 220 - cand.soft * 2;
      }
      const snake = this.snake;
      let score = 0;

      // ---- 安全空间 ------------------------------------------------------
      const clr = this._clearancePx(cand.leafX, cand.leafY);
      const need = snake.headRadius * 1.9 + 70;
      const room = clamp01(clr / need);
      const open = this._opennessAt(cand.leafX, cand.leafY);
      const sizePressure = 0.75 + state.sizeT * 0.65;
      // 空旷时空间收益只是“别贴身体”的底噪；真正拉开差距的是目标收益，
      // 只有被困 / 被追击时空间权重才明显放大。
      score += (room * 0.55 + open * 0.45) * 7.5 * sizePressure;
      score += state.spaceNorm * (state.trapped ? 8 : 1.6);
      score -= cand.soft * 6.2;
      score -= cand.wall * 4.2;
      score -= cand.turn * 0.42;

      // ---- 目标推进 ------------------------------------------------------
      const goal = cand.goal;
      if (goal) score += this._goalReward(cand, goal, state, profile);
      // ---- 围猎收益 ------------------------------------------------------
      score += cand.cut * 30 * (0.4 + state.aggressionNow * 0.9);
      if (goal && goal.kind === 'hunt') {
        // 拦截点本身的可信度：抢位价值不应该只在“0.7 秒内真的贴到”时才体现，
        // 否则 AI 会永远只敢近距离围猎。这里给可行的预判拦截一个基础加成。
        score += (goal.quality || 0) * 7;
        const th = this._findThreatFor(goal.targetSnake);
        if (th) {
          // 叶子离目标未来航线越近，封路威胁越大（不一定已经碰到身体）。
          let near = 0;
          for (let k = 1; k <= th.steps; k += 1) {
            const gap = dist(cand.leafX, cand.leafY, th.futX[k], th.futY[k]);
            const q = 1 - gap / 320;
            if (q > near) near = q;
          }
          score += near * 7 * (0.4 + state.aggressionNow);
        }
        if (goal.ambush > 0 && cand.cut > 0.05) score += goal.ambush * 4;
        if (goal.wallPin) score += 2.0;
      }
      // ---- 逃命加成 ------------------------------------------------------
      if (goal && goal.kind === 'flee' && state.nearestAttack < 460) {
        score += (1 - state.nearestAttack / 460) * 12;
      }
      return score;
    }

    _goalReward(cand, goal, state, profile) {
      const snake = this.snake;
      const leafX = cand.leafX;
      const leafY = cand.leafY;
      const move = Math.max(60, this._planSpeed * profile.deepHorizon);
      const dLeaf = dist(leafX, leafY, goal.x, goal.y);
      const progress = goal.dist > 1 ? clamp01((goal.dist - dLeaf) / move) : 0;
      const util = goal.util == null ? goal.base || 0.4 : goal.util;
      switch (goal.kind) {
        case 'food': {
          let r = progress * 9 * util;
          const reach = snake.headRadius * 0.85 + 8 + CFG.food.pickupPadding + (goal.food ? goal.food.radius : 4);
          if (Math.abs(leafX - goal.x) < reach && Math.abs(leafY - goal.y) < reach) r += 10 * util;
          return r;
        }
        case 'buff': {
          let r = progress * 10 * util;
          const reach = snake.headRadius + CFG.buffs.radius + CFG.buffs.pickupPadding;
          if (Math.abs(leafX - goal.x) < reach && Math.abs(leafY - goal.y) < reach) r += 12 * util;
          return r;
        }
        case 'hunt':
          return progress * (3 + (goal.quality || 0) * 5) * util;
        case 'orbit': {
          let r = progress * 4 * util;
          const selfGap = this._distanceToOwnBody(leafX, leafY);
          const safeGap = snake.headRadius * 2.2 + 24;
          if (selfGap < 170) r += (1 - selfGap / 170) * 3.5;
          if (selfGap < safeGap) r += 1.0;
          return r;
        }
        case 'flee':
        case 'open':
        default:
          return progress * 2.2 * util + Math.min(220, this._clearancePx(leafX, leafY)) * 0.006;
      }
    }

    // =====================================================================
    // 计划落地：平滑转向、加速决策、模式记录
    // =====================================================================
    _applyPlan(best, game, state, profile) {
      const snake = this.snake;
      if (!best || !Number.isFinite(best.angle)) {
        this._fallbackPlan();
        return;
      }
      const goal = best.goal;
      this.mode = goal ? goal.kind : 'wander';
      this.target = goal && goal.kind === 'hunt' ? goal.targetSnake || null : null;
      this.lastPathRisk = best.death ? 999 : Math.max(0, -best.score);

      // 平滑：单次思考最多改变约 1.0 弧度，避免两个相近目标之间来回抖动。
      let delta = U.angleDelta(this.planAngle, best.angle);
      const maxShift = 1.0;
      if (delta > maxShift) delta = maxShift;
      else if (delta < -maxShift) delta = -maxShift;
      this.planAngle = U.normalizeAngle(this.planAngle + delta * 0.85);
      this.baseAngle = this.planAngle;

      // ---- 加速决策 ------------------------------------------------------
      this.planBoost = false;
      if (snake.stamina > 30 && !snake.staminaLocked) {
        const remain = snake.stamina / Math.max(1, CFG.npc.staminaDrain);
        let want = false;
        if (goal && goal.kind === 'hunt') {
          // 拦截抢位：距离够远、转角不大、体力充足时才冲刺。
          want = goal.dist > 260 && goal.dist < this.sight * 1.5 && best.turn < 1.35 && remain > 0.9;
          if (want) want = Math.random() < this.boostBoldness + 0.25;
        } else if (goal && (goal.kind === 'food' || goal.kind === 'buff')) {
          want = goal.dist > 500 && remain > 1.7 && state.nearestAttack > 520 && state.threatPressure < 0.45;
          if (want) want = Math.random() < this.boostBoldness;
        } else if (goal && goal.kind === 'flee') {
          want = snake.stamina > 26;
        }
        if (best.death && snake.stamina > 26) want = true; // 绝境冲刺赌一线
        this.planBoost = want;
      }
      // 被激怒 / 狂鳞时更愿意冲刺追击。
      if (snake.hasBuff('frenzy') && goal && goal.kind === 'hunt' && snake.stamina > 45) this.planBoost = true;
    }

    // =====================================================================
    // 每帧连续应急避险（低开销，不分配）
    // =====================================================================
    _continuousAvoidance(game) {
      const av = this._avoid;
      av.turn = 0;
      av.urgency = 0;
      av.dodgeBoost = false;
      const snake = this.snake;
      const speed = snake.speed > 20 ? snake.speed : CFG.npc.baseSpeed;
      const colSelf = snake.headRadius * 0.84;
      const vx = Math.cos(snake.angle) * speed;
      const vy = Math.sin(snake.angle) * speed;
      const look = 175 + Math.min(150, speed * 0.48) + colSelf * 1.4;

      // ---- 边界 ----------------------------------------------------------
      const margin = W.margin;
      const edge = Math.min(snake.x - margin, snake.y - margin, W.width - margin - snake.x, W.height - margin - snake.y);
      const edgeSafe = 220 + colSelf * 2.4;
      if (edge < edgeSafe) {
        const inward = Math.atan2(W.height / 2 - snake.y, W.width / 2 - snake.x);
        const delta = U.angleDelta(this.planAngle, inward);
        const u = clamp01(1 - edge / edgeSafe);
        this.planAngle = U.normalizeAngle(this.planAngle + delta * u * 0.55);
        av.turn += delta * u * 0.7;
        av.urgency = Math.max(av.urgency, u * 0.85);
      }

      // ---- 敌方身体（每帧扫一遍附近）------------------------------------
      if (!this._bodyImmune && game.forEachNearbyBody) {
        const ea = this._ea;
        ea.game = game;
        ea.colSelf = colSelf;
        ea.vx = vx;
        ea.vy = vy;
        ea.speed = speed;
        ea.look = look;
        game.forEachNearbyBody(snake.x, snake.y, look + 140, this._onAvoidBody);
      }

      this._avoidAttackHeads(game, speed, colSelf);
      this._avoidHazards(game, colSelf);

      av.turn = clamp(av.turn, -2.1, 2.1);
      this.urgency = av.urgency;
      return av;
    }

    _onAvoidBody(entry) {
      const ea = this._ea;
      const snake = this.snake;
      if (!entry || !entry.snake || entry.snake === snake || !entry.snake.alive) return;
      if (entry.index < 2 || !entry.node) return;
      if (ea.game._sameSide && ea.game._sameSide(snake, entry.snake)) return;
      const node = entry.node;
      const dx = node.x - snake.x;
      const dy = node.y - snake.y;
      const reach = ea.look + entry.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) return;
      const d = Math.sqrt(d2) || 0.001;
      const coll = ea.colSelf + entry.radius + 6;
      const closing = (ea.vx * dx + ea.vy * dy) / d;
      if (closing <= 8) return;
      const ttc = (d - coll) / closing;
      if (ttc > 0.34) return;
      const cross = ea.vx * dy - ea.vy * dx;
      let side = cross >= 0 ? -1 : 1;
      if (ttc < 0.13) {
        const left = this._sideClearance(snake.angle + side * 1.05);
        const right = this._sideClearance(snake.angle - side * 1.05);
        if (left < right) side = -side;
      }
      const urgency = clamp01(1 - ttc / 0.34);
      const weight = urgency * (0.65 + 0.95 * (1 - d / reach));
      this._avoid.turn += side * weight * 2.4;
      this._avoid.urgency = Math.max(this._avoid.urgency, urgency * 0.95);
      if (ttc < 0.14) {
        this.dodgeTimer = Math.max(this.dodgeTimer, 0.16 + urgency * 0.16);
        this.dodgeSide = side;
        if (this._hasEscapeLane(side)) this._avoid.dodgeBoost = true;
      }
    }

    /** 敌方攻击型蛇头 / 普通蛇头的近距离规避。 */
    _avoidAttackHeads(game, speed, colSelf) {
      const av = this._avoid;
      const snake = this.snake;
      if (this._headImmune) return; // 铁头 / 虚化 / 护盾：攻击头打不动我们，可以头铁
      const vx = Math.cos(snake.angle) * speed;
      const vy = Math.sin(snake.angle) * speed;
      const snakes = game.snakes;
      for (let i = 0; i < snakes.length; i += 1) {
        const other = snakes[i];
        if (!other || other === snake || !other.alive) continue;
        if (game._sameSide && game._sameSide(snake, other)) continue;
        const attackCap = other.isIronHead || other.extraHeadCount > 0 || other.hasTailHead;
        const d = dist(snake.x, snake.y, other.x, other.y);
        if (d > (attackCap ? 430 : 250)) continue;

        // 收集攻击点（主首 / 副首 / 尾首）；普通蛇只有主首。
        const pts = this._attackPts;
        let count = 0;
        if (other.isIronHead) {
          pts[count].x = other.x; pts[count].y = other.y;
          pts[count].r = other.headRadius * 0.84 * 0.95;
          pts[count].cap = true;
          count += 1;
        }
        if (other.extraHeadCount > 0 && other.getExtraHeads) {
          const extras = other.getExtraHeads();
          for (let e = 0; e < extras.length && count < pts.length; e += 1) {
            pts[count].x = extras[e].x;
            pts[count].y = extras[e].y;
            pts[count].r = extras[e].r * CFG.combat.extraHeadKillRadius;
            pts[count].cap = true;
            count += 1;
          }
        }
        if (other.hasTailHead && other.getTailHead) {
          const tail = other.getTailHead();
          if (tail && count < pts.length) {
            pts[count].x = tail.x;
            pts[count].y = tail.y;
            pts[count].r = tail.r * CFG.combat.tailHeadKillRadius;
            pts[count].cap = true;
            count += 1;
          }
        }
        // 没有特殊攻击头时，把主蛇头作为“保持头对头距离”的软目标。
        const hasSpecial = count > 0;
        if (!hasSpecial) {
          pts[0].x = other.x;
          pts[0].y = other.y;
          pts[0].r = 0;
          pts[0].cap = false;
          count = 1;
        }

        const ovx = Math.cos(other.angle) * (other.speed > 20 ? other.speed : 180);
        const ovy = Math.sin(other.angle) * (other.speed > 20 ? other.speed : 180);
        const rvx = vx - ovx;
        const rvy = vy - ovy;
        for (let p = 0; p < count; p += 1) {
          const pt = pts[p];
          const relX = pt.x - snake.x;
          const relY = pt.y - snake.y;
          const dd = Math.sqrt(relX * relX + relY * relY) || 0.001;
          const killR = pt.r + colSelf * 0.82;
          if (dd > (hasSpecial ? 380 : 240) + pt.r) continue;
          const closing = (rvx * relX + rvy * relY) / dd;
          if (closing <= 4) continue;
          const ttc = (dd - killR - 8) / closing;
          if (ttc > 0.3) continue;
          const cross = rvx * relY - rvy * relX;
          let side = cross >= 0 ? -1 : 1;
          const urgency = clamp01(1 - ttc / 0.3);
          const weight = urgency * (hasSpecial ? 1.25 : 0.45) * (pt.cap ? 1.0 : 0.55);
          av.turn += side * weight * 2.5;
          av.urgency = Math.max(av.urgency, urgency * (hasSpecial ? 1.05 : 0.42));
          if (hasSpecial && ttc < 0.16) {
            this.dodgeTimer = Math.max(this.dodgeTimer, 0.15 + urgency * 0.14);
            this.dodgeSide = side;
            if (this._hasEscapeLane(side)) av.dodgeBoost = true;
          }
        }
      }
    }

    /** 终极技能留下的危险区域 + 玩家龙息锥。 */
    _avoidHazards(game, colSelf) {
      const av = this._avoid;
      const snake = this.snake;

      const ult = game.ultimates;
      const effects = ult && ult.effects;
      if (effects && effects.length) {
        for (let i = 0; i < effects.length; i += 1) {
          const fx = effects[i];
          if (!fx) continue;
          let radius = 0;
          if (fx.kind === 'roots' || fx.kind === 'scales') radius = fx.radius;
          else if (fx.kind === 'tail' || fx.kind === 'shed') radius = fx.radius;
          if (radius <= 0) continue;
          const dx = fx.x - snake.x;
          const dy = fx.y - snake.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          const zone = radius + 90 + colSelf;
          if (d > zone) continue;
          const away = Math.atan2(-dy, -dx);
          const u = clamp01(1 - d / zone);
          const delta = U.angleDelta(this.planAngle, away);
          this.planAngle = U.normalizeAngle(this.planAngle + delta * u * 0.5);
          av.turn += delta * u * 1.0;
          av.urgency = Math.max(av.urgency, u * 0.95);
          if (d < radius + 40) av.dodgeBoost = true;
        }
      }

      const player = game.player;
      if (player && player.alive && player !== snake && player.breathActive) {
        const range = player.atomicBeamRange || CFG.dragon.range;
        const dx = snake.x - player.x;
        const dy = snake.y - player.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < range) {
          const ang = Math.atan2(dy, dx);
          const half = player.atomicBeamHalfAngle || CFG.dragon.halfAngle;
          const width = half + Math.atan2(snake.radius, Math.max(80, d)) * 0.72;
          const delta = U.angleDelta(player.angle, ang);
          if (Math.abs(delta) < width + 0.07) {
            const side = delta >= 0 ? 1 : -1;
            const escape = U.normalizeAngle(player.angle + side * Math.PI * 0.5);
            av.turn += U.angleDelta(this.planAngle, escape) * 1.15;
            av.urgency = Math.max(av.urgency, 1);
            if (this._hasEscapeLane(side)) av.dodgeBoost = true;
          }
        }
      }
    }

    _hasEscapeLane(side) {
      const snake = this.snake;
      const a = snake.angle + side * 1.1;
      const c1 = this._clearancePx(snake.x + Math.cos(a) * 130, snake.y + Math.sin(a) * 130);
      const c2 = this._clearancePx(snake.x + Math.cos(a) * 240, snake.y + Math.sin(a) * 240);
      return c1 > snake.headRadius * 1.2 && c2 > snake.headRadius * 0.9;
    }

    _sideClearance(angle) {
      const snake = this.snake;
      let sum = 0;
      for (let k = 1; k <= 3; k += 1) {
        sum += this._clearancePx(snake.x + Math.cos(angle) * k * 90, snake.y + Math.sin(angle) * k * 90);
      }
      return sum;
    }

    // =====================================================================
    // 小工具
    // =====================================================================
    _opennessAt(x, y) {
      let sum = 0;
      const R = 120;
      for (let i = 0; i < 8; i += 1) {
        const a = i * (TAU / 8);
        const c = this._clearancePx(x + Math.cos(a) * R, y + Math.sin(a) * R);
        sum += Math.min(c, 220) / 220;
      }
      return sum / 8;
    }

    _distanceToOwnBody(x, y) {
      const nodes = this.snake.nodes;
      if (!nodes || nodes.length < 2) return Infinity;
      const stride = Math.max(2, Math.floor(nodes.length / 60));
      let best = Infinity;
      for (let i = 1; i < nodes.length; i += stride) {
        const node = nodes[i];
        const dx = x - node.x;
        const dy = y - node.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) best = d2;
      }
      return Math.sqrt(best);
    }

    /** 用本次思考的 BFS 距离场求“真实绕行距离”；不可达时退回直线加绕路系数。 */
    _pathDistanceTo(x, y, straight) {
      const g = this._grid;
      if (g && g.dist && g.n) {
        const cx = Math.floor((x - g.ox) / g.cs);
        const cy = Math.floor((y - g.oy) / g.cs);
        if (cx >= 0 && cy >= 0 && cx < g.n && cy < g.n) {
          const d = g.dist[cy * g.n + cx];
          if (d >= 0) return d * g.cs;
        }
      }
      const s = straight == null ? dist(this.snake.x, this.snake.y, x, y) : straight;
      return s * 1.4;
    }

    /** 用 BFS 距离场的梯度求出绕过身体墙的第一段朝向。 */
    _pathAngleTo(x, y) {
      const g = this._grid;
      const snake = this.snake;
      const fallback = Math.atan2(y - snake.y, x - snake.x);
      if (!g || !g.dist || !g.n) return fallback;
      const n = g.n;
      const cs = g.cs;
      const sx = Math.floor((snake.x - g.ox) / cs);
      const sy = Math.floor((snake.y - g.oy) / cs);
      const fx = Math.floor((x - g.ox) / cs);
      const fy = Math.floor((y - g.oy) / cs);
      if (sx < 0 || sy < 0 || sx >= n || sy >= n || fx < 0 || fy < 0 || fx >= n || fy >= n) return fallback;
      let d = g.dist[fy * n + fx];
      if (d < 0) return fallback;
      let cx = fx;
      let cy = fy;
      // 沿距离场下降，最多走 24 格，取靠近蛇头的前一段方向。
      for (let step = 0; step < 24; step += 1) {
        if (d <= 1) {
          // 回到蛇头附近，用“上一个格 → 蛇头”的方向。
          return Math.atan2(snake.y - (g.oy + cy * cs + cs * 0.5), snake.x - (g.ox + cx * cs + cs * 0.5)) + Math.PI;
        }
        let bestD = d;
        let bx = cx;
        let by = cy;
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            if (!ox && !oy) continue;
            const nx = cx + ox;
            const ny = cy + oy;
            if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
            const nd = g.dist[ny * n + nx];
            if (nd >= 0 && nd < bestD) {
              bestD = nd;
              bx = nx;
              by = ny;
            }
          }
        }
        if (bx === cx && by === cy) break;
        cx = bx;
        cy = by;
        d = bestD;
      }
      // 距离场下降失败时直接朝目标。
      return Math.atan2(y - snake.y, x - snake.x);
    }

    _hasPositiveBuff(snake) {
      const buffs = snake.activeBuffs;
      if (!buffs) return false;
      for (const id in buffs) {
        if (!buffs[id] || buffs[id] <= 0) continue;
        const def = SA.getBuff(id);
        if (def && def.kind === 'buff') return true;
      }
      return false;
    }

    _findThreatFor(snake) {
      const threats = this._threats;
      for (let i = 0; i < threats.length; i += 1) {
        if (threats[i].snake === snake) return threats[i];
      }
      return null;
    }

    _breathPenaltyAt(player, x, y) {
      if (!player || !player.alive || !player.breathActive) return 0;
      const dx = x - player.x;
      const dy = y - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > (player.atomicBeamRange || CFG.dragon.range)) return 0;
      const ang = Math.atan2(dy, dx);
      const half = player.atomicBeamHalfAngle || CFG.dragon.halfAngle;
      const width = half + Math.atan2(this.snake.radius, Math.max(80, d)) * 0.72;
      const delta = Math.abs(U.angleDelta(player.angle, ang));
      if (delta > width + 0.06) return 0;
      return 1 - d / (player.atomicBeamRange || CFG.dragon.range);
    }
  }

  SA.AIBrain = AIBrain;
})();
