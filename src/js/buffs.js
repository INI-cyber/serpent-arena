/*
 * buffs.js — 增益 / 减益图鉴与效果参数。
 *
 * 想新增一种 buff：
 *   1. 在 SA.BUFFS 里加一条定义（带 weight / duration / glyph / 说明）。
 *   2. 在 SA.BUFF_TUNING 里加数值。
 *   3. 在 snake.js 的 stats / getExtraHeads 或 game.js 的对应系统里接入效果。
 *   4. 图鉴和 HUD 会自动读取，无需改 HTML。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const BUFFS = {
    mini: {
      id: 'mini',
      name: '小分身',
      short: '分身',
      kind: 'buff',
      rarity: '史诗',
      glyph: '分',
      color: '#8fe6ff',
      glow: '#e0fbff',
      weight: 6,
      duration: 14,
      description:
        '召唤两只小分身跟随本体，替本体吸引火力。分身被吃不会伤害或惩罚本体；但分身掉落的食物本体不能吃，只能留给其他蛇。',
      tip: '召唤两只诱敌分身',
    },
    haste: {
      id: 'haste',
      name: '疾行',
      short: '加速',
      kind: 'buff',
      rarity: '普通',
      glyph: '速',
      color: '#62f6cb',
      glow: '#c9fff0',
      weight: 12,
      duration: 9,
      description: '9 秒内移动速度 +38%，转向速度 +12%。速度增益会与狂暴叠加。',
      tip: '移速 +38%',
    },
    triple: {
      id: 'triple',
      name: '三首',
      short: '三头',
      kind: 'buff',
      rarity: '史诗',
      glyph: '三',
      color: '#ffd25f',
      glow: '#fff6c8',
      weight: 5,
      duration: 18,
      description:
        '18 秒内颈侧分出两颗协同攻击蛇头。额外蛇头可撞杀敌方主蛇头，但不会被身体碰撞伤害；可与双首同时存在，最多三首。',
      tip: '生出两颗攻击蛇头',
    },
    ironhead: {
      id: 'ironhead',
      name: '铁颚',
      short: '铁头',
      kind: 'buff',
      rarity: '稀有',
      glyph: '铁',
      color: '#b8d8ff',
      glow: '#f0f8ff',
      weight: 7,
      duration: 12,
      description:
        '12 秒内主蛇头披上陨铁鳞甲：免疫身体撞击，并可主动撞碎未受保护的敌方主蛇头。',
      tip: '主蛇头无敌 · 头槌反杀',
    },
    slow: {
      id: 'slow',
      name: '泥沼',
      short: '减速',
      kind: 'debuff',
      rarity: '诅咒',
      glyph: '滞',
      color: '#7d9fff',
      glow: '#c6d5ff',
      weight: 8,
      duration: 8,
      description: '8 秒内移动速度 -36%，转向变得迟钝。危险的环境诅咒，但不会直接扣分。',
      tip: '移速 -36%',
    },
    tailhead: {
      id: 'tailhead',
      name: '尾首',
      short: '蛇尾变头',
      kind: 'buff',
      rarity: '稀有',
      glyph: '尾',
      color: '#ff9d64',
      glow: '#ffe0c4',
      weight: 6,
      duration: 16,
      description:
        '16 秒内尾端觉醒为一颗蛇首，尾部的斩首判定范围扩大 20%。转动身体，用尾首反杀追尾者。',
      tip: '尾端变成攻击蛇头',
    },
    twin: {
      id: 'twin',
      name: '双首',
      short: '双头蛇',
      kind: 'buff',
      rarity: '稀有',
      glyph: '双',
      color: '#ffb95f',
      glow: '#fff0c8',
      weight: 7,
      duration: 18,
      description:
        '18 秒内颈侧长出一颗协同攻击蛇头，可主动撞杀敌方主蛇头。与三首叠加时以三首为准。',
      tip: '生出一颗攻击蛇头',
    },
    magnet: {
      id: 'magnet',
      name: '鳞磁',
      short: '磁力',
      kind: 'buff',
      rarity: '普通',
      glyph: '磁',
      color: '#78b8ff',
      glow: '#d5eaff',
      weight: 9,
      duration: 12,
      description: '12 秒内形成 380 半径的食物引力场，附近的孢子与珍珠会加速飞向蛇头。',
      tip: '吸引附近食物',
    },
    phase: {
      id: 'phase',
      name: '虚化',
      short: '虚化',
      kind: 'buff',
      rarity: '史诗',
      glyph: '虚',
      color: '#b494ff',
      glow: '#ecdcff',
      weight: 6,
      duration: 8,
      description:
        '8 秒内身体半透明：不会撞上其他蛇的身体而死亡，也不会被额外蛇头命中。主动出击的好时机。',
      tip: '免疫身体碰撞',
    },
    chrono: {
      id: 'chrono',
      name: '时缓',
      short: '时缓',
      kind: 'buff',
      rarity: '稀有',
      glyph: '缓',
      color: '#66e6ff',
      glow: '#d2fbff',
      weight: 6,
      duration: 8,
      description: '8 秒内展开时缓场：除自己以外，场上所有蛇的移动速度 -28%。追赶与逃脱皆宜。',
      tip: '让其他所有蛇变慢',
    },
    frenzy: {
      id: 'frenzy',
      name: '狂鳞',
      short: '狂暴',
      kind: 'buff',
      rarity: '稀有',
      glyph: '狂',
      color: '#ff6655',
      glow: '#ffd0bd',
      weight: 8,
      duration: 10,
      description: '10 秒内移速 +20%，所有积分获取 +55%。体表燃起猩红光焰，适合冲分与冲撞。',
      tip: '移速与积分提升',
    },
    reverse: {
      id: 'reverse',
      name: '逆鳞',
      short: '反向控制',
      kind: 'debuff',
      rarity: '诅咒',
      glyph: '逆',
      color: '#d388ff',
      glow: '#f0d5ff',
      weight: 5,
      duration: 7,
      description: '7 秒内方向控制反转：鼠标、键盘与摇杆的转向会被镜像。保持冷静，或者先绕一个大圈。',
      tip: '方向控制反转',
    },
    shrink: {
      id: 'shrink',
      name: '枯鳞',
      short: '萎缩',
      kind: 'debuff',
      rarity: '诅咒',
      glyph: '缩',
      color: '#c5e072',
      glow: '#efffc9',
      weight: 4,
      duration: 7,
      description:
        '立即失去 22% 体长，并在 7 秒内移速 -15%。掉下的体鳞会变成散落的食物，可能被别人捡走。',
      tip: '体长 -22%',
    },
  };

  const TUNING = {
    haste: { speed: 1.38, turn: 1.12 },
    slow: { speed: 0.64, turn: 0.86 },
    frenzy: { speed: 1.2, score: 1.55 },
    chrono: { otherSpeed: 0.72 },
    shrink: { segmentLoss: 0.22, speed: 0.85 },
    magnet: { radius: 380, pull: 500 },
    mini: { count: 2, segments: 14, girth: 0.5, duration: 14 },
    // 铁头 / 虚化 / 尾首 / 分身等由机制代码直接判断，无需重复数值。
  };

  const ORDER = [
    'mini', 'haste', 'triple', 'ironhead', 'slow', 'tailhead',
    'twin', 'magnet', 'phase', 'chrono', 'frenzy', 'reverse', 'shrink',
  ];

  const getBuff = (id) => BUFFS[id] || null;
  const listOf = (kind) => ORDER.map(getBuff).filter((b) => b && (!kind || b.kind === kind));

  const randomBuff = () => SA.Utils.weightedPick(ORDER.map(getBuff), (buff) => buff.weight);

  SA.BUFFS = BUFFS;
  SA.BUFF_ORDER = ORDER;
  SA.BUFF_TUNING = TUNING;
  SA.getBuff = getBuff;
  SA.listBuffs = listOf;
  SA.randomBuff = randomBuff;
})();
