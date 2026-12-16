/* camera.js — 平滑跟随、随体型缩放的镜头与屏幕震动。 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;

  class Camera {
    constructor() {
      this.x = CFG.world.width / 2;
      this.y = CFG.world.height / 2;
      this.zoom = 1;
      this.targetZoom = 1;
      this.width = window.innerWidth || 1280;
      this.height = window.innerHeight || 800;
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeTime = 0;
      this.targetRadius = 12;
      this.targetStage = 0;
      this.initialized = false;
      this.edgeFlash = 0;
    }

    resize(width, height) {
      this.width = Math.max(320, width);
      this.height = Math.max(240, height);
      this.targetZoom = this.computeBaseZoom();
      if (!this.initialized) this.zoom = this.targetZoom;
    }

    computeBaseZoom() {
      const mobile = SA.IS_MOBILE;
      let viewW;
      let viewH;
      if (mobile) {
        if (this.width > this.height * 1.12) {
          viewW = CFG.camera.mobileLandscapeW;
          viewH = CFG.camera.mobileLandscapeH;
        } else {
          viewW = CFG.camera.mobileViewW;
          viewH = CFG.camera.mobileViewH;
        }
      } else {
        viewW = CFG.camera.desktopViewW;
        viewH = CFG.camera.desktopViewH;
      }
      return Math.min(this.width / viewW, this.height / viewH);
    }

    get sizeZoom() {
      const ref = CFG.camera.startRadiusReference;
      const radius = Math.max(ref, this.targetRadius);
      const stageScale = 1 - Math.min(7, this.targetStage || 0) * (CFG.camera.stageZoomOut || 0);
      return Math.pow(ref / radius, CFG.camera.sizeZoomPower) * Math.max(0.7, stageScale);
    }

    snapTo(player) {
      if (!player) return;
      this.targetRadius = player.radius;
      this.targetStage = player.evolutionStage || 0;
      this.zoom = this.computeBaseZoom() * this.sizeZoom;
      this.x = player.x + Math.cos(player.angle) * player.speed * CFG.camera.leadSeconds;
      this.y = player.y + Math.sin(player.angle) * player.speed * CFG.camera.leadSeconds;
      this._clamp();
      this.initialized = true;
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    addShake(amount) {
      this.shake = Math.min(CFG.camera.maxShake, this.shake + amount);
    }

    update(dt, player) {
      dt = Math.min(dt, 0.05);
      if (!Number.isFinite(this.x) || !Number.isFinite(this.y)) {
        this.x = CFG.world.width / 2;
        this.y = CFG.world.height / 2;
      }
      if (player && player.alive) {
        this.targetRadius = Number.isFinite(player.radius) ? player.radius : CFG.camera.startRadiusReference;
        this.targetStage = player.evolutionStage || 0;
        const lead = player.boosting ? CFG.camera.leadSeconds * 1.8 : CFG.camera.leadSeconds;
        const lookX = Math.cos(player.angle) * player.speed * lead;
        const lookY = Math.sin(player.angle) * player.speed * lead;
        const targetX = player.x + lookX;
        const targetY = player.y + lookY;
        const follow = this.initialized ? CFG.camera.follow : 20;
        this.x = U.damp(this.x, targetX, follow, dt);
        this.y = U.damp(this.y, targetY, follow, dt);
      }

      const baseZoom = this.computeBaseZoom();
      let desiredZoom =
        baseZoom *
        this.sizeZoom *
        (player && player.boosting ? 1 - CFG.camera.boostZoom : 1);
      if (!Number.isFinite(desiredZoom) || desiredZoom <= 0) desiredZoom = baseZoom;
      this.targetZoom = U.clamp(desiredZoom, CFG.camera.minZoom, CFG.camera.maxZoom);
      this.zoom = this.initialized
        ? U.damp(this.zoom, this.targetZoom, CFG.camera.zoomFollow, dt)
        : this.targetZoom;
      if (!Number.isFinite(this.zoom) || this.zoom <= 0) this.zoom = baseZoom;
      this.initialized = true;
      this._clamp();

      if (this.shake > 0.02) {
        this.shakeTime += dt;
        const wobble = this.shake * (0.65 + Math.sin(this.shakeTime * 37) * 0.2);
        this.shakeX = (Math.random() * 2 - 1) * wobble;
        this.shakeY = (Math.random() * 2 - 1) * wobble;
        this.shake = Math.max(0, this.shake - dt * (18 + this.shake * 5));
      } else {
        this.shake = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
      this.edgeFlash = Math.max(0, this.edgeFlash - dt * 2.5);
    }

    _clamp() {
      const halfW = this.width / this.zoom / 2;
      const halfH = this.height / this.zoom / 2;
      const w = CFG.world.width;
      const h = CFG.world.height;
      if (halfW * 2 >= w) this.x = w / 2;
      else this.x = U.clamp(this.x, halfW, w - halfW);
      if (halfH * 2 >= h) this.y = h / 2;
      else this.y = U.clamp(this.y, halfH, h - halfH);
    }

    worldToScreen(x, y) {
      return {
        x: (x - this.x) * this.zoom + this.width / 2 + this.shakeX,
        y: (y - this.y) * this.zoom + this.height / 2 + this.shakeY,
      };
    }

    screenToWorld(x, y) {
      return {
        x: (x - this.width / 2 - this.shakeX) / this.zoom + this.x,
        y: (y - this.height / 2 - this.shakeY) / this.zoom + this.y,
      };
    }

    viewBounds(padding) {
      const pad = padding || 0;
      const halfW = this.width / this.zoom / 2 + pad;
      const halfH = this.height / this.zoom / 2 + pad;
      return {
        left: this.x - halfW,
        right: this.x + halfW,
        top: this.y - halfH,
        bottom: this.y + halfH,
        w: halfW * 2,
        h: halfH * 2,
      };
    }

    // 在渲染器里把世界坐标系变换到 canvas 上。
    applyTransform(ctx, dpr) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!Number.isFinite(this.x) || !Number.isFinite(this.y) || !Number.isFinite(this.zoom) || this.zoom <= 0) {
        this.x = CFG.world.width / 2;
        this.y = CFG.world.height / 2;
        this.zoom = this.computeBaseZoom();
      }
      ctx.translate(this.width / 2 + (Number.isFinite(this.shakeX) ? this.shakeX : 0), this.height / 2 + (Number.isFinite(this.shakeY) ? this.shakeY : 0));
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.x, -this.y);
    }
  }

  SA.Camera = Camera;
})();
