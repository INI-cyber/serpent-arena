/*
 * 输入层：桌面鼠标 / 键盘 / 手柄与手机虚拟摇杆。
 *
 * 鼠标：指向哪里，蛇头转向哪里；按住左键加速。
 * 键盘：默认 W/A/S/D 或方向键移动，空格/Shift 加速，P/Esc 暂停，R 终极；可在设置中改绑。
 * 手柄：默认左摇杆/十字键移动，RT 加速、X 终极、Start 暂停、Y 重开、A 确认、Back 静音；可在设置中改绑。
 * 手机：左下方虚拟摇杆控制方向；右下方加速键按住加速。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;

  const DEFAULT_BINDINGS = {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    boost: ['ShiftLeft', 'Space'],
    ultimate: ['KeyR'],
    pause: ['Escape', 'KeyP'],
    restart: ['KeyN'],
    confirm: ['Enter'],
    mute: ['KeyM'],
    back: ['Backspace'],
    tabPrev: ['KeyQ'],
    tabNext: ['KeyE'],
  };
  const DEFAULT_GAMEPAD_BINDINGS = {
    boost: 7,
    ultimate: 2,
    pause: 9,
    restart: 3,
    confirm: 0,
    mute: 8,
    back: 1,
    tabPrev: 4,
    tabNext: 5,
  };
  const GAMEPAD_LABELS = {
    0: 'A', 1: 'B', 2: 'X', 3: 'Y',
    4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
    8: 'Back', 9: 'Start', 10: 'LS', 11: 'RS',
    12: '↑', 13: '↓', 14: '←', 15: '→', 16: 'Guide',
  };
  const cloneBindings = (source) => {
    const out = {};
    Object.keys(DEFAULT_BINDINGS).forEach((action) => {
      const value = source && source[action];
      out[action] = Array.isArray(value)
        ? value.filter((code) => typeof code === 'string' && code)
        : (DEFAULT_BINDINGS[action].slice());
      if (!out[action].length) out[action] = DEFAULT_BINDINGS[action].slice();
    });
    return out;
  };
  const cloneGamepadBindings = (source) => {
    const out = {};
    Object.keys(DEFAULT_GAMEPAD_BINDINGS).forEach((action) => {
      const value = source && source[action];
      out[action] = Number.isInteger(value) && value >= 0 && value <= 16
        ? value
        : DEFAULT_GAMEPAD_BINDINGS[action];
    });
    return out;
  };

  class Input {
    constructor(canvas, elements) {
      this.canvas = canvas;
      this.el = elements || {};
      this.keys = new Set();
      this.source = null; // null | mouse | keyboard | touch
      this.enabled = false;
      this.rumbleEnabled = true;
      this.rumbleIntensity = 1;
      this._lastRumbleAt = 0;
      this._padScrollAt = 0;
      this.mouse = { x: 0, y: 0, inside: false, down: false, seen: false };
      this.touch = { active: false, magnitude: 0, angle: 0, boost: false, pointerId: null };
      this.joystick = { pointerId: null, maxRadius: 42, active: false };
      this.onCommand = null;
      this.onGamepadStateChange = null;
      this.bindings = cloneBindings(DEFAULT_BINDINGS);
      this.gamepadBindings = cloneGamepadBindings(DEFAULT_GAMEPAD_BINDINGS);
      this.gamepad = {
        connected: false,
        index: -1,
        id: '',
        angle: 0,
        magnitude: 0,
        boost: false,
      };
      this._padPrev = {};
      this._padNavPrev = { dir: null };
      this._padAnyPrev = [];
      this._gamepadCapture = null;
      this._gamepadRAF = null;
      this.lastInputAt = 0;
      this.deadzone = 20;
      this._bind();
      this._startGamepadLoop();
    }

    static get DEFAULT_BINDINGS() { return DEFAULT_BINDINGS; }
    static get DEFAULT_GAMEPAD_BINDINGS() { return DEFAULT_GAMEPAD_BINDINGS; }
    static gamepadButtonLabel(index) { return GAMEPAD_LABELS[index] || `B${index}`; }

    _bind() {
      const joystick = this.el.joystick;
      const knob = this.el.joystickKnob;
      const boostButton = this.el.boostButton;

      window.addEventListener('gamepadconnected', (event) => {
        const pad = event.gamepad;
        this.gamepad.connected = true;
        this.gamepad.index = pad.index;
        this.gamepad.id = pad.id || 'Gamepad';
        this._emitGamepadState(true);
      });
      window.addEventListener('gamepaddisconnected', (event) => {
        if (this.gamepad.index === event.gamepad.index || this.gamepad.index < 0) {
          this.gamepad.connected = false;
          this.gamepad.magnitude = 0;
          this.gamepad.boost = false;
          this._resetPadState();
          this._emitGamepadState(false);
        }
      });

      window.addEventListener('mousemove', (event) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = event.clientX - rect.left;
        this.mouse.y = event.clientY - rect.top;
        this.mouse.inside =
          event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
        if (!this.mouse.seen && this.mouse.inside) this.mouse.seen = true;
        if (this.enabled && this.mouse.inside && this.source !== 'touch' && !this.touch.used) {
          this.source = 'mouse';
          this.lastInputAt = performance.now();
        }
      }, { passive: true });

      const pressMouse = (event) => {
        if (!this.enabled || event.button !== 0) return;
        if (SA.IS_MOBILE && this.touch.used) return;
        if (event.target !== this.canvas) return;
        this.mouse.down = true;
        if (this.mouse.seen) this.source = 'mouse';
        this.canvas.focus({ preventScroll: true });
      };
      window.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse') return;
        if (event.button === 2) {
          if (!this.enabled) return;
          if (event.target !== this.canvas) return;
          event.preventDefault();
          this._command('ultimatePress');
          return;
        }
        pressMouse(event);
      });
      window.addEventListener('mousedown', (event) => {
        // 移动端由触屏控件处理，避免浏览器合成的鼠标事件误触疾冲。
        if (!SA.IS_MOBILE) pressMouse(event);
      });

      const releaseMouse = (event) => {
        if (event && event.pointerType && event.pointerType !== 'mouse') return;
        if (event && event.button === 2) {
          if (this.enabled) this._command('ultimateRelease');
          return;
        }
        this.mouse.down = false;
      };
      window.addEventListener('pointerup', releaseMouse);
      window.addEventListener('pointercancel', releaseMouse);
      window.addEventListener('mouseup', releaseMouse);
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouse.down = false;
        this.touch.boost = false;
        this._resetJoystick();
        this._resetPadState();
      });

      window.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const target = event.target;
        const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
        if (isTyping) return;
        const code = event.code;
        const action = this._actionForCode(code);
        if (!action) return;

        if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'boost') {
          if (!this.enabled) {
            event.preventDefault();
            if (!event.repeat && action !== 'boost') this._command(action);
            return;
          }
          event.preventDefault();
          this.keys.add(code);
          if (action !== 'boost') {
            this.source = 'keyboard';
            this.lastInputAt = performance.now();
          }
          return;
        }
        if (action === 'ultimate') {
          if (!this.enabled) return;
          event.preventDefault();
          if (!event.repeat) this._command('ultimatePress');
          return;
        }
        if (!event.repeat) {
          if (action === 'pause' || action === 'back' || action === 'tabPrev' || action === 'tabNext') event.preventDefault();
          this._command(action);
        }
      });

      window.addEventListener('keyup', (event) => {
        if (this._actionForCode(event.code) === 'ultimate') this._command('ultimateRelease');
        this.keys.delete(event.code);
      });

      this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

      // ---- 手机虚拟摇杆 ----------------------------------------------------
      if (joystick) {
        const onDown = (event) => {
          if (!this.enabled) return;
          event.preventDefault();
          event.stopPropagation();
          if (this.joystick.pointerId != null) return;
          this.joystick.pointerId = event.pointerId;
          this.joystick.active = true;
          this.touch.active = true;
          this.touch.used = true;
          this.touch.boost = false;
          this.source = 'touch';
          this.lastInputAt = performance.now();
          joystick.classList.add('is-active');
          try { joystick.setPointerCapture(event.pointerId); } catch (err) { /* noop */ }
          this._updateJoystick(event);
        };
        const onMove = (event) => {
          if (this.joystick.pointerId !== event.pointerId) return;
          event.preventDefault();
          this._updateJoystick(event);
          this.lastInputAt = performance.now();
        };
        const onUp = (event) => {
          if (this.joystick.pointerId !== event.pointerId) return;
          event.preventDefault();
          try { joystick.releasePointerCapture(event.pointerId); } catch (err) { /* noop */ }
          this.joystick.pointerId = null;
          this.touch.active = false;
          this.touch.magnitude = 0;
          joystick.classList.remove('is-active');
          this._setKnob(0, 0);
        };
        joystick.addEventListener('pointerdown', onDown, { passive: false });
        joystick.addEventListener('pointermove', onMove, { passive: false });
        joystick.addEventListener('pointerup', onUp, { passive: false });
        joystick.addEventListener('pointercancel', onUp, { passive: false });
        joystick.addEventListener('lostpointercapture', (event) => {
          if (this.joystick.pointerId === event.pointerId) {
            this.joystick.pointerId = null;
            this.touch.active = false;
            this.touch.magnitude = 0;
            joystick.classList.remove('is-active');
            this._setKnob(0, 0);
          }
        });
        this.joystickElement = joystick;
        this.knobElement = knob;
        this._measureJoystick();
        window.addEventListener('resize', () => this._measureJoystick(), { passive: true });
      }

      if (boostButton) {
        const press = (event) => {
          if (!this.enabled) return;
          event.preventDefault();
          event.stopPropagation();
          this.touch.boost = true;
          this.touch.used = true;
          this.source = 'touch';
          this.lastInputAt = performance.now();
          boostButton.classList.add('is-pressed');
          try { boostButton.setPointerCapture(event.pointerId); } catch (err) { /* noop */ }
        };
        const release = (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.touch.boost = false;
          this.touch.active = this.touch.active && this.touch.magnitude > 0.01;
          boostButton.classList.remove('is-pressed');
        };
        boostButton.addEventListener('pointerdown', press, { passive: false });
        boostButton.addEventListener('pointerup', release, { passive: false });
        boostButton.addEventListener('pointercancel', release, { passive: false });
        boostButton.addEventListener('lostpointercapture', () => {
          this.touch.boost = false;
          boostButton.classList.remove('is-pressed');
        });
        boostButton.addEventListener('contextmenu', (event) => event.preventDefault());
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.mouse.down = false;
          this.keys.clear();
          this.touch.boost = false;
          this._resetJoystick();
          this._resetPadState();
          this._command('hidden');
        }
      });
    }

    _actionForCode(code) {
      const actions = Object.keys(this.bindings);
      for (let i = 0; i < actions.length; i += 1) {
        if (this.bindings[actions[i]].includes(code)) return actions[i];
      }
      return null;
    }

    normalizeBindings(source) {
      const out = {};
      const used = new Set();
      Object.keys(DEFAULT_BINDINGS).forEach((action) => {
        const raw = source && source[action];
        const list = (Array.isArray(raw) ? raw : (typeof raw === 'string' ? [raw] : DEFAULT_BINDINGS[action]))
          .filter((code) => typeof code === 'string' && code && !used.has(code));
        const fallback = DEFAULT_BINDINGS[action].filter((code) => !used.has(code));
        out[action] = (list.length ? list : fallback).slice();
        if (!out[action].length) out[action] = DEFAULT_BINDINGS[action].filter((code) => !used.has(code)).slice();
        out[action].forEach((code) => used.add(code));
        if (!out[action].length) out[action] = ['Unbound'];
      });
      return out;
    }

    normalizeGamepadBindings(source) {
      const out = {};
      const used = new Set();
      Object.keys(DEFAULT_GAMEPAD_BINDINGS).forEach((action) => {
        const raw = source && source[action];
        const value = Number.isInteger(raw) && raw >= 0 && raw <= 16 && !used.has(raw)
          ? raw
          : DEFAULT_GAMEPAD_BINDINGS[action];
        const safe = used.has(value) ? DEFAULT_GAMEPAD_BINDINGS[action] : value;
        out[action] = safe;
        used.add(safe);
      });
      return out;
    }

    setBindings(bindings, gamepadBindings) {
      this.bindings = this.normalizeBindings(bindings);
      this.gamepadBindings = this.normalizeGamepadBindings(gamepadBindings);
      this.keys.clear();
      this._resetPadState();
      return {
        bindings: cloneBindings(this.bindings),
        gamepadBindings: cloneGamepadBindings(this.gamepadBindings),
      };
    }

    setBinding(action, code) {
      if (!this.bindings[action] || typeof code !== 'string' || !code) return false;
      const actions = Object.keys(this.bindings);
      for (let i = 0; i < actions.length; i += 1) {
        const other = actions[i];
        if (other !== action && this.bindings[other].includes(code)) return false;
      }
      this.bindings[action] = [code];
      this.keys.clear();
      return true;
    }

    setUltimateKey(code) {
      return this.setBinding('ultimate', code);
    }

    setGamepadBinding(action, index) {
      if (!Object.prototype.hasOwnProperty.call(this.gamepadBindings, action)) return false;
      if (!Number.isInteger(index) || index < 0 || index > 16) return false;
      const actions = Object.keys(this.gamepadBindings);
      for (let i = 0; i < actions.length; i += 1) {
        const other = actions[i];
        if (other !== action && this.gamepadBindings[other] === index) return false;
      }
      this.gamepadBindings[action] = index;
      this._resetPadState();
      return true;
    }

    captureNextGamepadButton(callback) {
      this._gamepadCapture = typeof callback === 'function' ? callback : null;
    }

    _startGamepadLoop() {
      if (this._gamepadRAF != null || typeof window.requestAnimationFrame !== 'function') return;
      const tick = () => {
        this._pollGamepad();
        this._gamepadRAF = window.requestAnimationFrame(tick);
      };
      this._gamepadRAF = window.requestAnimationFrame(tick);
    }

    _buttonDown(pad, index) {
      if (!pad || !pad.buttons) return false;
      const button = pad.buttons[index];
      if (!button) return false;
      if (typeof button === 'number') return button > 0.5;
      return !!button.pressed || (typeof button.value === 'number' && button.value > 0.35);
    }

    _pollGamepad() {
      if (document.hidden) return;
      const pads = (typeof navigator.getGamepads === 'function' && navigator.getGamepads()) || [];
      let pad = null;
      if (this.gamepad.index >= 0 && pads[this.gamepad.index]) pad = pads[this.gamepad.index];
      if (!pad) {
        for (let i = 0; i < pads.length; i += 1) {
          if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
        }
      }
      if (!pad) {
        if (this.gamepad.connected) {
          this.gamepad.connected = false;
          this.gamepad.magnitude = 0;
          this.gamepad.boost = false;
          this._resetPadState();
          this._emitGamepadState(false);
        }
        return;
      }

      const changed = !this.gamepad.connected || this.gamepad.index !== pad.index || this.gamepad.id !== (pad.id || 'Gamepad');
      this.gamepad.connected = true;
      this.gamepad.index = pad.index;
      this.gamepad.id = pad.id || 'Gamepad';
      if (changed) this._emitGamepadState(true);

      let x = pad.axes && typeof pad.axes[0] === 'number' ? pad.axes[0] : 0;
      let y = pad.axes && typeof pad.axes[1] === 'number' ? pad.axes[1] : 0;
      const dpad = {
        up: this._buttonDown(pad, 12),
        down: this._buttonDown(pad, 13),
        left: this._buttonDown(pad, 14),
        right: this._buttonDown(pad, 15),
      };
      if (dpad.up) y = -1;
      if (dpad.down) y = 1;
      if (dpad.left) x = -1;
      if (dpad.right) x = 1;
      const magnitude = Math.min(1, Math.hypot(x, y));
      const activeMagnitude = magnitude > 0.16 ? magnitude : 0;
      this.gamepad.magnitude = activeMagnitude;
      if (activeMagnitude > 0) this.gamepad.angle = Math.atan2(y, x);
      this.gamepad.boost = this._buttonDown(pad, this.gamepadBindings.boost);
      if (activeMagnitude > 0 && this.enabled) {
        this.source = 'gamepad';
        this.lastInputAt = performance.now();
      }

      const anyPressed = [];
      for (let i = 0; i < 17; i += 1) anyPressed[i] = this._buttonDown(pad, i);
      if (this._gamepadCapture) {
        for (let i = 0; i < 17; i += 1) {
          if (anyPressed[i] && !this._padAnyPrev[i]) {
            const callback = this._gamepadCapture;
            this._gamepadCapture = null;
            this._padAnyPrev = anyPressed;
            callback(i);
            return;
          }
        }
      }
      this._padAnyPrev = anyPressed;

      // 菜单/觉醒三选一的方向导航：只在方向发生变化时发一次命令，
      // 避免摇杆按住时连续滚动。游戏内没有接收这些命令的界面时会自动忽略。
      let navDir = null;
      if (dpad.up) navDir = 'up';
      else if (dpad.down) navDir = 'down';
      else if (dpad.left) navDir = 'left';
      else if (dpad.right) navDir = 'right';
      else if (magnitude > 0.55) {
        if (Math.abs(x) >= Math.abs(y)) navDir = x < 0 ? 'left' : 'right';
        else navDir = y < 0 ? 'up' : 'down';
      }
      if (navDir !== this._padNavPrev.dir) {
        if (navDir) this._command(navDir);
        this._padNavPrev.dir = navDir;
      }

      // 右摇杆纵向拖动主菜单；只在菜单可见时生效，不参与焦点方向键。
      const rightY = pad.axes && pad.axes.length > 3 && typeof pad.axes[3] === 'number' ? pad.axes[3] : 0;
      const scrollNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const scrollDt = Math.min(0.05, Math.max(0, (scrollNow - (this._padScrollAt || scrollNow)) / 1000));
      this._padScrollAt = scrollNow;
      if (Math.abs(rightY) > 0.18) {
        const menu = document.getElementById('screen-menu');
        if (menu && !menu.classList.contains('is-hidden') && window.getComputedStyle(menu).display !== 'none') {
          menu.scrollTop += rightY * Math.abs(rightY) * 1250 * scrollDt;
        }
      }

      Object.keys(this.gamepadBindings).forEach((action) => {
        const down = anyPressed[this.gamepadBindings[action]];
        const was = !!this._padPrev[action];
        if (down && !was) {
          if (action === 'ultimate') {
            if (this.enabled) this._command('ultimatePress');
          } else if (action !== 'boost') {
            this._command(action);
          }
        }
        if (action === 'ultimate' && !down && was && this.enabled) this._command('ultimateRelease');
        this._padPrev[action] = down;
      });
    }

    _resetPadState() {
      this._padPrev = {};
      this._padNavPrev = { dir: null };
      this._padAnyPrev = [];
      this.gamepad.magnitude = 0;
      this.gamepad.boost = false;
    }

    _emitGamepadState(connected) {
      if (typeof this.onGamepadStateChange === 'function') {
        this.onGamepadStateChange(!!connected, this.gamepad);
      }
    }

    _command(name) {
      if (typeof this.onCommand === 'function') this.onCommand(name);
    }

    /**
     * 手柄震动。优先使用标准 Gamepad vibrationActuator，失败时回退到旧版
     * hapticActuators pulse；没有震动马达的手柄会静默跳过。
     */
    _hostRumble(strong, weak, duration) {
      try {
        const webview = window.chrome && window.chrome.webview;
        if (webview && typeof webview.postMessage === 'function') {
          webview.postMessage('rumble:' + Math.round(strong * 100) + ':' + Math.round(weak * 100) + ':' + Math.round(duration));
          return true;
        }
      } catch (err) { /* noop */ }
      return false;
    }

    rumble(strongMagnitude, weakMagnitude, duration) {
      if (!this.rumbleEnabled || document.hidden) return false;
      const now = performance.now();
      if (now - this._lastRumbleAt < 40) return false;
      this._lastRumbleAt = now;
      const intensity = Math.max(0, Math.min(1, Number(this.rumbleIntensity) || 0));
      const strong = Math.max(0, Math.min(1, Number(strongMagnitude) || 0)) * intensity;
      const weak = Math.max(0, Math.min(1, Number(weakMagnitude) || 0)) * intensity;
      if (strong < 0.01 && weak < 0.01) return false;
      const ms = Math.max(20, Math.min(1200, Number(duration) || 90));
      const hostSent = this._hostRumble(strong, weak, ms);
      const pads = (typeof navigator.getGamepads === 'function' && navigator.getGamepads()) || [];
      let pad = null;
      for (let i = 0; i < pads.length; i += 1) {
        if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
      }
      if (!pad) return hostSent;
      const actuator = pad.vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        try {
          const result = actuator.playEffect('dual-rumble', {
            startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak,
          });
          if (result && typeof result.catch === 'function') result.catch(() => {});
          return true;
        } catch (err) { /* fall through */ }
      }
      const haptics = pad.hapticActuators;
      const pulse = haptics && haptics[0] && haptics[0].pulse;
      if (typeof pulse === 'function') {
        try {
          pulse.call(haptics[0], Math.max(strong, weak), ms);
          return true;
        } catch (err) { /* noop */ }
      }
      return hostSent;
    }

    _measureJoystick() {
      if (!this.joystickElement) return;
      const rect = this.joystickElement.getBoundingClientRect();
      const knob = this.knobElement ? this.knobElement.getBoundingClientRect() : { width: 42 };
      this.joystick.maxRadius = Math.max(28, rect.width * 0.5 - knob.width * 0.5 - 7);
    }

    _updateJoystick(event) {
      if (!this.joystickElement) return;
      const rect = this.joystickElement.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const length = Math.hypot(dx, dy);
      const max = this.joystick.maxRadius;
      if (length > max) {
        dx = (dx / length) * max;
        dy = (dy / length) * max;
      }
      this._setKnob(dx, dy);
      const magnitude = Math.min(1, length / max);
      this.touch.magnitude = magnitude;
      if (magnitude > 0.1) {
        this.touch.angle = Math.atan2(dy, dx);
      }
    }

    _setKnob(x, y) {
      if (!this.knobElement) return;
      this.knobElement.style.setProperty('--jx', `${x.toFixed(2)}px`);
      this.knobElement.style.setProperty('--jy', `${y.toFixed(2)}px`);
    }

    _resetJoystick() {
      this.joystick.pointerId = null;
      this.touch.active = false;
      this.touch.magnitude = 0;
      this.joystick.active = false;
      if (this.joystickElement) this.joystickElement.classList.remove('is-active');
      this._setKnob(0, 0);
    }

    setEnabled(enabled) {
      const next = !!enabled;
      if (!next && this.enabled) {
        this.mouse.down = false;
        this.touch.boost = false;
        this.keys.clear();
        this._resetJoystick();
      }
      this.enabled = next;
      if (this.canvas) {
        this.canvas.classList.toggle('is-playing', next);
      }
    }

    reset() {
      this.keys.clear();
      this.mouse.down = false;
      this.touch.boost = false;
      this.touch.active = false;
      this.touch.magnitude = 0;
      this.source = null;
      this._resetJoystick();
      this._resetPadState();
      if (this.el.boostButton) this.el.boostButton.classList.remove('is-pressed');
    }

    _isBindingDown(action) {
      const list = this.bindings[action] || [];
      for (let i = 0; i < list.length; i += 1) {
        if (this.keys.has(list[i])) return true;
      }
      return false;
    }

    isBoostKeyDown() {
      return this._isBindingDown('boost');
    }

    getKeyboardDirection() {
      let x = 0;
      let y = 0;
      if (this._isBindingDown('left')) x -= 1;
      if (this._isBindingDown('right')) x += 1;
      if (this._isBindingDown('up')) y -= 1;
      if (this._isBindingDown('down')) y += 1;
      if (x === 0 && y === 0) return null;
      return Math.atan2(y, x);
    }

    getMouseCanvasPosition() {
      if (!this.mouse.seen) return null;
      return { x: this.mouse.x, y: this.mouse.y, inside: this.mouse.inside };
    }

    /**
     * @param {{x:number,y:number}|null} headScreen 玩家蛇头在屏幕上的位置
     * @returns {{angle:number|null, boost:boolean, source:string|null}}
     */
    getControl(headScreen) {
      if (!this.enabled) return { angle: null, boost: false, source: null };
      let angle = null;
      let source = this.source;

      const keyboardAngle = this.getKeyboardDirection();
      if (this.source === 'touch' && this.touch.active && this.touch.magnitude > 0.1) {
        angle = this.touch.angle;
      } else if (this.gamepad.connected && this.gamepad.magnitude > 0.16) {
        angle = this.gamepad.angle;
        source = 'gamepad';
      } else if (this.source === 'keyboard' && keyboardAngle != null) {
        angle = keyboardAngle;
      } else if (this.source === 'mouse' && this.mouse.inside && headScreen) {
        const dx = this.mouse.x - headScreen.x;
        const dy = this.mouse.y - headScreen.y;
        if (Math.hypot(dx, dy) > this.deadzone) angle = Math.atan2(dy, dx);
      } else if (this.source == null && keyboardAngle != null) {
        angle = keyboardAngle;
        source = 'keyboard';
      }

      const boost = this.mouse.down || this.isBoostKeyDown() || this.touch.boost || this.gamepad.boost;
      return { angle, boost: !!boost, source };
    }

    getBoostRequested() {
      return this.mouse.down || this.isBoostKeyDown() || this.touch.boost || this.gamepad.boost;
    }
  }

  SA.Input = Input;
})();
