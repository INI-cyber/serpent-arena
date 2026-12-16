/* main.js — 启动入口、全局异常兜底与调试 API。 */
(function () {
  'use strict';

  const SA = window.SA;
  const boot = () => {
    const canvas = document.getElementById('game-canvas');
    const minimap = document.getElementById('minimap');
    if (!canvas) throw new Error('找不到 game-canvas。');

    const input = new SA.Input(canvas, {
      joystick: document.getElementById('joystick'),
      joystickKnob: document.getElementById('joystick-knob'),
      boostButton: document.getElementById('btn-boost'),
    });

    const game = new SA.Game(canvas, minimap, input);
    const ui = new SA.UI(game, input);
    game.attachUI(ui);

    const fail = (message) => {
      try {
        ui.showFatal(message);
      } catch (err) {
        const fallback = document.getElementById('fatal-error');
        if (fallback) {
          fallback.hidden = false;
          fallback.textContent = `游戏发生异常：${message}`;
        }
      }
    };

    let fatalShown = false;
    window.addEventListener('error', (event) => {
      if (fatalShown) return;
      fatalShown = true;
      const message = event.error && event.error.stack
        ? event.error.stack
        : `${event.message || '未知错误'} (${event.filename || ''}:${event.lineno || 0})`;
      console.error('[Serpent Arena]', event.error || event.message);
      fail(message);
    });
    window.addEventListener('unhandledrejection', (event) => {
      if (fatalShown) return;
      fatalShown = true;
      const reason = event.reason && event.reason.stack ? event.reason.stack : String(event.reason);
      console.error('[Serpent Arena] unhandled rejection:', event.reason);
      fail(reason);
    });

    game.showMenu();
    game.startLoop();

    // 调试 / 演示入口（也方便修改后的自动截图与回归检查）：
    // ?autostart=1  跳过主菜单直接开始
    // ?buffs=mini,haste,twin  开局附加指定 buff
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setTimeout(() => {
        game.startRun();
        const buffs = (params.get('buffs') || '').split(',').map((s) => s.trim()).filter(Boolean);
        buffs.forEach((id) => game.giveBuff(id));
      }, 180);
    }

    window.SerpentArena = {
      SA,
      game,
      ui,
      input,
      config: SA.CONFIG,
      buffs: SA.BUFFS,
      start: () => game.startRun(),
      menu: () => game.showMenu(),
      giveBuff: (id) => game.giveBuff(id),
      spawnNpc: (options) => game.spawnNpc(options || {}),
    };

    if (params.has('debug')) {
      console.info('[Serpent Arena] debug mode enabled. Use SerpentArena.* in the console.');
    }
    console.info(
      '%c蛇域争锋 SERPENT ARENA%c v' + SA.CONFIG.version + ' · 已就绪',
      'color:#61f0ba;font-weight:bold;font-size:12px;',
      'color:#78998b;'
    );
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
