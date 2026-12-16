/* utils.js — 数学、颜色、随机、格式化与 DOM 小工具。 */
(function () {
  'use strict';

  const SA = (window.SA = window.SA || {});
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const clamp01 = (v) => clamp(v, 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const inverseLerp = (a, b, v) => (b === a ? 0 : clamp01((v - a) / (b - a)));
  const smoothstep = (t) => {
    t = clamp01(t);
    return t * t * (3 - 2 * t);
  };
  // 帧率无关的阻尼插值。lambda 越大，追随越快。
  const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));
  const normalizeAngle = (a) => {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  };
  const angleDelta = (from, to) => normalizeAngle(to - from);
  const turnToward = (current, target, maxStep) => {
    const diff = angleDelta(current, target);
    if (Math.abs(diff) <= maxStep) return normalizeAngle(target);
    return normalizeAngle(current + Math.sign(diff) * maxStep);
  };
  const dist2 = (ax, ay, bx, by) => {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  };
  const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
  const randomRange = (min, max) => min + Math.random() * (max - min);
  const randomInt = (min, max) => Math.floor(randomRange(min, max + 1));
  const randomArrayRange = (range) => randomRange(range[0], range[1]);
  const pick = (array) => array[(Math.random() * array.length) | 0];
  const chance = (probability) => Math.random() < probability;
  const shuffle = (array) => {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = (Math.random() * (i + 1)) | 0;
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const weightedPick = (items, weightOf) => {
    let total = 0;
    for (let i = 0; i < items.length; i += 1) total += Math.max(0, weightOf(items[i], i));
    if (total <= 0) return items[0];
    let roll = Math.random() * total;
    for (let i = 0; i < items.length; i += 1) {
      roll -= Math.max(0, weightOf(items[i], i));
      if (roll <= 0) return items[i];
    }
    return items[items.length - 1];
  };
  const probabilityTable = (defs, chanceOverride) => {
    if (Array.isArray(chanceOverride)) {
      const total = chanceOverride.reduce((a, b) => a + b, 0);
      let roll = Math.random() * total;
      for (let i = 0; i < chanceOverride.length; i += 1) {
        roll -= chanceOverride[i];
        if (roll <= 0) return defs[i];
      }
      return defs[defs.length - 1];
    }
    return pick(defs);
  };
  const mulberry32 = (seed) => {
    let state = seed >>> 0;
    return function next() {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash2d = (x, y, seed) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 69069);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // ---- 颜色 ---------------------------------------------------------------
  const colorCache = new Map();
  const parseHex = (hex) => {
    if (!hex) return [255, 255, 255];
    if (colorCache.has(hex)) return colorCache.get(hex);
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
    const value = parseInt(clean, 16);
    const rgb = Number.isFinite(value)
      ? [(value >> 16) & 255, (value >> 8) & 255, value & 255]
      : [255, 255, 255];
    colorCache.set(hex, rgb);
    return rgb;
  };
  const rgba = (hex, alpha) => {
    const [r, g, b] = parseHex(hex);
    return `rgba(${r},${g},${b},${clamp01(alpha)})`;
  };
  const rgbString = (hex) => {
    const [r, g, b] = parseHex(hex);
    return `rgb(${r},${g},${b})`;
  };
  const rgbArray = (hex) => parseHex(hex);
  const mixColor = (a, b, t) => {
    const ca = parseHex(a);
    const cb = parseHex(b);
    const r = Math.round(lerp(ca[0], cb[0], clamp01(t)));
    const g = Math.round(lerp(ca[1], cb[1], clamp01(t)));
    const bl = Math.round(lerp(ca[2], cb[2], clamp01(t)));
    return `rgb(${r},${g},${bl})`;
  };
  const mixHex = (a, b, t) => {
    const ca = parseHex(a);
    const cb = parseHex(b);
    const k = clamp01(t);
    const toHex = (v) => Math.round(lerp(ca[v], cb[v], k)).toString(16).padStart(2, '0');
    return `#${toHex(0)}${toHex(1)}${toHex(2)}`;
  };
  const lighten = (hex, amount) => mixColor(hex, '#ffffff', amount);
  const darken = (hex, amount) => mixColor(hex, '#06100e', amount);
  const adjustAlphaColor = (hex, alpha) => rgba(hex, alpha);

  // ---- 文本 / 格式化 ------------------------------------------------------
  // QuickJS（Android 原生运行时）默认不带 Intl，提供同样的千分位格式即可。
  const numberFormat = (typeof Intl !== 'undefined' && Intl.NumberFormat)
    ? new Intl.NumberFormat('en-US')
    : {
      format: (value) => {
        const s = String(Math.max(0, Math.floor(Number(value) || 0)));
        let out = '';
        for (let i = 0; i < s.length; i += 1) {
          if (i > 0 && (s.length - i) % 3 === 0) out += ',';
          out += s[i];
        }
        return out;
      },
    };
  const formatNumber = (n) => numberFormat.format(Math.max(0, Math.floor(n || 0)));
  const formatScore = (n) => {
    n = Math.max(0, Math.floor(n || 0));
    if (n >= 1000000) return `${(n / 1000000).toFixed(n >= 10000000 ? 0 : 1)}m`;
    if (n >= 10000) return `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k`;
    return numberFormat.format(n);
  };
  const formatTime = (seconds) => {
    seconds = Math.max(0, Math.floor(seconds || 0));
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };
  const escapeHtml = (value) =>
    String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  // ---- Canvas 小工具 ------------------------------------------------------
  const roundRectPath = (ctx, x, y, w, h, radius) => {
    const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const polygonPath = (ctx, points) => {
    ctx.beginPath();
    if (!points.length) return;
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
  };

  // ---- 存储 ---------------------------------------------------------------
  const safeStorage = {
    get(key, fallback) {
      try {
        const value = window.localStorage.getItem(key);
        return value == null ? fallback : value;
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, String(value));
        return true;
      } catch (err) {
        return false;
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch (err) {
        /* noop */
      }
    },
  };

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) {
      return false;
    }
  };

  SA.Utils = {
    TAU,
    clamp,
    clamp01,
    lerp,
    inverseLerp,
    smoothstep,
    damp,
    normalizeAngle,
    angleDelta,
    turnToward,
    dist,
    dist2,
    randomRange,
    randomInt,
    randomArrayRange,
    pick,
    chance,
    shuffle,
    weightedPick,
    probabilityTable,
    mulberry32,
    hash2d,
    parseHex,
    rgba,
    rgbString,
    rgbArray,
    mixColor,
    mixHex,
    lighten,
    darken,
    formatNumber,
    formatScore,
    formatTime,
    escapeHtml,
    roundRectPath,
    polygonPath,
    safeStorage,
    prefersReducedMotion,
  };
})();
