/*
 * ui.js — DOM 界面、积分榜、增益栏、提示、暂停 / 图鉴 / 结算与移动端按钮。
 * 所有界面文案都集中在 HTML 与这里，方便继续扩展。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  class UI {
    constructor(game, input) {
      this.game = game;
      this.input = input;
      this.app = $('#app');
      this.hud = $('#hud');
      this.menu = $('#screen-menu');
      this.codex = $('#screen-codex');
      this.changelogScreen = $('#screen-changelog');
      this.rulesScreen = $('#screen-rules');
      this._rulesOpen = false;
      this._changelogOpen = false;
      this.perkScreen = $('#screen-perk');
      this.settingsScreen = $('#screen-settings');
      this.settingInputs = {
        joySize: $('#setting-joy-size'), boostSize: $('#setting-boost-size'), skillSize: $('#setting-skill-size'),
      };
      this.settingValues = {
        joySize: $('#setting-joy-size-value'), boostSize: $('#setting-boost-size-value'), skillSize: $('#setting-skill-size-value'),
      };
      this.rumbleInput = $('#setting-rumble');
      this.rumbleValue = $('#setting-rumble-value');
      this.controlSettings = {
        joyX: 2, joyY: 4, joySize: 100,
        boostX: 3, boostY: 6, boostSize: 100,
        skillX: 50, skillY: 30, skillSize: 100,
        ultimateKey: 'KeyR', superFun: false, rumble: 100,
        bindings: this._defaultBindings(),
        gamepadBindings: this._defaultGamepadBindings(),
        gameMode: 'normal', devStartScore: 0, devRespawnScore: 0, devSkillTier: 0,
        devUltimateCooldown: 0,
        devEnemyCount: 10, devEnemyAverageScore: 0, devEnemyUseDefaultAverage: true,
        ui: { score: true, leaderboard: true, minimap: true, killfeed: true, buffs: true, boost: true, skill: true, joystick: true, touchboost: true },
      };
      this.performanceSettings = { fps: 60, resolution: 1080, fpsMonitor: false, effects: 'full' };
      this.worldEventsEl = $('#world-events');
      this._worldEventNodes = [];
      this.effectButtons = $$('#setting-effects-options button');
      this.codexTabs = $$('#codex-tabs button');
      this._codexTab = 'all';
      this.hudToggle = $('#btn-hud-toggle');
      this.settingsHudButton = $('#btn-settings-hud');
      this.modeBlock = $('#game-mode-block');
      this.modeButtons = $$('.mode-btn');
      this.developerOptions = $('#developer-options');
      this.modeDescription = $('#mode-description');
      this.devStartInput = $('#developer-start-score');
      this.devRespawnInput = $('#developer-respawn-score');
      this.devTierSelect = $('#developer-skill-tier');
      this.devUltimateCooldownInput = $('#developer-ultimate-cooldown');
      this.devEnemyCountInput = $('#developer-enemy-count');
      this.devEnemyScoreInput = $('#developer-enemy-score');
      this.devEnemyDefaultCheck = $('#developer-enemy-default');
      this.pauseDevButton = $('#btn-pause-dev');
      this.devLiveScreen = $('#screen-dev-live');
      this.devLiveEnemyCount = $('#dev-live-enemy-count');
      this.devLiveEnemyScore = $('#dev-live-enemy-score');
      this.devLiveEnemyDefault = $('#dev-live-enemy-default');
      this.devLivePlayerScore = $('#dev-live-player-score');
      this.devLiveRespawnScore = $('#dev-live-respawn-score');
      this.devLiveSkillTier = $('#dev-live-skill-tier');
      this.devLiveUltimateCooldown = $('#dev-live-ultimate-cooldown');
      this.devLiveStartScore = $('#dev-live-start-score');
      this.devLiveApplyButton = $('#btn-dev-live-apply');
      this.devLiveCloseButton = $('#btn-dev-live-close');
      this.desktopKeySection = $('#desktop-key-section');
      this.touchLayoutSection = $('#touch-layout-section');
      this.fpsButtons = $$('.fps-btn');
      this.fpsValue = $('#setting-fps-value');
      this.fpsSelect = $('#setting-fps-select');
      this.fpsMonitorInput = $('#setting-fps-monitor');
      this.fpsMonitor = $('#fps-monitor');
      this.fpsCurrent = $('#fps-current');
      this.fpsTarget = $('#fps-target');
      this.superFunInput = $('#setting-super-fun');
      this.resolutionButtons = $$('#setting-resolution-options button');
      this.resolutionValue = $('#setting-resolution-value');
      this.uiInputs = $$('[data-ui]');
      this.uiAllButton = $('#btn-ui-all');
      this.layoutBoard = $('#layout-board');
      this.layoutPads = $$('.layout-pad');
      this._layoutDrag = null;
      this.countdownScreen = $('#screen-countdown');
      this.countdownNumber = $('#countdown-number');
      this.countdownName = $('#countdown-name');
      this.countdownProgress = $('#countdown-progress');
      this.nicknameInput = $('#nickname-input');
      this.randomNameButton = $('#btn-random-name');
      this._navFocusEl = null;
      this._countdownToken = 0;
      this._countdownTimer = null;
      this._settingsOrigin = 'menu';
      this.perkTitle = $('#perk-title');
      this.perkSub = $('#perk-sub');
      this.perkChoices = $('#perk-choices');
      this.perkTray = $('#perk-tray');
      this.pauseScreen = $('#screen-pause');
      this.gameoverScreen = $('#screen-gameover');
      this.fatal = $('#fatal-error');
      this.recovery = $('#render-recovery');
      this.recoveryTitle = $('#rr-title');
      this.recoveryCopy = $('#rr-copy');
      this.recoveryReload = $('#rr-reload');
      this.leaderboard = $('#leaderboard-list');
      this.lbCount = $('#lb-count');
      this.scoreEl = $('#stat-score');
      this.rankEl = $('#stat-rank');
      this.lengthEl = $('#stat-length');
      this.killsEl = $('#stat-kills');
      this.timerEl = $('#run-timer');
      this.zoneEl = $('#zone-label');
      this.finalHunt = $('#final-hunt');
      this.finalHuntCount = $('#final-hunt-count');
      this._finalHuntAnnounced = false;
      this.boostButton = $('#btn-boost');
      this.boostCostValue = $('#boost-cost-value');
      this.boostStaminaValue = $('#boost-stamina-value');
      this.boostStaminaFill = $('#boost-stamina-fill');
      this.mobileStaminaFill = $('#mobile-stamina-fill');
      this.ultimateButton = $('#btn-ultimate');
      this.ultimateOrb = $('#ult-orb');
      this.ultimateName = $('#ult-name');
      this.ultimateState = $('#ult-state');
      this.ultimateProgress = $('#ult-progress');
      this.ultimateBanner = $('#ultimate-banner');
      this.ultimateBannerName = $('#ult-banner-name');
      this.ultimateBannerDesc = $('#ult-banner-desc');
      this._ultimateBannerTimer = null;
      this.ultimateHeld = false;
      this.codexSkills = $('#codex-skills');
      this.ultimateKeyButton = $('#setting-ultimate-key');
      this.ultimateKeyHint = $('#ult-key-hint');
      this.gamepadStatus = $('#gamepad-status');
      this.keybindButtons = new Map();
      this.padbindButtons = new Map();
      this._bindCaptureCleanup = null;
      this._skillDemoRAF = null;
      this._skillDemoCanvases = [];
      this._skillCaptureHandler = null;
      this.buffTray = $('#buff-tray');
      this.killFeed = $('#kill-feed');
      this.toastEl = $('#toast');
      this.menuBest = $('#menu-best');
      this.pauseBuffs = $('#pause-buffs');
      this.gameoverList = $('#go-list');
      this.goKicker = $('#go-kicker');
      this.touchUi = $('#touch-ui');
      this.evoHud = $('#evolution-hud');
      this.evoStage = $('#evo-stage');
      this.evoAwaken = $('#evo-awaken');
      this.evoFill = $('#evo-fill');
      this.evoNext = $('#evo-next');
      this.evoGoal = $('#evo-goal');
      this.evoGoalLabel = $('#evo-goal-label');
      this.evoGoalValue = $('#evo-goal-value');
      this.evoGoalFill = $('#evo-goal-fill');
      this.skinOptions = $('#skin-options');
      this.skinCurrent = $('#skin-current');
      this.skinCard = $('.skin-card');
      this.scorePanel = $('.score-panel');
      this.satietyHud = $('#satiety-hud');
      this.satietyFill = $('#satiety-fill');
      this.satietyValue = $('#satiety-value');
      this.satietyLabel = $('#satiety-label');
      this._hudAccumulator = 0;
      this._fpsHudAccum = 0;
      this._feedAccumulator = 0;
      this._toastQueue = [];
      this._toastTimer = null;
      this._toastActive = false;
      this._killEntries = [];
      this._codexOpen = false;
      this._codexReturn = 'menu';
      this._lastBuffSignature = '';
      this._lastPerkSignature = '';
      this._perkSelection = 0;
      this._lastLeaderboardSignature = '';
      this._lastState = 'boot';
      this._runStartedAt = 0;
      this._currentPaused = false;
      this._initBuffContent();
      this._initSkillCodex();
      this._initSkinPicker();
      this._bindControls();
      this._initBindingControls();
      this._bindUIButtons();
      this._initControlSettings();
      this._initModeSettings();
      this._initPerformanceSettings();
      this._applyPlatformSettings();
      this._bindSystemSettings();
      this._initNickname();
      this._updateSoundButtons();
      this._detectFullscreenSupport();
      if (this.recoveryReload) {
        this.recoveryReload.addEventListener('click', () => window.location.reload());
      }
      if (this.input) {
        this.input.onCommand = (name) => this.handleCommand(name);
        this.input.onGamepadStateChange = () => this._updateGamepadStatus();
        this._updateGamepadStatus();
      }
      window.addEventListener('keydown', (event) => {
        if (!this.game || this.game.state !== 'perk') return;
        const code = event.code;
        if (code === 'ArrowLeft' || code === 'ArrowUp') {
          event.preventDefault();
          event.stopPropagation();
          this._movePerkSelection(-1);
        } else if (code === 'ArrowRight' || code === 'ArrowDown') {
          event.preventDefault();
          event.stopPropagation();
          this._movePerkSelection(1);
        } else if (code === 'Enter' || code === 'Space') {
          event.preventDefault();
          event.stopPropagation();
          this._choosePerkSelection();
        } else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
          event.preventDefault();
          event.stopPropagation();
          this._updatePerkSelection(Number(code.slice(5)) - 1);
          this._choosePerkSelection();
        }
      }, true);
      // 浏览器在未获得用户交互前不会允许 WebAudio 启动。
      document.addEventListener('pointerdown', () => SA.Sound.init(), { once: true });
      window.addEventListener('keydown', () => SA.Sound.init(), { once: true });
    }

    // =====================================================================
    // 初始化
    // =====================================================================
    // =====================================================================
    // 终极技能图鉴 / 动图演示 / 键位
    // =====================================================================
    _initSkillCodex() {
      if (!this.codexSkills || !SA.ULTIMATE_CODEX) return;
      this.codexSkills.innerHTML = SA.ULTIMATE_CODEX.map((skill) => {
        const cooldown = '30/24/18/12';
        const tags = (skill.tags || []).map((tag) => `<span>${U.escapeHtml(tag)}</span>`).join('');
        return `
        <article class="skill-codex-card" style="--sc:${skill.color};--sa:${skill.accent}">
          <div class="skill-demo-wrap">
            <canvas width="720" height="340" data-demo="${skill.demo}"></canvas>
            <div class="skill-demo-hud"><span><i></i>COMBAT LOOP</span><em>${U.escapeHtml(skill.element)} · I–IV</em></div>
            <span class="skill-demo-badge">循环演示</span>
            <div class="skill-demo-caption" data-caption="${skill.demo}"><b>${U.escapeHtml(tags ? (skill.tags[0] || '') : '')}</b><span>实战节奏预览</span></div>
          </div>
          <div class="skill-card-body">
            <div class="skill-card-head">
              <span class="skill-card-orb">${U.escapeHtml(skill.glyph)}</span>
              <div><h4>${U.escapeHtml(skill.name)}<em>${U.escapeHtml(skill.element)}</em></h4><small>觉醒 I–IV阶 · 冷却 ${cooldown} 秒</small></div>
              <span class="skill-card-rank">ULT</span>
            </div>
            <p>${U.escapeHtml(skill.effect)}</p>
            <div class="skill-tags">${tags}</div>
            <ul class="skill-detail">${(skill.detail || []).map((d) => `<li>${U.escapeHtml(d)}</li>`).join('')}</ul>
            <div class="skill-release"><b>释放方式</b><span>${U.escapeHtml(skill.release)}</span></div>
          </div>
        </article>`;
      }).join('');
      this._skillDemoCanvases = $$('canvas[data-demo]', this.codexSkills).map((canvas) => ({
        canvas,
        ctx: canvas.getContext('2d'),
        demo: canvas.dataset.demo,
      }));
    }

    _startSkillDemos() {
      if (this._skillDemoRAF || !this._skillDemoCanvases.length) return;
      let last = 0;
      const loop = (now) => {
        if (!this._codexOpen) { this._skillDemoRAF = null; return; }
        // 演示画布分辨率翻倍，30fps足够顺滑，避免手机技能图鉴持续满载。
        if (now - last >= 32) {
          last = now;
          for (const item of this._skillDemoCanvases) this._drawSkillDemo(item, now / 1000);
        }
        this._skillDemoRAF = requestAnimationFrame(loop);
      };
      this._skillDemoRAF = requestAnimationFrame(loop);
    }

    _stopSkillDemos() {
      if (this._skillDemoRAF) cancelAnimationFrame(this._skillDemoRAF);
      this._skillDemoRAF = null;
    }

    _drawSkillDemo(item, time) {
      const ctx = item.ctx;
      if (!ctx) return;
      const w = item.canvas.width;
      const h = item.canvas.height;
      const sx = w / 360;
      const sy = h / 170;
      const t = time % 3.8;
      const cyc = t / 3.8;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 360, 170);
      bg.addColorStop(0, '#041711');
      bg.addColorStop(0.55, '#041017');
      bg.addColorStop(1, '#02080f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 360, 170);
      // 细网格 + 暗角：让演示像实时战斗切片，而不是一张示意图。
      ctx.strokeStyle = 'rgba(150,255,220,.045)';
      ctx.lineWidth = 0.5;
      for (let x = 12; x < 360; x += 24) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 170); ctx.stroke();
      }
      for (let y = 12; y < 170; y += 24) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(360, y); ctx.stroke();
      }
      const vignette = ctx.createRadialGradient(180, 82, 22, 180, 86, 210);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(0.62, 'rgba(0,4,6,.18)');
      vignette.addColorStop(1, 'rgba(0,0,0,.62)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, 360, 170);
      ctx.fillStyle = 'rgba(210,255,239,.22)';
      for (let i = 0; i < 18; i += 1) {
        const px = (i * 71 + time * (6 + i % 4)) % 360;
        const py = (i * 43 + Math.sin(time * 0.7 + i) * 18) % 170;
        ctx.beginPath(); ctx.arc(px, py, 0.6 + (i % 3) * 0.35, 0, Math.PI * 2); ctx.fill();
      }

      const drawSnake = (x, y, len, color, accent, phase, alpha = 1, ghost = false) => {
        const pts = [];
        for (let i = 0; i <= 16; i += 1) {
          const u = i / 16;
          pts.push({ x: x - u * len, y: y + Math.sin(u * 6.4 + phase) * 8 * Math.sin(u * Math.PI) + u * 2 });
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = U.rgba(color, ghost ? 0.16 : 0.24);
        ctx.lineWidth = ghost ? 15 : 18;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        ctx.strokeStyle = U.rgba(color, ghost ? 0.45 : 0.9);
        ctx.lineWidth = ghost ? 6 : 8.5;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        ctx.strokeStyle = U.rgba(accent, ghost ? 0.22 : 0.72);
        ctx.lineWidth = ghost ? 1.2 : 2.2;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        if (!ghost) {
          for (let i = 2; i < 15; i += 2) {
            const p = pts[i];
            const next = pts[i - 1];
            const a = Math.atan2(p.y - next.y, p.x - next.x) - Math.PI * 0.5;
            ctx.strokeStyle = U.rgba(accent, 0.45);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x + Math.cos(a) * 3, p.y + Math.sin(a) * 3);
            ctx.lineTo(p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7);
            ctx.stroke();
          }
        }
        const hx = x;
        const hy = y;
        const hg = ctx.createLinearGradient(hx - 9, hy - 8, hx + 14, hy + 9);
        hg.addColorStop(0, color);
        hg.addColorStop(0.6, accent);
        hg.addColorStop(1, '#ffffff');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(hx - 10, hy - 8);
        ctx.quadraticCurveTo(hx + 4, hy - 11, hx + 15, hy);
        ctx.quadraticCurveTo(hx + 4, hy + 11, hx - 10, hy + 8);
        ctx.quadraticCurveTo(hx - 14, hy, hx - 10, hy - 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(2,15,16,.9)';
        ctx.beginPath(); ctx.ellipse(hx + 5, hy - 3.2, 2.2, 2.8, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(hx + 5.7, hy - 4, 0.8 + Math.sin(time * 8 + phase) * 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = U.rgba(accent, 0.7);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(hx + 12, hy + 2);
        ctx.lineTo(hx + 18, hy + 4);
        ctx.moveTo(hx + 12, hy - 2);
        ctx.lineTo(hx + 18, hy - 4);
        ctx.stroke();
        ctx.restore();
      };

      const drawDummy = (x, y, r, color, alpha = 1, label = '') => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = U.rgba(color, 0.58);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = U.rgba(color, 0.22);
        ctx.lineWidth = 0.9;
        ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(x, y, r + 10, time * 0.6, time * 0.6 + Math.PI * 1.45); ctx.stroke();
        ctx.setLineDash([]);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, U.rgba('#ffffff', 0.16));
        g.addColorStop(0.72, U.rgba(color, 0.13));
        g.addColorStop(1, U.rgba(color, 0.02));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = U.rgba(color, 0.75);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = i / 6 * Math.PI * 2 - Math.PI / 2;
          const px = x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
        ctx.fillStyle = U.rgba(color, 0.5);
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = U.rgba('#e8fff8', 0.7);
        ctx.font = '5px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        if (label) ctx.fillText(label, x, y - r - 15);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(x - r, y + r + 5, r * 2, 2.4);
        ctx.fillStyle = U.rgba(color, 0.8);
        ctx.fillRect(x - r, y + r + 5, r * 2 * (0.42 + Math.sin(time * 1.3 + x) * 0.08 + 0.2), 2.4);
        ctx.restore();
      };

      const drawBolt = (a, b, color, alpha = 1, width = 2, seed = 0, branches = true) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const pts = [a];
        for (let i = 1; i < 10; i += 1) {
          const u = i / 10;
          const j = Math.sin(i * 2.7 + seed + time * 22) * 5.5 * Math.sin(u * Math.PI);
          pts.push({ x: a.x + dx * u + nx * j, y: a.y + dy * u + ny * j });
        }
        pts.push(b);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        [width * 7, width * 3, width, width * 0.55].forEach((lw, layer) => {
          ctx.strokeStyle = layer === 0 ? U.rgba(color, 0.1 * alpha)
            : layer === 1 ? U.rgba(color, 0.32 * alpha)
              : layer === 2 ? U.rgba('#dfffff', 0.9 * alpha)
                : U.rgba('#ffffff', 0.98 * alpha);
          ctx.lineWidth = lw;
          ctx.beginPath();
          pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
        });
        if (branches) {
          for (let i = 2; i < pts.length - 2; i += 3) {
            const side = i % 2 ? 1 : -1;
            const p = pts[i];
            const q = { x: p.x + nx * side * (8 + i), y: p.y + ny * side * (8 + i) };
            ctx.strokeStyle = U.rgba('#dfffff', 0.55 * alpha);
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.restore();
      };

      const drawRing = (x, y, r, color, alpha = 1, width = 1.4) => {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = U.rgba(color, 0.7 * alpha);
        ctx.lineWidth = width;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffffff', 0.32 * alpha);
        ctx.lineWidth = width * 0.55;
        ctx.beginPath(); ctx.arc(x, y, r * 0.78, -time * 1.4, -time * 1.4 + Math.PI * 1.25); ctx.stroke();
        ctx.restore();
      };

      const drawFloater = (text, x, y, color, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.font = 'bold 7px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = color;
        ctx.shadowBlur = 5;
        ctx.fillText(text, x, y);
        ctx.restore();
      };

      const floor = ctx.createRadialGradient(175, 118, 10, 175, 118, 165);
      floor.addColorStop(0, 'rgba(50,110,88,.14)');
      floor.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = floor;
      ctx.beginPath(); ctx.ellipse(175, 118, 155, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(152,255,220,.1)';
      ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.ellipse(175, 118, 140, 35, 0, 0, Math.PI * 2); ctx.stroke();

      if (item.demo === 'roots') {
        drawSnake(108, 96, 88, '#2fdba0', '#c8ff9c', 0.5, 1);
        const targetX = 247;
        const targetY = 91;
        const grow = U.clamp01((cyc - 0.05) / 0.35);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 9; i += 1) {
          const a = i / 9 * Math.PI * 2 + Math.sin(t * 1.7) * 0.08;
          const len = (24 + (i % 3) * 20) * grow;
          const bend = Math.sin(t * 3 + i) * 13;
          ctx.strokeStyle = U.rgba(i % 2 ? '#70f4b4' : '#c8ff9c', 0.36 + (i % 3) * 0.1);
          ctx.lineWidth = 1.1 + (i % 2) * 0.7;
          ctx.beginPath();
          ctx.moveTo(targetX, targetY + 13);
          ctx.quadraticCurveTo(
            targetX + Math.cos(a) * len * 0.55 + Math.cos(a + 1.57) * bend,
            targetY + 13 + Math.sin(a) * len * 0.55 + Math.sin(a + 1.57) * bend,
            targetX + Math.cos(a) * len,
            targetY + 13 + Math.sin(a) * len,
          );
          ctx.stroke();
          if (i % 2 === 0) {
            ctx.fillStyle = U.rgba('#9bffc8', 0.3 * grow);
            ctx.beginPath();
            ctx.arc(targetX + Math.cos(a) * len, targetY + 13 + Math.sin(a) * len, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        drawRing(targetX, targetY + 9, 22 + grow * 18, '#6ff2b4', 0.55 * grow, 1.1);
        drawRing(targetX, targetY + 9, 36 + grow * 30, '#c8ff9c', 0.2 * grow, 0.8);
        drawDummy(targetX, targetY, 12, '#72f3b6', 0.9, 'DECOY');
        drawFloater('SLOW 52%', targetX, targetY - 30, '#c8ff9c', 0.55 + Math.sin(t * 6) * 0.2);
        drawFloater('SCORE →', targetX + 34, targetY + 9, '#8cf5c5', 0.45);
      } else if (item.demo === 'tail') {
        drawSnake(96, 100, 96, '#ff6b45', '#ffd66a', 1.2, 1);
        const phase = cyc * 3.8;
        const wave = U.clamp01((phase - 0.55) / 0.7);
        const targetX = 268;
        const targetY = 91;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (wave > 0 && wave < 1) {
          const radius = 54 + wave * 78;
          const arc = ctx.createLinearGradient(150, 60, 320, 120);
          arc.addColorStop(0, 'rgba(255,214,106,0)');
          arc.addColorStop(0.45, 'rgba(255,135,64,.65)');
          arc.addColorStop(1, 'rgba(255,72,58,0)');
          ctx.strokeStyle = arc;
          ctx.lineWidth = 11 * (1 - wave * 0.35);
          ctx.beginPath();
          ctx.arc(142, 104, radius, -1.2, 0.45);
          ctx.stroke();
          for (let i = 0; i < 9; i += 1) {
            const a = -1.15 + i * 0.18;
            const rr = radius + Math.sin(t * 8 + i) * 8;
            ctx.fillStyle = U.rgba(i % 2 ? '#ffcf6a' : '#ff5a42', 0.7 * (1 - wave));
            ctx.beginPath(); ctx.arc(142 + Math.cos(a) * rr, 104 + Math.sin(a) * rr, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
          }
        }
        for (let i = 0; i < 4; i += 1) {
          const px = 205 + i * 29;
          const burning = U.clamp01((cyc - 0.3 - i * 0.06) / 0.2);
          if (burning <= 0) continue;
          const fg = ctx.createRadialGradient(px, 119, 0, px, 119, 18);
          fg.addColorStop(0, `rgba(255,206,92,${0.22 * burning})`);
          fg.addColorStop(0.5, `rgba(255,92,45,${0.14 * burning})`);
          fg.addColorStop(1, 'rgba(255,78,40,0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.ellipse(px, 119, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
          for (let k = 0; k < 3; k += 1) {
            ctx.strokeStyle = U.rgba(k % 2 ? '#ffd66a' : '#ff7448', 0.6 * burning);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(px + Math.sin(t * 8 + k) * 4, 118);
            ctx.quadraticCurveTo(px + k * 3 - 4, 109, px + Math.sin(t * 10 + k) * 3, 101 - k * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
        drawDummy(targetX, targetY, 13, '#ffb15c', 0.9, 'TARGET');
        drawRing(targetX, targetY, 18 + Math.sin(t * 7) * 2, '#ffb15c', 0.4, 1.2);
        drawFloater('-3 200', targetX + 5, targetY - 28, '#ffd66a', 0.55 + Math.sin(t * 5) * 0.2);
      } else if (item.demo === 'scales') {
        const points = [{ x: 105, y: 106 }, { x: 214, y: 61 }, { x: 263, y: 104 }, { x: 309, y: 66 }];
        drawSnake(points[0].x, points[0].y, 88, '#32b9ff', '#c9ffff', 0.2, 1);
        for (let i = 1; i < points.length; i += 1) {
          const prev = points[i - 1];
          const p = points[i];
          const appear = U.clamp01((cyc - 0.02 - i * 0.05) / 0.18);
          if (appear <= 0) continue;
          drawBolt(prev, p, '#63c8ff', appear, 2.2, i * 3.1, true);
          drawDummy(p.x, p.y, 11, '#64d9ff', 0.86, `LINK ${i}`);
          drawRing(p.x, p.y, 15 + Math.sin(t * 8 + i) * 4, '#a8f4ff', 0.55, 1.2);
          drawFloater(`-${i * 1200 + 2800}`, p.x, p.y - 24, '#c9ffff', 0.55 + Math.sin(t * 6 + i) * 0.18);
        }
        drawRing(105, 106, 30 + Math.sin(t * 5) * 4, '#63c8ff', 0.3, 1.4);
      } else if (item.demo === 'shed') {
        drawSnake(155, 99, 78, '#b57dff', '#f6cbff', 0.8, 0.22, true);
        drawSnake(188, 99, 76, '#b57dff', '#f6cbff', 0.8, 0.32, true);
        drawSnake(226, 99, 72, '#dcb5ff', '#ffffff', 0.8, 1);
        const burst = U.clamp01((cyc - 0.45) / 0.3);
        const targetX = 287;
        const targetY = 95;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (burst > 0) {
          const r = 18 + burst * 72;
          const g = ctx.createRadialGradient(targetX, targetY, 0, targetX, targetY, r * 1.5);
          g.addColorStop(0, `rgba(255,255,255,${0.5 * (1 - burst * 0.45)})`);
          g.addColorStop(0.2, `rgba(195,132,255,${0.42 * (1 - burst * 0.5)})`);
          g.addColorStop(1, 'rgba(151,82,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(targetX, targetY, r * 1.5, 0, Math.PI * 2); ctx.fill();
          for (let i = 0; i < 8; i += 1) {
            const a = i / 8 * Math.PI * 2 + time * 0.7;
            ctx.strokeStyle = U.rgba('#f2d8ff', 0.6 * (1 - burst));
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(targetX + Math.cos(a) * 8, targetY + Math.sin(a) * 8);
            ctx.lineTo(targetX + Math.cos(a) * (30 + burst * 46), targetY + Math.sin(a) * (30 + burst * 46));
            ctx.stroke();
          }
          for (let i = 0; i < 5; i += 1) {
            ctx.fillStyle = U.rgba(i % 2 ? '#c991ff' : '#ffffff', 0.6 * (1 - burst));
            const a = i / 5 * Math.PI * 2 + time;
            ctx.beginPath(); ctx.arc(targetX + Math.cos(a) * (22 + burst * 34), targetY + Math.sin(a) * (22 + burst * 34), 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
        drawDummy(targetX, targetY, 11, '#c48dff', 0.9, 'KILL');
        drawFloater(burst > 0.1 ? 'EXECUTE' : 'DASH', targetX, targetY - 26, '#f0d9ff', 0.6 + Math.sin(t * 7) * 0.2);
      } else if (item.demo === 'atomic') {
        drawSnake(96, 99, 88, '#24c9de', '#bdfcff', 0.4, 1);
        const phase = cyc * 4.0;
        const charging = phase < 0.95;
        const firing = phase >= 0.95 && phase < 2.85;
        const charge = charging ? U.clamp01(phase / 0.95) : 1;
        const targetX = 292;
        const targetY = 92;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const orb = ctx.createRadialGradient(108, 99, 0, 108, 99, 30 + charge * 18);
        orb.addColorStop(0, `rgba(255,255,255,${0.72 * charge})`);
        orb.addColorStop(0.2, `rgba(84,247,255,${0.55 * charge})`);
        orb.addColorStop(0.6, `rgba(255,138,60,${0.13 * charge})`);
        orb.addColorStop(1, 'rgba(84,247,255,0)');
        ctx.fillStyle = orb;
        ctx.beginPath(); ctx.arc(108, 99, 30 + charge * 18, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 4; i += 1) {
          ctx.strokeStyle = U.rgba(i % 2 ? '#54f7ff' : '#ffd0a1', 0.35 + charge * 0.35);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(108, 99, 19 + i * 8 + charge * 8, -time * (1.2 + i * 0.2), -time * (1.2 + i * 0.2) + Math.PI * 1.5);
          ctx.stroke();
        }
        if (firing) {
          const len = (targetX - 108) * U.clamp01((phase - 0.95) / 0.16 + 0.12);
          const beamG = ctx.createLinearGradient(108, 0, len, 0);
          beamG.addColorStop(0, 'rgba(255,255,255,.92)');
          beamG.addColorStop(0.22, 'rgba(84,247,255,.75)');
          beamG.addColorStop(0.75, 'rgba(255,174,92,.56)');
          beamG.addColorStop(1, 'rgba(255,128,58,0)');
          ctx.strokeStyle = beamG;
          ctx.lineWidth = 17 + Math.sin(t * 21) * 3;
          ctx.beginPath(); ctx.moveTo(108, 99); ctx.lineTo(108 + len, targetY); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.95)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(108, 99); ctx.lineTo(108 + len, targetY); ctx.stroke();
          for (let i = 0; i < 5; i += 1) {
            const u = (t * 1.2 + i / 5) % 1;
            const px = 108 + u * len;
            ctx.strokeStyle = U.rgba(i % 2 ? '#ffffff' : '#54f7ff', 0.6);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, targetY - 12); ctx.lineTo(px + 6, targetY); ctx.lineTo(px, targetY + 12);
            ctx.stroke();
          }
        }
        ctx.restore();
        drawDummy(targetX, targetY, 12, '#ffb36a', 0.9, 'SHIELD');
        drawRing(targetX, targetY, 20 + Math.sin(t * 6) * 3, '#ffb36a', 0.4, 1.1);
        drawFloater(firing ? 'DRAIN' : charging ? 'CHARGE' : 'RESIDUE', targetX, targetY - 28, firing ? '#ffd0a1' : '#bdfcff', 0.55 + Math.sin(t * 5) * 0.25);
      }

      ctx.restore();
    }

    _keyLabel(code) {
      if (!code) return 'R';
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
      const labels = { Space: '空格', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', AltLeft: '左Alt', AltRight: '右Alt', Tab: 'Tab', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
      return labels[code] || code;
    }

    _defaultBindings() {
      const defaults = (SA.Input && SA.Input.DEFAULT_BINDINGS) || {};
      const out = {};
      Object.keys(defaults).forEach((action) => { out[action] = defaults[action].slice(); });
      return out;
    }

    _defaultGamepadBindings() {
      return Object.assign({}, (SA.Input && SA.Input.DEFAULT_GAMEPAD_BINDINGS) || {});
    }

    _initBindingControls() {
      this.keybindButtons = new Map();
      this.padbindButtons = new Map();
      $$('[data-keybind]').forEach((button) => {
        const action = button.dataset.keybind;
        this.keybindButtons.set(action, button);
        button.addEventListener('click', () => this._captureKeyBinding(action));
      });
      $$('[data-padbind]').forEach((button) => {
        const action = button.dataset.padbind;
        this.padbindButtons.set(action, button);
        button.addEventListener('click', () => this._capturePadBinding(action));
      });
      if (this.input) {
        this.input.onGamepadStateChange = () => this._updateGamepadStatus();
        this._updateGamepadStatus();
      }
    }

    _cleanupBindingCapture() {
      if (this._skillCaptureHandler) {
        window.removeEventListener('keydown', this._skillCaptureHandler, true);
        this._skillCaptureHandler = null;
      }
      if (this._bindCaptureCleanup) {
        const cleanup = this._bindCaptureCleanup;
        this._bindCaptureCleanup = null;
        try { cleanup(); } catch (err) { /* noop */ }
      }
      if (this.input) this.input.captureNextGamepadButton(null);
      $$('.keybind-btn.is-capturing,[data-padbind].is-capturing').forEach((button) => button.classList.remove('is-capturing'));
    }

    _captureKeyBinding(action, button) {
      const target = button || this.keybindButtons.get(action) || (action === 'ultimate' ? this.ultimateKeyButton : null);
      if (!target || !this.input) return;
      this._cleanupBindingCapture();
      target.classList.add('is-capturing');
      target.textContent = '按下新键…';
      const finish = (ok, code) => {
        target.classList.remove('is-capturing');
        if (!ok) {
          target.textContent = '该键已被占用';
          setTimeout(() => { this._renderBindingButtons(); }, 850);
        } else {
          this.controlSettings.bindings = this.input.bindings;
          this.controlSettings.ultimateKey = (this.input.bindings.ultimate || ['KeyR'])[0];
          this._applyControlSettings(true);
          this._renderBindingButtons();
        }
        this._cleanupBindingCapture();
      };
      const handler = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.code === 'Escape') {
          target.classList.remove('is-capturing');
          this._cleanupBindingCapture();
          this._renderBindingButtons();
          return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        finish(this.input.setBinding(action, event.code), event.code);
      };
      this._skillCaptureHandler = handler;
      window.addEventListener('keydown', handler, true);
    }

    _capturePadBinding(action, button) {
      const target = button || this.padbindButtons.get(action);
      if (!target || !this.input) return;
      this._cleanupBindingCapture();
      target.classList.add('is-capturing');
      target.textContent = '按手柄键…';
      this.input.captureNextGamepadButton((index) => {
        if (!this.input.setGamepadBinding(action, index)) {
          target.textContent = '该键已被占用';
          setTimeout(() => { this._renderBindingButtons(); }, 850);
        } else {
          this.controlSettings.gamepadBindings = this.input.gamepadBindings;
          this._applyControlSettings(true);
          this._renderBindingButtons();
        }
        this._cleanupBindingCapture();
      });
      const cancel = (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.input.captureNextGamepadButton(null);
        this._cleanupBindingCapture();
        target.textContent = this._padLabel(action);
      };
      this._skillCaptureHandler = cancel;
      window.addEventListener('keydown', cancel, true);
    }

    _captureUltimateKey() {
      this._captureKeyBinding('ultimate');
    }

    _padLabel(action) {
      const index = (this.controlSettings.gamepadBindings || {})[action];
      return SA.Input && SA.Input.gamepadButtonLabel ? SA.Input.gamepadButtonLabel(index) : `B${index}`;
    }

    _renderBindingButtons() {
      if (!this.keybindButtons) return;
      this.keybindButtons.forEach((button, action) => {
        const codes = (this.controlSettings.bindings || {})[action] || [];
        button.textContent = codes.map((code) => this._keyLabel(code)).join(' / ') || '未设置';
      });
      this.padbindButtons.forEach((button, action) => {
        button.textContent = this._padLabel(action);
      });
      if (this.ultimateKeyButton) this.ultimateKeyButton.textContent = this._keyLabel(this.controlSettings.ultimateKey);
      if (this.ultimateKeyHint) this.ultimateKeyHint.textContent = this._keyLabel(this.controlSettings.ultimateKey);
      this._updateControlHints();
    }

    _updateControlHints() {
      const bindings = (this.input && this.input.bindings) || this.controlSettings.bindings || {};
      const keyText = (action) => {
        const codes = bindings[action] || [];
        return codes.map((code) => this._keyLabel(code)).join('/') || '未设置';
      };
      const padText = (action) => this._padLabel(action);
      const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };
      set('hint-move-keys', ['up', 'down', 'left', 'right'].map(keyText).join(' '));
      set('hint-boost', keyText('boost'));
      set('hint-ultimate', keyText('ultimate'));
      set('hint-boost-menu', keyText('boost'));
      set('hint-ultimate-menu', keyText('ultimate'));
      set('hint-pad-boost', padText('boost'));
      set('hint-pad-ultimate', padText('ultimate'));
      set('hint-pad-boost-menu', padText('boost'));
      set('hint-pad-ultimate-menu', padText('ultimate'));
      set('hint-pad-pause-menu', padText('pause'));
    }

    _updateGamepadStatus() {
      if (!this.gamepadStatus) return;
      const connected = !!(this.input && this.input.gamepad && this.input.gamepad.connected);
      this.gamepadStatus.textContent = connected ? `已连接 · ${this.input.gamepad.id}` : '未连接 · 接入后按任意键';
      const row = this.gamepadStatus.closest('.gamepad-status-row');
      if (row) row.classList.toggle('is-connected', connected);
    }

    _initBuffContent() {
      const positives = SA.listBuffs('buff');
      const negatives = SA.listBuffs('debuff');
      const strip = $('#menu-buff-strip');
      if (strip) {
        strip.innerHTML = SA.BUFF_ORDER.map((id) => {
          const def = SA.getBuff(id);
          return `<button type="button" class="strip-buff ${def.kind}" style="--bc:${def.color};--bg:${U.rgba(def.color, 0.12)}" title="${U.escapeHtml(def.name)} · ${U.escapeHtml(def.description)}"><span>${def.glyph}</span><em>${U.escapeHtml(def.short)}</em></button>`;
        }).join('');
        strip.addEventListener('click', () => {
          SA.Sound.play('click');
          this.openCodex('menu');
        });
      }

      const codex = $('#codex-buffs');
      if (codex) {
        const makeCard = (def) => `
          <article class="buff-card ${def.kind}" style="--bc:${def.color};--bg:${U.rgba(def.color, 0.075)}">
            <div class="buff-card-head">
              <span class="buff-icon-lg" style="color:${def.color};border-color:${U.rgba(def.color, 0.4)};background:${U.rgba(def.color, 0.08)}">${def.glyph}</span>
              <div>
                <h4>${U.escapeHtml(def.name)}<em>${U.escapeHtml(def.short)}</em></h4>
                <span class="buff-rarity">${def.rarity} · ${def.duration}s</span>
              </div>
            </div>
            <p>${U.escapeHtml(def.description)}</p>
            <span class="buff-tip">${U.escapeHtml(def.tip)}</span>
          </article>`;
        codex.innerHTML = `
          <section class="codex-group">
            <div class="codex-group-head"><h4>增益 <span>BOONS</span></h4><span>${positives.length} 种</span></div>
            <div class="buff-grid">${positives.map(makeCard).join('')}</div>
          </section>
          <section class="codex-group">
            <div class="codex-group-head"><h4>诅咒 <span>CURSES</span></h4><span>${negatives.length} 种</span></div>
            <div class="buff-grid">${negatives.map(makeCard).join('')}</div>
          </section>`;
      }
      const perkBox = $('#codex-perks');
      if (perkBox && SA.PERK_ORDER) {
        perkBox.innerHTML = SA.PERK_ORDER.map((id) => {
          const def = SA.getPerk(id);
          if (!def) return '';
          return `<article class="perk-codex-card" style="--pc:${def.color}"><span class="perk-codex-glyph">${U.escapeHtml(def.glyph)}</span><div><h5>${U.escapeHtml(def.name)}</h5><small>${U.escapeHtml(def.rarity)}</small><p>${U.escapeHtml(def.description)}</p></div></article>`;
        }).join('');
      }
      const menuBest = U.safeStorage.get(CFG.storage.bestScoreKey, '0');
      if (this.menuBest) this.menuBest.textContent = U.formatScore(Number(menuBest) || 0);
    }

    _initSkinPicker() {
      if (!this.skinOptions || !SA.PlayerSkins) return;
      const randomOption = `<button type="button" class="skin-choice skin-random" data-skin="random" style="--sc:#b8e4ce;--sg:#ffe19a" title="每局随机选择一条龙脉">
        <span class="skin-orb">?</span><b>随机</b><small>每局变换</small>
      </button>`;
      const options = SA.PlayerSkins.list.map((skin) => `<button type="button" class="skin-choice" data-skin="${skin.id}" style="--sc:${skin.choiceColor};--sg:${skin.choiceGlow}" title="${U.escapeHtml(skin.dragonName)} · ${U.escapeHtml(skin.tagline)}">
        <span class="skin-orb">${skin.glyph}</span><b>${U.escapeHtml(skin.name)}</b><small>${U.escapeHtml(skin.tagline.split(' · ')[0])}</small>
      </button>`).join('');
      this.skinOptions.innerHTML = randomOption + options;
      this.skinOptions.addEventListener('click', (event) => {
        const button = event.target.closest('[data-skin]');
        if (!button || !this.game) return;
        this.game.setSelectedSkin(button.dataset.skin);
        SA.Sound.init();
        SA.Sound.play('click');
        this.updateSkinPicker();
      });
      this.updateSkinPicker();
    }

    updateSkinPicker() {
      if (!this.skinOptions || !this.game) return;
      const current = this.game.skinPreference || 'random';
      $$('.skin-choice', this.skinOptions).forEach((button) => {
        button.classList.toggle('is-active', button.dataset.skin === current);
      });
      const skin = SA.PlayerSkins ? SA.PlayerSkins.get(current) : null;
      if (this.skinCurrent) this.skinCurrent.textContent = skin ? `${skin.name} · ${skin.dragonName}` : '随机龙脉';
      if (this.skinCard) {
        this.skinCard.style.setProperty('--skin-accent', skin ? skin.choiceColor : '#9fe8c8');
        this.skinCard.style.setProperty('--skin-glow', skin ? skin.choiceGlow : '#ffe19a');
      }
    }

    _bindControls() {
      const markup = {
        start: $('#btn-start'),
        retry: $('#btn-retry'),
        resume: $('#btn-resume'),
        pause: $('#btn-pause'),
        pauseRestart: $('#btn-pause-restart'),
        pauseDev: $('#btn-pause-dev'),
        devLiveApply: $('#btn-dev-live-apply'),
        devLiveClose: $('#btn-dev-live-close'),
        pauseMenu: $('#btn-pause-menu'),
        goMenu: $('#btn-gameover-menu'),
        codex: $('#btn-codex'),
        codexClose: $('#btn-codex-close'),
        codexPause: $('#btn-pause-codex'),
        changelog: $('#btn-changelog'),
        changelogPause: $('#btn-changelog-pause'),
        changelogClose: $('#btn-changelog-close'),
        changelogOk: $('#btn-changelog-ok'),
        rules: $('#btn-rules'),
        rulesPause: $('#btn-rules-pause'),
        rulesClose: $('#btn-rules-close'),
        rulesOk: $('#btn-rules-ok'),
        settings: $('#btn-settings'),
        settingsPause: $('#btn-settings-pause'),
        settingsHud: this.settingsHudButton,
        settingsClose: $('#btn-settings-close'),
        settingsReset: $('#btn-settings-reset'),
      };
      const click = (el, fn) => {
        if (!el) return;
        el.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          SA.Sound.init();
          SA.Sound.play('click');
          this._blur();
          fn(event);
        });
      };
      click(markup.start, () => this.startGame());
      click(markup.retry, () => this.startGame());
      click(markup.resume, () => this.game.resume());
      click(markup.pause, () => {
        if (this.game.state === 'playing') this.game.pause();
        else if (this.game.state === 'paused') this.game.resume();
      });
      click(markup.pauseRestart, () => this.startGame());
      click(markup.pauseDev, () => this.openDeveloperLive());
      click(markup.devLiveClose, () => this.closeDeveloperLive());
      click(markup.devLiveApply, () => this.applyDeveloperLive());
      click(markup.pauseMenu, () => this.game.returnToMenu());
      click(markup.goMenu, () => this.game.returnToMenu());
      click(markup.codex, () => this.openCodex('menu'));
      click($('#btn-codex-strip'), () => this.openCodex('menu'));
      if (this.codexTabs) {
        this.codexTabs.forEach((button) => {
          button.addEventListener('click', () => this._setCodexTab(button.dataset.codexTab || 'all'));
        });
      }
      click(markup.codexClose, () => this.closeCodex());
      click(markup.codexPause, () => this.openCodex('pause'));
      click(markup.changelog, () => this.openChangelog());
      click(markup.changelogPause, () => this.openChangelog());
      click(markup.changelogClose, () => this.closeChangelog());
      click(markup.changelogOk, () => this.closeChangelog());
      click(markup.rules, () => this.openRules());
      click(markup.rulesPause, () => this.openRules());
      click(markup.rulesClose, () => this.closeRules());
      click(markup.rulesOk, () => this.closeRules());
      click(markup.settings, () => this.openSettings('menu'));
      click(markup.settingsPause, () => this.openSettings('pause'));
      click(markup.settingsHud, () => this.openSettings('playing'));
      click(markup.settingsClose, () => this.closeSettings());
      click(markup.settingsReset, () => this.resetControlSettings());
      click(this.hudToggle, () => this.toggleAllUi());
      if (this.ultimateButton) {
        let activePointerId = null;
        const pressUltimate = (event) => {
          if (event) { event.preventDefault(); event.stopPropagation(); }
          if (!this.game) return;
          if (activePointerId != null) return;
          activePointerId = event && event.pointerId != null ? event.pointerId : -1;
          SA.Sound.init();
          this._blur();
          this.ultimateHeld = true;
          if (event && event.pointerType === 'touch' && this.ultimateButton.setPointerCapture) {
            try { this.ultimateButton.setPointerCapture(event.pointerId); } catch (err) { /* noop */ }
          }
          this.game.beginUltimatePress();
        };
        const releaseUltimate = (event) => {
          if (event && activePointerId != null && event.pointerId != null && event.pointerId !== activePointerId) return;
          if (event) { event.preventDefault(); event.stopPropagation(); }
          if (!this.game) return;
          activePointerId = null;
          this.ultimateHeld = false;
          this.game.endUltimatePress();
        };
        this.ultimateButton.addEventListener('pointerdown', pressUltimate);
        this.ultimateButton.addEventListener('pointerup', releaseUltimate);
        this.ultimateButton.addEventListener('pointercancel', releaseUltimate);
        // 触屏滑出按钮不应提前释放，否则蓄力技能会被取消；仅鼠标处理 pointerleave。
        this.ultimateButton.addEventListener('pointerleave', (event) => {
          if (!this.ultimateHeld) return;
          if (event && event.pointerType === 'touch') return;
          if (event && event.buttons) return;
          releaseUltimate(event);
        });
        this.ultimateButton.addEventListener('contextmenu', (event) => event.preventDefault());
      }
      if (this.settingInputs) {
        Object.keys(this.settingInputs).forEach((key) => {
          const input = this.settingInputs[key];
          if (!input) return;
          input.addEventListener('input', () => {
            this.controlSettings[key] = Number(input.value);
            this._applyControlSettings(true);
          });
        });
      }
      if (this.perkChoices) {
        this.perkChoices.addEventListener('click', (event) => {
          const card = event.target.closest('[data-perk]');
          if (!card || card.disabled) return;
          SA.Sound.init();
          SA.Sound.play('click');
          this.game.selectPerk(card.dataset.perk);
        });
      }

      if (this.codex) {
        this.codex.addEventListener('click', (event) => {
          if (event.target === this.codex) this.closeCodex();
        });
      }
    }

    _bindUIButtons() {
      $$('.js-sound-button').forEach((button) => {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          SA.Sound.init();
          this.toggleSound();
          this._blur();
        });
      });
      $$('.js-fullscreen-button').forEach((button) => {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.toggleFullscreen();
          this._blur();
        });
      });
      document.addEventListener('fullscreenchange', () => this._updateFullscreenButtons());
      document.addEventListener('webkitfullscreenchange', () => this._updateFullscreenButtons());
      const pause = $('#btn-pause');
      if (pause) pause.setAttribute('aria-label', '暂停');
    }

    _detectFullscreenSupport() {
      const canFullscreen = !!(
        document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        document.documentElement.requestFullscreen ||
        document.documentElement.webkitRequestFullscreen
      );
      if (!canFullscreen) {
        $$('.js-fullscreen-button').forEach((button) => (button.style.display = 'none'));
      }
    }

    _blur() {
      try {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      } catch (err) {
        /* noop */
      }
    }

    // =====================================================================
    // 状态切换
    // =====================================================================
    _nicknamePool() {
      const first = ['赤焰', '幽澜', '苍鳞', '星蚀', '玄冥', '银月', '风骸', '雾隐', '霜牙', '烬尾', '青雷', '夜歌'];
      const second = ['之蛇', '龙王', '猎手', '行者', '游魂', '鳞主', '小妖', '守卫', '掠影', '先知'];
      return first[(Math.random() * first.length) | 0] + second[(Math.random() * second.length) | 0];
    }

    _initNickname() {
      if (!this.nicknameInput) return;
      let saved = '';
      try { saved = (localStorage.getItem('serpent-nickname-v1') || '').trim(); } catch (err) { /* noop */ }
      this.nicknameInput.value = saved || this._nicknamePool();
      this.nicknameInput.addEventListener('input', () => {
        this.nicknameInput.value = this.nicknameInput.value.replace(/[\s<>]/g, '').slice(0, 8);
      });
      if (this.randomNameButton) {
        this.randomNameButton.addEventListener('click', () => {
          this.nicknameInput.value = this._nicknamePool();
          SA.Sound.play('click');
        });
      }
    }

    _prepareNickname() {
      let nickname = this.nicknameInput ? this.nicknameInput.value.trim().replace(/[\s<>]/g, '').slice(0, 8) : '';
      if (!nickname) nickname = this._nicknamePool();
      if (this.nicknameInput) this.nicknameInput.value = nickname;
      this.game.nickname = nickname;
      try { localStorage.setItem('serpent-nickname-v1', nickname); } catch (err) { /* noop */ }
      if (this.countdownName) this.countdownName.textContent = nickname;
      return nickname;
    }

    _clearCountdown() {
      this._countdownToken += 1;
      if (this._countdownTimer) {
        clearTimeout(this._countdownTimer);
        this._countdownTimer = null;
      }
      if (this.countdownScreen) {
        this.countdownScreen.classList.add('is-hidden');
        this.countdownScreen.setAttribute('aria-hidden', 'true');
      }
    }

    _startCountdown() {
      if (!this.countdownScreen) {
        this._beginRun();
        return;
      }
      this._prepareNickname();
      this._countdownToken += 1;
      const token = this._countdownToken;
      let left = 3;
      this.countdownScreen.classList.remove('is-hidden');
      this.countdownScreen.setAttribute('aria-hidden', 'false');
      const step = () => {
        if (token !== this._countdownToken) return;
        if (this.countdownNumber) {
          this.countdownNumber.textContent = String(left);
          this.countdownNumber.style.animation = 'none';
          void this.countdownNumber.offsetWidth;
          this.countdownNumber.style.animation = '';
        }
        if (this.countdownProgress) {
          this.countdownProgress.style.animation = 'none';
          void this.countdownProgress.offsetWidth;
          this.countdownProgress.style.animation = '';
        }
        SA.Sound.play('click');
        left -= 1;
        if (left <= 0) {
          this._countdownTimer = setTimeout(() => {
            if (token !== this._countdownToken) return;
            this._clearCountdown();
            this._beginRun();
          }, 420);
          return;
        }
        this._countdownTimer = setTimeout(step, 1000);
      };
      step();
    }

    _beginRun() {
      this.closeCodex(true);
      this._clearKillFeed();
      this._clearToast();
      this._breathAnnounced = false;
      this._finalHuntAnnounced = false;
      if (SA.WeChatBridge && SA.WeChatBridge.reset) SA.WeChatBridge.reset();
      this.game.startRun();
    }

    startGame() {
      if (this._countdownTimer) return;
      this._tryEnterLandscape();
      SA.Sound.init();
      SA.Sound.startMusic();
      this._startCountdown();
    }

    showMenu(game) {
      this._lastState = 'menu';
      this._stopSkillDemos();
      SA.Sound.setMusicDucked(false);
      this.app.dataset.state = 'menu';
      this._clearKillFeed();
      this._clearToast();
      this._hideAllScreens();
      if (this.menu) {
        this.menu.classList.remove('is-hidden');
        this.menu.setAttribute('aria-hidden', 'false');
      }
      if (this.hud) this.hud.classList.add('is-hidden');
      if (this.finalHunt) this.finalHunt.classList.add('is-hidden');
      this._finalHuntAnnounced = false;
      this._setTouchVisible(false);
      this._updateMenuBest();
      this.updateSkinPicker();
      this._codexOpen = false;
      if (this.gameoverScreen) this.gameoverScreen.classList.remove('is-victory');
      this.hidePerkChoice();
      if (this.codex) {
        this.codex.classList.add('is-hidden');
        this.codex.setAttribute('aria-hidden', 'true');
      }
      this._stopSkillDemos();
      this._navEnsure();
    }

    showPlaying(game) {
      this._lastState = 'playing';
      SA.Sound.setMusicDucked(false);
      this.app.dataset.state = 'playing';
      if (this.gameoverScreen) this.gameoverScreen.classList.remove('is-victory');
      this._hideAllScreens();
      this.hidePerkChoice();
      if (this.codex) this.codex.classList.add('is-hidden');
      if (this.hud) this.hud.classList.remove('is-hidden');
      this._setTouchVisible(SA.IS_MOBILE);
      this._clearKillFeed();
      this._clearToast();
      this._hudAccumulator = 999;
      this._lastBuffSignature = '';
      this._lastPerkSignature = '';
      this._perkSelection = 0;
      this._lastLeaderboardSignature = '';
      this._breathAnnounced = false;
      this.updateHud(game, true);
    }

    showPause(game) {
      this._lastState = 'paused';
      SA.Sound.setMusicDucked(true);
      this.app.dataset.state = 'paused';
      this._setTouchVisible(false);
      this._updatePauseData(game);
      if (this.pauseDevButton) this.pauseDevButton.classList.toggle('is-hidden', !game.developerMode);
      if (this.pauseScreen) {
        this.pauseScreen.classList.remove('is-hidden');
        this.pauseScreen.setAttribute('aria-hidden', 'false');
        this._navEnsure();
        setTimeout(() => {
          if (this.pauseScreen && !this.pauseScreen.classList.contains('is-hidden')) this._navEnsure();
        }, 30);
      }
    }

    hidePause() {
      this._lastState = 'playing';
      SA.Sound.setMusicDucked(false);
      this.app.dataset.state = 'playing';
      if (this.gameoverScreen) this.gameoverScreen.classList.remove('is-victory');
      if (this.pauseScreen) {
        this.pauseScreen.classList.add('is-hidden');
        this.pauseScreen.setAttribute('aria-hidden', 'true');
      }
      this.closeDeveloperLive();
      this._setTouchVisible(SA.IS_MOBILE);
    }

    showGameOver(result) {
      this._showEndScreen(result, false);
      this._notifyWechatEnd(result, false);
    }

    showVictory(result) {
      this._showEndScreen(result, true);
      this._notifyWechatEnd(result, true);
    }

    _notifyWechatEnd(result, victory) {
      if (!SA.WeChatBridge || !SA.WeChatBridge.onRunEnd) return;
      SA.WeChatBridge.onRunEnd({
        score: result && result.score,
        rank: result && result.rank,
        kills: result && result.kills,
        length: result && result.length,
        survived: result && result.survived,
        nickname: this.game && this.game.player ? this.game.player.name : '',
        victory: !!victory,
      });
    }

    _showEndScreen(result, victory) {
      this._lastState = victory ? 'won' : 'over';
      SA.Sound.setMusicDucked(!victory);
      this.app.dataset.state = victory ? 'won' : 'over';
      this._setTouchVisible(false);
      this._clearToasts(true);
      const set = (id, value) => {
        const el = $(id);
        if (el) el.textContent = value;
      };
      set('#go-score', U.formatNumber(result.score));
      set('#go-rank', victory ? '#1' : `#${result.rank}`);
      set('#go-kills', String(result.kills));
      set('#go-length', String(result.length));
      set('#go-time', U.formatTime(result.survived));
      set('#go-best', `本地最佳 ${U.formatNumber(result.best)}`);
      if (this.goKicker) this.goKicker.textContent = victory ? 'VICTORY / 蛇域征服' : 'DEFEAT / 狩猎终结';
      set('#go-title', victory ? '你征服了蛇域' : '你已陨落');
      const message = $('#go-message');
      if (message) {
        message.textContent = victory
          ? (result.deathMessage || '所有竞争者都已彻底消亡，蛇域属于你。')
          : (result.deathMessage || '你沉入了无光之海。');
      }
      const record = $('#go-record');
      if (record) record.hidden = !result.isNewBest;
      const retry = $('#btn-retry');
      if (retry) retry.innerHTML = victory ? '再战一局 <span>↻</span>' : '再入蛇域 <span>↻</span>';
      this._renderFinalLeaderboard(result.leaderboard);
      this._updateMenuBest();
      if (this.gameoverScreen) {
        this.gameoverScreen.classList.toggle('is-victory', !!victory);
        this.gameoverScreen.setAttribute('aria-label', victory ? '胜利结算' : '本局失败');
        this.gameoverScreen.classList.remove('is-hidden');
        this.gameoverScreen.setAttribute('aria-hidden', 'false');
        this._navEnsure();
      }
    }

    onAwakening(snake, level) {
      if (!snake || !snake.isPlayer || !SA.Awakening) return;
      const name = SA.Awakening.nameFor(level);
      const label = SA.Awakening.labelFor(level);
      const skin = snake.skin || null;
      const color = skin ? skin.breathB : '#ffd88a';
      this.toast(`龙脉觉醒 · ${name}`, `${label}阶：终极升至 ${label} 阶，并开启一次觉醒分支三选一`, {
        tone: 'kill',
        glyph: '觉',
        color,
        duration: 6200,
      });
      if (navigator.vibrate) { try { navigator.vibrate([60, 30, 70, 30, 120]); } catch (err) { /* noop */ } }
    }

    onEvolution(snake, stage) {
      if (!snake || !snake.isPlayer || !snake.skin) return;
      const skin = snake.skin;
      const info = snake.getEvolutionInfo ? snake.getEvolutionInfo() : null;
      const stageName = info ? info.stageName : SA.PlayerSkins.stageName(stage);
      const trueGod = !!(info && info.trueGod);
      this._lastEvolutionAt = performance.now();
      const next = info && info.next ? `下一形 ${U.formatNumber(info.next)} 分` : (trueGod ? '所有技能击杀将永久抹除 NPC' : '体魄已至神域');
      this.toast(trueGod ? `真神降临 · ${stageName}` : `龙躯进化 · ${stageName}`, trueGod ? `${next}；获胜条件不变，你仍要独自留在蛇域` : `${next}；身体只影响体型与碰撞，终极阶级由觉醒决定`, {
        tone: stage >= 7 ? 'kill' : 'buff',
        glyph: trueGod ? '真' : skin.glyph,
        color: trueGod ? '#ffe6a3' : stage >= 7 ? skin.breathB : skin.aura,
        duration: trueGod ? 7200 : stage >= 7 ? 5200 : 3000,
      });
      if (stage >= 7 && navigator.vibrate) {
        try { navigator.vibrate([80, 30, 60, 30, 120, 30, 80]); } catch (err) { /* noop */ }
      }
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, true);
    }

    onBreathReady(player) {
      if (this._lastEvolutionAt && performance.now() - this._lastEvolutionAt < 1400) return;
      const skin = player && player.skin ? player.skin : null;
      this.toast('圣龙吐息已解锁', '按住疾冲蓄力；龙息每秒消耗 200 积分，降至 16000 分及以下会熄火', {
        tone: 'kill',
        glyph: '息',
        color: skin ? skin.breathB : '#ffb14b',
        duration: 4200,
      });
    }

    onBoundaryDamage(player, loss) {
      this._boundaryDamageAt = performance.now();
    }

    onBreathLocked(player) {
      this.toast('龙息熄灭', '积分降至 10000 及以下；重新积攒到 12000 分才能再次点燃圣龙之息', {
        tone: 'debuff',
        glyph: '熄',
        color: '#ff9b73',
        duration: 3600,
      });
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, true);
    }

    onDragonBreathStart(player) {
      const skin = player && player.skin ? player.skin : null;
      const color = skin ? skin.breathB : '#ffb14b';
      if (!this._breathAnnounced) {
        this._breathAnnounced = true;
        this.toast('龙息展开', '持续灼烧自身积分 · 松开疾冲可停止', {
          tone: 'kill',
          glyph: '龍',
          color,
          duration: 2500,
        });
      }
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, true);
    }

    onBreathEnd() {
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, true);
    }

    onStarving(player) {
      this.toast('断食警告', '连续 8 秒未进食：每秒流失 50 积分，身体随积分减少而变短；立刻进食', {
        tone: 'debuff',
        glyph: '饥',
        color: '#e0a15c',
        duration: 3200,
      });
      if (navigator.vibrate) {
        try { navigator.vibrate([25, 30, 25]); } catch (err) { /* noop */ }
      }
    }

    onDragonCharge() {
      this._lastLeaderboardSignature = '';
    }

    onDragonBreath(player, count) {
      const skin = player && player.skin ? player.skin : null;
      const color = skin ? skin.breathB : '#ffb14b';
      this._killEntries = [{
        expires: performance.now() + 7000,
        html: `<li class="kill-row is-player-kill dragon-kill">
          <span class="kill-actor" style="color:${color}">你</span>
          <span class="kill-verb">龙息焚尽</span>
          <span class="kill-victim" style="color:${color}">${count} 条蛇</span>
        </li>`,
      }];
      this._renderKillFeed();
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, true);
    }

    onVictoryPending() {
      this._setTouchVisible(false);
      this.app.dataset.state = 'victory';
    }

    hideAllOverlays() {
      this._hideAllScreens();
    }

    _hideAllScreens() {
      this._clearCountdown();
      [this.menu, this.pauseScreen, this.gameoverScreen, this.codex, this.perkScreen, this.settingsScreen, this.changelogScreen, this.rulesScreen, this.devLiveScreen].forEach((screen) => {
        if (!screen) return;
        screen.classList.add('is-hidden');
        screen.setAttribute('aria-hidden', 'true');
      });
    }

    _setTouchVisible(visible) {
      if (!this.touchUi) return;
      this.touchUi.classList.toggle('is-visible', !!(visible && SA.IS_MOBILE));
      this.touchUi.setAttribute('aria-hidden', visible && SA.IS_MOBILE ? 'false' : 'true');
    }

    _updateMenuBest() {
      if (!this.menuBest) return;
      const best = Number(U.safeStorage.get(CFG.storage.bestScoreKey, '0')) || 0;
      this.menuBest.textContent = U.formatScore(best);
    }

    _applyPlatformSettings() {
      if (SA.IS_MOBILE) {
        if (this.desktopKeySection && this.desktopKeySection.parentNode) this.desktopKeySection.remove();
        this.desktopKeySection = null;
        this.ultimateKeyButton = null;
      } else if (this.touchLayoutSection) {
        this.touchLayoutSection.remove();
        this.touchLayoutSection = null;
        this.layoutBoard = null;
        this.layoutPads = [];
      }
    }

    _initModeSettings() {
      const s = this.controlSettings;
      if (!['normal', 'super'].includes(s.gameMode)) s.gameMode = 'normal';
      if (this.devStartInput) this.devStartInput.value = String(Math.max(0, Math.round(Number(s.devStartScore) || 0)));
      if (this.devRespawnInput) this.devRespawnInput.value = String(Math.max(0, Math.round(Number(s.devRespawnScore) || 0)));
      if (this.devTierSelect) this.devTierSelect.value = String(Math.max(0, Math.min(3, Math.round(Number(s.devSkillTier) || 0))));
      if (this.devUltimateCooldownInput) this.devUltimateCooldownInput.value = String(this._normalizeDevUltimateCooldown(s.devUltimateCooldown));
      if (this.devEnemyCountInput) this.devEnemyCountInput.value = String(Math.max(1, Math.min(15, Math.round(Number(s.devEnemyCount) || 10))));
      if (this.devEnemyScoreInput) this.devEnemyScoreInput.value = String(Math.max(0, Math.round(Number(s.devEnemyAverageScore) || 0)));
      if (this.devEnemyDefaultCheck) this.devEnemyDefaultCheck.checked = s.devEnemyUseDefaultAverage !== false;
      this._updateMainDevAverageState();
      this._applyControlSettings(false);
      this._updateModeUI();
      if (this.modeButtons) {
        this.modeButtons.forEach((button) => {
          button.addEventListener('click', () => {
            const mode = button.dataset.mode;
            this._selectMode(mode);
          });
        });
      }
      if (this.devStartInput) this.devStartInput.addEventListener('input', () => this._readDeveloperOptions(true));
      if (this.devRespawnInput) this.devRespawnInput.addEventListener('input', () => this._readDeveloperOptions(true));
      if (this.devTierSelect) this.devTierSelect.addEventListener('change', () => this._readDeveloperOptions(true));
      if (this.devUltimateCooldownInput) this.devUltimateCooldownInput.addEventListener('input', () => this._readDeveloperOptions(true));
      if (this.devEnemyCountInput) this.devEnemyCountInput.addEventListener('input', () => this._readDeveloperOptions(true));
      if (this.devEnemyScoreInput) this.devEnemyScoreInput.addEventListener('input', () => this._readDeveloperOptions(true));
      if (this.devEnemyDefaultCheck) this.devEnemyDefaultCheck.addEventListener('change', () => { this._updateMainDevAverageState(); this._readDeveloperOptions(true); });
      if (this.devLiveEnemyDefault) this.devLiveEnemyDefault.addEventListener('change', () => this._updateDevLiveAverageState());
    }

    _normalizeDevUltimateCooldown(value) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return Math.round(U.clamp(n, 0.5, 120) * 10) / 10;
    }

    _readDeveloperOptions(save) {
      const s = this.controlSettings;
      if (this.devStartInput) s.devStartScore = Math.max(0, Math.round(Number(this.devStartInput.value) || 0));
      if (this.devRespawnInput) s.devRespawnScore = Math.max(0, Math.round(Number(this.devRespawnInput.value) || 0));
      if (this.devTierSelect) s.devSkillTier = Math.max(0, Math.min(3, Math.round(Number(this.devTierSelect.value) || 0)));
      if (this.devUltimateCooldownInput) s.devUltimateCooldown = this._normalizeDevUltimateCooldown(this.devUltimateCooldownInput.value);
      if (this.devEnemyCountInput) s.devEnemyCount = Math.max(1, Math.min(15, Math.round(Number(this.devEnemyCountInput.value) || 10)));
      if (this.devEnemyScoreInput) s.devEnemyAverageScore = Math.max(0, Math.round(Number(this.devEnemyScoreInput.value) || 0));
      if (this.devEnemyDefaultCheck) s.devEnemyUseDefaultAverage = !!this.devEnemyDefaultCheck.checked;
      if (save) this._applyControlSettings(true);
      else this._syncModeToGame();
    }

    _selectMode(mode) {
      const s = this.controlSettings;
      s.gameMode = ['normal', 'super'].includes(mode) ? mode : 'normal';
      if (s.gameMode !== 'developer' && this.developerOptions) this.developerOptions.classList.add('is-hidden');
      else if (s.gameMode === 'developer' && this.developerOptions) this.developerOptions.classList.remove('is-hidden');
      this._readDeveloperOptions(false);
      this._applyControlSettings(true);
      this._updateModeUI();
    }

    _updateModeUI() {
      const s = this.controlSettings;
      if (this.modeButtons) {
        this.modeButtons.forEach((button) => {
          button.classList.toggle('is-active', button.dataset.mode === s.gameMode);
        });
      }
      if (this.modeBlock) this.modeBlock.classList.toggle('is-developer', s.gameMode === 'developer');
      if (this.developerOptions) {
        this.developerOptions.classList.toggle('is-hidden', s.gameMode !== 'developer');
      }
      if (this.modeDescription) {
        const desc = s.gameMode === 'super'
          ? '超爽模式 · 开局解锁终极与吐息，冷却缩短；其余规则同普通模式。'
          : '普通模式 · 12000分首次觉醒解锁终极；40000分神龙身体击杀永久阻止复活；100000分真神龙任意技能击杀永久抹除；蛇王与食物潮不定时降临；死亡保留1/4积分。';
        this.modeDescription.textContent = desc;
        this.modeDescription.dataset.mode = s.gameMode;
      }
    }

    _updateMainDevAverageState() {
      if (!this.devEnemyScoreInput || !this.devEnemyDefaultCheck) return;
      this.devEnemyScoreInput.disabled = !!this.devEnemyDefaultCheck.checked;
    }

    openDeveloperLive() {
      if (!this.game || !this.game.developerMode) return;
      this._syncDevLiveInputs();
      if (this.devLiveScreen) {
        this.devLiveScreen.classList.remove('is-hidden');
        this.devLiveScreen.setAttribute('aria-hidden', 'false');
      }
    }

    closeDeveloperLive() {
      if (!this.devLiveScreen) return;
      this.devLiveScreen.classList.add('is-hidden');
      this.devLiveScreen.setAttribute('aria-hidden', 'true');
    }

    _syncDevLiveInputs() {
      if (!this.game) return;
      const g = this.game;
      if (this.devLiveEnemyCount) this.devLiveEnemyCount.value = String(g.devNpcCount || 10);
      if (this.devLiveEnemyScore) this.devLiveEnemyScore.value = String(g.devEnemyAverageScore || 0);
      if (this.devLiveEnemyDefault) this.devLiveEnemyDefault.checked = g.devEnemyUseDefaultAverage !== false;
      if (this.devLivePlayerScore) this.devLivePlayerScore.value = String(Math.round((g.player && g.player.score) || 0));
      if (this.devLiveRespawnScore) this.devLiveRespawnScore.value = String(g.devRespawnScore || 0);
      if (this.devLiveSkillTier) this.devLiveSkillTier.value = String(g.devSkillTier || 0);
      if (this.devLiveUltimateCooldown) this.devLiveUltimateCooldown.value = String(this._normalizeDevUltimateCooldown(g.devUltimateCooldown));
      if (this.devLiveStartScore) this.devLiveStartScore.value = String(g.devStartScore || 0);
      this._updateDevLiveAverageState();
    }

    _updateDevLiveAverageState() {
      if (!this.devLiveEnemyScore || !this.devLiveEnemyDefault) return;
      this.devLiveEnemyScore.disabled = !!this.devLiveEnemyDefault.checked;
    }

    applyDeveloperLive() {
      if (!this.game || !this.game.developerMode) return;
      const opts = {
        enemyCount: Math.max(1, Math.min(15, Math.round(Number(this.devLiveEnemyCount && this.devLiveEnemyCount.value) || 10))),
        enemyAverageScore: Math.max(0, Math.round(Number(this.devLiveEnemyScore && this.devLiveEnemyScore.value) || 0)),
        useDefaultAverage: !!(this.devLiveEnemyDefault && this.devLiveEnemyDefault.checked),
        playerScore: Math.max(0, Math.round(Number(this.devLivePlayerScore && this.devLivePlayerScore.value) || 0)),
        respawnScore: Math.max(0, Math.round(Number(this.devLiveRespawnScore && this.devLiveRespawnScore.value) || 0)),
        skillTier: Math.max(0, Math.min(3, Math.round(Number(this.devLiveSkillTier && this.devLiveSkillTier.value) || 0))),
        ultimateCooldown: this._normalizeDevUltimateCooldown(this.devLiveUltimateCooldown && this.devLiveUltimateCooldown.value),
        nextStartScore: Math.max(0, Math.round(Number(this.devLiveStartScore && this.devLiveStartScore.value) || 0)),
      };
      const result = this.game.applyDeveloperOptions(opts);
      const s = this.controlSettings;
      s.devEnemyCount = opts.enemyCount;
      s.devEnemyAverageScore = opts.enemyAverageScore;
      s.devEnemyUseDefaultAverage = opts.useDefaultAverage;
      s.devRespawnScore = opts.respawnScore;
      s.devSkillTier = opts.skillTier;
      s.devUltimateCooldown = opts.ultimateCooldown;
      s.devStartScore = opts.nextStartScore;
      this._applyControlSettings(true);
      this._syncDevLiveInputs();
      if (result && this.toast) {
        this.toast('设置已应用', `敌人 ${result.count}/${result.target} · 平均积分 ${this.devLiveEnemyDefault && this.devLiveEnemyDefault.checked ? '旧版随机' : opts.enemyAverageScore} · 终极冷却 ${opts.ultimateCooldown > 0 ? opts.ultimateCooldown + '秒' : '默认'}`, { tone: 'info', glyph: '神', color: '#ffd66a', duration: 2600 });
      }
    }

    _syncModeToGame() {
      if (!this.game) return;
      const s = this.controlSettings;
      this.game.gameMode = s.gameMode || 'normal';
      this.game.developerMode = false;
      this.game.superFun = this.game.gameMode === 'super';
      this.game.devStartScore = Math.max(0, Math.round(Number(s.devStartScore) || 0));
      this.game.devRespawnScore = Math.max(0, Math.round(Number(s.devRespawnScore) || 0));
      this.game.devSkillTier = Math.max(0, Math.min(3, Math.round(Number(s.devSkillTier) || 0)));
      this.game.devUltimateCooldown = this._normalizeDevUltimateCooldown(s.devUltimateCooldown);
      this.game.devNpcCount = Math.max(1, Math.min(15, Math.round(Number(s.devEnemyCount) || 10)));
      this.game.devEnemyAverageScore = Math.max(0, Math.round(Number(s.devEnemyAverageScore) || 0));
      this.game.devEnemyUseDefaultAverage = s.devEnemyUseDefaultAverage !== false;
      if (this.game.player) {
        this.game.player.superFun = this.game.superFun;
        this.game.player.developerMode = this.game.developerMode;
        if (this.game.developerMode) {
          this.game.player.developerSkillTier = this.game.devSkillTier;
          this.game.player.developerUltimateCooldown = this.game.devUltimateCooldown;
          this.game.player.breathUnlocked = true;
          this.game.player.breathLockedOut = false;
          this.game.player.ultimateCooldown = 0;
          this.game.player.ultimateCooldownTotal = 0;
        }
        if (this.game.superFun) {
          this.game.player.breathUnlocked = true;
          this.game.player.breathLockedOut = false;
          this.game.player.ultimateCooldown = 0;
          this.game.player.ultimateCooldownTotal = 0;
        }
      }
    }

    _initControlSettings() {
      try {
        const raw = window.localStorage.getItem('serpent-controls-v2');
        if (raw) {
          const saved = JSON.parse(raw);
          for (const key of Object.keys(this.controlSettings)) {
            if (key === 'ui') {
              if (saved.ui && typeof saved.ui === 'object') Object.assign(this.controlSettings.ui, saved.ui);
            } else if (key === 'ultimateKey') {
              if (typeof saved[key] === 'string' && saved[key]) this.controlSettings.ultimateKey = saved[key];
            } else if (key === 'bindings') {
              if (saved.bindings && typeof saved.bindings === 'object') this.controlSettings.bindings = saved.bindings;
            } else if (key === 'gamepadBindings') {
              if (saved.gamepadBindings && typeof saved.gamepadBindings === 'object') this.controlSettings.gamepadBindings = saved.gamepadBindings;
            } else if (key === 'superFun') {
              this.controlSettings.superFun = !!saved.superFun;
            } else if (key === 'gameMode') {
              if (['normal', 'super'].includes(saved.gameMode)) this.controlSettings.gameMode = saved.gameMode;
            } else if (key === 'devEnemyUseDefaultAverage') {
              this.controlSettings.devEnemyUseDefaultAverage = saved[key] !== false;
            } else if (Number.isFinite(Number(saved[key]))) {
              this.controlSettings[key] = Number(saved[key]);
            }
          }
        } else {
          const legacy = window.localStorage.getItem('serpent-controls-v1');
          if (legacy) {
            const old = JSON.parse(legacy);
            if (Number.isFinite(Number(old.joyX))) this.controlSettings.joyX = Number(old.joyX);
            if (Number.isFinite(Number(old.joyY))) this.controlSettings.joyY = Number(old.joyY);
            if (Number.isFinite(Number(old.boostX))) this.controlSettings.boostX = Number(old.boostX);
            if (Number.isFinite(Number(old.boostY))) this.controlSettings.boostY = Number(old.boostY);
            if (typeof old.ultimateKey === 'string') {
              this.controlSettings.ultimateKey = old.ultimateKey;
              this.controlSettings.bindings.ultimate = [old.ultimateKey];
            }
          }
        }
      } catch (err) { /* noop */ }
      this._applyControlSettings(false);
    }

    _applyControlSettings(save) {
      const s = this.controlSettings;
      const clamp = (v, lo, hi, fallback) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : fallback));
      s.joyX = clamp(s.joyX, 2, 88, 2);
      s.joyY = clamp(s.joyY, 3, 62, 4);
      s.boostX = clamp(s.boostX, 2, 88, 3);
      s.boostY = clamp(s.boostY, 3, 62, 6);
      s.skillX = clamp(s.skillX, 10, 90, 50);
      s.skillY = clamp(s.skillY, 10, 60, 30);
      s.joySize = clamp(s.joySize, 70, 140, 100);
      s.boostSize = clamp(s.boostSize, 70, 140, 100);
      s.skillSize = clamp(s.skillSize, 70, 140, 100);
      s.rumble = clamp(s.rumble, 0, 100, 100);
      s.ui = s.ui || {};
      if (this.touchUi) {
        this.touchUi.style.setProperty('--joy-x', `${s.joyX}%`);
        this.touchUi.style.setProperty('--joy-y', `${s.joyY}%`);
        this.touchUi.style.setProperty('--joy-scale', `${s.joySize / 100}`);
        this.touchUi.style.setProperty('--boost-x', `${s.boostX}%`);
        this.touchUi.style.setProperty('--boost-y', `${s.boostY}%`);
        this.touchUi.style.setProperty('--boost-scale', `${s.boostSize / 100}`);
        this.touchUi.style.setProperty('--skill-x', `${s.skillX}%`);
        this.touchUi.style.setProperty('--skill-y', `${s.skillY}%`);
        this.touchUi.style.setProperty('--skill-scale', `${s.skillSize / 100}`);
      }
      const rootStyle = document.body.style;
      rootStyle.setProperty('--joy-x', `${s.joyX}%`);
      rootStyle.setProperty('--joy-y', `${s.joyY}%`);
      rootStyle.setProperty('--joy-scale', `${s.joySize / 100}`);
      rootStyle.setProperty('--boost-x', `${s.boostX}%`);
      rootStyle.setProperty('--boost-y', `${s.boostY}%`);
      rootStyle.setProperty('--boost-scale', `${s.boostSize / 100}`);
      rootStyle.setProperty('--skill-x', `${s.skillX}%`);
      rootStyle.setProperty('--skill-y', `${s.skillY}%`);
      rootStyle.setProperty('--skill-scale', `${s.skillSize / 100}`);
      for (const key of Object.keys(this.settingInputs || {})) {
        const input = this.settingInputs[key];
        const label = this.settingValues[key];
        if (input) input.value = String(s[key]);
        if (label) label.textContent = `${Math.round(s[key])}%`;
      }
      if (this.rumbleInput) this.rumbleInput.value = String(s.rumble);
      if (this.rumbleValue) this.rumbleValue.textContent = `${Math.round(s.rumble)}%`;
      if (this.input) this.input.rumbleIntensity = s.rumble / 100;
      this._applyLayoutPads();
      this._applyUiSettings(false);
      s.bindings = s.bindings || this._defaultBindings();
      s.gamepadBindings = s.gamepadBindings || this._defaultGamepadBindings();
      if (this.input && this.input.setBindings) {
        const applied = this.input.setBindings(s.bindings, s.gamepadBindings);
        s.bindings = applied.bindings;
        s.gamepadBindings = applied.gamepadBindings;
      }
      s.ultimateKey = (s.bindings.ultimate || ['KeyR'])[0];
      this._renderBindingButtons();
      s.superFun = s.gameMode === 'super';
      this._syncModeToGame();
      this._updateModeUI();
      if (save) {
        try { window.localStorage.setItem('serpent-controls-v2', JSON.stringify(s)); } catch (err) { /* noop */ }
      }
    }

    _applyLayoutPads() {
      if (!this.layoutPads || !this.layoutPads.length) return;
      const s = this.controlSettings;
      this.layoutPads.forEach((pad) => {
        const key = pad.dataset.layout;
        let x = 50;
        let y = 30;
        if (key === 'joy') { x = s.joyX; y = s.joyY; }
        else if (key === 'boost') { x = 100 - s.boostX; y = s.boostY; }
        else if (key === 'skill') { x = s.skillX; y = s.skillY; }
        // 预览区把靠近屏幕边缘的按钮收进板内，否则冲刺键会落在 overflow:hidden 之外，无法拖动。
        if (key === 'skill') {
          x = Math.max(10, Math.min(90, x));
          y = Math.max(10, Math.min(60, y));
        } else {
          x = Math.max(14, Math.min(86, x));
          y = Math.max(24, Math.min(84, y));
        }
        pad.style.left = `${x}%`;
        pad.style.bottom = `${y}%`;
        const scale = Math.max(0.7, Math.min(1.4, (s[key + 'Size'] || 100) / 100));
        pad.style.transform = `translate(-50%, 50%) scale(${scale.toFixed(3)})`;
        const sizeEl = pad.querySelector('.layout-size');
        if (sizeEl) sizeEl.textContent = `${Math.round(s[key + 'Size'])}%`;
      });
    }

    _applyUiSettings(save) {
      const ui = this.controlSettings.ui || {};
      const map = {
        score: 'ui-hide-score', leaderboard: 'ui-hide-leaderboard', minimap: 'ui-hide-minimap',
        killfeed: 'ui-hide-killfeed', buffs: 'ui-hide-buffs', boost: 'ui-hide-boost',
        skill: 'ui-hide-skill', joystick: 'ui-hide-joystick', touchboost: 'ui-hide-touchboost',
      };
      for (const key of Object.keys(map)) document.body.classList.toggle(map[key], !ui[key]);
      this.uiInputs.forEach((input) => { input.checked = !!ui[input.dataset.ui]; });
      if (this.uiAllButton) {
        const anyOn = Object.keys(map).some((key) => !!ui[key]);
        this.uiAllButton.textContent = anyOn ? '一键隐藏全部UI' : '一键显示全部UI';
      }
      if (this.hudToggle) {
        const anyOn = Object.keys(map).some((key) => !!ui[key]);
        this.hudToggle.classList.toggle('is-active', !anyOn);
        this.hudToggle.setAttribute('aria-pressed', anyOn ? 'false' : 'true');
        this.hudToggle.title = anyOn ? '隐藏全部UI' : '显示全部UI';
      }
      if (save) {
        try { window.localStorage.setItem('serpent-controls-v2', JSON.stringify(this.controlSettings)); } catch (err) { /* noop */ }
      }
    }

    _bindSystemSettings() {
      if (this.resolutionButtons) {
        this.resolutionButtons.forEach((button) => {
          button.addEventListener('click', () => {
            this.performanceSettings.resolution = Number(button.dataset.resolution) || 1080;
            this._applyPerformanceSettings(true);
          });
        });
      }
      if (this.fpsSelect) {
        this.fpsSelect.addEventListener('change', () => {
          this.performanceSettings.fps = Number(this.fpsSelect.value) || 60;
          this._applyPerformanceSettings(true);
        });
      }
      if (this.fpsMonitorInput) {
        this.fpsMonitorInput.addEventListener('change', () => {
          this.performanceSettings.fpsMonitor = !!this.fpsMonitorInput.checked;
          this._applyPerformanceSettings(true);
        });
      }
      if (this.effectButtons) {
        this.effectButtons.forEach((button) => {
          button.addEventListener('click', () => {
            this.performanceSettings.effects = button.dataset.effects === 'reduced' ? 'reduced' : 'full';
            this._applyPerformanceSettings(true);
            if (this.toast) this.toast('特效强度', this.performanceSettings.effects === 'reduced' ? '已切换为简洁特效：粒子与屏幕边缘减负' : '已恢复完整特效', { tone: 'info', glyph: '效', color: '#8dffd0', duration: 1800 });
          });
        });
      }
      if (this.rumbleInput) {
        this.rumbleInput.addEventListener('input', () => {
          this.controlSettings.rumble = Math.max(0, Math.min(100, Number(this.rumbleInput.value) || 0));
          this._applyControlSettings(true);
        });
      }
      if (this.superFunInput) {
        this.superFunInput.addEventListener('change', () => {
          this.controlSettings.superFun = !!this.superFunInput.checked;
          this._applyControlSettings(true);
          if (this.toast) this.toast('超爽模式', this.controlSettings.superFun ? '终极立即解锁 · 2秒冷却 · 不消耗积分' : '已关闭超爽模式', { tone: 'info', glyph: '爽', color: '#ffd66a', duration: 2600 });
        });
      }
      if (this.uiInputs) {
        this.uiInputs.forEach((input) => {
          input.addEventListener('change', () => {
            this.controlSettings.ui[input.dataset.ui] = !!input.checked;
            this._applyControlSettings(true);
          });
        });
      }
      if (this.uiAllButton) this.uiAllButton.addEventListener('click', () => this.toggleAllUi());
      if (this.layoutBoard) this._bindLayoutDrag();
      window.addEventListener('keydown', (event) => {
        if (event.code !== 'KeyE' || SA.IS_MOBILE) return;
        const target = event.target;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
        if (!this.game || (this.game.state !== 'playing' && this.game.state !== 'paused')) return;
        event.preventDefault();
        this.toggleMap();
      }, { passive: false });
    }

    _bindLayoutDrag() {
      if (!this.layoutBoard) return;
      let active = null;
      let mode = null;
      let startX = 0;
      let startY = 0;
      let startSize = 100;
      const updateFromEvent = (event) => {
        if (!active) return;
        const rect = this.layoutBoard.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        if (mode === 'resize') {
          const delta = (event.clientX - startX) - (event.clientY - startY) * 0.65;
          this.controlSettings[active + 'Size'] = Math.max(70, Math.min(140, startSize + delta));
          this._applyControlSettings(false);
          return;
        }
        const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(0, Math.min(100, (1 - (event.clientY - rect.top) / rect.height) * 100));
        const s = this.controlSettings;
        if (active === 'joy') { s.joyX = x; s.joyY = y; }
        else if (active === 'boost') { s.boostX = 100 - x; s.boostY = y; }
        else if (active === 'skill') { s.skillX = x; s.skillY = y; }
        this._applyControlSettings(false);
        this.layoutPads.forEach((pad) => pad.classList.toggle('is-dragging', pad.dataset.layout === active));
      };
      this.layoutPads.forEach((pad) => {
        pad.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          event.stopPropagation();
          active = pad.dataset.layout;
          mode = event.target && event.target.closest && event.target.closest('.layout-resize') ? 'resize' : 'move';
          startX = event.clientX;
          startY = event.clientY;
          startSize = this.controlSettings[active + 'Size'] || 100;
          pad.classList.toggle('is-resizing', mode === 'resize');
          try { this.layoutBoard.setPointerCapture(event.pointerId); } catch (err) { /* noop */ }
          updateFromEvent(event);
        });
      });
      this.layoutBoard.addEventListener('pointermove', (event) => {
        if (!active) return;
        event.preventDefault();
        updateFromEvent(event);
      });
      const end = () => {
        if (!active) return;
        active = null;
        mode = null;
        this.layoutPads.forEach((pad) => { pad.classList.remove('is-dragging'); pad.classList.remove('is-resizing'); });
        this._applyControlSettings(true);
      };
      this.layoutBoard.addEventListener('pointerup', end);
      this.layoutBoard.addEventListener('pointercancel', end);
    }

    toggleAllUi() {
      const ui = this.controlSettings.ui;
      const anyOn = Object.keys(ui).some((key) => !!ui[key]);
      Object.keys(ui).forEach((key) => { ui[key] = !anyOn; });
      this._applyControlSettings(true);
    }

    toggleMap() {
      this.controlSettings.ui.minimap = !this.controlSettings.ui.minimap;
      this._applyControlSettings(true);
      if (this.toast) this.toast('地图', this.controlSettings.ui.minimap ? '小地图已显示' : '小地图已关闭', { tone: 'info', glyph: '图', color: '#8dffd0', duration: 1600 });
    }

    openSettings(origin) {
      if (!this.settingsScreen) return;
      this._settingsOrigin = origin || 'menu';
      this._settingsResumeOnClose = false;
      if (this.game && this.game.state === 'playing') {
        this.game.pause();
        this._settingsResumeOnClose = true;
      }
      this._applyControlSettings(false);
      this._applyPerformanceSettings(false);
      this._applyLayoutPads();
      this.app.dataset.state = 'settings';
      this._setTouchVisible(false);
      this.settingsScreen.classList.remove('is-hidden');
      this.settingsScreen.setAttribute('aria-hidden', 'false');
      this._navEnsure();
      setTimeout(() => {
        if (this.settingsScreen && !this.settingsScreen.classList.contains('is-hidden')) this._navEnsure();
      }, 30);
    }

    closeSettings() {
      if (!this.settingsScreen) return;
      this._applyControlSettings(true);
      this._applyPerformanceSettings(true);
      this.settingsScreen.classList.add('is-hidden');
      this.settingsScreen.setAttribute('aria-hidden', 'true');
      const state = this.game ? this.game.state : 'menu';
      if (this._settingsResumeOnClose) {
        this._settingsResumeOnClose = false;
        if (this.game) this.game.resume();
        this.app.dataset.state = 'playing';
        this._setTouchVisible(SA.IS_MOBILE);
      } else if (state === 'playing') {
        this.app.dataset.state = 'playing';
        this._setTouchVisible(SA.IS_MOBILE);
      } else {
        this.app.dataset.state = state === 'paused' ? 'paused' : 'menu';
      }
    }

    resetControlSettings() {
      this.controlSettings = {
        joyX: 2, joyY: 4, joySize: 100,
        boostX: 3, boostY: 6, boostSize: 100,
        skillX: 50, skillY: 30, skillSize: 100,
        ultimateKey: 'KeyR', superFun: false, rumble: 100,
        bindings: this._defaultBindings(),
        gamepadBindings: this._defaultGamepadBindings(),
        gameMode: 'normal', devStartScore: 0, devRespawnScore: 0, devSkillTier: 0,
        devUltimateCooldown: 0,
        devEnemyCount: 10, devEnemyAverageScore: 0, devEnemyUseDefaultAverage: true,
        ui: { score: true, leaderboard: true, minimap: true, killfeed: true, buffs: true, boost: true, skill: true, joystick: true, touchboost: true },
      };
      this.performanceSettings = { fps: 60, resolution: 1080, fpsMonitor: false, effects: 'full' };
      this._applyControlSettings(true);
      this._applyPerformanceSettings(true);
    }

    _initPerformanceSettings() {
      let forceMobileTargets = false;
      try {
        const raw = window.localStorage.getItem('serpent-performance-v2');
        if (raw) {
          const saved = JSON.parse(raw);
          if ([30, 45, 60, 90, 120].includes(Number(saved.fps))) this.performanceSettings.fps = Number(saved.fps);
          if ([720, 1080, 1440].includes(Number(saved.resolution))) this.performanceSettings.resolution = Number(saved.resolution);
          this.performanceSettings.fpsMonitor = !!saved.fpsMonitor;
          if (saved.effects === 'reduced') this.performanceSettings.effects = 'reduced';
        }
        // 0.46：旧版移动端曾被 v44 强制设为 2K/90FPS。只迁移这一组旧目标，
        // 保留玩家手动选择的 720P 或 120FPS 等自定义档位。
        if (SA.IS_MOBILE && window.localStorage.getItem('serpent-performance-v46') !== '1') {
          const legacyForced = this.performanceSettings.fps >= 90 && this.performanceSettings.resolution >= 1440;
          if (legacyForced) {
            this.performanceSettings.fps = 60;
            this.performanceSettings.resolution = 1080;
            forceMobileTargets = true;
          }
          window.localStorage.setItem('serpent-performance-v46', '1');
        }
      } catch (err) { /* noop */ }
      this._applyPerformanceSettings(forceMobileTargets);
    }

    _applyPerformanceSettings(save) {
      const perf = this.performanceSettings;
      perf.fps = Math.max(30, Math.min(120, Math.round(Number(perf.fps) || 60)));
      perf.resolution = Number(perf.resolution) >= 1440 ? 1440 : Number(perf.resolution) >= 1080 ? 1080 : 720;
      perf.fpsMonitor = !!perf.fpsMonitor;
      perf.effects = perf.effects === 'reduced' ? 'reduced' : 'full';
      if (this.game) this.game.effectsMode = perf.effects;
      if (this.effectButtons) {
        this.effectButtons.forEach((button) => {
          button.classList.toggle('is-active', (button.dataset.effects === 'reduced' ? 'reduced' : 'full') === perf.effects);
        });
      }
      if (this.game && this.game.setTargetFps) this.game.setTargetFps(perf.fps);
      if (this.game && this.game.setResolution) this.game.setResolution(perf.resolution);
      // Android：按目标帧率匹配刷新率，避免高分屏被系统锁在高刷档却不给帧。
      try {
        if (window.SAAndroid && typeof window.SAAndroid.setTargetFps === 'function') {
          window.SAAndroid.setTargetFps(perf.fps);
        }
      } catch (err) { /* noop */ }
      if (this.fpsSelect) this.fpsSelect.value = String(perf.fps);
      if (this.fpsValue) this.fpsValue.textContent = `${perf.fps} FPS`;
      if (this.resolutionValue) this.resolutionValue.textContent = perf.resolution >= 1440 ? '2K' : `${perf.resolution}P`;
      if (this.resolutionButtons) {
        this.resolutionButtons.forEach((button) => {
          button.classList.toggle('is-active', Number(button.dataset.resolution) === perf.resolution);
        });
      }
      if (this.fpsMonitorInput) this.fpsMonitorInput.checked = perf.fpsMonitor;
      if (this.fpsMonitor) this.fpsMonitor.classList.toggle('is-hidden', !perf.fpsMonitor);
      if (this.fpsTarget) this.fpsTarget.textContent = `目标 ${perf.fps}`;
      if (save) {
        try {
          window.localStorage.setItem('serpent-performance-v2', JSON.stringify({ fps: perf.fps, resolution: perf.resolution, fpsMonitor: perf.fpsMonitor, effects: perf.effects }));
        } catch (err) { /* noop */ }
      }
    }

    setTargetFps(fps) {
      this.performanceSettings.fps = Number(fps) || 60;
      this._applyPerformanceSettings(true);
    }

    toggleSimplifiedUi() {
      this.toggleAllUi();
    }

    _updateFpsMonitor(game) {
      if (!this.fpsMonitor || !this.performanceSettings.fpsMonitor) return;
      this._fpsHudAccum += 1;
      if (this._fpsHudAccum < 18) return;
      this._fpsHudAccum = 0;
      if (this.fpsCurrent) this.fpsCurrent.textContent = String(Math.round(game && game.fps ? game.fps : 0));
      if (this.fpsTarget) this.fpsTarget.textContent = `目标 ${this.performanceSettings.fps}`;
    }

    showPerkChoice(choices, level, awakenName) {
      if (!this.perkScreen || !this.perkChoices) return;
      this.app.dataset.state = 'perk';
      this._setTouchVisible(false);
      const label = SA.Awakening ? SA.Awakening.labelFor(level) : String(level);
      if (this.perkTitle) this.perkTitle.textContent = `觉醒馈赠 · ${awakenName || `${label}阶`}`;
      if (this.perkSub) this.perkSub.textContent = '龙脉觉醒时三选一，永久生效；出现过的觉醒增益本局不会再次出现。';
      const note = this.perkScreen.querySelector('.perk-note');
      if (note) note.textContent = '觉醒节点：12000 分 · 18000 分 · 26000 分 · 36000 分。身体阶段与终极阶级已分离。';
      this.perkChoices.innerHTML = choices.map((def) => `
        <button type="button" class="perk-card" data-perk="${def.id}" style="--pc:${def.color}">
          <span class="perk-icon">${U.escapeHtml(def.glyph)}</span>
          <span class="perk-rarity">${U.escapeHtml(def.rarity)} · PERMANENT</span>
          <h3>${U.escapeHtml(def.name)}</h3>
          <p>${U.escapeHtml(def.description)}</p>
          <span class="perk-tip">${U.escapeHtml(def.tip)}</span>
        </button>`).join('');
      this.perkScreen.classList.remove('is-hidden');
      this.perkScreen.setAttribute('aria-hidden', 'false');
      this._perkSelection = 0;
      this._updatePerkSelection(0);
      const first = this.perkChoices.querySelector('.perk-card');
      if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
    }

    _updatePerkSelection(index) {
      if (!this.perkChoices) return;
      const cards = Array.from(this.perkChoices.querySelectorAll('.perk-card'));
      if (!cards.length) return;
      const next = ((index % cards.length) + cards.length) % cards.length;
      this._perkSelection = next;
      cards.forEach((card, i) => card.classList.toggle('is-selected', i === next));
    }

    _movePerkSelection(delta) {
      if (!this.perkChoices) return;
      const cards = this.perkChoices.querySelectorAll('.perk-card');
      if (!cards.length) return;
      this._updatePerkSelection((this._perkSelection || 0) + delta);
    }

    _choosePerkSelection() {
      const card = this.perkChoices && this.perkChoices.querySelector('.perk-card.is-selected');
      if (!card) return;
      this.game.selectPerk(card.dataset.perk);
    }

    hidePerkChoice() {
      if (!this.perkScreen) return;
      this.perkScreen.classList.add('is-hidden');
      this.perkScreen.setAttribute('aria-hidden', 'true');
      if (this.perkChoices) this.perkChoices.innerHTML = '';
      // 三选一结束后恢复触屏摇杆与疾冲键；选完技能后触控层消失的 Bug 修复。
      if (this.game && this.game.state === 'playing') {
        this.app.dataset.state = 'playing';
        this._setTouchVisible(SA.IS_MOBILE);
        // 部分移动浏览器在 overlay 关闭后会丢失一次 class 更新，延后补一次。
        setTimeout(() => this.restoreTouchControls(), 80);
      }
    }

    restoreTouchControls() {
      if (!this.game || this.game.state !== 'playing') return;
      this.app.dataset.state = 'playing';
      this._setTouchVisible(SA.IS_MOBILE);
    }

    _updatePerkTray(player) {
      if (!this.perkTray) return;
      const ids = (player && player.perkIds) || [];
      if (!ids.length) {
        this.perkTray.classList.add('is-hidden');
        this.perkTray.innerHTML = '';
        return;
      }
      this.perkTray.classList.remove('is-hidden');
      const signature = ids.join(',');
      if (this._lastPerkSignature === signature) return;
      this._lastPerkSignature = signature;
      this.perkTray.innerHTML = ids.map((id) => {
        const def = SA.getPerk ? SA.getPerk(id) : null;
        if (!def) return '';
        return `<span class="perk-chip" style="--pc:${def.color}" title="${U.escapeHtml(def.name)} · ${U.escapeHtml(def.description)}">${U.escapeHtml(def.glyph)}</span>`;
      }).join('');
    }

    // =====================================================================
    // 图鉴
    // =====================================================================
    _normalizeChangelogVersions() {
      if (!this.changelogScreen) return;
      $$('.changelog-head b', this.changelogScreen).forEach((node) => {
        node.textContent = node.textContent.replace(/^1\./, '0.1.');
      });
    }

    openChangelog() {
      if (!this.changelogScreen) return;
      SA.Sound.play('click');
      this._normalizeChangelogVersions();
      this._changelogOpen = true;
      this.changelogScreen.classList.remove('is-hidden');
      this.changelogScreen.setAttribute('aria-hidden', 'false');
      this._navEnsure();
    }

    closeChangelog() {
      if (!this.changelogScreen) return;
      SA.Sound.play('click');
      this._changelogOpen = false;
      this.changelogScreen.classList.add('is-hidden');
      this.changelogScreen.setAttribute('aria-hidden', 'true');
    }

    openRules() {
      if (!this.rulesScreen) return;
      SA.Sound.play('click');
      this._rulesOpen = true;
      this.rulesScreen.classList.remove('is-hidden');
      this.rulesScreen.setAttribute('aria-hidden', 'false');
      this._navEnsure();
    }

    closeRules() {
      if (!this.rulesScreen) return;
      SA.Sound.play('click');
      this._rulesOpen = false;
      this.rulesScreen.classList.add('is-hidden');
      this.rulesScreen.setAttribute('aria-hidden', 'true');
    }

    openCodex(origin) {
      SA.Sound.play('click');
      this._codexReturn = origin || 'menu';
      this._codexOpen = true;
      this._setCodexTab(this._codexTab || 'all');
      if (this.codex) {
        this.codex.classList.remove('is-hidden');
        this.codex.setAttribute('aria-hidden', 'false');
      }
      this._startSkillDemos();
      this._navEnsure();
    }

    _setCodexTab(tab) {
      const target = ['all', 'player', 'enemy', 'egg'].includes(tab) ? tab : 'all';
      this._codexTab = target;
      if (this.codexTabs) {
        this.codexTabs.forEach((button) => {
          const active = (button.dataset.codexTab || 'all') === target;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-selected', active ? 'true' : 'false');
        });
      }
      if (!this.codex) return;
      this.codex.querySelectorAll('[data-codex-group]').forEach((section) => {
        const group = section.dataset.codexGroup || 'all';
        const keep = target === 'all' || group === target || group === 'footnote';
        section.classList.toggle('is-codex-hidden', !keep);
      });
      const body = this.codex.querySelector('#codex-body');
      if (body) body.scrollTop = 0;
    }

    closeCodex(force) {
      this._codexOpen = false;
      if (!force) SA.Sound.play('click');
      if (this.codex) {
        this.codex.classList.add('is-hidden');
        this.codex.setAttribute('aria-hidden', 'true');
      }
    }

    isCodexOpen() {
      return this._codexOpen;
    }

    // =====================================================================
    // 输入命令
    // =====================================================================
    _navVisible(element) {
      if (!element || element.disabled) return false;
      if (element.closest('.is-hidden, [hidden], [data-nav-skip]')) return false;
      if (element.getAttribute('aria-hidden') === 'true' || element.getAttribute('tabindex') === '-1') return false;
      if (element.tagName === 'INPUT' && element.type === 'hidden') return false;
      // 不只看元素自身：隐藏页签里的控件，其自身 computedStyle 仍可能是 visible。
      let node = element;
      while (node && node !== document.body && node !== document.documentElement) {
        const style = window.getComputedStyle(node);
        if (style.display === 'none' || style.pointerEvents === 'none') return false;
        node = node.parentElement;
      }
      const rect = element.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2;
    }

    _navRoot() {
      const visible = (element) => element && !element.classList.contains('is-hidden') && element.getAttribute('aria-hidden') !== 'true';
      if (visible(this.devLiveScreen)) return this.devLiveScreen;
      if (visible(this.settingsScreen)) return this.settingsScreen;
      if (visible(this.codex)) return this.codex;
      if (visible(this.changelogScreen)) return this.changelogScreen;
      if (visible(this.rulesScreen)) return this.rulesScreen;
      if (visible(this.perkScreen)) return this.perkScreen;
      if (visible(this.pauseScreen)) return this.pauseScreen;
      if (visible(this.gameoverScreen)) return this.gameoverScreen;
      if (visible(this.menu)) return this.menu;
      return null;
    }

    _navItems(root) {
      if (!root) return [];
      const selector = 'button:not([disabled]), [role="button"]:not([aria-disabled="true"]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';
      const all = Array.from(root.querySelectorAll(selector)).filter((element) => !element.closest('[data-nav-skip]'));
      // 只返回当前真实可见的控件。WebView2 在后台可能把所有 rect 读成 0，
      // 这时宁可为空并等 _navEnsure 重试，也不要把隐藏区块里的控件选进来。
      return all.filter((element) => this._navVisible(element));
    }

    _navDefault(root) {
      if (root === this.menu) return root.querySelector('#btn-start');
      if (root === this.settingsScreen) return root.querySelector('#setting-resolution-options button.is-active') || root.querySelector('#btn-settings-close');
      if (root === this.codex) return root.querySelector('#codex-tabs button.is-active') || root.querySelector('#btn-codex-close');
      if (root === this.changelogScreen) return root.querySelector('#btn-changelog-close');
      if (root === this.rulesScreen) return root.querySelector('#btn-rules-close');
      if (root === this.devLiveScreen) return root.querySelector('#btn-dev-live-apply');
      return this._navItems(root)[0] || null;
    }

    _navSetFocus(element, scroll) {
      if (this._navFocusEl && this._navFocusEl !== element) this._navFocusEl.classList.remove('is-nav-focus');
      this._navFocusEl = element || null;
      if (!element) return;
      element.classList.add('is-nav-focus');
      if (scroll !== false) {
        try { element.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* noop */ }
      }
    }

    _navEnsure() {
      const root = this._navRoot();
      if (!root) return null;
      const items = this._navItems(root);
      if (!items.length) {
        // 面板刚从 display:none 打开时，浏览器还没完成布局；下一帧再取一次。
        if (!this._navEmptyRetry) {
          this._navEmptyRetry = true;
          setTimeout(() => {
            this._navEmptyRetry = false;
            this._navEnsure();
          }, 30);
        }
        return null;
      }
      this._navEmptyRetry = false;
      if (this._navFocusEl && items.includes(this._navFocusEl)) return this._navFocusEl;
      const target = this._navDefault(root) || items[0] || null;
      this._navSetFocus(target, false);
      return target;
    }

    _navMove(direction) {
      const root = this._navRoot();
      if (!root) return false;
      const items = this._navItems(root);
      if (!items.length) return false;
      let current = this._navEnsure();
      if (!current) {
        current = items[0];
        this._navSetFocus(current, false);
      }
      if (!current) return false;
      if (current.tagName === 'SELECT' && (direction === 'left' || direction === 'right')) {
        const step = direction === 'left' ? -1 : 1;
        const next = Math.max(0, Math.min(current.options.length - 1, current.selectedIndex + step));
        if (next !== current.selectedIndex) {
          current.selectedIndex = next;
          current.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return true;
      }
      if (current.tagName === 'INPUT' && (current.type === 'range' || current.type === 'number') && (direction === 'left' || direction === 'right')) {
        const step = Number(current.step) || 1;
        const min = current.min !== '' ? Number(current.min) : -Infinity;
        const max = current.max !== '' ? Number(current.max) : Infinity;
        current.value = String(Math.max(min, Math.min(max, Number(current.value) + (direction === 'left' ? -step : step))));
        current.dispatchEvent(new Event('input', { bubbles: true }));
        current.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      const currentRect = current.getBoundingClientRect();
      const cx = currentRect.left + currentRect.width / 2;
      const cy = currentRect.top + currentRect.height / 2;
      const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      let best = null;
      let bestScore = Infinity;
      items.forEach((element) => {
        if (element === current) return;
        const rect = element.getBoundingClientRect();
        const ex = rect.left + rect.width / 2;
        const ey = rect.top + rect.height / 2;
        const ox = ex - cx;
        const oy = ey - cy;
        const primary = dx ? ox * dx : oy * dy;
        const cross = dx ? Math.abs(oy) : Math.abs(ox);
        if (primary < 3) return;
        const score = primary + cross * 1.35;
        if (score < bestScore) {
          bestScore = score;
          best = element;
        }
      });
      if (best) {
        this._navSetFocus(best);
        return true;
      }
      // 到达边缘就停住；不要跨栏回绕到第一项，避免“过度选择”。
      return false;
    }

    _navActivate() {
      const root = this._navRoot();
      if (!root) return false;
      const items = this._navItems(root);
      let target = this._navEnsure();
      if (!target) {
        target = items[0] || null;
        if (target) this._navSetFocus(target, false);
      }
      if (!target) return false;
      if (target.tagName === 'INPUT' && (target.type === 'text' || target.type === 'number')) {
        target.focus({ preventScroll: true });
        return true;
      }
      if (target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
        target.focus({ preventScroll: true });
      }
      target.click();
      return true;
    }

    _navBack() {
      if (this.devLiveScreen && !this.devLiveScreen.classList.contains('is-hidden')) {
        this.closeDeveloperLive();
        return true;
      }
      if (this.settingsScreen && !this.settingsScreen.classList.contains('is-hidden')) {
        this.closeSettings();
        return true;
      }
      if (this._codexOpen) {
        this.closeCodex();
        return true;
      }
      if (this.changelogScreen && !this.changelogScreen.classList.contains('is-hidden')) {
        this.closeChangelog();
        return true;
      }
      if (this.rulesScreen && !this.rulesScreen.classList.contains('is-hidden')) {
        this.closeRules();
        return true;
      }
      if (this.pauseScreen && !this.pauseScreen.classList.contains('is-hidden') && this.game && this.game.state === 'paused') {
        this.game.resume();
        return true;
      }
      return false;
    }

    _navHandle(name) {
      const root = this._navRoot();
      if (!root) return false;
      if (name === 'back' || name === 'pause') {
        if (root === this.menu) return name === 'pause';
        return this._navBack();
      }
      if (name === 'tabPrev' || name === 'tabNext') {
        if (root === this.codex) {
          const tabs = Array.from(root.querySelectorAll('#codex-tabs [data-codex-tab]'));
          if (tabs.length) {
            const index = Math.max(0, tabs.findIndex((tab) => tab.classList.contains('is-active')));
            const next = (index + (name === 'tabNext' ? 1 : -1) + tabs.length) % tabs.length;
            this._setCodexTab(tabs[next].dataset.codexTab);
            this._navSetFocus(tabs[next]);
          }
        }
        return true;
      }
      if (name === 'up' || name === 'down' || name === 'left' || name === 'right') return this._navMove(name);
      if (name === 'confirm') return this._navActivate();
      return false;
    }

    handleCommand(name) {
      if (name === 'hidden') {
        if (this.game.state === 'playing') this.game.pause();
        return;
      }
      if (this.game && this.game.state === 'perk') {
        if (name === 'left' || name === 'up') this._movePerkSelection(-1);
        else if (name === 'right' || name === 'down') this._movePerkSelection(1);
        else if (name === 'confirm') this._choosePerkSelection();
        return;
      }
      if (this._navHandle(name)) return;
      if (name === 'ultimatePress') {
        if (this.game.state === 'playing') {
          this.game.beginUltimatePress();
        } else if (this.game.state === 'over' || this.game.state === 'won' || this.game.state === 'paused') {
          this.startGame();
        }
        return;
      }
      if (name === 'ultimateRelease') {
        if (this.game.state === 'playing') this.game.endUltimatePress();
        return;
      }
      if (name === 'mute') {
        this.toggleSound();
        return;
      }
      if (name === 'pause') {
        if (this.game.state === 'playing' || this.game.state === 'paused') this.game.togglePause();
        return;
      }
      if (name === 'restart') {
        if (this.game.state === 'playing' || this.game.state === 'paused' || this.game.state === 'over' || this.game.state === 'won') this.startGame();
        return;
      }
      if (name === 'confirm') {
        if (this.game.state === 'menu') this.startGame();
        else if (this.game.state === 'over' || this.game.state === 'won') this.startGame();
        else if (this.game.state === 'paused') this.game.resume();
      }
    }

    // =====================================================================
    // 音效 / 全屏
    // =====================================================================
    toggleSound() {
      SA.Sound.init();
      const muted = SA.Sound.toggle();
      this._updateSoundButtons(muted);
      if (!muted) SA.Sound.play('buff');
    }

    _updateSoundButtons(muted) {
      const isMuted = muted == null ? SA.Sound.muted : muted;
      $$('.js-sound-button').forEach((button) => {
        button.classList.toggle('is-muted', isMuted);
        button.setAttribute('aria-label', isMuted ? '开启音效' : '关闭音效');
        button.title = isMuted ? '开启音效' : '关闭音效';
      });
    }

    toggleFullscreen() {
      const doc = document;
      const root = doc.documentElement;
      const isFull = !!(doc.fullscreenElement || doc.webkitFullscreenElement);
      try {
        if (!isFull) {
          const request = root.requestFullscreen || root.webkitRequestFullscreen;
          if (request) request.call(root).catch(() => {});
        } else {
          const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
          if (exit) exit.call(doc);
        }
      } catch (err) {
        /* fullscreen is optional */
      }
    }

    _updateFullscreenButtons() {
      const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
      $$('.js-fullscreen-button').forEach((button) => {
        button.classList.toggle('is-active', isFull);
        button.setAttribute('aria-label', isFull ? '退出全屏' : '全屏');
      });
    }

    // =====================================================================
    // 每帧 / 低频 HUD 更新
    // =====================================================================
    update(game, dt) {
      this._updateFpsMonitor(game);
      this._updateWorldEventHud(game);
      this._feedAccumulator += dt;
      if (this._feedAccumulator > 0.2) {
        this._feedAccumulator = 0;
        this._pruneKillFeed();
      }
      if (game.state === 'playing' || game.state === 'dying') {
        this._hudAccumulator += dt;
        if (this._hudAccumulator >= CFG.ui.hudRefresh) {
          this._hudAccumulator = 0;
          this.updateHud(game, false);
        }
      }
    }

    updateHud(game, force) {
      this._updateFinalHunt(game);
      this._updateUltimateHud(game);
      const player = game.player;
      if (!player || !this.hud) return;
      if (!force && this._lastState === 'menu') return;
      // 兜底：游玩中触控层若因任何 overlay 关闭时序而丢失，HUD 刷新时自动恢复。
      if (SA.IS_MOBILE && game.state === 'playing' && this.touchUi && !this.touchUi.classList.contains('is-visible')) {
        this._setTouchVisible(true);
        this.app.dataset.state = 'playing';
      }
      if (this.scoreEl) this.scoreEl.textContent = U.formatScore(player.score);
      if (this.rankEl) this.rankEl.textContent = `#${game.getPlayerRank()}`;
      if (this.lengthEl) this.lengthEl.textContent = String(player.displayLength);
      if (this.killsEl) this.killsEl.textContent = String(player.kills);
      if (this.timerEl) this.timerEl.textContent = U.formatTime(game.runElapsed);
      if (this.zoneEl) {
        const themeNames = ['泥土地', '草地', '森林', '精灵之森', '火山', '海洋', '赛博世界', '动态宇宙'];
        const themeName = themeNames[Math.max(0, Math.min(7, player.evolutionStage || 0))];
        this.zoneEl.textContent = `${themeName} · ${this._getZoneLabel(player)}`;
      }
      this._updateBoostHud(player);
      this._updateEvolutionHud(player);
      this._updateSatietyHud(player);
      this._updatePerkTray(player);
      // 积分榜与 HUD 同步刷新，保证名次和分数实时一致。
      this._renderLeaderboard(game);
      this._renderBuffs(player);
    }

    _getZoneLabel(player) {
      let nearest = null;
      let best = Infinity;
      for (let i = 0; i < SA.WORLD_ZONES.length; i += 1) {
        const zone = SA.WORLD_ZONES[i];
        const x = CFG.world.width * zone.x;
        const y = CFG.world.height * zone.y;
        const d = U.dist(player.x, player.y, x, y);
        if (d < best) {
          best = d;
          nearest = zone;
        }
      }
      return nearest ? nearest.name : '蛇域';
    }

    _updateUltimateHud(game) {
      if (!this.ultimateButton) return;
      const info = game && game.getUltimateInfo ? game.getUltimateInfo() : null;
      if (!info) {
        this.ultimateButton.classList.add('is-hidden');
        return;
      }
      const atomic = !!info.atomic;
      const charging = info.state === 'charging';
      const firing = atomic && info.state === 'firing';
      const mobile = !!SA.IS_MOBILE;
      this.ultimateButton.classList.remove('is-hidden');
      this.ultimateButton.style.setProperty('--ult', info.color || '#58f0b0');
      this.ultimateButton.classList.toggle('is-ready', !!info.ready || charging);
      this.ultimateButton.classList.toggle('is-charging', charging);
      this.ultimateButton.classList.toggle('is-fire', info.id === 'tail');
      this.ultimateButton.disabled = false;
      this.ultimateButton.setAttribute('aria-disabled', (!info.ready && !charging && !firing).toString());
      if (this.ultimateOrb) this.ultimateOrb.textContent = info.glyph || '终';
      if (this.ultimateName) this.ultimateName.textContent = info.name;
      if (this.ultimateState) {
        const remain = Math.max(0, info.remaining || 0);
        if (firing) {
          this.ultimateState.textContent = `原子吐息 · 剩余 ${Math.max(0, info.beamTime || 0).toFixed(1)}s`;
        } else if (charging) {
          this.ultimateState.textContent = `蓄力 ${Math.round((info.charge || 0) * 100)}% · 松开释放`;
        } else if (info.windup > 0) {
          this.ultimateState.textContent = '龙威蓄势…';
        } else if (remain > 0.1) {
          this.ultimateState.textContent = `冷却 ${remain.toFixed(1)}s · ${info.tier || 'I'}阶`;
        } else if (mobile) {
          this.ultimateState.textContent = info.id === 'tail' ? '按住蓄力 · 松开释放' : '点击释放';
        } else if (atomic) {
          this.ultimateState.textContent = `按住 ${this._keyLabel(this.controlSettings.ultimateKey)} / 右键蓄力 · ${info.tier || 'I'}阶`;
        } else {
          this.ultimateState.textContent = `按 ${this._keyLabel(this.controlSettings.ultimateKey)} / 右键 · ${info.tier || 'I'}阶`;
        }
      }
      if (this.ultimateProgress) {
        let pct = 0;
        if (firing) pct = Math.max(0, Math.min(1, (info.beamTime || 0) / Math.max(0.1, info.maxDuration || 5))) * 100;
        else if (charging) pct = Math.max(0, Math.min(1, info.charge || 0)) * 100;
        else {
          const total = Math.max(1, info.cooldown || 30);
          pct = Math.max(0, Math.min(1, 1 - (info.remaining || 0) / total)) * 100;
        }
        this.ultimateProgress.style.width = `${pct.toFixed(1)}%`;
      }
    }

    _showUltimateBanner(name, desc) {
      if (!this.ultimateBanner) return;
      this.ultimateBanner.classList.remove('is-hidden');
      if (this.ultimateBannerName) this.ultimateBannerName.textContent = name || '神龙终极';
      if (this.ultimateBannerDesc) this.ultimateBannerDesc.textContent = desc || '';
      if (this._ultimateBannerTimer) clearTimeout(this._ultimateBannerTimer);
      this._ultimateBannerTimer = setTimeout(() => {
        this.ultimateBanner.classList.add('is-hidden');
        this._ultimateBannerTimer = null;
      }, 2200);
    }

    onUltimateStart(player, def, tier) {
      const label = tier ? `${tier.label}阶` : '';
      const cd = this.game && this.game.ultimates && player
        ? this.game.ultimates.cooldownFor(player, tier)
        : (tier ? tier.cd : 30);
      const cdText = Number.isFinite(cd) ? (Math.round(cd * 10) / 10).toString() : '30';
      this._showUltimateBanner('龙脉终极 · ' + (def ? def.name : ''), `${label} · 冷却 ${cdText} 秒；强度随进化提升`);
      this.toast('龙脉终极', `${def ? def.name : ''} · ${label} · 冷却 ${cdText} 秒`, {
        tone: 'kill', glyph: def ? def.glyph : '终', color: def ? def.color : '#ffd66a', duration: 3000,
      });
      if (navigator.vibrate) { try { navigator.vibrate([40, 30, 60, 30, 100]); } catch (err) { /* noop */ } }
    }

    onUltimateCast(player, def, tier) {
      const label = tier ? `${tier.label}阶` : '';
      this._showUltimateBanner(def ? def.name : '龙脉终极', `${label} · 范围与威力已随进化强化`);
      if (navigator.vibrate) { try { navigator.vibrate([90, 40, 120, 30, 160]); } catch (err) { /* noop */ } }
    }

    onAtomicChargeStart(player, tier) {
      this._showUltimateBanner('原子吐息 · ' + (tier ? tier.label + '阶' : ''), '按住终极键蓄力，松开释放；单次最多5秒');
      if (navigator.vibrate) { try { navigator.vibrate([30, 40, 50]); } catch (err) { /* noop */ } }
    }

    onAtomicRelease(player, tier, duration) {
      this._showUltimateBanner('原子吐息', `${tier ? tier.label + '阶' : ''} · 持续 ${duration.toFixed(1)} 秒 · 核能临界`);
      if (navigator.vibrate) { try { navigator.vibrate([80, 30, 120, 40, 180]); } catch (err) { /* noop */ } }
    }

    onAtomicCancel(player) {
      this.toast('蓄力取消', '蓄力不足，未释放原子吐息；不进入冷却', {
        tone: 'buff', glyph: '原', color: '#8fe6ff', duration: 1800,
      });
    }

    onAtomicEnd(player) {
      this.toast('原子吐息', '核能光柱结束，重新积蓄龙威', {
        tone: 'buff', glyph: '原', color: '#ffd76a', duration: 1700,
      });
    }

    _updateFinalHunt(game) {
      if (!this.finalHunt || !this.finalHuntCount) return;
      const remaining = game && game.aliveNpcs ? game.aliveNpcs.length : 0;
      const active = game && game.state === 'playing' && remaining > 0 && remaining <= 3;
      this.finalHunt.classList.toggle('is-hidden', !active);
      if (!active) {
        if (remaining === 0) this._finalHuntAnnounced = false;
        return;
      }
      this.finalHuntCount.textContent = String(remaining);
      if (!this._finalHuntAnnounced) {
        this._finalHuntAnnounced = true;
        this.toast('最后猎杀开启', `猎场仅剩 ${remaining} 只小蛇；方向指针已锁定全部目标`, {
          tone: 'kill', glyph: '猎', color: '#ffd66a', duration: 5200,
        });
        if (navigator.vibrate) { try { navigator.vibrate([50, 30, 80, 30, 120]); } catch (err) { /* noop */ } }
      }
    }

    _updateBoostHud(player) {
      if (!player || !player.isPlayer) return;
      const max = Math.max(1, player.staminaMax || CFG.player.staminaMax || 100);
      const ratio = U.clamp01((player.stamina || 0) / max);
      const pct = ratio * 100;
      const seconds = ratio * max / Math.max(1, CFG.player.staminaDrain || 10);
      const cost = player.getBoostScoreCost ? player.getBoostScoreCost() : (CFG.player.boostScoreByStage ? CFG.player.boostScoreByStage[0] : 55);
      if (this.boostStaminaFill) this.boostStaminaFill.style.width = `${pct.toFixed(1)}%`;
      if (this.mobileStaminaFill) this.mobileStaminaFill.style.width = `${pct.toFixed(1)}%`;
      if (this.boostStaminaValue) this.boostStaminaValue.textContent = `${Math.round(pct)}% · ${seconds.toFixed(1)}s`;
      if (this.boostCostValue) this.boostCostValue.textContent = `−${cost} 分/秒`;
      if (this.boostButton) {
        const low = ratio < 0.22 || player.score < cost * 0.25;
        this.boostButton.classList.toggle('is-low', low);
        this.boostButton.classList.toggle('is-boosting', !!player.boosting);
        this.boostButton.style.setProperty('--stamina', `${(pct * 3.6).toFixed(1)}deg`);
      }
    }

    _updateEvolutionHud(player) {
      if (!this.evoHud || !player || !player.isPlayer) return;
      const info = player.getEvolutionInfo ? player.getEvolutionInfo() : null;
      if (!info) return;
      const D = CFG.dragon;
      const skin = info.skin;
      const name = skin ? skin.name : '蛇';
      const ultimate = this.game && this.game.getUltimateInfo ? this.game.getUltimateInfo() : null;
      const peakDragon = info.stage >= 5;
      const godTag = info.trueGod ? '真神 · ' : '';
      let stageText = `${name} · ${info.stageName}`;
      let fill = U.clamp01(info.progress) * 100;
      let nextText = info.next == null ? '身体最终形态' : `下一形 ${U.formatScore(info.next)}`;
      const atomicCharging = ultimate && ultimate.atomic && ultimate.state === 'charging';
      const atomicFiring = ultimate && ultimate.atomic && ultimate.state === 'firing';
      if (ultimate) {
        if (atomicCharging) {
          stageText = `${name} · ${godTag}原子吐息蓄力`;
          fill = U.clamp01(ultimate.charge) * 100;
          nextText = `蓄力 ${Math.round(fill)}% · 松开释放`;
        } else if (atomicFiring) {
          stageText = `${name} · ${godTag}原子吐息`;
          fill = U.clamp01(ultimate.beamTime / Math.max(0.1, ultimate.maxDuration)) * 100;
          nextText = `核能持续 ${ultimate.beamTime.toFixed(1)}s`;
        } else {
          stageText = `${name} · ${godTag}${ultimate.name} ${ultimate.tier}阶`;
          const total = Math.max(1, ultimate.cooldown || 30);
          fill = ultimate.remaining > 0 ? U.clamp01(1 - ultimate.remaining / total) * 100 : 100;
          nextText = ultimate.remaining > 0.1
            ? `冷却 ${ultimate.remaining.toFixed(1)}s · ${ultimate.tier}阶`
            : ultimate.atomic ? `按住 ${this._keyLabel(this.controlSettings.ultimateKey)} / 右键蓄力 · ${ultimate.tier}阶` : `按 ${this._keyLabel(this.controlSettings.ultimateKey)} / 右键释放 · ${ultimate.tier}阶`;
        }
      }
      if (info.trueGod && !atomicCharging && !atomicFiring) nextText = '真神裁决 · 任意技能击杀永久抹除 NPC';
      this.evoHud.classList.toggle('is-dragon', info.stage >= 5);
      this.evoHud.classList.toggle('is-truegod', !!info.trueGod);
      this.evoHud.classList.toggle('is-awakened', info.awakening > 0);
      this.evoHud.classList.toggle('is-charging', !!atomicCharging || (!ultimate && !!player.breathCharging));
      this.evoHud.classList.toggle('is-breathing', !!atomicFiring || (!ultimate && !!player.breathActive));
      this.evoHud.classList.toggle('is-empty', peakDragon && !ultimate && !player.breathActive);
      if (this.evoStage) this.evoStage.textContent = stageText;
      if (this.evoAwaken) {
        this.evoAwaken.textContent = info.awakening > 0
          ? `${info.awakeningName} ${info.awakeningLabel}`
          : '未觉醒';
      }
      if (this.evoNext) this.evoNext.textContent = nextText;
      if (this.evoGoal) {
        const trueRemain = Math.max(0, 100000 - player.score);
        let goalLabel = '真神裁决';
        let goalValue = '任意技能永久抹除';
        let goalFill = info.trueGod ? 100 : U.clamp01(player.score / 100000) * 100;
        if (!info.trueGod && info.awakeningNext != null) {
          goalLabel = '距觉醒';
          goalValue = U.formatScore(Math.max(0, info.awakeningNext - player.score));
          goalFill = U.clamp01(player.score / Math.max(1, info.awakeningNext)) * 100;
        } else if (!info.trueGod) {
          goalLabel = '距真神';
          goalValue = U.formatScore(trueRemain);
        }
        if (this.evoGoalLabel) this.evoGoalLabel.textContent = goalLabel;
        if (this.evoGoalValue) this.evoGoalValue.textContent = goalValue;
        if (this.evoGoalFill) this.evoGoalFill.style.width = `${Math.max(0, Math.min(100, goalFill)).toFixed(1)}%`;
        this.evoGoal.classList.toggle('is-truegod', !!info.trueGod);
      }
      if (this.evoFill) this.evoFill.style.width = `${Math.max(0, Math.min(100, fill)).toFixed(1)}%`;
      if (this.evoHud) {
        this.evoHud.title = ultimate
          ? `${ultimate.name} · ${ultimate.tier}阶；觉醒 ${info.awakeningName} ${info.awakeningLabel}；身体下一形 ${info.next == null ? 'MAX' : U.formatNumber(info.next)} 分`
          : `龙躯 ${info.stageName}；觉醒 ${info.awakeningName} ${info.awakeningLabel}；下一形 ${info.next == null ? 'MAX' : U.formatNumber(info.next)} 分`;
      }
    }

    _updateSatietyHud(player) {
      if (!this.satietyHud || !player || !player.isPlayer) return;
      const max = player.satietyMax || CFG.hunger.max;
      const ratio = U.clamp01(player.satiety / max);
      const pct = ratio * 100;
      const noFood = player.noFoodTime || 0;
      const grace = CFG.hunger.graceTime + (player.perkMods ? player.perkMods.graceBonus || 0 : 0);
      // 0.34：断食掉分改为按积分比例，HUD 必须同步算这一份，否则显示的数字会和实际不符。
      const hungerPct = CFG.hunger.scoreDrainPct || 0;
      const rawDrain = hungerPct > 0
        ? Math.min(CFG.hunger.scoreDrainMax || Infinity, (player.score || 0) * hungerPct)
        : CFG.hunger.scoreDrain;
      const starvationRate = Math.round(rawDrain * (player.perkMods ? player.perkMods.hungerMul || 1 : 1));
      const starving = noFood >= grace;
      if (this.satietyFill) this.satietyFill.style.width = `${pct.toFixed(1)}%`;
      if (this.satietyValue) this.satietyValue.textContent = starving ? `−${starvationRate}/s` : `${Math.max(0, grace - noFood).toFixed(1)}s`;
      const low = starving || ratio < CFG.hunger.warn;
      const critical = starving || ratio < CFG.hunger.warn * 0.5;
      this.satietyHud.classList.toggle('is-low', low);
      this.satietyHud.classList.toggle('is-critical', critical);
      if (this.satietyLabel) this.satietyLabel.textContent = starving ? '断食' : '饱食';
      if (this.satietyHud) this.satietyHud.title = starving
        ? `连续未进食：每秒流失 ${starvationRate} 积分，身体随积分缩短`
        : `距断食 ${(grace - noFood).toFixed(1)} 秒`;
      if (this.scorePanel) this.scorePanel.classList.toggle('is-starving', starving);
    }

    _tryEnterLandscape() {
      if (!SA.IS_MOBILE || !document.documentElement) return;
      const root = document.documentElement;
      const full = !!(document.fullscreenElement || document.webkitFullscreenElement);
      const lock = () => {
        try {
          if (screen.orientation && screen.orientation.lock) {
            const p = screen.orientation.lock('landscape');
            if (p && p.catch) p.catch(() => {});
          }
        } catch (err) { /* noop */ }
      };
      if (full) {
        lock();
        return;
      }
      try {
        const request = root.requestFullscreen || root.webkitRequestFullscreen;
        if (request) {
          const p = request.call(root);
          if (p && p.then) p.then(lock).catch(() => {});
        }
      } catch (err) {
        /* 方向锁不是所有浏览器都支持，保持竖屏提示即可 */
      }
    }

    _renderLeaderboard(game) {
      if (!this.leaderboard) return;
      const board = game.getLeaderboard();
      let shown = board;
      if (SA.IS_MOBILE) {
        shown = board.slice(0, 4);
        if (!shown.some((entry) => entry.isPlayer)) {
          const playerEntry = board.find((entry) => entry.isPlayer);
          if (playerEntry) shown = shown.concat([playerEntry]);
        }
      }
      const signature = shown
        .map((entry) => `${entry.name}:${entry.score}:${entry.isPlayer ? 1 : 0}:${entry.rank}`)
        .join('|');
      if (this.lbCount) this.lbCount.textContent = `${board.length} LIVE`;
      if (signature === this._lastLeaderboardSignature) return;
      this._lastLeaderboardSignature = signature;
      this.leaderboard.innerHTML = shown
        .map((entry) => {
          const name = U.escapeHtml(entry.name || (entry.isPlayer ? '你' : '无名之蛇'));
          return `<li class="lb-row${entry.isPlayer ? ' is-player' : ''}${entry.rank === 1 ? ' is-leader' : ''}">
            <span class="lb-rank">${String(entry.rank).padStart(2, '0')}</span>
            <span class="lb-dot" style="--dot:${entry.color}"></span>
            <span class="lb-name">${name}</span>
            <span class="lb-score">${U.formatScore(entry.score)}</span>
          </li>`;
        })
        .join('');
    }

    _renderBuffs(player) {
      if (!this.buffTray) return;
      const entries = player.getActiveBuffEntries();
      const signature = entries
        .map((entry) => `${entry.def.id}:${Math.ceil(entry.remaining * 5)}`)
        .join('|');
      if (signature === this._lastBuffSignature) return;
      this._lastBuffSignature = signature;
      if (!entries.length) {
        this.buffTray.innerHTML = '';
        return;
      }
      this.buffTray.innerHTML = entries.map((entry) => {
        const def = entry.def;
        const pct = U.clamp01(entry.remaining / def.duration) * 100;
        return `<div class="buff-chip ${def.kind}" style="--bc:${def.color};--bg:${U.rgba(def.color, 0.1)}" title="${U.escapeHtml(def.name)} · ${U.escapeHtml(def.description)}">
          <span class="buff-glyph">${def.glyph}</span>
          <span class="buff-meta"><b>${U.escapeHtml(def.short)}</b><small>${entry.remaining.toFixed(1)}s</small></span>
          <i class="buff-timer" style="width:${pct.toFixed(1)}%"></i>
        </div>`;
      }).join('');
    }

    _updatePauseData(game) {
      const player = game.player;
      if (!player) return;
      const set = (id, value) => {
        const el = $(id);
        if (el) el.textContent = value;
      };
      set('#pause-score', U.formatNumber(player.score));
      set('#pause-rank', `#${game.getPlayerRank()}`);
      set('#pause-length', String(player.displayLength));
      set('#pause-time', U.formatTime(game.runElapsed));
      if (this.pauseBuffs) {
        const entries = player.getActiveBuffEntries();
        if (!entries.length) {
          this.pauseBuffs.innerHTML = '<span class="muted-copy">没有激活中的增益</span>';
        } else {
          this.pauseBuffs.innerHTML = entries.map((entry) => {
            const def = entry.def;
            return `<span class="mini-buff" style="--bc:${def.color};--bg:${U.rgba(def.color, 0.1)}"><b>${def.glyph}</b>${U.escapeHtml(def.name)} <small>${Math.ceil(entry.remaining)}s</small></span>`;
          }).join('');
        }
      }
    }

    onWorldEvent(event, phase) {
      if (!event) return;
      const isKing = event.kind === 'snakeKing';
      const title = phase === 'start'
        ? (isKing ? '蛇王降临' : '食物潮')
        : (isKing ? (event.reason === 'beheaded' ? '蛇王伏诛' : '蛇王自爆') : '食物潮退去');
      const color = isKing ? '#ffd66a' : '#74f0a8';
      const glyph = isKing ? '王' : '潮';
      if (this.toast) {
        const text = phase === 'start'
          ? (isKing ? '限时精英出现 · 斩首得高分，超时自爆成食物' : '随机海域爆发食物潮 · 地图已标记')
          : (isKing ? (event.reason === 'beheaded' ? '蛇王已被斩首，尸体化作高分食物' : '蛇王未被斩首，自爆成大量食物') : '食物潮已结束');
        this.toast(title, text, { tone: isKing ? 'warning' : 'info', glyph, color, duration: 3600 });
      }
      if (!this.worldEventsEl) return;
      const key = `${event.kind}`;
      if (phase === 'start') {
        const old = this._worldEventNodes.find((item) => item.key === key);
        if (old) old.el.remove();
        const card = document.createElement('div');
        card.className = `world-event-card ${isKing ? 'is-king' : 'is-tide'}`;
        card.innerHTML = `<span class="we-glyph">${glyph}</span><span class="we-copy"><b>${title}</b><small>${isKing ? '限时精英 · 斩首或等待自爆' : '随机区域 · 大量食物'}</small></span><span class="we-time">--</span>`;
        this.worldEventsEl.appendChild(card);
        this._worldEventNodes = this._worldEventNodes.filter((item) => item.key !== key);
        this._worldEventNodes.push({ key, el: card });
      } else {
        const node = this._worldEventNodes.find((item) => item.key === key);
        if (node) {
          node.el.classList.add('is-ending');
          node.el.querySelector('.we-time').textContent = title;
          node.el.querySelector('small').textContent = isKing ? '事件结束' : '潮汐结束';
          setTimeout(() => node.el.remove(), 2600);
          this._worldEventNodes = this._worldEventNodes.filter((item) => item !== node);
        }
      }
    }

    _updateWorldEventHud(game) {
      if (!this._worldEventNodes.length) return;
      for (const item of this._worldEventNodes) {
        const event = item.key === 'snakeKing' ? game.snakeKing : game.foodTide;
        const timeEl = item.el.querySelector('.we-time');
        if (!timeEl) continue;
        if (!event) { timeEl.textContent = '--'; continue; }
        const remaining = item.key === 'snakeKing' ? event.eventTimeLeft : event.timeLeft;
        timeEl.textContent = `${Math.max(0, remaining || 0).toFixed(1)}s`;
      }
    }

    // =====================================================================
    // 击杀播报 / 提示
    // =====================================================================
    onKill(info) {
      if (!info || !info.victim) return;
      const expires = performance.now() + CFG.ui.killFeedLifetime * 1000;
      const killerName = info.killer ? info.killer.name : '蛇域';
      const victimName = info.victim.name;
      this._killEntries.unshift({
        info,
        expires,
        html: `<li class="kill-row${info.isPlayerKill ? ' is-player-kill' : ''}${info.isPlayerDown ? ' is-player-down' : ''}${info.permanent ? ' is-permanent' : ''}">
          <span class="kill-actor" style="color:${info.killer ? info.killer.palette.base : '#9bb9ac'}">${U.escapeHtml(killerName)}</span>
          <span class="kill-verb">${U.escapeHtml(info.causeLabel || '绞杀')}</span>
          ${info.permanent ? '<span class="kill-permanent">永久</span>' : ''}
          <span class="kill-victim" style="color:${info.victim.palette.base}">${U.escapeHtml(victimName)}</span>
        </li>`,
      });
      this._killEntries = this._killEntries.slice(0, 4);
      this._renderKillFeed();
      this._lastLeaderboardSignature = '';
      this.updateHud(this.game, false);
      if (info.isPlayerKill) {
        this.toast(info.trueGodKill ? '真神裁决' : '斩首成功', info.trueGodKill
          ? `${info.victim.name} 被永久抹除 · +${Math.round(info.bonus)} 积分`
          : `${info.victim.name} · +${Math.round(info.bonus)} 积分`, {
          tone: 'kill',
          glyph: info.trueGodKill ? '真' : '斩',
          color: info.trueGodKill ? '#fff0b0' : '#ffd56c',
          duration: info.trueGodKill ? 3200 : 1900,
        });
      }
    }

    _renderKillFeed() {
      if (!this.killFeed) return;
      this.killFeed.innerHTML = this._killEntries.map((entry) => entry.html).join('');
    }

    _pruneKillFeed() {
      if (!this._killEntries.length) return;
      const now = performance.now();
      const before = this._killEntries.length;
      this._killEntries = this._killEntries.filter((entry) => entry.expires > now);
      if (this._killEntries.length !== before) this._renderKillFeed();
    }

    _clearKillFeed() {
      this._killEntries = [];
      if (this.killFeed) this.killFeed.innerHTML = '';
    }

    onBuff(snake, def) {
      if (!snake || !snake.isPlayer || !def) return;
      const tone = def.kind === 'debuff' ? 'debuff' : 'buff';
      this.toast(
        `${def.name} · ${def.short}`,
        def.kind === 'debuff' ? `诅咒降临 · ${def.tip}` : def.tip,
        {
          tone,
          glyph: def.glyph,
          color: def.color,
          duration: 2100,
        }
      );
    }

    onPlayerDown() {
      this._setTouchVisible(false);
      this._lastState = 'dying';
    }

    toast(title, subtitle, options) {
      const item = {
        title,
        subtitle,
        glyph: (options && options.glyph) || '·',
        color: (options && options.color) || '#9fffe1',
        tone: (options && options.tone) || 'info',
        duration: (options && options.duration) || CFG.ui.toastLifetime * 1000,
      };
      this._toastQueue.push(item);
      if (this._toastQueue.length > 4) this._toastQueue.shift();
      if (!this._toastActive) this._showNextToast();
    }

    _showNextToast() {
      if (!this.toastEl) {
        this._toastActive = false;
        return;
      }
      const item = this._toastQueue.shift();
      if (!item) {
        this._toastActive = false;
        this.toastEl.classList.remove('is-visible');
        return;
      }
      this._toastActive = true;
      this.toastEl.innerHTML = `<span class="toast-glyph" style="color:${item.color};border-color:${U.rgba(item.color, 0.4)};background:${U.rgba(item.color, 0.09)}">${U.escapeHtml(item.glyph)}</span>
        <span class="toast-copy"><b>${U.escapeHtml(item.title)}</b><small>${U.escapeHtml(item.subtitle)}</small></span>`;
      this.toastEl.className = `toast is-visible tone-${item.tone}`;
      this.toastEl.style.setProperty('--tc', item.color);
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        if (this.toastEl) this.toastEl.classList.remove('is-visible');
        setTimeout(() => {
          this._toastActive = false;
          this._showNextToast();
        }, 180);
      }, item.duration);
    }

    _clearToast() {
      this._toastQueue = [];
      clearTimeout(this._toastTimer);
      this._toastActive = false;
      if (this.toastEl) this.toastEl.classList.remove('is-visible');
    }

    _clearToasts(immediate) {
      this._clearToast();
      if (immediate && this.toastEl) this.toastEl.innerHTML = '';
    }

    _renderFinalLeaderboard(board) {
      if (!this.gameoverList) return;
      this.gameoverList.innerHTML = (board || []).map((entry) => `<li class="final-row${entry.isPlayer ? ' is-player' : ''}">
        <span class="final-rank">${String(entry.rank).padStart(2, '0')}</span>
        <span class="lb-dot" style="--dot:${entry.color || '#8fbfae'}"></span>
        <span class="final-name">${entry.isPlayer ? '你' : U.escapeHtml(entry.name)}</span>
        <span class="final-kills">${entry.kills} 斩</span>
        <span class="final-score">${U.formatNumber(entry.score)}</span>
      </li>`).join('');
    }

    // =====================================================================
    // 错误
    // =====================================================================
    showRendererRecovery(message) {
      if (!this.recovery) return;
      this.recovery.classList.remove('is-hidden');
      this.recovery.setAttribute('aria-hidden', 'false');
      if (this.recoveryTitle) this.recoveryTitle.textContent = message || '画面正在恢复…';
      if (this.recoveryCopy) this.recoveryCopy.textContent = '显卡上下文暂时中断，猎场状态仍在内存中。正在尝试自动恢复；若长时间未恢复，请点击下方按钮重新载入。';
    }

    hideRendererRecovery() {
      if (!this.recovery) return;
      this.recovery.classList.add('is-hidden');
      this.recovery.setAttribute('aria-hidden', 'true');
    }

    showFatal(message) {
      if (!this.fatal) return;
      this.fatal.hidden = false;
      this.fatal.innerHTML = `<strong>游戏发生异常</strong><pre>${U.escapeHtml(message)}</pre><p>请刷新页面重试。若修改过代码，请打开浏览器控制台查看堆栈。</p>`;
    }
  }

  SA.UI = UI;
})();
