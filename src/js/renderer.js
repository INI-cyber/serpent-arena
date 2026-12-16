/*
 * renderer.js — 场景、网格、地图光景、食物、buff、小地图、准星与屏幕后处理。
 * 蛇的造型绘制独立在 snake-artist.js。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;

  // 八个进化阶段对应八种地图生态；由玩家当前龙脉形态驱动。
  const EVO_THEMES = [
    { name: '泥土', kind: 'dirt', top: '#171008', bottom: '#080503', ground0: '#332314', ground1: '#1a1109', accent: '#d9a253', grid: 'rgba(217,162,83,0.07)', glow: 'rgba(145,91,37,0.18)' },
    { name: '草地', kind: 'grass', top: '#102016', bottom: '#050d08', ground0: '#1e4a2c', ground1: '#0c2115', accent: '#86e88d', grid: 'rgba(134,232,141,0.06)', glow: 'rgba(63,164,93,0.16)' },
    { name: '森林', kind: 'forest', top: '#0b1b13', bottom: '#030b07', ground0: '#173a24', ground1: '#091d12', accent: '#6ddf9a', grid: 'rgba(109,223,154,0.055)', glow: 'rgba(32,120,69,0.2)' },
    { name: '精灵之森', kind: 'spirit', top: '#071c24', bottom: '#020911', ground0: '#123b45', ground1: '#061a26', accent: '#73f7ff', grid: 'rgba(115,247,255,0.07)', glow: 'rgba(36,145,191,0.2)' },
    { name: '火山', kind: 'volcano', top: '#200d09', bottom: '#090303', ground0: '#3b1b14', ground1: '#1b0a08', accent: '#ff7b45', grid: 'rgba(255,123,69,0.075)', glow: 'rgba(196,60,24,0.2)' },
    { name: '海洋', kind: 'ocean', top: '#071b2a', bottom: '#020912', ground0: '#0c3555', ground1: '#051b30', accent: '#78dbff', grid: 'rgba(120,219,255,0.065)', glow: 'rgba(30,109,173,0.2)' },
    { name: '赛博世界', kind: 'cyber', top: '#0b0b23', bottom: '#03030c', ground0: '#171238', ground1: '#08051c', accent: '#ff66d8', grid: 'rgba(255,102,216,0.085)', glow: 'rgba(104,61,255,0.18)' },
    { name: '动态宇宙', kind: 'cosmic', top: '#050616', bottom: '#010107', ground0: '#0b0c2a', ground1: '#030311', accent: '#a78bff', grid: 'rgba(167,139,255,0.075)', glow: 'rgba(88,52,196,0.2)' },
  ];


  class Renderer {
    constructor(canvas, minimap, camera, game) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.contextLost = false;
      this.mobile = !!SA.IS_MOBILE;
      this.lowFx = this.mobile;
      this.adaptiveScale = 1;
      this._lostAt = 0;
      this._recoveryTimer = null;
      this._recoveryTries = 0;
      this._renderFailures = 0;
      this._contextSafeMode = false;
      this._recoveryVerified = false;
      this._onContextLost = (event) => {
        try { event.preventDefault(); } catch (err) { /* noop */ }
        this.contextLost = true;
        this._lostAt = performance.now();
        this._recoveryTries = 0;
        this._contextSafeMode = true;
        this.lowFx = true;
        try { if (this.game && this.game.pauseForRecovery) this.game.pauseForRecovery(); } catch (err) { /* noop */ }
        // 不立刻弹遮罩：先快速自愈；只有持续失败才显示覆盖层。
        this._hideRecovery();
        this._scheduleRecovery(60);
        console.warn('[Renderer] canvas context lost');
      };
      this._onContextRestored = () => {
        this.contextLost = false;
        this._lostAt = 0;
        this._recoveryTries = 0;
        try { this.ctx = this.canvas.getContext('2d', { alpha: false }); } catch (err) { /* noop */ }
        this._vignette = null;
        try { this._buildTexture(); } catch (err) { /* noop */ }
        this.resize();
        this._hideRecovery();
        try { if (this.game && this.game.resumeFromRecovery) this.game.resumeFromRecovery(); } catch (err) { /* noop */ }
        console.warn('[Renderer] canvas context restored');
      };
      this._bindCanvasContextEvents(canvas);
      this.minimap = minimap;
      this.minimapCtx = minimap ? minimap.getContext('2d') : null;
      this.camera = camera;
      this.game = game;
      this.width = window.innerWidth || 1280;
      this.height = window.innerHeight || 800;
      this.dpr = 1;
      this.renderHeight = 1080;
      this.minimapW = 220;
      this.minimapH = 165;
      this.debug = !!game.debug;
      this._vignette = null;
      this._vignetteW = 0;
      this._vignetteH = 0;
      this._visibleFoods = [];
      this._bgImages = Object.create(null);
      this._bgStage = -1;
      this._bgPrevStage = -1;
      this._bgFade = 1;
      this._imageBgActive = false;
      this.mapTexture = null;
      this._mapTextureLoading = false;
      this._visibleBuffs = [];
      this.fps = 60;
      this._frameAcc = 0;
      this._frameCount = 0;
      this._minimapAccumulator = 0;
      this._resize = this.resize.bind(this);
      window.addEventListener('resize', this._resize);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', this._resize);
      window.addEventListener('orientationchange', () => setTimeout(this._resize, 160));
      this._generateWorldArt();
      this._buildTexture();
      this.resize();
      if (minimap && !minimap.width) {
        minimap.width = 300;
        minimap.height = 220;
      }
    }

    _bindCanvasContextEvents(target) {
      if (!target) return;
      target.addEventListener('contextlost', this._onContextLost);
      target.addEventListener('contextrestored', this._onContextRestored);
      target.addEventListener('contextmenu', (event) => event.preventDefault());
    }

    resize() {
      const width = Math.max(320, Math.round(window.innerWidth || document.documentElement.clientWidth || 1280));
      const height = Math.max(260, Math.round(window.innerHeight || document.documentElement.clientHeight || 800));
      this.width = width;
      this.height = height;
      // 720P / 1080P / 2K 渲染档位：按画面短边目标像素推导 DPR。
      const targetHeight = Math.max(480, this.renderHeight || 1080);
      let dpr = (targetHeight / height) * (this.adaptiveScale || 1);
      // 移动端按选定档位渲染，避免 1080P 档再被低特效逻辑额外缩到约 972P。
      if (this.lowFx && this.renderHeight < 1440 && !this.mobile) dpr *= 0.9;
      dpr = Math.max(0.7, Math.min(4, dpr));
      const pixelCap = this.renderHeight >= 1440 ? 6500000 : 4000000;
      const pixels = width * height * dpr * dpr;
      if (pixels > pixelCap) dpr = Math.max(0.7, Math.sqrt(pixelCap / (width * height)));
      this.dpr = dpr;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
      this.camera.resize(width, height);
      this._vignette = null;
    }

    setAdaptiveScale(scale) {
      const next = Math.max(0.65, Math.min(1, Number(scale) || 1));
      if (Math.abs(next - this.adaptiveScale) < 0.01) return;
      this.adaptiveScale = next;
      if (next < 0.9) this.lowFx = true;
      this.resize();
    }

    setResolutionHeight(height) {
      const next = Number(height) >= 1440 ? 1440 : Number(height) >= 1080 ? 1080 : 720;
      if (next === this.renderHeight) return;
      this.renderHeight = next;
      if (next >= 1440) this.lowFx = true;
      this.resize();
    }

    _resizeMinimap() {
      if (!this.minimap || !this.minimapCtx) return false;
      const rect = this.minimap.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w !== this.minimapW || h !== this.minimapH || this.minimap.width !== Math.round(w * dpr)) {
        this.minimapW = w;
        this.minimapH = h;
        this.minimap.width = Math.round(w * dpr);
        this.minimap.height = Math.round(h * dpr);
      }
      this._minimapDpr = dpr;
      return true;
    }

    _generateWorldArt() {
      const rng = U.mulberry32(0x5e7a2c1);
      const colors = ['#49c7a4', '#3ca6c2', '#9a82d6', '#c39a5b', '#5bd6ca'];
      this.decor = [];
      const count = 1050;
      const types = ['crystal', 'crystal', 'mushroom', 'kelp', 'ruin', 'bones', 'stone', 'kelp'];
      for (let i = 0; i < count; i += 1) {
        this.decor.push({
          x: 320 + rng() * (CFG.world.width - 640),
          y: 320 + rng() * (CFG.world.height - 640),
          type: types[(rng() * types.length) | 0],
          scale: 16 + rng() * 74,
          angle: rng() * U.TAU,
          color: colors[(rng() * colors.length) | 0],
          seed: rng(),
          alpha: 0.25 + rng() * 0.35,
        });
      }

      this.biomes = [];
      for (let i = 0; i < 24; i += 1) {
        this.biomes.push({
          x: rng() * CFG.world.width,
          y: rng() * CFG.world.height,
          radius: 900 + rng() * 2100,
          color: U.pick(['#0f7662', '#0b5c71', '#543778', '#755a29']),
          alpha: 0.06 + rng() * 0.07,
        });
      }

      this.zones = SA.WORLD_ZONES.map((zone, index) => ({
        name: zone.name,
        x: CFG.world.width * zone.x,
        y: CFG.world.height * zone.y,
        angle: index * 0.7,
        radius: 520 + (index % 3) * 110,
      }));
    }

    _loadMapTexture() {
      if (this.mapTexture || this._mapTextureLoading || !SA.MAP_TEXTURE || SA.DISABLE_MAP_TEXTURE) return;
      this._mapTextureLoading = true;
      const image = new Image();
      image.onload = () => {
        this.mapTexture = image;
        this._mapTextureLoading = false;
      };
      image.onerror = () => {
        this._mapTextureLoading = false;
        this.mapTexture = null;
      };
      image.src = SA.MAP_TEXTURE;
    }

    _drawMapMaterial(ctx, bounds, theme) {
      this._loadMapTexture();
      const image = this.mapTexture;
      if (!image || !image.width || !image.height) return;
      const drawLayer = (tileW, alpha, offsetX, offsetY) => {
        const tileH = tileW * (image.height / image.width);
        const startX = Math.floor((bounds.left + offsetX) / tileW) * tileW - offsetX;
        const startY = Math.floor((bounds.top + offsetY) / tileH) * tileH - offsetY;
        const endX = bounds.right + tileW;
        const endY = bounds.bottom + tileH;
        ctx.globalAlpha = alpha;
        for (let y = startY, row = 0; y <= endY; y += tileH, row += 1) {
          for (let x = startX, col = 0; x <= endX; x += tileW, col += 1) {
            const flipX = (row + col) % 2 === 1;
            const flipY = (row * 2 + col) % 3 === 0;
            ctx.save();
            ctx.translate(x + (flipX ? tileW : 0), y + (flipY ? tileH : 0));
            ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
            ctx.drawImage(image, 0, 0, tileW, tileH);
            ctx.restore();
          }
        }
      };
      ctx.save();
      if (this.lowFx) {
        // 手机高分辨率下只铺一层，减少四分之一以上的纹理绘制调用。
        drawLayer(600, 0.68, 0, 0);
      } else {
        // 两层不同尺度的镜像平铺交叠，打散单层纹理明显的重复网格。
        drawLayer(520, 0.58, 0, 0);
        drawLayer(780, 0.24, 173, 229);
      }
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = theme.ground1;
      ctx.fillRect(bounds.left, bounds.top, bounds.w, bounds.h);
      ctx.restore();
    }

    _buildTexture() {
      const tile = document.createElement('canvas');
      tile.width = 320;
      tile.height = 320;
      const tctx = tile.getContext('2d');
      const rng = U.mulberry32(0xabcd77);
      tctx.clearRect(0, 0, 320, 320);
      for (let i = 0; i < 90; i += 1) {
        const x = rng() * 320;
        const y = rng() * 320;
        const alpha = 0.02 + rng() * 0.06;
        tctx.strokeStyle = `rgba(107, 223, 186, ${alpha})`;
        tctx.lineWidth = 0.7 + rng();
        tctx.beginPath();
        tctx.moveTo(x, y);
        tctx.lineTo(x + (rng() - 0.5) * 16, y + (rng() - 0.5) * 16);
        tctx.stroke();
      }
      for (let i = 0; i < 70; i += 1) {
        tctx.fillStyle = `rgba(175, 255, 227, ${0.015 + rng() * 0.035})`;
        tctx.fillRect(rng() * 320, rng() * 320, 1, 1);
      }
      this.groundPattern = this.ctx.createPattern(tile, 'repeat');
    }

    _showRecovery(message) {
      try { if (this.game && this.game.ui) this.game.ui.showRendererRecovery(message); } catch (err) { /* noop */ }
    }

    _hideRecovery() {
      try { if (this.game && this.game.ui) this.game.ui.hideRendererRecovery(); } catch (err) { /* noop */ }
    }

    _scheduleRecovery(delay) {
      if (this._recoveryTimer) clearTimeout(this._recoveryTimer);
      this._recoveryTimer = setTimeout(() => {
        this._recoveryTimer = null;
        this._attemptRecovery();
      }, Math.max(100, delay || 500));
    }

    _afterRecovery(ctx) {
      this.ctx = ctx;
      this.contextLost = false;
      this._lostAt = 0;
      this._recoveryTries = 0;
      this._renderFailures = 0;
      this.lowFx = true;
      this._contextSafeMode = true;
      this._vignette = null;
      this.groundPattern = null;
      try { this._buildTexture(); } catch (err) { /* noop */ }
      this.resize();
      this._hideRecovery();
      try { if (this.game && this.game.resumeFromRecovery) this.game.resumeFromRecovery(); } catch (err) { /* noop */ }
      if (this.game && this.game.ui && this.game.ui.toast) {
        try {
          this.game.ui.toast('画面已恢复', '猎场状态已保留，已切换稳定画质继续游戏', { tone: 'info', glyph: '愈', duration: 2600 });
        } catch (err) { /* noop */ }
      }
    }

    _replaceCanvas() {
      const old = this.canvas;
      if (!old || !old.parentNode) return false;
      try {
        const fresh = document.createElement('canvas');
        fresh.id = old.id || 'game-canvas';
        fresh.className = old.className;
        fresh.style.cssText = old.style.cssText;
        if (old.getAttribute('aria-label')) fresh.setAttribute('aria-label', old.getAttribute('aria-label'));
        const ctx = fresh.getContext('2d', { alpha: false });
        if (!ctx) return false;
        old.parentNode.replaceChild(fresh, old);
        this.canvas = fresh;
        this._bindCanvasContextEvents(fresh);
        if (this.game) {
          this.game.canvas = fresh;
          if (this.game.input) this.game.input.canvas = fresh;
        }
        this._afterRecovery(ctx);
        console.warn('[Renderer] canvas element rebuilt after persistent context loss');
        return true;
      } catch (err) {
        return false;
      }
    }

    _attemptRecovery() {
      if (!this.contextLost || !this.canvas) return;
      this._recoveryTries += 1;
      if (this._recoveryTries >= 3) {
        if (this._replaceCanvas()) return;
      }
      try {
        const ctx = this.canvas.getContext('2d', { alpha: false });
        if (!ctx || (typeof ctx.isContextLost === 'function' && ctx.isContextLost())) {
          throw new Error('2D context still unavailable');
        }
        this._afterRecovery(ctx);
      } catch (err) {
        const elapsed = this._lostAt ? performance.now() - this._lostAt : 0;
        if (elapsed > 1200) this._showRecovery('画面正在恢复…');
        if (this._recoveryTries < 18) {
          this._scheduleRecovery(Math.min(650, 70 + this._recoveryTries * 55));
        } else {
          this._showRecovery('画面恢复失败，请点击重新载入游戏');
        }
      }
    }

    _repairContext() {
      try {
        const ctx = this.canvas.getContext('2d', { alpha: false });
        if (!ctx) return false;
        this._afterRecovery(ctx);
        return true;
      } catch (err) { return false; }
    }

    _repairContext() {
      try {
        const ctx = this.canvas.getContext('2d', { alpha: false });
        if (!ctx) return false;
        this.ctx = ctx;
        this._vignette = null;
        try { this._buildTexture(); } catch (err) { /* noop */ }
        this.resize();
        return true;
      } catch (err) { return false; }
    }

    render(game, realDt, now) {
      if (!this.ctx) return;
      if (this.contextLost) {
        if (!this._recoveryTimer) this._attemptRecovery();
        return;
      }
      try {
        this._renderFrame(game, realDt, now);
      } catch (err) {
        this._renderFailures += 1;
        console.error('[Renderer] frame failed:', err);
        this._resetContextState();
        if (this._renderFailures >= 4) {
          this._renderFailures = 0;
          this._showRecovery('画面正在自愈…');
          const repaired = this._repairContext();
          if (repaired) setTimeout(() => this._hideRecovery(), 120);
          else this._scheduleRecovery(600);
        }
      }
    }

    _resetContextState() {
      const ctx = this.ctx;
      if (!ctx) return;
      try { ctx.restore(); } catch (err) { /* noop */ }
      try {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#04100d';
        ctx.fillRect(0, 0, this.width, this.height);
      } catch (err) { /* noop */ }
    }

    _renderFrame(game, realDt, now) {
      this.game = game;
      this.debug = !!game.debug;
      const time = now / 1000;
      const themeStage = game.player ? Math.max(0, Math.min(7, game.player.evolutionStage || 0)) : 0;
      this._themeStage = themeStage;
      const ctx = this.ctx;
      this._trackFps(realDt);
      game.lowFx = this.lowFx;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      this._drawScreenBase(ctx, themeStage);
      this._drawBoostSpeedLines(ctx, game, time);

      ctx.save();
      this.camera.applyTransform(ctx, this.dpr);
      const bounds = this.camera.viewBounds(150);
      this._drawGround(ctx, bounds, time, themeStage);
      this._drawGrid(ctx, bounds, themeStage);
      this._drawBiomes(ctx, bounds, time, themeStage);
      this._drawZones(ctx, bounds, time);
      this._drawDecor(ctx, bounds, time);
      this._drawEvolutionAmbient(ctx, bounds, time, themeStage);
      this._drawArenaBorder(ctx, time);
      this._drawWorldEvents(ctx, game, time);
      this._drawFood(ctx, game, bounds, time);
      this._drawBuffPickups(ctx, game, bounds, time);
      if (game.ultimates) game.ultimates.drawWorldUnder(ctx, game, time);
      this._drawSnakes(ctx, game, time);
      this._drawNpcUltimateWarnings(ctx, game, time);
      this._drawProjectiles(ctx, game);
      this._drawDragonEffects(ctx, game, time);
      if (game.ultimates) game.ultimates.drawWorldOver(ctx, game, time);
      game.particles.draw(ctx);
      if (this.debug) this._drawDebugWorld(ctx, game);
      ctx.restore();

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (game.state !== 'menu') {
        this._drawBreathDistortion(ctx, game, time);
        this._drawBreathWindScreen(ctx, game, time);
      }
      if (game.state !== 'menu') {
        this._drawBuffLabels(ctx, game, time);
        this._drawSnakeLabels(ctx, game, time);
      }
      if (game.effectsMode !== 'reduced') {
        if (game.ultimateScreenFx) this._drawUltimateScreenFx(ctx, game, time);
        if (game.chainSurge) this._drawChainSurge(ctx, game, time);
      }
      this._drawVignette(ctx);
      this._drawBoundaryWarning(ctx, game, time);
      if (game.effectsMode !== 'reduced' && !game.simplifiedUi) this._drawStatusEdges(ctx, game, time);
      if (game.playerHitFx) this._drawPlayerHitEdge(ctx, game);
      this._drawFlash(ctx, game);
      if (game.state === 'playing') {
        this._drawFinalHuntPointers(ctx, game, time);
        this._drawNpcWarningPointers(ctx, game, time);
        this._drawWorldEventPointers(ctx, game, time);
      }
      if (game.state !== 'menu') this._drawReticle(ctx, game, time);
      if (this.debug) this._drawDebugScreen(ctx, game);
      if (!game.simplifiedUi) {
        this._minimapAccumulator += realDt;
        if (this._minimapAccumulator >= 1 / 18) {
          this._minimapAccumulator = 0;
          this._drawMinimap(game);
        }
      }
    }

    _drawUltimateScreenFx(ctx, game, time) {
      const fx = game.ultimateScreenFx;
      if (!fx) return;
      const t = U.clamp01(fx.age / Math.max(0.01, fx.life));
      const power = (1 - t) * (fx.strength == null ? 1 : fx.strength);
      if (power <= 0) return;
      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cx = w * 0.5;
      const cy = h * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.08, cx, cy, Math.max(w, h) * 0.72);
      grad.addColorStop(0, U.rgba(fx.color, 0.06 * power));
      grad.addColorStop(0.48, U.rgba(fx.accent, 0.04 * power));
      grad.addColorStop(1, U.rgba(fx.color, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.translate(cx, cy);
      ctx.strokeStyle = U.rgba(fx.accent, 0.28 * power);
      ctx.lineWidth = 1.3 + power * 2;
      const rays = 18;
      for (let i = 0; i < rays; i += 1) {
        const a = i / rays * U.TAU + time * 0.35;
        const r0 = Math.min(w, h) * (0.28 + (i % 3) * 0.05);
        const r1 = Math.max(w, h) * (0.5 + (i % 5) * 0.035);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.strokeStyle = U.rgba(fx.color, 0.5 * power);
      ctx.lineWidth = 2 + power * 3;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * (0.12 + power * 0.4), 0, U.TAU);
      ctx.stroke();
      ctx.restore();
    }

    _drawChainSurge(ctx, game, time) {
      const fx = game.chainSurge;
      if (!fx) return;
      const now = game.visualTime == null ? time : game.visualTime;
      const elapsed = Math.max(0, now - (fx.start || 0));
      const t = U.clamp01(elapsed / Math.max(0.01, fx.life || 0.9));
      if (t >= 1) {
        game.chainSurge = null;
        return;
      }
      const power = (1 - t) * (fx.strength == null ? 1 : fx.strength);
      if (power <= 0.01) return;
      const w = this.width;
      const h = this.height;
      const color = fx.color || '#72d8ff';
      const accent = fx.accent || '#a58bff';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // 只在屏幕四边形成雷暴光幕，中间保持干净，不能糊住战场。
      const side = ctx.createLinearGradient(0, 0, w, 0);
      side.addColorStop(0, U.rgba(color, 0.18 * power));
      side.addColorStop(0.08, U.rgba(accent, 0.08 * power));
      side.addColorStop(0.5, U.rgba(color, 0));
      side.addColorStop(0.92, U.rgba(accent, 0.08 * power));
      side.addColorStop(1, U.rgba(color, 0.18 * power));
      ctx.fillStyle = side;
      ctx.fillRect(0, 0, w, h);
      const border = ctx.createLinearGradient(0, 0, 0, h);
      border.addColorStop(0, U.rgba(color, 0.2 * power));
      border.addColorStop(0.1, U.rgba(accent, 0.04 * power));
      border.addColorStop(0.5, U.rgba(accent, 0));
      border.addColorStop(0.9, U.rgba(accent, 0.04 * power));
      border.addColorStop(1, U.rgba(color, 0.2 * power));
      ctx.fillStyle = border;
      ctx.fillRect(0, 0, w, h);

      const edgeBolt = (x1, y1, x2, y2, seed, amp, width, alpha) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let layer = 0; layer < 2; layer += 1) {
          ctx.strokeStyle = layer === 0 ? U.rgba(accent, alpha * 0.45) : U.rgba('#eaffff', alpha);
          ctx.lineWidth = layer === 0 ? width * 2.8 : width;
          ctx.beginPath();
          for (let i = 0; i <= 10; i += 1) {
            const u = i / 10;
            const jag = (i === 0 || i === 10) ? 0 : Math.sin(i * 2.7 + seed + time * 18) * amp;
            const px = x1 + dx * u + nx * jag;
            const py = y1 + dy * u + ny * jag;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = U.rgba('#ffffff', alpha * 0.9);
        ctx.lineWidth = Math.max(0.8, width * 0.6);
        ctx.beginPath();
        for (let i = 0; i <= 10; i += 1) {
          const u = i / 10;
          const jag = (i === 0 || i === 10) ? 0 : Math.sin(i * 3.4 + seed + time * 27) * amp * 0.7;
          const px = x1 + dx * u + nx * jag;
          const py = y1 + dy * u + ny * jag;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      const flick = 0.72 + Math.sin(time * 43) * 0.18 + Math.sin(time * 71 + 1.7) * 0.1;
      const edge = 18;
      for (let i = 0; i < 3; i += 1) {
        const inset = 8 + i * 7;
        edgeBolt(inset, inset, w - inset, inset, i * 3.1, 16 + i * 8, 1.5, 0.5 * power * flick);
        edgeBolt(inset, h - inset, w - inset, h - inset, 10 + i * 2.7, 14 + i * 7, 1.4, 0.42 * power * flick);
        edgeBolt(inset, inset, inset, h - inset, 20 + i * 4.3, 13 + i * 6, 1.3, 0.34 * power * flick);
        edgeBolt(w - inset, inset, w - inset, h - inset, 30 + i * 1.9, 15 + i * 6, 1.3, 0.34 * power * flick);
      }
      // 四角雷弧
      const corner = (cx, cy, sx, sy, seed) => {
        ctx.strokeStyle = U.rgba('#eaffff', 0.58 * power);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 7; i += 1) {
          const u = i / 7;
          const px = cx + sx * (edge + u * 92);
          const py = cy + sy * edge + (i === 0 || i === 7 ? 0 : Math.sin(i * 4 + seed + time * 22) * 9);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.strokeStyle = U.rgba(color, 0.34 * power);
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(cx, cy, edge + 54 + Math.sin(time * 9 + seed) * 5, 0, U.TAU);
        ctx.stroke();
      };
      corner(0, 0, 1, 1, 0);
      corner(w, 0, -1, 1, 2.4);
      corner(0, h, 1, -1, 4.8);
      corner(w, h, -1, -1, 7.2);
      ctx.restore();
    }

    _drawPlayerHitEdge(ctx, game) {
      const fx = game.playerHitFx;
      if (!fx) return;
      const now = game.visualTime == null ? 0 : game.visualTime;
      const elapsed = Math.max(0, now - (fx.start || 0));
      const t = U.clamp01(elapsed / Math.max(0.01, fx.life || 0.62));
      if (t >= 1) {
        game.playerHitFx = null;
        return;
      }
      const strength = fx.strength == null ? 1 : fx.strength;
      // 先快速亮起，再柔和熄灭；只在边缘出现，不盖住战场中央。
      const flare = Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) * Math.pow(1 - t, 0.6);
      const alpha = 0.34 * strength * flare;
      const color = fx.color || '#ff4e61';
      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const strips = [
        [0, 0, w, 82, 'top'],
        [0, h - 82, w, 82, 'bottom'],
        [0, 0, 78, h, 'left'],
        [w - 78, 0, 78, h, 'right'],
      ];
      for (let i = 0; i < strips.length; i += 1) {
        const [sx, sy, sw, sh, dir] = strips[i];
        let grad;
        if (dir === 'top') grad = ctx.createLinearGradient(0, 0, 0, sh);
        else if (dir === 'bottom') grad = ctx.createLinearGradient(0, sy + sh, 0, sy);
        else if (dir === 'left') grad = ctx.createLinearGradient(0, 0, sw, 0);
        else grad = ctx.createLinearGradient(sx + sw, 0, sx, 0);
        grad.addColorStop(0, U.rgba(color, alpha));
        grad.addColorStop(0.28, U.rgba(color, alpha * 0.42));
        grad.addColorStop(1, U.rgba(color, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(sx, sy, sw, sh);
      }
      ctx.strokeStyle = U.rgba(color, Math.min(0.72, alpha * 1.8));
      ctx.lineWidth = 1.4 + strength * 1.4;
      const inset = 2;
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      // 角标像“受损警报”，比整圈粗框更克制。
      const cornerLen = 34 + Math.sin(t * Math.PI) * 14;
      ctx.lineWidth = 2 + strength;
      ctx.strokeStyle = U.rgba(color, Math.min(0.9, alpha * 2.4));
      const corners = [
        [10, 10, 1, 1],
        [w - 10, 10, -1, 1],
        [10, h - 10, 1, -1],
        [w - 10, h - 10, -1, -1],
      ];
      for (let i = 0; i < corners.length; i += 1) {
        const [cx, cy, sx, sy] = corners[i];
        ctx.beginPath();
        ctx.moveTo(cx + sx * cornerLen, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * cornerLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    _trackFps(realDt) {
      if (!realDt || realDt <= 0) return;
      this._frameAcc += realDt;
      this._frameCount += 1;
      if (this._frameAcc > 0.5) {
        const fps = this._frameCount / this._frameAcc;
        this.fps = this.fps * 0.7 + fps * 0.3;
        const highResHighFps = this.renderHeight >= 1440 && this.game && this.game.targetFps >= 90;
        if (this.mobile || highResHighFps || this._contextSafeMode) this.lowFx = true;
        else if (this.fps < 32) this.lowFx = true;
        else if (this.fps > 48) this.lowFx = false;
        this._frameAcc = 0;
        this._frameCount = 0;
      }
    }

    _getBackgroundImage(stage) {
      const key = String(stage);
      const data = SA.BACKGROUND_IMAGES && SA.BACKGROUND_IMAGES[key];
      if (!data) return null;
      let image = this._bgImages[stage];
      if (!image) {
        image = new Image();
        image.decoding = 'async';
        image.onerror = () => { image.__failed = true; };
        image.src = data;
        this._bgImages[stage] = image;
      }
      return image && image.complete && image.naturalWidth > 0 ? image : null;
    }

    _drawImageBackground(ctx, stage, realDt, time) {
      const current = this._getBackgroundImage(stage);
      const previous = this._bgPrevStage >= 0 ? this._getBackgroundImage(this._bgPrevStage) : null;
      // Crossfade when the ecosystem changes.
      if (stage !== this._bgStage) {
        this._bgPrevStage = this._bgStage;
        this._bgStage = stage;
        this._bgFade = 0;
      }
      if (this._bgFade < 1) this._bgFade = Math.min(1, this._bgFade + Math.max(0.001, realDt) * 1.6);
      if (!current && !previous) return false;
      const w = this.width;
      const h = this.height;
      const camera = this.camera;
      const px = Number.isFinite(camera.x) ? (camera.x / CFG.world.width - 0.5) : 0;
      const py = Number.isFinite(camera.y) ? (camera.y / CFG.world.height - 0.5) : 0;
      const drawCover = (image, alpha) => {
        if (!image) return;
        const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.1;
        const dw = image.naturalWidth * scale;
        const dh = image.naturalHeight * scale;
        const dx = (w - dw) * 0.5 - px * w * 0.055;
        const dy = (h - dh) * 0.5 - py * h * 0.055;
        ctx.save();
        ctx.globalAlpha = alpha;
        try { ctx.drawImage(image, dx, dy, dw, dh); } catch (err) { /* keep procedural fallback */ }
        ctx.restore();
      };
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      if (previous && this._bgFade < 1) drawCover(previous, 1);
      drawCover(current || previous, this._bgFade);
      // Soft dark veil keeps food, snakes and HUD readable over the illustrations.
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, 'rgba(2, 8, 11, 0.24)');
      veil.addColorStop(0.52, 'rgba(2, 8, 8, 0.12)');
      veil.addColorStop(1, 'rgba(1, 5, 6, 0.3)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
      this._drawBackgroundAtmosphere(ctx, stage, time);
      ctx.restore();
      return !!current;
    }

    _drawBackgroundAtmosphere(ctx, stage, time) {
      const low = this.lowFx;
      const count = low ? 18 : 36;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tint = ['#d9a253', '#86e88d', '#6ddf9a', '#73f7ff', '#ff7b45', '#78dbff', '#ff66d8', '#a78bff'][stage] || '#ffffff';
      for (let i = 0; i < count; i += 1) {
        const seed = i * 1.618 + stage * 7.3;
        const speed = stage === 4 ? 18 : stage === 5 ? 8 : stage === 6 ? 13 : stage === 7 ? 5 : 6;
        const x = (this.width * ((seed * 0.137) % 1) + time * speed * ((i % 3) + 1)) % this.width;
        const y = this.height * (((seed * 0.231) % 1) + Math.sin(time * 0.4 + i) * 0.02);
        const alpha = (0.08 + (i % 5) * 0.018) * (stage === 7 ? 0.8 : 1);
        ctx.fillStyle = U.rgba(tint, alpha);
        const r = stage === 4 ? 1.2 + (i % 3) : stage === 6 ? 0.8 + (i % 2) : 1.0 + (i % 3) * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, U.TAU);
        ctx.fill();
      }
      if (stage === 6) {
        // Cyber scan lines
        ctx.globalAlpha = 0.07;
        ctx.strokeStyle = '#ff66d8';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i += 1) {
          const y = ((time * 34 + i * 210) % (this.height + 200)) - 100;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(this.width, y + 18);
          ctx.stroke();
        }
      } else if (stage === 7 && !low) {
        // Cosmic twinkle/comet shimmer
        for (let i = 0; i < 4; i += 1) {
          const x = (this.width * (0.12 + i * 0.23) + Math.sin(time * 0.2 + i) * 40);
          const y = this.height * (0.18 + i * 0.19);
          ctx.globalAlpha = 0.12 + Math.sin(time * 1.2 + i) * 0.05;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawWorldBoundaryTint(ctx, bounds, time, stage) {
      // Keep the playable map readable while the illustration shows through.
      ctx.save();
      ctx.fillStyle = 'rgba(1, 6, 8, 0.18)';
      ctx.fillRect(bounds.left, bounds.top, bounds.w, bounds.h);
      const accent = ['#d9a253', '#86e88d', '#6ddf9a', '#73f7ff', '#ff7b45', '#78dbff', '#ff66d8', '#a78bff'][stage] || '#ffffff';
      ctx.strokeStyle = U.rgba(accent, 0.11);
      ctx.lineWidth = 1;
      const step = 1000;
      for (let x = Math.ceil(bounds.left / step) * step; x <= bounds.right; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, bounds.top);
        ctx.lineTo(x, bounds.bottom);
        ctx.stroke();
      }
      for (let y = Math.ceil(bounds.top / step) * step; y <= bounds.bottom; y += step) {
        ctx.beginPath();
        ctx.moveTo(bounds.left, y);
        ctx.lineTo(bounds.right, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawScreenBase(ctx, stage) {
      const theme = EVO_THEMES[stage || 0];
      const w = this.width;
      const h = this.height;
      const gradient = ctx.createLinearGradient(0, 0, w * 0.25, h);
      gradient.addColorStop(0, theme.top);
      gradient.addColorStop(0.48, theme.ground0);
      gradient.addColorStop(1, theme.bottom);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(w * 0.52, h * 0.42, 0, w * 0.52, h * 0.42, Math.max(w, h) * 0.72);
      glow.addColorStop(0, theme.glow);
      glow.addColorStop(0.55, 'rgba(0, 0, 0, 0.02)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    _drawGround(ctx, bounds, time, stage) {
      this._loadMapTexture();
      const theme = EVO_THEMES[stage || 0];
      const gradient = ctx.createLinearGradient(bounds.left, bounds.top, bounds.right, bounds.bottom);
      gradient.addColorStop(0, theme.ground0);
      gradient.addColorStop(0.45, theme.ground1);
      gradient.addColorStop(1, theme.top);
      ctx.fillStyle = gradient;
      ctx.fillRect(bounds.left, bounds.top, bounds.w, bounds.h);

      if (this.mapTexture) {
        this._drawMapMaterial(ctx, bounds, theme);
      } else if (this.groundPattern) {
        ctx.save();
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = this.groundPattern;
        ctx.fillRect(bounds.left - 80, bounds.top - 80, bounds.w + 160, bounds.h + 160);
        ctx.restore();
      }

      // 地图外区域更暗。
      ctx.save();
      ctx.fillStyle = 'rgba(0, 5, 5, 0.42)';
      ctx.beginPath();
      ctx.rect(0, 0, CFG.world.width, CFG.world.height);
      ctx.rect(CFG.world.margin, CFG.world.margin, CFG.world.width - CFG.world.margin * 2, CFG.world.height - CFG.world.margin * 2);
      ctx.fill('evenodd');
      ctx.restore();
    }

    _drawBiomes(ctx, bounds, time, stage) {
      const theme = EVO_THEMES[stage || 0];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.biomes.length; i += 1) {
        const biome = this.biomes[i];
        if (
          biome.x + biome.radius < bounds.left ||
          biome.x - biome.radius > bounds.right ||
          biome.y + biome.radius < bounds.top ||
          biome.y - biome.radius > bounds.bottom
        ) continue;
        const gradient = ctx.createRadialGradient(
          biome.x,
          biome.y,
          biome.radius * 0.15,
          biome.x,
          biome.y,
          biome.radius
        );
        const color = U.parseHex(theme.accent);
        gradient.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},${biome.alpha * 0.7})`);
        gradient.addColorStop(1, `rgba(${color[0]},${color[1]},${color[2]},0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(biome.x, biome.y, biome.radius, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawGrid(ctx, bounds, stage) {
      const theme = EVO_THEMES[stage || 0];
      const step = 200;
      const major = 1000;
      const startX = Math.floor(bounds.left / step) * step;
      const endX = bounds.right;
      const startY = Math.floor(bounds.top / step) * step;
      const endY = bounds.bottom;

      ctx.save();
      ctx.lineWidth = 1;
      for (let x = startX; x <= endX; x += step) {
        if (x < CFG.world.margin || x > CFG.world.width - CFG.world.margin) continue;
        const isMajor = x % major === 0;
        ctx.strokeStyle = isMajor ? theme.grid : theme.grid.replace(/0\.0?7/g, '0.025');
        ctx.beginPath();
        ctx.moveTo(x, Math.max(bounds.top, 0));
        ctx.lineTo(x, Math.min(bounds.bottom, CFG.world.height));
        ctx.stroke();
      }
      for (let y = startY; y <= endY; y += step) {
        if (y < CFG.world.margin || y > CFG.world.height - CFG.world.margin) continue;
        const isMajor = y % major === 0;
        ctx.strokeStyle = isMajor ? 'rgba(105, 226, 191, 0.075)' : 'rgba(90, 193, 165, 0.032)';
        ctx.beginPath();
        ctx.moveTo(Math.max(bounds.left, 0), y);
        ctx.lineTo(Math.min(bounds.right, CFG.world.width), y);
        ctx.stroke();
      }

      // 交叉点的小十字。
      ctx.strokeStyle = 'rgba(157, 255, 221, 0.13)';
      ctx.lineWidth = 1;
      for (let x = startX; x <= endX; x += major) {
        if (x < CFG.world.margin || x > CFG.world.width - CFG.world.margin) continue;
        for (let y = startY; y <= endY; y += major) {
          if (y < CFG.world.margin || y > CFG.world.height - CFG.world.margin) continue;
          ctx.beginPath();
          ctx.moveTo(x - 4, y);
          ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4);
          ctx.lineTo(x, y + 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawZones(ctx, bounds, time) {
      ctx.save();
      for (let i = 0; i < this.zones.length; i += 1) {
        const zone = this.zones[i];
        if (
          zone.x + zone.radius < bounds.left ||
          zone.x - zone.radius > bounds.right ||
          zone.y + zone.radius < bounds.top ||
          zone.y - zone.radius > bounds.bottom
        ) continue;
        ctx.save();
        ctx.translate(zone.x, zone.y);
        ctx.rotate(zone.angle);
        ctx.strokeStyle = 'rgba(120, 228, 194, 0.055)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([24, 18]);
        ctx.lineDashOffset = -time * 4;
        ctx.beginPath();
        ctx.arc(0, 0, zone.radius, 0, U.TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255, 216, 137, 0.045)';
        for (let j = 0; j < 3; j += 1) {
          ctx.beginPath();
          ctx.arc(0, 0, zone.radius * (0.38 + j * 0.18), 0.2, Math.PI * 1.5);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 86px "Songti SC", "STSong", "Microsoft YaHei", serif';
        ctx.fillStyle = 'rgba(161, 244, 213, 0.055)';
        ctx.fillText(zone.name, zone.x, zone.y + 6);
        ctx.font = '500 86px "Songti SC", "STSong", "Microsoft YaHei", serif';
        ctx.strokeStyle = 'rgba(163, 255, 223, 0.025)';
        ctx.lineWidth = 1;
        ctx.strokeText(zone.name, zone.x, zone.y + 6);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawDecor(ctx, bounds, time) {
      ctx.save();
      const stride = this.mobile ? 2 : 1;
      for (let i = 0; i < this.decor.length; i += stride) {
        const item = this.decor[i];
        if (
          item.x + 130 < bounds.left ||
          item.x - 130 > bounds.right ||
          item.y + 130 < bounds.top ||
          item.y - 130 > bounds.bottom
        ) continue;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.angle);
        ctx.globalAlpha = item.alpha;
        const s = item.scale;
        if (item.type === 'crystal') this._drawCrystal(ctx, s, item.color, item.seed, time);
        else if (item.type === 'mushroom') this._drawMushroom(ctx, s, item.color, item.seed);
        else if (item.type === 'kelp') this._drawKelp(ctx, s, item.color, item.seed, time);
        else if (item.type === 'ruin') this._drawRuin(ctx, s, item.color, item.seed);
        else if (item.type === 'bones') this._drawBones(ctx, s, item.color);
        else this._drawStone(ctx, s, item.color, item.seed);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawCrystal(ctx, s, color, seed, time) {
      const glow = 0.1 + Math.sin(time * 1.3 + seed * 20) * 0.03;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = U.rgba(color, glow);
      ctx.beginPath();
      ctx.ellipse(0, s * 0.15, s * 0.8, s * 0.26, 0, 0, U.TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      const shards = 3 + ((seed * 4) | 0);
      for (let i = 0; i < shards; i += 1) {
        const x = (i - shards / 2) * s * 0.18;
        const h = s * (0.32 + seed * 0.5) * (1 - i * 0.06);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.1, 0);
        ctx.lineTo(x, -h);
        ctx.lineTo(x + s * 0.12, 0);
        ctx.closePath();
        ctx.fillStyle = U.rgba(color, 0.16 + i * 0.025);
        ctx.fill();
        ctx.strokeStyle = U.rgba(color, 0.28);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    _drawMushroom(ctx, s, color, seed) {
      const count = 2 + ((seed * 3) | 0);
      for (let i = 0; i < count; i += 1) {
        const x = (i - count / 2) * s * 0.24 + (seed - 0.5) * s * 0.18;
        const h = s * (0.28 + seed * 0.32) * (1 - i * 0.12);
        ctx.strokeStyle = U.rgba(color, 0.28);
        ctx.lineWidth = Math.max(1, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(x, 2);
        ctx.quadraticCurveTo(x + s * 0.05, -h * 0.5, x, -h);
        ctx.stroke();
        ctx.fillStyle = U.rgba(color, 0.24);
        ctx.beginPath();
        ctx.ellipse(x, -h, s * 0.14, s * 0.07, 0, 0, U.TAU);
        ctx.fill();
        ctx.fillStyle = U.rgba('#e6ffe8', 0.24);
        ctx.beginPath();
        ctx.arc(x - s * 0.04, -h - s * 0.015, Math.max(0.8, s * 0.018), 0, U.TAU);
        ctx.fill();
      }
    }

    _drawKelp(ctx, s, color, seed, time) {
      const sway = Math.sin(time * 0.7 + seed * 8) * s * 0.12;
      ctx.strokeStyle = U.rgba(color, 0.3);
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i += 1) {
        const x = (i - 1.5) * s * 0.16;
        const height = s * (0.4 + ((seed * (i + 2)) % 0.45));
        ctx.lineWidth = Math.max(1, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + sway * 0.3, -height * 0.35, x - sway + i * 3, -height * 0.7, x + sway, -height);
        ctx.stroke();
      }
    }

    _drawRuin(ctx, s, color, seed) {
      ctx.fillStyle = U.rgba(color, 0.12);
      ctx.strokeStyle = U.rgba(color, 0.24);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(-s * 0.22, -s * 0.5, s * 0.44, s * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = U.rgba('#d8b778', 0.12);
      ctx.fillRect(-s * 0.3, -s * 0.54, s * 0.6, s * 0.06);
      ctx.strokeStyle = U.rgba('#ffe6b1', 0.14);
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, -s * 0.35);
      ctx.lineTo(s * 0.06, -s * 0.26);
      ctx.lineTo(-s * 0.02, -s * 0.15);
      ctx.stroke();
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = U.rgba(color, 0.08);
        ctx.beginPath();
        ctx.arc((seed - 0.5) * s * 0.8 + i * s * 0.2, s * 0.08, s * 0.06, 0, U.TAU);
        ctx.fill();
      }
    }

    _drawBones(ctx, s, color) {
      ctx.strokeStyle = U.rgba('#d6d0b8', 0.16);
      ctx.lineWidth = Math.max(1, s * 0.025);
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, s * 0.1);
      ctx.quadraticCurveTo(0, -s * 0.24, s * 0.42, s * 0.08);
      ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        const x = (i - 1.5) * s * 0.18;
        ctx.beginPath();
        ctx.moveTo(x, -s * 0.04);
        ctx.quadraticCurveTo(x + s * 0.08, s * 0.12, x, s * 0.28);
        ctx.stroke();
      }
      ctx.fillStyle = U.rgba(color, 0.08);
      ctx.beginPath();
      ctx.arc(s * 0.42, s * 0.06, s * 0.1, 0, U.TAU);
      ctx.fill();
    }

    _drawStone(ctx, s, color, seed) {
      ctx.fillStyle = U.rgba(color, 0.1);
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * U.TAU;
        const r = s * (0.2 + ((seed * (i + 1)) % 0.12));
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * 0.6 + s * 0.08;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = U.rgba(color, 0.18);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    _drawEvolutionAmbient(ctx, bounds, time, stage) {
      const theme = EVO_THEMES[stage || 0];
      const cellSize = 540;
      const left = Math.max(CFG.world.margin, Math.floor(bounds.left / cellSize) * cellSize);
      const top = Math.max(CFG.world.margin, Math.floor(bounds.top / cellSize) * cellSize);
      const right = Math.min(CFG.world.width - CFG.world.margin, bounds.right + cellSize);
      const bottom = Math.min(CFG.world.height - CFG.world.margin, bounds.bottom + cellSize);
      const seed = 17 + (stage || 0) * 37;
      const rnd = (a, b, c) => {
        const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + seed) * 43758.5453;
        return v - Math.floor(v);
      };
      const count = this.lowFx ? 1 : 2;
      ctx.save();
      for (let x = left; x <= right; x += cellSize) {
        for (let y = top; y <= bottom; y += cellSize) {
          const cx = Math.floor(x / cellSize);
          const cy = Math.floor(y / cellSize);
          for (let k = 0; k < count; k += 1) {
            const ox = x + (0.14 + rnd(cx, cy, k) * 0.72) * cellSize;
            const oy = y + (0.14 + rnd(cy, cx, k + 3) * 0.72) * cellSize;
            if (theme.kind === 'dirt') {
              ctx.globalCompositeOperation = 'source-over';
              ctx.fillStyle = U.rgba(theme.accent, 0.12 + rnd(cx, cy, k + 9) * 0.15);
              ctx.beginPath();
              ctx.ellipse(ox, oy, 8 + rnd(cx, cy, k + 2) * 19, 2 + rnd(cx, cy, k + 4) * 3.5, rnd(cx, cy, k + 5) * Math.PI, 0, U.TAU);
              ctx.fill();
              ctx.strokeStyle = 'rgba(24, 12, 5, .48)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(ox - 28, oy + 16);
              ctx.lineTo(ox - 5, oy + 1);
              ctx.lineTo(ox + 12, oy + 8);
              ctx.lineTo(ox + 33, oy - 10);
              ctx.stroke();
            } else if (theme.kind === 'grass' || theme.kind === 'forest' || theme.kind === 'spirit') {
              const glow = theme.kind === 'spirit';
              if (theme.kind === 'forest' || glow) {
                ctx.globalCompositeOperation = glow ? 'lighter' : 'source-over';
                const trunkH = 34 + rnd(cx, cy, k + 1) * 42;
                ctx.strokeStyle = glow ? 'rgba(87, 238, 233, .32)' : 'rgba(20, 54, 33, .8)';
                ctx.lineWidth = glow ? 2 : 4;
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(ox + Math.sin(time * 0.3 + k) * 3, oy - trunkH);
                ctx.stroke();
                const canopyY = oy - trunkH;
                for (let c = 0; c < 3; c += 1) {
                  ctx.fillStyle = glow
                    ? `rgba(${c % 2 ? '80, 230, 255' : '69, 255, 197'}, ${0.05 + c * 0.025})`
                    : `rgba(${26 + c * 7}, ${76 + c * 9}, ${43 + c * 8}, .38)`;
                  ctx.beginPath();
                  ctx.arc(ox + (c - 1) * 13, canopyY - c * 9, 20 + c * 8, 0, U.TAU);
                  ctx.fill();
                }
                if (glow) {
                  ctx.fillStyle = 'rgba(165, 255, 255, .6)';
                  ctx.beginPath();
                  ctx.arc(ox + Math.sin(time * 1.4 + k) * 18, canopyY + Math.cos(time * 1.1 + k) * 12, 1.8, 0, U.TAU);
                  ctx.fill();
                }
              } else {
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = 'rgba(116, 225, 130, .2)';
                ctx.lineWidth = 1.2;
                for (let g = 0; g < 3; g += 1) {
                  const gx = ox + (g - 1) * 11;
                  ctx.beginPath();
                  ctx.moveTo(gx, oy + 8);
                  ctx.quadraticCurveTo(gx + Math.sin(time + g) * 4, oy - 7, gx + Math.sin(time * 1.3 + g) * 7, oy - 18 - rnd(cx, cy, g) * 13);
                  ctx.stroke();
                }
              }
            } else if (theme.kind === 'volcano') {
              ctx.globalCompositeOperation = 'lighter';
              const lava = ctx.createLinearGradient(ox - 34, oy, ox + 38, oy);
              lava.addColorStop(0, 'rgba(255, 89, 33, 0)');
              lava.addColorStop(0.5, 'rgba(255, 122, 48, .4)');
              lava.addColorStop(1, 'rgba(255, 53, 22, 0)');
              ctx.strokeStyle = lava;
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(ox - 38, oy - 5);
              ctx.lineTo(ox - 9, oy + 3);
              ctx.lineTo(ox + 6, oy - 7);
              ctx.lineTo(ox + 34, oy + 6);
              ctx.stroke();
              const ember = rnd(cx, cy, k + 6);
              ctx.fillStyle = `rgba(255, ${140 + ember * 70}, 49, ${0.2 + ember * 0.3})`;
              ctx.beginPath();
              ctx.arc(ox + Math.sin(time * 1.4 + k) * 25, oy - 20 - (time * (10 + ember * 22) + ember * 50) % 70, 1.5 + ember * 1.8, 0, U.TAU);
              ctx.fill();
            } else if (theme.kind === 'ocean') {
              ctx.globalCompositeOperation = 'lighter';
              for (let w = 0; w < 2; w += 1) {
                ctx.strokeStyle = `rgba(106, 220, 255, ${0.08 + w * 0.05})`;
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                for (let sx = -30; sx <= 30; sx += 6) {
                  const sy = oy + w * 16 + Math.sin(time * 1.2 + sx * 0.13 + k) * 4;
                  if (sx === -30) ctx.moveTo(ox + sx, sy); else ctx.lineTo(ox + sx, sy);
                }
                ctx.stroke();
              }
              ctx.fillStyle = 'rgba(158, 240, 255, .24)';
              ctx.beginPath();
              ctx.arc(ox, oy - 14 - (time * 7 + k * 13) % 30, 2, 0, U.TAU);
              ctx.fill();
            } else if (theme.kind === 'cyber') {
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = rnd(cx, cy, k) > 0.5 ? 'rgba(255, 82, 210, .22)' : 'rgba(80, 236, 255, .2)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(ox - 38, oy);
              ctx.lineTo(ox - 8, oy);
              ctx.lineTo(ox - 8, oy - 24);
              ctx.lineTo(ox + 28, oy - 24);
              ctx.stroke();
              ctx.fillStyle = 'rgba(179, 253, 255, .55)';
              ctx.beginPath();
              ctx.arc(ox + 28, oy - 24, 2.2, 0, U.TAU);
              ctx.fill();
            } else if (theme.kind === 'cosmic') {
              ctx.globalCompositeOperation = 'lighter';
              const nebula = ctx.createRadialGradient(ox, oy, 0, ox, oy, cellSize * 0.48);
              nebula.addColorStop(0, 'rgba(78, 46, 190, .11)');
              nebula.addColorStop(0.5, 'rgba(41, 85, 178, .035)');
              nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = nebula;
              ctx.fillRect(ox - cellSize * 0.48, oy - cellSize * 0.48, cellSize * 0.96, cellSize * 0.96);
              for (let st = 0; st < 4; st += 1) {
                const sx = ox + (rnd(cx, cy, st) - 0.5) * 260;
                const sy = oy + (rnd(cy, cx, st + 7) - 0.5) * 220;
                const twinkle = 0.25 + Math.max(0, Math.sin(time * 1.6 + st + k)) * 0.55;
                ctx.fillStyle = `rgba(220, 235, 255, ${twinkle})`;
                ctx.beginPath();
                ctx.arc(sx, sy, st % 2 ? 1.4 : 2.1, 0, U.TAU);
                ctx.fill();
              }
            }
          }
        }
      }
      ctx.restore();
    }

    _drawArenaBorder(ctx, time) {
      const margin = CFG.world.margin;
      ctx.save();
      ctx.strokeStyle = 'rgba(86, 226, 188, 0.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([22, 18]);
      ctx.lineDashOffset = time * 4;
      ctx.strokeRect(margin, margin, CFG.world.width - margin * 2, CFG.world.height - margin * 2);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(233, 203, 131, 0.17)';
      ctx.lineWidth = 1;
      ctx.strokeRect(margin + 16, margin + 16, CFG.world.width - margin * 2 - 32, CFG.world.height - margin * 2 - 32);

      // 四角的界标。
      const corners = [
        [margin, margin, 1, 1],
        [CFG.world.width - margin, margin, -1, 1],
        [margin, CFG.world.height - margin, 1, -1],
        [CFG.world.width - margin, CFG.world.height - margin, -1, -1],
      ];
      for (const [x, y, sx, sy] of corners) {
        ctx.strokeStyle = 'rgba(255, 218, 148, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + sx * 26, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + sy * 26);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 225, 163, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFood(ctx, game, bounds, time) {
      const foods = game.world.foods;
      const visible = this._visibleFoods;
      visible.length = 0;
      for (let i = 0; i < foods.length; i += 1) {
        const food = foods[i];
        if (food.dead) continue;
        if (
          food.x < bounds.left - 30 ||
          food.x > bounds.right + 30 ||
          food.y < bounds.top - 30 ||
          food.y > bounds.bottom + 30
        ) continue;
        visible.push(food);
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // 移动端发光层设上限，离屏/过量食物只保留模型点，不逐个叠加光晕。
      const glowLimit = this.mobile ? Math.min(visible.length, 150) : visible.length;
      for (let i = 0; i < visible.length; i += 1) {
        const food = visible[i];
        if (i >= glowLimit && !food.isLoot) continue;
        const pulse = 0.78 + Math.sin(time * 2.5 + food.phase) * 0.2;
        ctx.globalAlpha = (food.isLoot ? 0.16 : 0.1) * pulse;
        ctx.fillStyle = food.glow;
        ctx.beginPath();
        ctx.arc(food.x, food.y, food.radius * (food.isLoot ? 4.4 : 3.8), 0, U.TAU);
        ctx.fill();
        if (food.typeId === 'loot') {
          // 击杀遗骸：暖金色轮廓环，与随机食物的冷/元素光团区分。
          ctx.globalAlpha = 0.28 + 0.12 * Math.sin(time * 4.2 + food.phase);
          ctx.strokeStyle = '#ffc06a';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(food.x, food.y, food.radius * (2.5 + 0.25 * Math.sin(time * 2.8 + food.phase)), 0, U.TAU);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.save();
      const px = game.player ? game.player.x : this.camera.x;
      const py = game.player ? game.player.y : this.camera.y;
      const nearRadius = this.mobile ? 560 : this.lowFx ? 760 : 1150;
      const nearSq = nearRadius * nearRadius;
      const budget = this.mobile ? 56 : this.lowFx ? 80 : Math.min(visible.length, 220);
      for (let i = 0; i < visible.length; i += 1) {
        const food = visible[i];
        const dx = food.x - px;
        const dy = food.y - py;
        const detailed = i < budget || dx * dx + dy * dy <= nearSq;
        this._drawFoodModel(ctx, food, time, !detailed);
      }
      ctx.restore();
    }

    _drawFoodModel(ctx, food, time, simple) {
      if (simple) {
        const r = food.radius * 0.95;
        ctx.save();
        ctx.translate(food.x, food.y);
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = food.color;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.15); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.15); ctx.lineTo(-r, 0); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = U.rgba(food.glow, 0.45);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
        return;
      }
      const r = food.radius * 1.2;
      const bob = Math.sin(time * 1.9 + food.phase) * 1.1;
      const type = food.typeId;
      const color = food.color;
      const glow = food.glow;
      const dark = U.rgba(glow, 0.28);
      ctx.save();
      ctx.translate(food.x, food.y + bob);
      // 接触阴影：让食物贴地而不是漂浮的纯光点。
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.95, r * 1.05, r * 0.38, 0, 0, U.TAU);
      ctx.fill();
      ctx.globalAlpha = 0.96;
      ctx.lineJoin = 'round';
      if (type === 'mote') {
        ctx.rotate(time * 0.45 + food.phase);
        ctx.beginPath();
        for (let k = 0; k < 5; k += 1) {
          const a = -Math.PI / 2 + k * U.TAU / 5;
          const rr = k % 2 === 0 ? r * 1.25 : r * 0.78;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9); ctx.lineTo(0, r * 0.7); ctx.strokeStyle = U.rgba('#ffffff', 0.28); ctx.stroke();
        ctx.fillStyle = U.rgba('#ffffff', 0.82);
        ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.34, Math.max(0.8, r * 0.16), 0, U.TAU); ctx.fill();
      } else if (type === 'amber') {
        ctx.rotate(Math.sin(time * 0.8 + food.phase) * 0.12);
        ctx.fillStyle = U.rgba('#2d1b09', 0.8);
        ctx.beginPath(); ctx.ellipse(0, r * 0.18, r * 0.84, r * 1.08, 0, 0, U.TAU); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r, 0, 0, U.TAU); ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r, 0, 0, U.TAU); ctx.stroke();
        ctx.fillStyle = U.rgba('#7dff9a', 0.8);
        ctx.beginPath(); ctx.ellipse(r * 0.32, -r * 1.02, r * 0.4, r * 0.19, -0.5, 0, U.TAU); ctx.fill();
        ctx.fillStyle = U.rgba('#ffffff', 0.8);
        ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.32, Math.max(0.8, r * 0.19), 0, U.TAU); ctx.fill();
      } else if (type === 'pearl') {
        ctx.strokeStyle = U.rgba(glow, 0.72);
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.28, -time * 0.5, -time * 0.5 + U.TAU * 0.72); ctx.stroke();
        ctx.fillStyle = U.rgba('#281835', 0.9);
        ctx.beginPath(); ctx.arc(0, r * 0.12, r * 1.08, 0, U.TAU); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, U.TAU); ctx.fill();
        ctx.fillStyle = U.rgba(glow, 0.45);
        ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.2, r * 0.68, 0, U.TAU); ctx.fill();
        ctx.strokeStyle = U.rgba('#ffffff', 0.62);
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.74, Math.PI * 1.05, Math.PI * 1.64); ctx.stroke();
        ctx.fillStyle = U.rgba('#ffffff', 0.86);
        ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.26, r * 0.12, -0.6, 0, U.TAU); ctx.fill();
      } else if (type === 'relic') {
        ctx.rotate(time * 0.28 + food.phase);
        ctx.fillStyle = U.rgba('#30250e', 0.9);
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const a = k * U.TAU / 8;
          const rr = k % 2 === 0 ? r * 1.5 : r * 0.92;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, U.TAU); ctx.fill();
        ctx.fillStyle = U.rgba('#8dfff1', 0.95);
        ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.2, r * 0.24, 0, U.TAU); ctx.fill();
        ctx.strokeStyle = U.rgba('#fff5c7', 0.7);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.65, time * 0.8, time * 0.8 + Math.PI * 0.45); ctx.stroke();
      } else if (type === 'loot') {
        // 击杀遗骸：暖金遗物环 + 暗红肉块 + 白骨十字，和随机刷新食物明显区分。
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.2 + food.phase);
        ctx.strokeStyle = U.rgba('#ffc56f', 0.5 + pulse * 0.32);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.55 + pulse * 0.12), 0, U.TAU);
        ctx.stroke();
        ctx.fillStyle = U.rgba('#2a1013', 0.96);
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const a = k * U.TAU / 8 + food.phase * 0.12;
          const rr = k % 2 === 0 ? r * 1.12 : r * 0.82;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let k = 0; k < 7; k += 1) {
          const a = k * U.TAU / 7 - food.phase * 0.08;
          const rr = k % 2 === 0 ? r * 0.78 : r * 0.48;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        // 白骨碎片：十字遗骸标记。
        ctx.save();
        ctx.rotate(-0.42 + Math.sin(time * 1.4 + food.phase) * 0.08);
        ctx.fillStyle = U.rgba('#f6e6c4', 0.92);
        ctx.fillRect(-r * 0.74, -r * 0.2, r * 1.48, r * 0.28);
        ctx.fillRect(-r * 0.14, -r * 0.72, r * 0.28, r * 1.34);
        ctx.fillStyle = U.rgba('#8b5435', 0.9);
        ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.12, r * 0.18, 0, U.TAU); ctx.fill();
        ctx.restore();
        // 上升余烬。
        ctx.fillStyle = U.rgba('#ffc56f', 0.55 + pulse * 0.3);
        for (let k = 0; k < 2; k += 1) {
          const a = time * 2.2 + k * Math.PI + food.phase;
          const rr = r * (0.4 + k * 0.35);
          ctx.beginPath(); ctx.arc(Math.cos(a) * rr, -r * 1.25 - k * 4, Math.max(0.6, r * 0.13), 0, U.TAU); ctx.fill();
        }
      } else if (type === 'atomic') {
        ctx.rotate(time * 0.35 + food.phase);
        ctx.fillStyle = U.rgba('#001a22', 0.95);
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const a = k * U.TAU / 6;
          ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = U.rgba('#7dfcff', 0.8);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#ff8a3c';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, U.TAU); ctx.fill();
        ctx.fillStyle = '#eaffff';
        ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.2, r * 0.2, 0, U.TAU); ctx.fill();
      } else if (type === 'boost') {
        ctx.rotate(time * 0.5 + food.phase);
        ctx.fillStyle = U.rgba('#14251d', 0.9);
        ctx.beginPath();
        ctx.moveTo(-r * 1.25, 0); ctx.lineTo(0, -r * 0.9); ctx.lineTo(r * 1.25, 0); ctx.lineTo(0, r * 0.9); ctx.closePath(); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, 0); ctx.lineTo(0, -r * 0.6); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, r * 0.6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = U.rgba(glow, 0.55);
        ctx.beginPath(); ctx.moveTo(-r * 1.8, 0); ctx.lineTo(-r * 1.1, 0); ctx.moveTo(r * 1.1, 0); ctx.lineTo(r * 1.8, 0); ctx.stroke();
      } else {
        ctx.rotate(Math.sin(time * 1.4 + food.phase) * 0.25);
        ctx.fillStyle = U.rgba('#20140f', 0.9);
        ctx.beginPath();
        for (let k = 0; k < 7; k += 1) {
          const a = k * U.TAU / 7;
          const rr = k % 2 === 0 ? r * 1.18 : r * 0.72;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let k = 0; k < 7; k += 1) {
          const a = k * U.TAU / 7;
          const rr = k % 2 === 0 ? r * 0.86 : r * 0.52;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = U.rgba(glow, 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = U.rgba('#ffffff', 0.65);
        ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, Math.max(0.7, r * 0.14), 0, U.TAU); ctx.fill();
      }
      ctx.restore();
    }

    _drawBuffPickups(ctx, game, bounds, time) {
      const pickups = game.world.buffPickups;
      const visible = this._visibleBuffs;
      visible.length = 0;
      for (let i = 0; i < pickups.length; i += 1) {
        const pickup = pickups[i];
        if (pickup.dead) continue;
        if (
          pickup.x < bounds.left - 50 ||
          pickup.x > bounds.right + 50 ||
          pickup.y < bounds.top - 50 ||
          pickup.y > bounds.bottom + 50
        ) continue;
        visible.push(pickup);
      }
      ctx.save();
      for (let i = 0; i < visible.length; i += 1) {
        const pickup = visible[i];
        const def = pickup.def;
        const bob = Math.sin(time * 1.7 + pickup.phase) * 5;
        const pulse = 0.8 + Math.sin(time * 2.3 + pickup.phase) * 0.2;
        const x = pickup.x;
        const y = pickup.y + bob;
        const r = pickup.radius;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.14 + pulse * 0.05;
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.35, 0, U.TAU);
        ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.strokeStyle = def.glow;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.35 + Math.sin(time * 2 + pickup.phase) * 3, 0, U.TAU);
        ctx.stroke();
        ctx.restore();

        // 旋转的六角符文框。
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 0.55 + pickup.phase);
        ctx.fillStyle = U.rgba(def.color, 0.075);
        ctx.strokeStyle = U.rgba(def.color, 0.9);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const angle = (k / 6) * U.TAU;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.rotate(-time * 1.3);
        ctx.strokeStyle = U.rgba(def.glow, 0.34);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.35, 0, U.TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.rotate(-time * 0.55 - pickup.phase + time * 1.3);
        ctx.fillStyle = def.color;
        ctx.font = '700 17px "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.glyph, 0, 1.2);
        ctx.restore();

        // 三颗环绕的符文点。
        ctx.fillStyle = U.rgba(def.glow, 0.8);
        for (let d = 0; d < 3; d += 1) {
          const a = time * 1.1 + pickup.phase + (d / 3) * U.TAU;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55, 1.5, 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _isSnakeVisible(snake, bounds) {
      const nodes = snake.nodes;
      const pad = 100;
      for (let i = 0; i < nodes.length; i += 3) {
        const node = nodes[i];
        if (
          node.x >= bounds.left - pad &&
          node.x <= bounds.right + pad &&
          node.y >= bounds.top - pad &&
          node.y <= bounds.bottom + pad
        ) return true;
      }
      return false;
    }

    _drawSnakes(ctx, game, time) {
      const bounds = this.camera.viewBounds(160);
      const drawable = game.snakes.filter((snake) => snake.alive && this._isSnakeVisible(snake, bounds));
      drawable.sort((a, b) => {
        if (a.isClone !== b.isClone) return a.isClone ? 1 : -1;
        if (a.isPlayer !== b.isPlayer) return a.isPlayer ? 1 : -1;
        return b.radius - a.radius;
      });
      for (let i = 0; i < drawable.length; i += 1) {
        const snake = drawable[i];
        SA.SnakeArtist.draw(ctx, snake, time, game);
        if (snake.trueGod) this._drawTrueGodOverlay(ctx, snake, time);
        this._drawSnakeHitGlow(ctx, snake, time);
        this._drawNpcElementBadge(ctx, snake, time);
      }
    }

    _drawTrueGodOverlay(ctx, snake, time) {
      const nodes = snake.nodes;
      if (!nodes || !nodes.length) return;
      const head = nodes[0];
      const R = Math.max(16, snake.headRadius || 16);
      const pulse = 0.82 + Math.sin(time * 3.4) * 0.18;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // 神域光晕：金白核心、青金中层、洋红外环。
      const aura = ctx.createRadialGradient(head.x, head.y, R * 0.2, head.x, head.y, R * 5.4);
      aura.addColorStop(0, U.rgba('#fffbe0', 0.5 * pulse));
      aura.addColorStop(0.22, U.rgba('#ffe6a0', 0.3 * pulse));
      aura.addColorStop(0.52, U.rgba('#8ffff0', 0.16 * pulse));
      aura.addColorStop(0.76, U.rgba('#ff9de8', 0.1 * pulse));
      aura.addColorStop(1, 'rgba(255, 238, 190, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(head.x, head.y, R * 5.4, 0, U.TAU);
      ctx.fill();

      // 三层反向旋转的神环，组成一眼能认出的“真神龙”剪影。
      const rings = [
        { radius: R * 1.7, color: '#fff1b8', width: 2.2, speed: 1.6, dash: [R * 1.2, R * 0.55] },
        { radius: R * 2.35, color: '#91fff1', width: 1.5, speed: -1.15, dash: [R * 0.55, R * 0.9] },
        { radius: R * 3.05, color: '#ff9de8', width: 1.1, speed: 0.8, dash: [R * 0.3, R * 1.35] },
      ];
      for (let i = 0; i < rings.length; i += 1) {
        const ring = rings[i];
        ctx.strokeStyle = U.rgba(ring.color, 0.72 - i * 0.14);
        ctx.lineWidth = ring.width;
        ctx.setLineDash(ring.dash);
        ctx.beginPath();
        ctx.ellipse(head.x, head.y, ring.radius, ring.radius * 0.54, time * ring.speed + i * 0.7, 0, U.TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 真神王冠：悬浮在头顶上方，不随身体俯仰翻转。
      const crownY = head.y - R * 1.55;
      const cw = R * 0.78;
      ctx.fillStyle = U.rgba('#ffe8a3', 0.92);
      ctx.strokeStyle = U.rgba('#fff9df', 0.9);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(head.x - cw, crownY + R * 0.28);
      ctx.lineTo(head.x - cw * 0.72, crownY - R * 0.1);
      ctx.lineTo(head.x - cw * 0.32, crownY + R * 0.12);
      ctx.lineTo(head.x, crownY - R * 0.24);
      ctx.lineTo(head.x + cw * 0.32, crownY + R * 0.12);
      ctx.lineTo(head.x + cw * 0.72, crownY - R * 0.1);
      ctx.lineTo(head.x + cw, crownY + R * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = U.rgba('#fff9e7', 0.95);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.arc(head.x + i * cw * 0.32, crownY + R * 0.23, Math.max(1.1, R * 0.045), 0, U.TAU);
        ctx.fill();
      }

      // 沿身体撒下星火与鳞片鎏金，让十万分的体量也保持神性。
      const count = Math.min(nodes.length, 140);
      const step = Math.max(1, Math.floor(count / 22));
      for (let i = 0; i < count; i += step) {
        const node = nodes[i];
        const p = i / Math.max(1, nodes.length - 1);
        const twinkle = 0.35 + Math.sin(time * 4.6 + i * 1.9) * 0.35;
        ctx.fillStyle = U.rgba(i % 5 === 0 ? '#fff9df' : i % 5 === 1 ? '#9dfff2' : '#ffd1f2', twinkle * (0.55 - p * 0.2));
        ctx.beginPath();
        ctx.arc(node.x, node.y, Math.max(0.8, R * (0.035 + (1 - p) * 0.04)), 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawNpcElementBadge(ctx, snake, time) {
      if (!snake || snake.isPlayer || snake.isClone) return;
      const info = snake.elementInfo || (snake.element && SA.ELEMENT_MAP ? SA.ELEMENT_MAP[snake.element] : null);
      if (!info) return;
      const nodes = snake.nodes;
      if (!nodes || !nodes.length) return;
      const head = nodes[0];
      const hr = snake.headRadius || 12;
      // 属性牌贴在蛇头侧前方，避开上方的名字条；单字圆牌保持小而清楚。
      const r = U.clamp(hr * 0.62, 9, 13);
      const angle = Number.isFinite(snake.angle) ? snake.angle : 0;
      const side = Math.cos(angle) >= 0 ? 1 : -1;
      const px = head.x + Math.cos(angle + side * 0.78) * (hr + r + 7);
      const py = head.y + Math.sin(angle + side * 0.78) * (hr + r + 7);
      const bob = Math.sin(time * 2.1 + (snake.element === 'void' ? 1.4 : 0)) * 1.2;
      ctx.save();
      ctx.translate(0, bob);
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = U.rgba(info.dark || '#081410', 0.9);
      ctx.strokeStyle = U.rgba(info.color, 1);
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, U.TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = U.rgba(info.color, 0.38);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, r + 3.2, 0, U.TAU);
      ctx.stroke();
      ctx.fillStyle = info.glow || info.color;
      ctx.font = `700 ${Math.round(r * 1.2)}px "Microsoft YaHei", "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.glyph || info.name, px, py + 0.5);
      ctx.restore();
    }

    _drawSnakeHitGlow(ctx, snake, time) {
      const hit = snake.hitFlash || 0;
      const shock = snake.chainShock || 0;
      if (hit <= 0.02 && shock <= 0.02) return;
      const nodes = snake.nodes;
      if (!nodes || !nodes.length) return;
      const head = nodes[0];
      const color = shock > 0.04 ? '#8cecff' : (snake.hitFlashColor || '#ffffff');
      const hot = shock > 0.04 ? '#ffffff' : '#fff2d7';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const drawAt = (node, scale, alpha, seed) => {
        const r = Math.max(10, snake.headRadius * scale);
        const g = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 2.3);
        g.addColorStop(0, U.rgba(hot, 0.5 * alpha));
        g.addColorStop(0.3, U.rgba(color, 0.35 * alpha));
        g.addColorStop(1, U.rgba(color, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(node.x, node.y, r * 2.3, 0, U.TAU); ctx.fill();
        ctx.strokeStyle = U.rgba(hot, 0.5 * alpha);
        ctx.lineWidth = 1.4 + scale;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * (1.1 + Math.sin(time * 18 + seed) * 0.12), 0, U.TAU);
        ctx.stroke();
      };
      // 全身闪红：所有技能命中时，整条蛇的轮廓短暂泛红，而不是只亮头部。
      if (hit > 0.02 && nodes.length > 1) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = U.rgba('#ff344e', 0.16 + 0.3 * Math.min(1, hit));
        ctx.lineWidth = Math.max(7, snake.radius * 1.8);
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        for (let i = 1; i < nodes.length; i += 1) ctx.lineTo(nodes[i].x, nodes[i].y);
        ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffb0a8', 0.1 + 0.18 * Math.min(1, hit));
        ctx.lineWidth = Math.max(2, snake.radius * 0.55);
        ctx.stroke();
      }
      drawAt(head, 1.15, Math.min(1, hit * 0.8 + shock * 0.5), 0);
      for (let i = 2; i < Math.min(nodes.length, 8); i += 2) {
        drawAt(nodes[i], 0.72 - i * 0.035, Math.min(0.7, hit * 0.38 + shock * 0.28), i);
      }
      if (!this.lowFx && (shock > 0.05 || hit > 0.35)) {
        // 电弧从头部炸向周围，配合雷龙链击与受击闪白。
        const count = shock > 0.05 ? 7 : 4;
        const reach = snake.headRadius * (1.6 + shock * 1.3);
        ctx.strokeStyle = U.rgba(hot, Math.min(0.8, 0.32 + hit * 0.25 + shock * 0.3));
        ctx.lineWidth = 1.1;
        for (let i = 0; i < count; i += 1) {
          const a = i / count * U.TAU + time * 1.6;
          let px = head.x;
          let py = head.y;
          ctx.beginPath();
          ctx.moveTo(px, py);
          for (let k = 1; k <= 3; k += 1) {
            const jitter = Math.sin(time * 31 + i * 2.3 + k) * 8;
            px = head.x + Math.cos(a) * reach * k / 3 + Math.cos(a + Math.PI / 2) * jitter;
            py = head.y + Math.sin(a) * reach * k / 3 + Math.sin(a + Math.PI / 2) * jitter;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawProjectiles(ctx, game) {
      if (!game.projectiles.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < game.projectiles.length; i += 1) {
        const bolt = game.projectiles[i];
        const len = Math.hypot(bolt.vx, bolt.vy) || 1;
        const dx = bolt.vx / len;
        const dy = bolt.vy / len;
        const tailX = bolt.x - dx * 74;
        const tailY = bolt.y - dy * 74;
        const grad = ctx.createLinearGradient(tailX, tailY, bolt.x, bolt.y);
        grad.addColorStop(0, 'rgba(255, 86, 124, 0)');
        grad.addColorStop(0.55, 'rgba(255, 104, 139, 0.45)');
        grad.addColorStop(1, 'rgba(255, 238, 235, 0.95)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(bolt.x, bolt.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 247, 235, 0.95)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bolt.x - dx * 24, bolt.y - dy * 24);
        ctx.lineTo(bolt.x, bolt.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 200, 210, 0.8)';
        ctx.beginPath();
        ctx.arc(bolt.x, bolt.y, 3.5, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDragonEffects(ctx, game, time) {
      const player = game.player;
      if (!player || !player.alive || !player.skin) return;
      const skin = player.skin;
      const D = CFG.dragon;
      const head = player.nodes[0];
      if (!head) return;

      if (player.breathActive) {
        const fx = Math.cos(player.angle);
        const fy = Math.sin(player.angle);
        const originX = head.x + fx * player.headRadius * 1.35;
        const originY = head.y + fy * player.headRadius * 1.35;
        const pulse = 0.88 + Math.sin(time * 31) * 0.12;
        const stage = player.evolutionStage || 0;
        const R = player.headRadius;
        const saint = stage >= 6;
        const divine = stage >= 7;
        const beamA = skin ? skin.breathA : '#bffcff';
        const beamB = skin ? skin.breathB : '#ff8a3c';
        const length = player.atomicBeamRange || D.range;
        const endWidth = Math.tan(player.atomicBeamHalfAngle || D.halfAngle) * length;
        const atomicTier = player.atomicTier === 'IV' ? 1 : player.atomicTier === 'III' ? 0.82 : player.atomicTier === 'II' ? 0.64 : 0.5;
        const startWidth = player.headRadius * 1.28;
        ctx.save();
        ctx.translate(originX, originY);
        ctx.rotate(player.angle);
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
          // 神龙：横向虹彩渐变 + 纵向流光的双色光柱，冲击感更强。
          const prism = ctx.createLinearGradient(0, -startWidth * 0.9, 0, startWidth * 0.9);
          prism.addColorStop(0, U.rgba('#62f9ff', 0.56));
          prism.addColorStop(0.22, U.rgba('#9ffcff', 0.78));
          prism.addColorStop(0.45, U.rgba('#fffbe8', 0.92));
          prism.addColorStop(0.66, U.rgba('#ff9df2', 0.72));
          prism.addColorStop(0.84, U.rgba('#ffd76a', 0.6));
          prism.addColorStop(1, U.rgba('#7d6dff', 0.5));
          ctx.fillStyle = prism;
          ctx.fill(corePath);
          const prismFlow = ctx.createLinearGradient(0, 0, length, 0);
          prismFlow.addColorStop(0, U.rgba('#ffffff', 0.34));
          prismFlow.addColorStop(0.45, U.rgba('#9ffcff', 0.18));
          prismFlow.addColorStop(0.8, U.rgba('#ff9df2', 0.16));
          prismFlow.addColorStop(1, U.rgba('#ffd76a', 0));
          ctx.fillStyle = prismFlow;
          ctx.fill(corePath);
        } else {
          // 圣龙：普通纯净金色光柱。
          const holy = ctx.createLinearGradient(0, 0, length * 0.96, 0);
          holy.addColorStop(0, 'rgba(255,255,244,0.8)');
          holy.addColorStop(0.38, U.rgba('#fff4cf', 0.58));
          holy.addColorStop(1, U.rgba('#ffd76a', 0.06));
          ctx.fillStyle = holy;
          ctx.fill(corePath);
        }
        // 光柱周围的小型光环 / 光点环列。
        for (let i = 0; i < 13; i += 1) {
          const t = ((i / 13) + time * 0.24) % 1;
          const x = t * length * 0.95;
          const orbit = Math.sin(time * (divine ? 5.2 : 3.4) + i * 1.7);
          const y = orbit * startWidth * (0.35 + t * 1.9) * (divine ? 1 : 0.68);
          const rr = Math.max(1.2, (divine ? 5.5 : 3.4) * (0.55 + (1 - t) * 0.8));
          ctx.globalAlpha = (1 - t) * (divine ? 0.62 : 0.4);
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
        // 环绕光柱的立体能量圈。
        for (let i = 0; i < 4; i += 1) {
          const t = ((i / 4) + time * 0.16) % 1;
          const x = t * length * 0.9;
          const ry = startWidth * (0.45 + t * 0.85);
          ctx.globalAlpha = (1 - t) * (divine ? 0.3 : 0.18);
          ctx.strokeStyle = divine ? (i % 2 ? '#ff9df2' : '#9ffcff') : '#ffe7a1';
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
          ctx.fillStyle = U.rgba(i % 3 ? beamA : '#ffffff', 0.65 * (1 - t));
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
        // 极窄高能核心。
        ctx.strokeStyle = U.rgba('#ffffff', 0.9);
        ctx.lineWidth = Math.max(2.6, startWidth * (0.52 + Math.sin(time * 21) * 0.06));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(length * 0.5, Math.sin(time * 6) * startWidth * 0.22, length * 0.95, Math.sin(time * 4) * startWidth * 0.14);
        ctx.stroke();
        // 沿核心滚动的动态光团，让中心光束更粗、更有呼吸感。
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

        // 高频能量丝：不是平直的光柱，而是沿光束螺旋流动的丝线。
        for (let k = 0; k < 3; k += 1) {
          ctx.strokeStyle = U.rgba(k === 1 ? '#ffffff' : (k === 0 ? beamA : beamB), 0.36 - k * 0.06);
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
        // 冲击环：沿光束推进的椭圆能量环。
        for (let i = 0; i < 5; i += 1) {
          const t = (i / 5 + time * 0.48) % 1;
          const ringScale = 0.35 + t * 0.75;
          ctx.globalAlpha = (1 - t) * (0.22 + (divine ? 0.1 : 0));
          ctx.strokeStyle = i % 2 ? beamA : beamB;
          ctx.lineWidth = Math.max(0.8, 2.4 * (1 - t));
          ctx.beginPath();
          ctx.ellipse(t * length, 0, endWidth * ringScale, startWidth * (0.5 + ringScale * 0.7), 0, 0, U.TAU);
          ctx.stroke();
        }
        if (atomicTier > 0.75) {
          for (let i = 0; i < 4; i += 1) {
            const t = (i / 4 + time * 0.6) % 1;
            ctx.globalAlpha = (1 - t) * 0.22;
            ctx.strokeStyle = i % 2 ? '#ff8a3c' : '#bffcff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(t * length * 1.02, 0, endWidth * (0.55 + t * 0.85), startWidth * (0.6 + t * 0.9), 0, 0, U.TAU);
            ctx.stroke();
          }
        }
        // 风压：从枪口向后扩散的弧形气浪与碎风线。
        // 冲击钻石与电弧：让核能光柱有实体能量结构，而不是一条纯色渐变。
        for (let i = 0; i < 6; i += 1) {
          const t = (i / 6 + time * 0.52) % 1;
          const x = t * length * 0.94;
          const sz = startWidth * (0.42 + (i % 3) * 0.18) * (1 - t * 0.35);
          ctx.save();
          ctx.translate(x, 0);
          ctx.rotate(Math.PI / 4 + time * 0.8);
          ctx.globalAlpha = (1 - t) * 0.42;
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
          ctx.globalAlpha = (1 - t) * 0.35;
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
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = beamA;
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 6; i += 1) {
          const p = (time * 0.85 + i / 6) % 1;
          ctx.globalAlpha = (1 - p) * 0.26;
          ctx.beginPath();
          ctx.ellipse(-p * startWidth * 1.8, 0, startWidth * (0.7 + p * 2.1), startWidth * (0.36 + p * 1.1), 0, 0, U.TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.34;
        for (let i = 0; i < 10; i += 1) {
          const p = (time * 0.65 + i * 0.13) % 1;
          const side = i % 2 ? 1 : -1;
          const bx = -R * 1.4 - p * endWidth * 0.9;
          const by = side * startWidth * (0.35 + p * 0.65);
          ctx.strokeStyle = i % 3 === 0 ? beamB : beamA;
          ctx.globalAlpha = (1 - p) * 0.22;
          ctx.lineWidth = Math.max(0.5, 1.8 * (1 - p));
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx - endWidth * 0.18, by + side * startWidth * 0.24, bx - endWidth * 0.42, by + side * startWidth * 0.5);
          ctx.stroke();
        }
        ctx.globalAlpha = pulse;
        ctx.restore();
        this._drawAtomicImpactFx(ctx, player, time);
      } else if (player.breathCharging || player.dragonCharge > 0.004) {
        const charge = U.clamp01(player.dragonCharge);
        const fx = Math.cos(player.angle);
        const fy = Math.sin(player.angle);
        const mouthX = head.x + fx * player.headRadius * 1.4;
        const mouthY = head.y + fy * player.headRadius * 1.4;
        const R = player.headRadius;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(mouthX, mouthY, 0, mouthX, mouthY, R * (1.2 + charge * 2.4));
        glow.addColorStop(0, U.rgba('#fff8d6', 0.9));
        glow.addColorStop(0.28, U.rgba(skin.breathA, 0.7 * charge));
        glow.addColorStop(1, U.rgba(skin.aura, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mouthX, mouthY, R * (1.2 + charge * 2.4), 0, U.TAU);
        ctx.fill();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = U.rgba(skin.aura, 0.5 + charge * 0.3);
        ctx.lineWidth = 2;
        ctx.setLineDash([R * 0.42, R * 0.38]);
        ctx.beginPath();
        ctx.arc(0, 0, R * (1.75 + charge * 0.55), -time * 2.2, -time * 2.2 + U.TAU * charge);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 7; i += 1) {
          const angle = time * 1.8 + i * (U.TAU / 7);
          const radius = R * (2.2 + Math.sin(time * 7 + i) * 0.25) * (1.1 - charge * 0.35);
          ctx.fillStyle = U.rgba(i % 2 ? skin.breathA : skin.aura, 0.55);
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.max(0.9, R * 0.075), 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      if (player.breathSteamTimer > 0 && !player.breathActive) {
        const life = U.clamp01(player.breathSteamTimer / D.steamTime);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i += 1) {
          const phase = (time * 0.55 + i * 0.37) % 1;
          const angle = player.angle + (i % 2 ? 0.85 : -0.85);
          const dist = player.headRadius * (1.1 + phase * 2.3);
          const x = head.x + Math.cos(angle) * dist;
          const y = head.y + Math.sin(angle) * dist - phase * player.headRadius * 1.7;
          ctx.globalAlpha = life * (1 - phase) * 0.14;
          ctx.fillStyle = i % 2 ? '#e6f2ea' : skin.breathA;
          ctx.beginPath();
          ctx.arc(x, y, player.headRadius * (0.25 + phase * 0.55), 0, U.TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawAtomicImpactFx(ctx, player, time) {
      const hits = player && player.atomicBeamHits;
      if (!hits || !hits.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < hits.length; i += 1) {
        const hit = hits[i];
        if (!hit) continue;
        const mul = U.clamp(hit.mul || 1, 0.2, 1);
        const pulse = 1 + Math.sin(time * 15 + i * 2.1) * 0.08;
        ctx.save();
        ctx.translate(hit.x, hit.y);
        ctx.rotate(player.angle);
        const half = (hit.head ? 30 : 22) * mul * pulse;
        // 垂直于吐息方向的亮线：像激光被目标表面挡住后炸开的截面。
        ctx.strokeStyle = U.rgba(hit.head ? '#fff1b8' : '#c8fbff', 0.86 * mul);
        ctx.lineWidth = 2.2 + 2.4 * mul;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -half);
        ctx.lineTo(0, half);
        ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffffff', 0.72 * mul);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -half * 0.68);
        ctx.lineTo(0, half * 0.68);
        ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffd27a', 0.6 * mul);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, (14 + 8 * mul) * pulse, -Math.PI * 0.8, Math.PI * 0.8);
        ctx.stroke();
        // 被阻挡后的横向喷溅，穿透越深越细。
        if (!this.lowFx) {
          for (let k = 0; k < 3; k += 1) {
            const spread = (k - 1) * half * 0.55;
            ctx.strokeStyle = U.rgba('#ffffff', (0.35 - k * 0.06) * mul);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-2, spread);
            ctx.lineTo(-12 - 10 * mul, spread * 1.18);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawBreathDistortion(ctx, game, time) {
      const player = game.player;
      if (!player || !player.alive || !player.breathActive) return;
      if (this.lowFx || game.simplifiedUi || !player.nodes || !player.nodes[0]) return;
      const head = player.nodes[0];
      const screen = this.camera.worldToScreen(head.x, head.y);
      const dpr = this.dpr;
      const regionW = Math.min(this.width * dpr, 680 * dpr);
      const regionH = Math.min(this.height * dpr, 460 * dpr);
      let sx = Math.round(screen.x * dpr - regionW * 0.5);
      let sy = Math.round(screen.y * dpr - regionH * 0.5);
      sx = Math.max(0, Math.min(this.ctx.canvas.width - regionW, sx));
      sy = Math.max(0, Math.min(this.ctx.canvas.height - regionH, sy));
      const band = Math.max(8, Math.round((game.performanceMode ? 28 : 18) * dpr));
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      ctx.ellipse(sx + regionW * 0.5, sy + regionH * 0.5, regionW * 0.52, regionH * 0.48, 0, 0, U.TAU);
      ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.82;
      for (let y = sy; y < sy + regionH; y += band) {
        const offset = Math.sin((y / dpr) * 0.075 + time * 21) * 2.2 * dpr
          + Math.sin((y / dpr) * 0.031 - time * 8.5) * 1.15 * dpr;
        const h = Math.min(band, sy + regionH - y);
        ctx.drawImage(ctx.canvas, sx, y, regionW, h, sx + offset, y, regionW, h);
      }
      // 热浪扫描线，强化空气被光束灼烧的扭曲感。
      ctx.globalAlpha = 0.055;
      ctx.strokeStyle = player.divine ? '#9ffcff' : player.saint ? '#ffe7a1' : '#fff0c0';
      ctx.lineWidth = 1;
      for (let y = sy; y < sy + regionH; y += Math.max(3, 7 * dpr)) {
        ctx.beginPath();
        ctx.moveTo(sx, y + Math.sin(y * 0.06 + time * 9) * 2 * dpr);
        ctx.lineTo(sx + regionW, y + Math.sin(y * 0.06 + time * 9 + 1.4) * 2 * dpr);
        ctx.stroke();
      }
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _drawBreathWindScreen(ctx, game, time) {
      const player = game.player;
      if (!player || !player.alive || !player.breathActive || !player.nodes || !player.nodes[0]) return;
      if (game.simplifiedUi || this.lowFx) return;
      const head = player.nodes[0];
      const screen = this.camera.worldToScreen(head.x, head.y);
      const dir = player.angle;
      const divine = !!player.divine;
      const saint = !!player.saint;
      const color = divine ? '#9ffcff' : saint ? '#ffe7a1' : player.skin ? player.skin.breathA : '#fff0b8';
      const color2 = divine ? '#ff9df2' : saint ? '#fffbe8' : player.skin ? player.skin.breathB : '#ffb14b';
      const radius = Math.max(160, Math.min(this.width, this.height) * 0.47);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const streakCount = game.performanceMode ? 10 : 18;
      for (let i = 0; i < streakCount; i += 1) {
        const phase = (time * 0.45 + i * 0.137) % 1;
        const spread = (i % 2 ? 1 : -1) * (0.45 + (i % 5) * 0.24);
        const sx = screen.x + Math.cos(dir) * 18 + Math.cos(dir + Math.PI / 2) * spread * 36;
        const sy = screen.y + Math.sin(dir) * 18 + Math.sin(dir + Math.PI / 2) * spread * 36;
        const reach = radius * (0.42 + phase * 0.72);
        ctx.globalAlpha = (1 - phase) * (divine ? 0.18 : 0.12);
        ctx.strokeStyle = i % 3 === 0 ? color2 : color;
        ctx.lineWidth = Math.max(0.7, 2.2 * (1 - phase));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(
          sx + Math.cos(dir) * reach * 0.32 + Math.cos(dir + Math.PI / 2) * spread * 20,
          sy + Math.sin(dir) * reach * 0.32 + Math.sin(dir + Math.PI / 2) * spread * 20,
          sx + Math.cos(dir) * reach * 0.7 + Math.cos(dir + Math.PI / 2) * spread * 54,
          sy + Math.sin(dir) * reach * 0.7 + Math.sin(dir + Math.PI / 2) * spread * 54,
          sx + Math.cos(dir) * reach + Math.cos(dir + Math.PI / 2) * spread * 80,
          sy + Math.sin(dir) * reach + Math.sin(dir + Math.PI / 2) * spread * 80
        );
        ctx.stroke();
      }
      // 风压环。
      for (let i = 0; i < 4; i += 1) {
        const p = (time * 0.62 + i * 0.25) % 1;
        ctx.globalAlpha = (1 - p) * 0.13;
        ctx.strokeStyle = i % 2 ? color2 : color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(screen.x - Math.cos(dir) * p * 75, screen.y - Math.sin(dir) * p * 75, radius * p * 0.72, radius * p * 0.28, dir, 0, U.TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSnakeLabels(ctx, game, time) {
      if (game.simplifiedUi) return;
      ctx.save();
      ctx.textBaseline = 'middle';
      const camera = this.camera;
      const labels = [];
      for (let i = 0; i < game.snakes.length; i += 1) {
        const snake = game.snakes[i];
        if (!snake.alive || snake.isClone) continue;
        const screen = camera.worldToScreen(snake.x, snake.y);
        if (screen.x < 8 || screen.x > this.width - 8 || screen.y < (SA.IS_MOBILE ? 124 : 88) || screen.y > this.height - 8) continue;
        if (!SA.IS_MOBILE && screen.x > this.width - 326 && screen.y < 505) continue;
        if (SA.IS_MOBILE && screen.x > this.width - 165 && screen.y < 245) continue;
        if (screen.x > this.width - (SA.IS_MOBILE ? 130 : 280) && screen.y > this.height - (SA.IS_MOBILE ? 330 : 245)) continue;
        labels.push({ snake, screen });
      }
      labels.sort((a, b) => a.snake.y - b.snake.y);
      const fontMain = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
      const fontScore = '500 10px "Microsoft YaHei", "PingFang SC", sans-serif';
      for (let i = 0; i < labels.length; i += 1) {
        const { snake, screen } = labels[i];
        const offset = snake.headRadius * camera.zoom + 23 + Math.sin(time * 1.6 + snake.phaseSeed) * 1.2;
        const name = snake.isPlayer ? (snake.name || '你') : snake.name;
        ctx.font = fontMain;
        const nameWidth = ctx.measureText(name).width;
        ctx.font = fontScore;
        const scoreText = U.formatScore(snake.score);
        const scoreWidth = ctx.measureText(scoreText).width;
        const w = 28 + nameWidth + 7 + scoreWidth;
        const h = 22;
        const x = screen.x - w / 2;
        const y = screen.y - offset - h / 2;
        ctx.globalAlpha = snake.isPlayer ? 0.94 : 0.74;
        U.roundRectPath(ctx, x, y, w, h, 8);
        ctx.fillStyle = snake.isPlayer ? 'rgba(4, 25, 20, 0.82)' : 'rgba(3, 17, 14, 0.62)';
        ctx.fill();
        ctx.strokeStyle = snake.isPlayer
          ? U.rgba(snake.palette.accent, 0.6)
          : U.rgba(snake.palette.base, 0.3);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = snake.palette.base;
        ctx.beginPath();
        ctx.arc(x + 12, y + h / 2, 3.3, 0, U.TAU);
        ctx.fill();
        if (snake.isPlayer) {
          ctx.strokeStyle = U.rgba(snake.palette.accent, 0.8);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x + 12, y + h / 2, 5.2, 0, U.TAU);
          ctx.stroke();
        }
        ctx.textAlign = 'left';
        ctx.font = fontMain;
        ctx.fillStyle = snake.isPlayer ? '#ffe09a' : 'rgba(221, 255, 240, 0.92)';
        ctx.fillText(name, x + 20, y + h / 2 + 0.5);
        ctx.font = fontScore;
        ctx.fillStyle = snake.isPlayer ? 'rgba(255, 224, 154, 0.82)' : 'rgba(174, 225, 210, 0.66)';
        ctx.fillText(scoreText, x + 20 + nameWidth + 7, y + h / 2 + 1);

        const dragonStage = snake.evolutionStage || 0;
        if (snake.isIronHead || snake.isPhased || snake.extraHeadCount || dragonStage >= 3) {
          ctx.font = '500 9px "Microsoft YaHei", sans-serif';
          const dragonColor = snake.skin ? snake.skin.aura : snake.palette.accent;
          ctx.fillStyle = dragonStage >= 3
            ? U.rgba(dragonColor, 0.9)
            : snake.isIronHead
              ? 'rgba(205, 235, 255, 0.76)'
              : snake.isPhased
                ? 'rgba(211, 189, 255, 0.76)'
                : 'rgba(255, 203, 123, 0.76)';
          const status = dragonStage >= 7 ? '神龙' : dragonStage >= 6 ? '圣龙' : dragonStage >= 5 ? '真龙' : dragonStage >= 4 ? '龙相' : dragonStage >= 3 ? '蛟形' : dragonStage >= 2 ? '覆鳞' : dragonStage >= 1 ? '鬓鳞' : snake.isIronHead ? '铁颚' : snake.isPhased ? '虚化' : '多首';
          ctx.fillText(status, x + w + 5, y + h / 2 + 1);
        }
      }
      ctx.restore();
    }

    _drawBuffLabels(ctx, game, time) {
      if (game.simplifiedUi) return;
      if (!game.player || !game.player.alive) return;
      const bounds = this.camera.viewBounds(0);
      const player = game.player;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let count = 0;
      for (let i = 0; i < this._visibleBuffs.length; i += 1) {
        const pickup = this._visibleBuffs[i];
        if (pickup.dead) continue;
        const distance = U.dist(player.x, player.y, pickup.x, pickup.y);
        if (distance > 380) continue;
        if (
          pickup.x < bounds.left ||
          pickup.x > bounds.right ||
          pickup.y < bounds.top ||
          pickup.y > bounds.bottom
        ) continue;
        const screen = this.camera.worldToScreen(pickup.x, pickup.y);
        if (screen.y < (SA.IS_MOBILE ? 196 : 100) || screen.x < 10 || screen.x > this.width - 10) continue;
        if (!SA.IS_MOBILE && screen.x > this.width - 320 && screen.y < 510) continue;
        if (SA.IS_MOBILE && screen.x > this.width - 150 && screen.y < 270) continue;
        if (screen.x > this.width - (SA.IS_MOBILE ? 130 : 280) && screen.y > this.height - (SA.IS_MOBILE ? 330 : 245)) continue;
        const y = screen.y + pickup.radius * this.camera.zoom + 21;
        const def = pickup.def;
        ctx.font = '600 10px "Microsoft YaHei", "PingFang SC", sans-serif';
        const label = `${def.name} · ${def.short}`;
        const width = ctx.measureText(label).width + 16;
        U.roundRectPath(ctx, screen.x - width / 2, y - 9, width, 18, 9);
        ctx.fillStyle = 'rgba(2, 15, 12, 0.72)';
        ctx.fill();
        ctx.strokeStyle = U.rgba(def.color, 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = U.rgba(def.glow, 0.92);
        ctx.fillText(label, screen.x, y + 0.5);
        count += 1;
        if (count >= 4) break;
      }
      ctx.restore();
    }

    _drawBoundaryWarning(ctx, game, time) {
      const player = game.player;
      if (!player) return;
      const intensity = player.boundaryTouching ? 1 : (player.boundaryFlash || 0) * 0.55;
      if (intensity <= 0.02) return;
      const w = this.width;
      const h = this.height;
      ctx.save();
      const pulse = 0.65 + Math.sin(time * 12) * 0.35;
      const edge = ctx.createLinearGradient(0, 0, 0, h);
      edge.addColorStop(0, `rgba(255, 52, 74, ${0.34 * intensity * pulse})`);
      edge.addColorStop(0.16, 'rgba(255, 52, 74, 0)');
      edge.addColorStop(0.84, 'rgba(255, 52, 74, 0)');
      edge.addColorStop(1, `rgba(255, 52, 74, ${0.34 * intensity * pulse})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      const side = ctx.createLinearGradient(0, 0, w, 0);
      side.addColorStop(0, `rgba(255, 52, 74, ${0.3 * intensity * pulse})`);
      side.addColorStop(0.14, 'rgba(255, 52, 74, 0)');
      side.addColorStop(0.86, 'rgba(255, 52, 74, 0)');
      side.addColorStop(1, `rgba(255, 52, 74, ${0.3 * intensity * pulse})`);
      ctx.fillStyle = side;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = Math.min(1, intensity + 0.15);
      const label = '边界侵蚀  −400 积分/秒';
      ctx.font = '600 13px "Microsoft YaHei", "PingFang SC", sans-serif';
      const tw = ctx.measureText(label).width;
      const bx = w / 2 - tw / 2 - 18;
      const by = h - 88;
      U.roundRectPath(ctx, bx, by, tw + 36, 34, 9);
      ctx.fillStyle = 'rgba(38, 6, 11, .82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 92, 108, .6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#ffb5bd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, by + 17.5);
      ctx.restore();
    }

    _drawVignette(ctx) {
      if (!this._vignette || this._vignetteW !== this.width || this._vignetteH !== this.height) {
        this._vignetteW = this.width;
        this._vignetteH = this.height;
        const gradient = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.46,
          Math.min(this.width, this.height) * 0.22,
          this.width * 0.5,
          this.height * 0.5,
          Math.max(this.width, this.height) * 0.72
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.68, 'rgba(0, 5, 4, 0.12)');
        gradient.addColorStop(1, 'rgba(0, 3, 3, 0.58)');
        this._vignette = gradient;
      }
      ctx.save();
      ctx.fillStyle = this._vignette;
      ctx.fillRect(0, 0, this.width, this.height);
      const top = ctx.createLinearGradient(0, 0, 0, this.height * 0.18);
      top.addColorStop(0, 'rgba(1, 8, 7, 0.44)');
      top.addColorStop(1, 'rgba(1, 8, 7, 0)');
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, this.width, this.height * 0.18);
      ctx.restore();
    }

    _drawStatusEdges(ctx, game, time) {
      const player = game.player;
      if (!player || !player.alive) {
        if (game.state === 'dying' || game.state === 'over') {
          ctx.save();
          const gradient = ctx.createRadialGradient(
            this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.18,
            this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.62
          );
          gradient.addColorStop(0, 'rgba(255, 30, 52, 0)');
          gradient.addColorStop(1, 'rgba(155, 4, 23, 0.36)');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, this.width, this.height);
          ctx.restore();
        }
        return;
      }
      ctx.save();
      let color = null;
      let alpha = 0;
      if (player.hasBuff('reverse')) {
        color = '#cf8cff';
        alpha = 0.3;
      } else if (player.hasBuff('slow')) {
        color = '#78b8ff';
        alpha = 0.22;
      } else if (player.hasBuff('phase')) {
        color = '#c8aaff';
        alpha = 0.16;
      }
      if (player.isDragon && (player.breathCharging || player.breathActive || player.dragonCharge > 0.005)) {
        const charge = player.breathActive ? 1 : U.clamp01(player.dragonCharge);
        const aura = player.skin ? player.skin.aura : '#ffcf6e';
        const edge = ctx.createLinearGradient(0, 0, 0, this.height);
        edge.addColorStop(0, U.rgba(aura, 0.03 + charge * 0.13));
        edge.addColorStop(0.25, U.rgba(aura, 0));
        edge.addColorStop(0.75, U.rgba(aura, 0));
        edge.addColorStop(1, U.rgba(aura, 0.03 + charge * 0.13));
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (player.starving) {
        const pulse = 0.4 + Math.sin(time * 4.5) * 0.2;
        const edge = ctx.createLinearGradient(0, 0, 0, this.height);
        edge.addColorStop(0, U.rgba('#e0a15c', 0.14 * pulse));
        edge.addColorStop(0.3, U.rgba('#e0a15c', 0));
        edge.addColorStop(0.7, U.rgba('#e0a15c', 0));
        edge.addColorStop(1, U.rgba('#e0a15c', 0.14 * pulse));
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (color) {
        const pulse = 0.6 + Math.sin(time * 3.2) * 0.2;
        const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, U.rgba(color, alpha * pulse));
        gradient.addColorStop(0.2, U.rgba(color, 0));
        gradient.addColorStop(0.8, U.rgba(color, 0));
        gradient.addColorStop(1, U.rgba(color, alpha * pulse));
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.strokeStyle = U.rgba(color, alpha * 1.8 * pulse);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(1.5, 1.5, this.width - 3, this.height - 3);
      }
      ctx.restore();
    }

    _drawFlash(ctx, game) {
      if (game.flashAlpha <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, game.flashAlpha);
      ctx.fillStyle = game.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    _drawBoostSpeedLines(ctx, game, time) {
      const player = game.player;
      if (!player || !player.alive || !player.boosting) return;
      const stage = player.evolutionStage || 0;
      const power = U.clamp01(stage / 7);
      const divine = stage >= 7;
      const saint = stage === 6;
      const color = divine ? '#9ffcff' : saint ? '#ffe7a1' : player.evolutionStage >= 5 && player.skin ? player.skin.breathB : player.palette.accent;
      const color2 = divine ? '#ff9df2' : saint ? '#fffbe8' : color;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const centerX = this.width / 2;
      const centerY = this.height / 2;
      const count = 8 + stage * 2;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * U.TAU + time * (0.6 + power * 0.35);
        const inner = Math.max(this.width, this.height) * (0.24 + (i % 3) * 0.035 - power * 0.04);
        const outer = inner + 45 + (i % 2) * 30 + power * 90;
        ctx.strokeStyle = U.rgba(i % 4 === 0 ? color2 : color, 0.12 + power * 0.2);
        ctx.lineWidth = 0.8 + (i % 3) * 0.35 + power * 0.5;
        ctx.beginPath();
        ctx.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner);
        ctx.lineTo(centerX + Math.cos(angle) * outer, centerY + Math.sin(angle) * outer);
        ctx.stroke();
      }
      // 进化层级越高，疾冲时出现更多层的速度环与粒子拖尾。
      for (let ring = 0; ring < 1 + Math.floor(stage / 2); ring += 1) {
        const pulse = (time * (0.8 + ring * 0.16) + ring * 0.31) % 1;
        const radius = Math.max(this.width, this.height) * (0.34 + pulse * 0.24);
        ctx.strokeStyle = U.rgba(ring % 2 ? color2 : color, (1 - pulse) * (0.08 + power * 0.1));
        ctx.lineWidth = 0.8 + power * 1.4;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, U.TAU);
        ctx.stroke();
      }
      if (stage >= 6) {
        for (let i = 0; i < 3 + stage; i += 1) {
          const phase = (time * 0.9 + i * 0.23) % 1;
          const side = i % 2 ? 1 : -1;
          const x = centerX + side * (this.width * (0.22 + phase * 0.3));
          const y = centerY + Math.sin(time * 3 + i) * this.height * 0.24;
          ctx.fillStyle = U.rgba(i % 3 === 0 ? color2 : color, (1 - phase) * 0.2);
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.8, 2 + power * 2.5), 0, U.TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawFinalHuntPointers(ctx, game, time) {
      const mobile = !!SA.IS_MOBILE;
      let targets = (game.aliveNpcs || []).filter((s) => s && s.alive);
      if (!targets.length || !game.player || !game.player.alive) return;
      if (!mobile && targets.length > 3) return;
      const player = game.player;
      if (mobile) {
        targets = targets
          .map((s) => ({ snake: s, d: U.dist(player.x, player.y, s.x, s.y) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 3)
          .map((item) => item.snake);
      }
      const playerScreen = this.camera.worldToScreen(player.x, player.y);
      const cx = this.width / 2;
      const cy = this.height / 2;
      const baseRadius = Math.min(this.width, this.height) * (mobile ? 0.33 : 0.29);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < targets.length; i += 1) {
        const target = targets[i];
        const screen = this.camera.worldToScreen(target.x, target.y);
        const angle = Math.atan2(screen.y - playerScreen.y, screen.x - playerScreen.x);
        const pulse = 0.82 + Math.sin(time * 3.4 + i * 2.1) * 0.18;
        const radius = baseRadius + i * 11;
        let px = cx + Math.cos(angle) * radius;
        let py = cy + Math.sin(angle) * radius;
        px = U.clamp(px, 56, this.width - 56);
        py = U.clamp(py, 64, this.height - 100);
        const color = target.palette ? target.palette.accent || target.palette.base : '#ffd66a';
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.fillStyle = U.rgba(color, 0.88 * pulse);
        ctx.strokeStyle = 'rgba(255,255,240,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-5, -8.5);
        ctx.lineTo(-1, 0);
        ctx.lineTo(-5, 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        const distance = Math.round(U.dist(player.x, player.y, target.x, target.y) / 10);
        ctx.globalAlpha = 0.75 * pulse;
        ctx.font = '600 10px "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(3, 18, 15, 0.78)';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, U.TAU);
        ctx.fill();
        ctx.strokeStyle = U.rgba(color, 0.6);
        ctx.stroke();
        ctx.fillStyle = '#effff9';
        ctx.fillText(String(i + 1), px, py + 0.5);
        ctx.globalAlpha = 0.46;
        ctx.fillStyle = U.rgba(color, 0.75);
        ctx.font = '500 9px "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.fillText(`${distance}m`, px + Math.cos(angle) * 19, py + Math.sin(angle) * 19);
      }
      ctx.restore();
    }

    _drawReticle(ctx, game, time) {
      if (SA.IS_MOBILE) return;
      const input = game.input;
      if (!input || !input.mouse || !input.mouse.inside || !input.mouse.seen) return;
      if (game.state !== 'playing') return;
      const x = input.mouse.x;
      const y = input.mouse.y;
      if (x < 0 || y < 0 || x > this.width || y > this.height) return;
      const player = game.player;
      const color = player ? player.palette.accent : '#ffd66a';
      const boost = input.getBoostRequested();
      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = U.rgba(color, boost ? 0.9 : 0.64);
      ctx.lineWidth = 1.2;
      ctx.rotate(time * 0.6);
      ctx.setLineDash([6, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, 10 + (boost ? 1.5 : 0), 0, U.TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-time * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, 4.6, 0, U.TAU);
      ctx.stroke();
      ctx.fillStyle = U.rgba(color, 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, 1.35, 0, U.TAU);
      ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * U.TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 12.5, Math.sin(a) * 12.5);
        ctx.lineTo(Math.cos(a) * 15.5, Math.sin(a) * 15.5);
        ctx.stroke();
      }
      if (boost) {
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 16.5, 0, U.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDebugWorld(ctx, game) {
      ctx.save();
      for (let i = 0; i < game.snakes.length; i += 1) {
        const snake = game.snakes[i];
        if (!snake.alive) continue;
        ctx.strokeStyle = 'rgba(255, 214, 106, 0.22)';
        ctx.lineWidth = 0.8;
        for (let j = 1; j < snake.nodes.length; j += 1) {
          const node = snake.nodes[j];
          ctx.beginPath();
          ctx.arc(node.x, node.y, snake.bodyRadiusAt(j) * CFG.snake.collisionForgiveness, 0, U.TAU);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255, 90, 110, 0.75)';
        ctx.lineWidth = 1.2;
        const head = snake.mainHeadHit;
        ctx.beginPath();
        ctx.arc(head.x, head.y, head.r, 0, U.TAU);
        ctx.stroke();
        const extras = snake.getExtraHeads();
        ctx.strokeStyle = 'rgba(255, 180, 80, 0.8)';
        for (let e = 0; e < extras.length; e += 1) {
          ctx.beginPath();
          ctx.arc(extras[e].x, extras[e].y, extras[e].r * CFG.combat.extraHeadKillRadius, 0, U.TAU);
          ctx.stroke();
        }
        const tail = snake.getTailHead();
        if (tail) {
          ctx.strokeStyle = 'rgba(255, 140, 200, 0.8)';
          ctx.beginPath();
          ctx.arc(tail.x, tail.y, tail.r * CFG.combat.tailHeadKillRadius, 0, U.TAU);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawDebugScreen(ctx, game) {
      const lines = [
        `FPS ${this.fps.toFixed(0)}  ZOOM ${this.camera.zoom.toFixed(2)}`,
        `STATE ${game.state}  SNAKES ${game.snakes.filter((s) => s.alive).length}`,
        `NODES ${game.snakes.reduce((n, s) => n + (s.alive ? s.nodes.length : 0), 0)}  FOOD ${game.world.foods.length}`,
        `PLAYER ${game.player ? `${Math.round(game.player.x)},${Math.round(game.player.y)}  R ${game.player.radius.toFixed(1)}` : '-'}`,
      ];
      ctx.save();
      ctx.font = '11px Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(1, 12, 10, 0.65)';
      ctx.fillRect(12, 106, 350, 76);
      ctx.fillStyle = 'rgba(150, 255, 218, 0.8)';
      for (let i = 0; i < lines.length; i += 1) ctx.fillText(lines[i], 20, 112 + i * 17);
      ctx.restore();
    }

    _drawWorldEvents(ctx, game, time) {
      const king = game.snakeKing;
      if (king && king.alive) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(king.x, king.y, 10, king.x, king.y, 320);
        grad.addColorStop(0, `rgba(255, 218, 128, ${0.11 + pulse * 0.06})`);
        grad.addColorStop(0.65, 'rgba(255, 178, 74, 0.035)');
        grad.addColorStop(1, 'rgba(255, 178, 74, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(king.x, king.y, 320, 0, U.TAU);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 213, 126, ${0.26 + pulse * 0.18})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.lineDashOffset = -time * 24;
        ctx.beginPath();
        ctx.arc(king.x, king.y, 190 + pulse * 12, 0, U.TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 232, 170, 0.9)';
        ctx.font = '700 26px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('王', king.x, king.y - 150 - pulse * 8);
        ctx.font = '600 12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(255, 224, 157, 0.8)';
        ctx.fillText(`蛇王 · ${Math.ceil(king.eventTimeLeft || 0)}s`, king.x, king.y - 128 - pulse * 8);
        ctx.restore();
      }
      const tide = game.foodTide;
      if (tide) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + 1.3);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(146, 255, 133, ${0.16 + pulse * 0.13})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([18, 14]);
        ctx.lineDashOffset = time * 18;
        ctx.beginPath();
        ctx.arc(tide.x, tide.y, tide.radius * (0.96 + pulse * 0.04), 0, U.TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(208, 255, 166, ${0.08 + pulse * 0.06})`;
        ctx.beginPath();
        ctx.arc(tide.x, tide.y, tide.radius * (0.66 + pulse * 0.05), 0, U.TAU);
        ctx.stroke();
        ctx.fillStyle = 'rgba(188, 255, 140, 0.75)';
        ctx.font = '600 12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('食物潮', tide.x, tide.y - tide.radius * 0.55);
        ctx.restore();
      }
    }

    _drawNpcUltimateWarnings(ctx, game, time) {
      if (!game || !game.snakes) return;
      for (let i = 0; i < game.snakes.length; i += 1) {
        const npc = game.snakes[i];
        if (!npc || npc.isPlayer || npc.isClone || !npc.alive || !(npc.npcUltimateWindup > 0)) continue;
        if (!game.isNearView(npc.x, npc.y, 1100)) continue;
        const info = npc.elementInfo || SA.ELEMENT_MAP[npc.element] || null;
        const color = info ? info.color : '#8fe6ff';
        const total = npc.npcUltimateWindupTotal || 0.85;
        const progress = U.clamp01(1 - npc.npcUltimateWindup / Math.max(0.01, total));
        const aim = npc.npcUltimateAim == null ? npc.angle : npc.npcUltimateAim;
        const id = npc.npcUltimateId;
        const range = id === 'atomicBreath' ? 980 : id === 'tail' ? 720 : 650;
        const cone = id === 'tail' || id === 'atomicBreath';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.rgba(color, 0.07 + progress * 0.09);
        ctx.strokeStyle = U.rgba(color, 0.32 + progress * 0.32);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -time * 22;
        ctx.beginPath();
        if (cone) {
          const half = id === 'atomicBreath' ? 0.16 : 0.3;
          ctx.moveTo(npc.x, npc.y);
          ctx.arc(npc.x, npc.y, range, aim - half, aim + half);
          ctx.closePath();
        } else {
          ctx.arc(npc.x, npc.y, range * 0.62, 0, U.TAU);
        }
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = U.rgba(color, 0.75);
        ctx.font = '700 13px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(id === 'atomicBreath' ? '原子吐息' : (info ? info.label : '终极'), npc.x, npc.y - npc.headRadius - 42);
        const barW = 58;
        const barX = npc.x - barW / 2;
        const barY = npc.y - npc.headRadius - 34;
        ctx.fillStyle = 'rgba(0, 12, 14, 0.72)';
        U.roundRectPath(ctx, barX - 2, barY - 2, barW + 4, 7, 3);
        ctx.fill();
        ctx.fillStyle = U.rgba(color, 0.92);
        U.roundRectPath(ctx, barX, barY, barW * progress, 3, 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _screenPoint(x, y, game) {
      const cam = this.camera;
      return {
        x: (x - cam.x) * cam.zoom + this.width / 2 + cam.shakeX,
        y: (y - cam.y) * cam.zoom + this.height / 2 + cam.shakeY,
      };
    }

    _drawNpcWarningPointers(ctx, game, time) {
      if (!game || !game.snakes) return;
      const margin = 58;
      let drawn = 0;
      for (let i = 0; i < game.snakes.length && drawn < 4; i += 1) {
        const npc = game.snakes[i];
        if (!npc || npc.isPlayer || npc.isClone || !npc.alive || !(npc.npcUltimateWindup > 0)) continue;
        const p = this._screenPoint(npc.x, npc.y, game);
        if (p.x > margin && p.x < this.width - margin && p.y > margin && p.y < this.height - margin) continue;
        const info = npc.elementInfo || SA.ELEMENT_MAP[npc.element] || null;
        const color = info ? info.color : '#8fe6ff';
        const cx = this.width / 2;
        const cy = this.height / 2;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const scale = Math.min(Math.abs((this.width / 2 - margin) / (dx || 1)), Math.abs((this.height / 2 - margin) / (dy || 1)));
        const ex = U.clamp(cx + dx * scale, margin, this.width - margin);
        const ey = U.clamp(cy + dy * scale, margin, this.height - margin);
        const angle = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(angle);
        ctx.fillStyle = U.rgba(color, 0.82);
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-8, -8);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.fillStyle = U.rgba(color, 0.9);
        ctx.font = '700 13px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(info ? info.glyph : '!', ex, ey + 22);
        ctx.font = '500 10px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(225, 247, 242, 0.62)';
        ctx.fillText(`${Math.round(U.dist(npc.x, npc.y, game.player.x, game.player.y) / 100)}m`, ex, ey + 35);
        ctx.restore();
        drawn += 1;
      }
    }

    _drawWorldEventPointers(ctx, game, time) {
      const pointer = (x, y, glyph, label, color) => {
        const p = this._screenPoint(x, y, game);
        const margin = 64;
        if (p.x > margin && p.x < this.width - margin && p.y > margin && p.y < this.height - margin) return;
        const cx = this.width / 2;
        const cy = this.height / 2;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const scale = Math.min(Math.abs((this.width / 2 - margin) / (dx || 1)), Math.abs((this.height / 2 - margin) / (dy || 1)));
        const ex = U.clamp(cx + dx * scale, margin, this.width - margin);
        const ey = U.clamp(cy + dy * scale, margin, this.height - margin);
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = 'rgba(4, 18, 16, 0.86)';
        ctx.strokeStyle = U.rgba(color, 0.75);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 17 + pulse * 2, 0, U.TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = '700 13px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 0);
        ctx.font = '500 9px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(226, 246, 234, 0.72)';
        ctx.fillText(label, 0, 25);
        ctx.restore();
      };
      if (game.snakeKing && game.snakeKing.alive) pointer(game.snakeKing.x, game.snakeKing.y, '王', '蛇王', '#ffd27a');
      if (game.foodTide) pointer(game.foodTide.x, game.foodTide.y, '潮', '食物潮', '#9dff8a');
    }

    _drawMinimap(game) {
      if (!this.minimapCtx || !this._resizeMinimap()) return;
      const ctx = this.minimapCtx;
      const w = this.minimapW;
      const h = this.minimapH;
      const dpr = this._minimapDpr || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      U.roundRectPath(ctx, 0, 0, w, h, 8);
      ctx.clip();
      ctx.fillStyle = 'rgba(2, 15, 12, 0.82)';
      ctx.fillRect(0, 0, w, h);

      const padding = 7;
      const mapW = w - padding * 2;
      const mapH = h - padding * 2;
      const sx = mapW / CFG.world.width;
      const sy = mapH / CFG.world.height;
      const ox = padding;
      const oy = padding;

      // 微弱的网格。
      ctx.strokeStyle = 'rgba(100, 221, 185, 0.06)';
      ctx.lineWidth = 0.6;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(ox + (mapW * i) / 4, oy);
        ctx.lineTo(ox + (mapW * i) / 4, oy + mapH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + (mapH * i) / 4);
        ctx.lineTo(ox + mapW, oy + (mapH * i) / 4);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(130, 255, 208, 0.26)';
      const foods = game.world.foods;
      for (let i = 0; i < foods.length; i += 4) {
        const food = foods[i];
        if (food.dead) continue;
        ctx.fillRect(ox + food.x * sx, oy + food.y * sy, 1, 1);
      }

      ctx.fillStyle = 'rgba(255, 212, 118, 0.8)';
      const buffs = game.world.buffPickups;
      for (let i = 0; i < buffs.length; i += 1) {
        const b = buffs[i];
        if (b.dead) continue;
        const x = ox + b.x * sx;
        const y = oy + b.y * sy;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-1.5, -1.5, 3, 3);
        ctx.restore();
      }

      // 蛇身的轮廓。
      for (let i = 0; i < game.snakes.length; i += 1) {
        const snake = game.snakes[i];
        if (!snake.alive || snake.isClone) continue;
        ctx.strokeStyle = U.rgba(snake.palette.base, 0.48);
        ctx.lineWidth = snake.isPlayer ? 1.8 : 1.2;
        ctx.beginPath();
        for (let j = 0; j < snake.nodes.length; j += 4) {
          const node = snake.nodes[j];
          const x = ox + node.x * sx;
          const y = oy + node.y * sy;
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // 视野框。
      const view = this.camera.viewBounds(0);
      ctx.strokeStyle = 'rgba(218, 255, 242, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(
        ox + U.clamp(view.left, 0, CFG.world.width) * sx,
        oy + U.clamp(view.top, 0, CFG.world.height) * sy,
        Math.min(mapW, view.w * sx),
        Math.min(mapH, view.h * sy)
      );

      // 头部标记。
      for (let i = 0; i < game.snakes.length; i += 1) {
        const snake = game.snakes[i];
        if (!snake.alive || snake.isClone) continue;
        const x = ox + snake.x * sx;
        const y = oy + snake.y * sy;
        if (snake.isPlayer) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(snake.angle);
          ctx.fillStyle = '#ffe09a';
          ctx.shadowColor = '#ffe09a';
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.moveTo(5, 0);
          ctx.lineTo(-3, -3);
          ctx.lineTo(-1.5, 0);
          ctx.lineTo(-3, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = snake.palette.base;
          ctx.beginPath();
          ctx.arc(x, y, 1.7, 0, U.TAU);
          ctx.fill();
        }
      }

      if (game.foodTide) {
        const tide = game.foodTide;
        ctx.save();
        ctx.strokeStyle = 'rgba(157, 255, 138, 0.55)';
        ctx.fillStyle = 'rgba(157, 255, 138, 0.08)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(ox + tide.x * sx, oy + tide.y * sy, Math.max(5, tide.radius * sx), 0, U.TAU);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (game.snakeKing && game.snakeKing.alive) {
        const king = game.snakeKing;
        const kx = ox + king.x * sx;
        const ky = oy + king.y * sy;
        ctx.save();
        ctx.fillStyle = '#ffd27a';
        ctx.shadowColor = '#ffd27a';
        ctx.shadowBlur = 8;
        ctx.font = '700 11px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('王', kx, ky);
        ctx.restore();
      }
      ctx.restore();
      U.roundRectPath(ctx, 0.5, 0.5, w - 1, h - 1, 8);
      ctx.strokeStyle = 'rgba(141, 235, 204, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  SA.Renderer = Renderer;
})();
