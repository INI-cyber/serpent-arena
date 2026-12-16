/*
 * 蛇域争锋 / Serpent Arena
 * config.js — 全部数值、地图、外观与生成规则的唯一调参入口。
 * 修改这里即可完成大部分平衡 / 视觉调整；不需要动逻辑代码。
 */
(function () {
  'use strict';

  const SA = (window.SA = window.SA || {});
  const IS_MOBILE = window.__SA_DEVICE__ === 'mobile';

  const CONFIG = {
    version: '0.46 标准版',
    device: IS_MOBILE ? 'mobile' : 'desktop',

    world: {
      width: 18000,
      height: 13500,
      margin: 150,
      boundaryDps: 400,
      // 软边界：蛇头撞墙会被柔和地弹回，而不是直接死亡。
      wallBounceLoss: 0.3,
    },

    camera: {
      desktopViewW: 1120,
      desktopViewH: 760,
      mobileViewW: 520,
      mobileViewH: 900,
      mobileLandscapeW: 820,
      mobileLandscapeH: 520,
      follow: 6.2,
      zoomFollow: 2.0,
      leadSeconds: 0.13,
      minZoom: 0.2,
      maxZoom: 1.8,
      // 蛇越大，视野会逐渐拉远。数值越大，拉远越明显。
      sizeZoomPower: 0.52,
      stageZoomOut: 0.028,
      startRadiusReference: 11.2,
      boostZoom: 0.035,
      maxShake: 30,
    },

    player: {
      name: '你',
      segments: 26,
      girth: 1.03,
      baseSpeed: 266,
      speedScale: 1.0,
      turnScale: 1.28,
      spawnShield: 1.5,
      startScore: 0,
      // 玩家疾冲没有体力限制，只持续消耗积分。
      staminaMax: 100,
      staminaDrain: 12.5,
      staminaRegen: 12,
      boostMultiplier: 1.58,
      // 1.0 初版：略微降低玩家的食物积分与自然积分速度，拉长一局时长。
      foodScoreGainMul: 0.88,
      passiveScoreGainMul: 0.85,
      largeBoostSpeedBonus: 0.34,
      largeBoostTurnBonus: 0.3,
      largeBodyEvoSpeedBonus: 0.6,
      largeBodyEvoTurnBonus: 1.8,
      largeBodyEvoFlatTurnBonus: 0.7,
      largeBoostEvoSpeedBonus: 0.1,
      largeBoostEvoTurnBonus: 0.08,
      sharpTurnBonus: 0.42,
      boostMinGate: 20,
      // 冲刺积分/秒：以 15000 分为界，小蛇更轻，大蛇更重。
      boostScoreByStage: [30, 44, 62, 96, 148, 190, 240, 310],
      // 体力越低，冲刺扣分越高；满体力 1.0，耗尽约 1.9。
      boostLowStaminaCostMul: 0.9,
      respawnScoreKeep: 0.25,
      respawnDelay: 0.75,
      boostScoreDrain: 125,
    },

    npc: {
      count: 10,
      respawnMin: 2.4,
      respawnMax: 4.8,
      minSegments: 17,
      maxSegments: 68,
      // 越靠后的区间越稀有，让世界里有少量“巨物”级蛇王。
      largeChance: 0.18,
      spawnShield: 1.4,
      baseSpeed: 214,
      boostMultiplier: 1.52,
      largeBoostSpeedBonus: 0.22,
      largeBoostTurnBonus: 0.16,
      largeBodyEvoSpeedBonus: 0.42,
      largeBodyEvoTurnBonus: 1.0,
      largeBodyEvoFlatTurnBonus: 0.5,
      largeBoostEvoSpeedBonus: 0.08,
      largeBoostEvoTurnBonus: 0.06,
      staminaMax: 100,
      staminaDrain: 17,
      staminaRegen: 15,
      aiThinkMin: 0.09,
      aiThinkMax: 0.18,
      aiSightBase: 620,
      aiSightAggression: 480,
      minSpawnDistanceFromPlayer: 780,
      minSpawnDistanceFromSnake: 220,
      initialScorePerSegment: 9,
      initialScoreRandom: 180,
    },

    snake: {
      maxSegments: 600,
      maxRadius: 50,
      minSegments: 13,
      // 半径由身体的“长度质量”决定；吃食物变长、变粗、变重。
      baseRadius: 8.8,
      radiusGrowthPower: 0.86,
      radiusGrowthScale: 0.42,
      headRadiusScale: 1.34,
      minSpacing: 6.8,
      maxSpacing: 30,
      spacingRadiusScale: 0.56,
      spacingBase: 2.8,
      nodeCountFactor: 1.25,
      minNodes: 22,
      maxNodes: 400,
      taperMin: 0.34,
      taperMax: 0.76,
      collisionForgiveness: 0.82,
      speedSizePenalty: 0.16,
      turnBase: 3.5,
      turnSizePower: 0.24,
      turnBoostPenalty: 0.9,
      passiveScoreBase: 5.2,
      passiveScoreSegment: 0.31,
      passiveScoreRadius: 0.8,
      killScoreBase: 45,
      killScoreVictimPercent: 0.17,
      killScoreVictimSegment: 1.6,
      foodMagnetPadding: 46,
      // 积分每增加/减少 1 点，身体长度随之增减。
      bodySegmentsPerScore: 0.0106,
      largeBodyStart: 90,
      largeBodyFull: 380,
    },

    food: {
      initial: 6500,
      maxCount: 9000,
      respawnPerSecond: 8.0,
      maxRespawnBatch: 22,
      pickupPadding: 20,
      wakeRadius: 2600,
      // 所有蛇头的轻磁力：略微扩大进食手感，不改变拾取判定。
      baseMagnetRadius: 155,
      baseMagnetPull: 90,
      types: [
        {
          id: 'mote',
          weight: 67,
          radius: [2.4, 4.2],
          value: [3, 7],
          growth: [0.55, 0.95],
          colors: ['#87ffd4', '#57eaf4', '#b8ff99'],
          glow: '#64ffd0',
          label: '微光孢子',
        },
        {
          id: 'amber',
          weight: 23,
          radius: [3.8, 5.4],
          value: [9, 16],
          growth: [0.95, 1.55],
          colors: ['#ffd36f', '#ffb05c', '#fff0a6'],
          glow: '#ffcc66',
          label: '琥珀浆果',
        },
        {
          id: 'pearl',
          weight: 8,
          radius: [5.4, 7.4],
          value: [20, 34],
          growth: [1.6, 2.45],
          colors: ['#ff9edb', '#c49bff', '#f7d8ff'],
          glow: '#f19dff',
          label: '月华珍珠',
        },
        {
          id: 'relic',
          weight: 2,
          radius: [7.4, 9.6],
          value: [42, 70],
          growth: [2.7, 4.1],
          colors: ['#fff5c7', '#9dfff3', '#ffd76e'],
          glow: '#fff3bd',
          label: '祖鳞残片',
        },
      ],
    },

    buffs: {
      radius: 19,
      pickupPadding: 10,
      initial: 20,
      targetCount: 22,
      maxCount: 27,
      respawnInterval: 2.9,
      initialStarterCount: 3,
      starterDistance: [270, 520],
      // 复活 / 刷新时的位置分布：偏向场上某条蛇附近，保证“探索有回报”。
      nearSnakeChance: 0.58,
      nearSnakeDistance: [420, 1650],
    },

    // 世界事件：限时蛇王与食物潮。数值独立于普通 NPC / 食物刷新。
    events: {
      snakeKing: {
        firstDelay: [24, 36],
        respawnDelay: [55, 75],
        lifetime: [38, 50],
        scoreMin: 16000,
        scoreMax: 25000,
        scoreLead: 10000,
        segments: [150, 230],
        maxScore: 25000,
        initialShield: 1.8,
        burstFood: 190,
        burstRadius: 520,
      },
      foodTide: {
        firstDelay: [18, 28],
        interval: [52, 72],
        duration: [10, 14],
        count: 250,
        radius: [880, 1260],
        pulseInterval: 0.55,
        qualityBias: 1.45,
      },
    },

    combat: {
      extraHeadKillRadius: 1.08,
      tailHeadKillRadius: 1.2,
      killDropsBase: 14,
      killDropsPerSegment: 0.60,
      killDropMax: 200,
      lootValueMin: 18,
      lootValueMax: 38,
      headHitGrace: 0.35,
    },

    particles: {
      max: 640,
    },

    // 原创程序化背景音乐。改 bpm / volume / enabled 即可快速换风格或关闭。
    music: {
      enabled: true,
      bpm: 112,
      volume: 0.32,
      fadeIn: 1.8,
      fadeOut: 0.7,
      lookahead: 0.6,
    },

    ui: {
      hudRefresh: 0.09,
      killFeedLifetime: 5.5,
      toastLifetime: 2.4,
      lowStamina: 22,
    },

    // 身体进化：只决定体型、鳞甲与身体形态，不再直接决定终极阶级。
    // 身体阶段：0 -> 2000 -> 6000 -> 10000 -> 15000 -> 22000 -> 30000 -> 40000 -> 100000 分。
    // 100000 分是彩蛋形态“真神龙”：外观与技能永久死亡规则同时切换。
    evolution: {
      thresholds: [0, 2000, 6000, 10000, 15000, 22000, 30000, 40000, 100000],
      stageNames: ['凡鳞幼蛇', '鬓鳞', '覆鳞', '蛟形', '龙相', '真龙', '圣龙', '神龙', '真神龙'],
      stageTitles: ['初醒', '生鬓', '覆鳞', '化蛟', '龙相初成', '真龙降临', '圣龙降世', '神龙降临', '真神降临'],
      // 觉醒独立于身体阶段：达到节点后永久保留，每次觉醒三选一。
      awakeningThresholds: [12000, 18000, 26000, 36000],
      awakeningNames: ['初醒', '共鸣', '龙威', '天启'],
      awakeningLabels: ['I', 'II', 'III', 'IV'],
    },

    dragon: {
      // 圣龙形态在 18000 分解锁吐息；跌至 16000 分以下失去吐息。
      unlockScore: 12000,
      keepScore: 10000,
      chargeTime: 0.9,
      victoryDelay: 1.7,
      breathLength: 3000,
      breathSpread: 0.5,
      range: 3000,
      halfAngle: 0.24,
      selfScoreDrain: 200,
      npcScorePerTick: 1000,
      npcSegmentPerTick: 3.5,
      npcTickInterval: 0.2,
      steamTime: 1.2,
    },

    // 30000 分神龙：风格专属终极。强度对标 3 秒龙息：600 分代价。
    ultimate: {
      cost: 600,
      cooldown: 30,
      windup: 1.1,
      rootsDuration: 3,
      rootsRadius: 850,
      tailRadius: 850,
      scalesDuration: 4,
      scalesRadius: 650,
      shedRadius: 600,
      tickInterval: 0.2,
      // 原子吐息喷中头部的极低概率秒杀。
      headshotChance: 0.000025,
    },

    // 玩家连续 8 秒未进食后，每秒流失 50 积分；身体长度始终由积分严格推算。
    hunger: {
      max: 100,
      start: 62,
      drain: 2.15,
      warn: 0.3,
      graceTime: 8,
      scoreDrain: 50,
      // 0.34：饥饿惩罚改为按当前积分比例扣，另设单次上限，避免小蛇一断食就崩。
      scoreDrainPct: 0.005,
      scoreDrainMax: 60,
      segmentDrain: 1.15,
      growthFeed: 3.4,
      valueFeed: 0.07,
    },

    storage: {
      bestScoreKey: 'serpent-arena-best-v1',
      mutedKey: 'serpent-arena-muted-v1',
      skinKey: 'serpent-arena-skin-v1',
    },
  };

  // ---------------------------------------------------------------------------
  // 生物外观库。修改这里即可新增肤色、头型、花纹。
  // ---------------------------------------------------------------------------
  SA.PALETTES = [
    {
      id: 'ember',
      base: '#ff6b5a', body2: '#b52f3b', dark: '#67151f',
      light: '#ffd4a3', accent: '#ffd166', belly: '#ffb38a', eye: '#fff1a8',
    },
    {
      id: 'verdant',
      base: '#58d68d', body2: '#23855c', dark: '#0a4434',
      light: '#dcffd2', accent: '#b5f36b', belly: '#b9ffdc', eye: '#fff3a0',
    },
    {
      id: 'amethyst',
      base: '#b07cff', body2: '#6436a9', dark: '#2d1a4f',
      light: '#eedcff', accent: '#ff99e2', belly: '#d8c3ff', eye: '#a9fff3',
    },
    {
      id: 'frost',
      base: '#74d7ff', body2: '#2b83ad', dark: '#123b55',
      light: '#e9fcff', accent: '#b8fffb', belly: '#c9f3ff', eye: '#152d45',
    },
    {
      id: 'gilded',
      base: '#e6b85f', body2: '#9e6a27', dark: '#543312',
      light: '#fff2bf', accent: '#ffe38a', belly: '#ffdba0', eye: '#18251f',
    },
    {
      id: 'crimson',
      base: '#e9547f', body2: '#96254c', dark: '#4e1228',
      light: '#ffd4df', accent: '#ff8ba9', belly: '#ffb0c4', eye: '#ffeab1',
    },
    {
      id: 'spectral',
      base: '#98afc5', body2: '#4d647b', dark: '#253542',
      light: '#f1f8ff', accent: '#b8fff6', belly: '#c9dae9', eye: '#b2fff6',
    },
    {
      id: 'toxic',
      base: '#b8ef4c', body2: '#669521', dark: '#2d4511',
      light: '#f1ffb2', accent: '#fff279', belly: '#dcff9d', eye: '#ff7d5b',
    },
    {
      id: 'ocean',
      base: '#4ba9ff', body2: '#2260a2', dark: '#102d52',
      light: '#d2ecff', accent: '#79ffe6', belly: '#98d9ff', eye: '#f8ffcc',
    },
    {
      id: 'ash',
      base: '#c5a28b', body2: '#765346', dark: '#3e2f2a',
      light: '#ffe6ce', accent: '#ffb27b', belly: '#e9c9aa', eye: '#ffec9d',
    },
    {
      id: 'thorn',
      base: '#d7a05c', body2: '#80502f', dark: '#3d271c',
      light: '#ffe4bd', accent: '#ff855f', belly: '#eec29a', eye: '#f7ffc4',
    },
    {
      id: 'void',
      base: '#8c79d8', body2: '#4b3a8f', dark: '#211a44',
      light: '#dcd3ff', accent: '#db9aff', belly: '#c2b3ff', eye: '#fbffac',
    },
  ];

  // 五系属性：每系对应一套终极、一个单字徽标与一条很轻的被动。
  // 被动只改变手感，不叠加复杂的常驻 UI。
  SA.ELEMENTS = [
    {
      id: 'wood', name: '木', glyph: '木', label: '森罗盘根',
      color: '#7dffc7', glow: '#e2ffb0', dark: '#07382d', ultimateId: 'roots',
      passive: '减速抗性 +35%；蛇头贴近其他蛇身体时，缓慢回复积分。',
      passiveShort: '缠斗回响',
    },
    {
      id: 'fire', name: '火', glyph: '火', label: '焚天火球',
      color: '#ff8a5c', glow: '#ffe1a3', dark: '#3b160d', ultimateId: 'tail',
      passive: '技能命中附加 2.2 秒灼烧，持续削减目标积分。',
      passiveShort: '余烬',
    },
    {
      id: 'storm', name: '雷', glyph: '雷', label: '雷霆锁链',
      color: '#7bdcff', glow: '#edfdff', dark: '#062b43', ultimateId: 'scales',
      passive: '疾冲体力消耗 -18%，疾冲速度 +10%。',
      passiveShort: '雷驰',
    },
    {
      id: 'void', name: '幽', glyph: '幽', label: '虚空分身',
      color: '#c79bff', glow: '#ffd5ff', dark: '#25103d', ultimateId: 'shed',
      passive: '低血量时每局获得一次残影替死，免于一次致命伤害。',
      passiveShort: '残影',
    },
    {
      id: 'atomic', name: '原', glyph: '原', label: '原子吐息',
      color: '#ffe39a', glow: '#fff9df', dark: '#3c2b08', ultimateId: 'atomicBreath',
      passive: '终极蓄力速度 +22%，但转向速度 -8%。',
      passiveShort: '过载',
    },
  ];
  SA.ELEMENT_MAP = SA.ELEMENTS.reduce((map, el) => {
    map[el.id] = el;
    return map;
  }, {});
  // 12 套肤色分成五系，保证同屏敌人有明确而不过量的属性差异。
  SA.ELEMENT_BY_PALETTE = {
    ember: 'fire',
    crimson: 'fire',
    thorn: 'fire',
    ash: 'fire',
    verdant: 'wood',
    toxic: 'wood',
    frost: 'storm',
    ocean: 'storm',
    amethyst: 'void',
    spectral: 'void',
    void: 'void',
    gilded: 'atomic',
  };

  SA.PLAYER_VISUAL = {
    palette: {
      id: 'sovereign',
      base: '#57efb6', body2: '#1f9c7f', dark: '#075248',
      light: '#efffe5', accent: '#ffd66a', belly: '#b8ffe9', eye: '#ffdf6f',
    },
    headStyle: 'sovereign',
    pattern: 'diamonds',
    girth: CONFIG.player.girth,
    taper: 0.58,
    spikes: false,
    fins: true,
    barbels: true,
    royal: true,
  };

  SA.NPC_NAMES = [
    '赤练', '烬尾', '青棂', '玄甲', '白蚀', '苍牙', '墨鳞', '霜歌',
    '绮罗', '无咎', '夜枭', '绯月', '沉渊', '石萼', '风荷', '照野',
    '乌啼', '枯荣', '流萤', '山鬼', '长庚', '不周', '浮骸', '照胆',
  ];

  SA.NPC_TITLES = ['游猎者', '弑首者', '深林客', '缄默巨物', '无光行者', '尾刃', '旧日遗种'];

  SA.HEAD_STYLES = ['viper', 'python', 'cobra', 'drake', 'wraith'];
  SA.PATTERNS = ['bands', 'diamonds', 'spots', 'scales', 'none'];

  SA.WORLD_ZONES = [
    { name: '沉光渊', x: 0.50, y: 0.51 },
    { name: '珊瑚骨林', x: 0.22, y: 0.28 },
    { name: '旧日祭坛', x: 0.78, y: 0.24 },
    { name: '无光海', x: 0.25, y: 0.76 },
    { name: '星坠坑', x: 0.76, y: 0.77 },
    { name: '蜃楼边界', x: 0.50, y: 0.10 },
  ];

  SA.FOOD_COLORS = CONFIG.food.types.map((t) => t.glow);

  SA.CONFIG = CONFIG;
  SA.IS_MOBILE = IS_MOBILE;

  // 方便之后制作关卡时从外部覆盖参数：
  // SerpentArena.config.player.baseSpeed = 240; 然后重新开始一局。
  SA.setConfig = function (patch) {
    if (!patch) return;
    const walk = (target, source) => {
      Object.keys(source).forEach((key) => {
        const value = source[key];
        if (value && typeof value === 'object' && !Array.isArray(value) && typeof target[key] === 'object') {
          walk(target[key], value);
        } else {
          target[key] = value;
        }
      });
    };
    walk(CONFIG, patch);
  };
})();
