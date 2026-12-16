/* audio.js — WebAudio 音效总线；轻量音效全部即时合成，无外部音频资源。
 * 背景音乐由 music.js 的原创循环引擎提供，和音效共用一个主静音开关。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CONFIG = SA.CONFIG;

  const Sound = {
    ctx: null,
    master: null,
    noiseBuffer: null,
    muted: U.safeStorage.get(CONFIG.storage.mutedKey, '0') === '1',
    available: true,
    lastAt: Object.create(null),
    music: null,

    init() {
      if (this.ctx || !this.available) return this.ctx;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          this.available = false;
          return null;
        }
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 18;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.18;
        this.master.connect(compressor);
        compressor.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(1.2);
        if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
        return this.ctx;
      } catch (err) {
        this.available = false;
        return null;
      }
    },

    createNoiseBuffer(seconds) {
      const ctx = this.ctx;
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      return buffer;
    },

    setMuted(muted) {
      this.muted = !!muted;
      U.safeStorage.set(CONFIG.storage.mutedKey, this.muted ? '1' : '0');
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime + 0.08);
      }
      return this.muted;
    },

    toggle() {
      return this.setMuted(!this.muted);
    },

    /**
     * 进入游戏时调用。背景音乐与音效共用一个 AudioContext，
     * 但各自有音量总线；静音按钮仍然会一次静音全部声音。
     */
    startMusic() {
      if (!this.available) return null;
      if (CONFIG.music && CONFIG.music.enabled === false) return null;
      this.init();
      if (!this.ctx) return null;
      if (this.ctx.state === 'suspended' && this.ctx.resume) {
        try { this.ctx.resume(); } catch (err) { /* 等下一次用户手势 */ }
      }
      if (!this.music && SA.MusicEngine) this.music = new SA.MusicEngine(this);
      if (this.music) {
        this.music.setTheme(this._musicTheme || 0);
        this.music.start();
        return this.music;
      }
      return null;
    },

    stopMusic() {
      if (this.music) this.music.stop();
    },

    setMusicDucked(ducked) {
      if (this.music) this.music.setDucked(ducked);
    },

    /** 随龙脉进化提升音乐激动层（0–4）。 */
    setMusicIntensity(value) {
      if (this.music) this.music.setIntensity(value);
    },

    /** 随地图生态切换音乐调性与速度（0–7）。 */
    setMusicTheme(value) {
      this._musicTheme = Number(value) || 0;
      if (this.music) this.music.setTheme(this._musicTheme);
    },

    startBreathLoop() {
      if (!this.ctx || !this.noiseBuffer || this._breathLoop) return;
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 0.55;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      const oscFilter = ctx.createBiquadFilter();
      oscFilter.type = 'lowpass';
      oscFilter.frequency.value = 260;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.038;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.12);
      source.connect(filter);
      filter.connect(gain);
      osc.connect(oscFilter);
      oscFilter.connect(oscGain);
      oscGain.connect(gain);
      gain.connect(this.master);
      source.start(now);
      osc.start(now);
      this._breathLoop = { source, osc, gain };
    },

    stopBreathLoop() {
      const loop = this._breathLoop;
      if (!loop || !this.ctx) return;
      this._breathLoop = null;
      const now = this.ctx.currentTime;
      loop.gain.gain.cancelScheduledValues(now);
      loop.gain.gain.setValueAtTime(Math.max(0.0001, loop.gain.gain.value), now);
      loop.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      try {
        loop.source.stop(now + 0.2);
        loop.osc.stop(now + 0.2);
      } catch (err) { /* noop */ }
    },

    tooSoon(name, ms) {
      const now = performance.now();
      const previous = this.lastAt[name] || 0;
      if (now - previous < ms) return true;
      this.lastAt[name] = now;
      return false;
    },

    tone(opts) {
      const ctx = this.ctx;
      if (!ctx) return;
      const now = opts.when == null ? ctx.currentTime : opts.when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, opts.freq || 440), now);
      if (opts.freqEnd != null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + (opts.duration || 0.1));
      }
      const peak = Math.max(0.0001, opts.gain == null ? 0.04 : opts.gain);
      const attack = opts.attack == null ? 0.006 : opts.attack;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.duration || 0.1));
      let node = osc;
      if (opts.filter) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filter;
        filter.frequency.value = opts.filterFreq || 1200;
        filter.Q.value = opts.q == null ? 0.8 : opts.q;
        node.connect(filter);
        node = filter;
      }
      node.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + (opts.duration || 0.1) + 0.02);
    },

    noise(opts) {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer) return;
      const now = opts.when == null ? ctx.currentTime : opts.when;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filter || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 1000, now);
      if (opts.freqEnd != null) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + (opts.duration || 0.1));
      }
      filter.Q.value = opts.q == null ? 1.2 : opts.q;
      const gain = ctx.createGain();
      const peak = Math.max(0.0001, opts.gain == null ? 0.03 : opts.gain);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + (opts.attack || 0.004));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.duration || 0.08));
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
      source.stop(now + (opts.duration || 0.08) + 0.02);
    },

    play(name, options) {
      if (this.muted || !this.available) return;
      if (!this.ctx) this.init();
      if (!this.ctx || this.ctx.state !== 'running') {
        if (this.ctx && this.ctx.resume) this.ctx.resume();
      }
      if (!this.ctx) return;
      const opts = options || {};
      const now = this.ctx.currentTime + 0.002;
      switch (name) {
        case 'eat': {
          if (this.tooSoon('eat', 42)) return;
          const pitch = 420 + (opts.pitch || 0) * 90 + Math.random() * 55;
          this.tone({ freq: pitch, freqEnd: pitch * 1.6, type: 'triangle', duration: 0.075, gain: 0.035 });
          this.tone({ freq: pitch * 2, freqEnd: pitch * 2.2, type: 'sine', duration: 0.045, gain: 0.012 });
          break;
        }
        case 'bigEat': {
          if (this.tooSoon('bigEat', 80)) return;
          this.tone({ freq: 260, freqEnd: 520, type: 'triangle', duration: 0.15, gain: 0.055 });
          this.tone({ freq: 390, freqEnd: 780, type: 'sine', duration: 0.18, gain: 0.04, when: now + 0.025 });
          break;
        }
        case 'buff': {
          const base = 410;
          [0, 1, 2].forEach((i) => {
            this.tone({
              freq: base * Math.pow(1.26, i),
              freqEnd: base * Math.pow(1.26, i) * 1.02,
              type: 'sine',
              duration: 0.24,
              gain: 0.035,
              when: now + i * 0.07,
            });
          });
          this.noise({ freq: 2600, freqEnd: 7000, duration: 0.2, gain: 0.018 });
          break;
        }
        case 'debuff': {
          this.tone({ freq: 240, freqEnd: 105, type: 'sawtooth', duration: 0.3, gain: 0.03, filter: 'lowpass', filterFreq: 590 });
          this.tone({ freq: 220, freqEnd: 95, type: 'triangle', duration: 0.35, gain: 0.028, when: now + 0.04 });
          break;
        }
        case 'kill': {
          this.tone({ freq: 160, freqEnd: 48, type: 'sawtooth', duration: 0.34, gain: 0.07, filter: 'lowpass', filterFreq: 550 });
          this.noise({ freq: 900, freqEnd: 160, duration: 0.3, gain: 0.055, filter: 'lowpass' });
          this.tone({ freq: 1300, freqEnd: 380, type: 'triangle', duration: 0.12, gain: 0.025, when: now + 0.015 });
          break;
        }
        case 'death': {
          this.tone({ freq: 110, freqEnd: 38, type: 'sine', duration: 0.9, gain: 0.09 });
          this.tone({ freq: 180, freqEnd: 50, type: 'triangle', duration: 0.75, gain: 0.045, when: now + 0.05 });
          this.noise({ freq: 640, freqEnd: 70, duration: 0.7, gain: 0.05, filter: 'lowpass' });
          break;
        }
        case 'fireLaunch': {
          if (this.tooSoon('fireLaunch', 40)) return;
          this.tone({ freq: 180, freqEnd: 720, type: 'sawtooth', duration: 0.32, gain: 0.06, filter: 'lowpass', filterFreq: 1500 });
          this.noise({ freq: 700, freqEnd: 3200, duration: 0.3, gain: 0.035, filter: 'bandpass', q: 0.8 });
          break;
        }
        case 'fireExplosion': {
          if (this.tooSoon('fireExplosion', 55)) return;
          this.tone({ freq: 90, freqEnd: 28, type: 'sawtooth', duration: 0.65, gain: 0.11, filter: 'lowpass', filterFreq: 620 });
          this.noise({ freq: 1600, freqEnd: 120, duration: 0.55, gain: 0.08, filter: 'lowpass' });
          this.tone({ freq: 340, freqEnd: 60, type: 'triangle', duration: 0.4, gain: 0.045, when: now + 0.02 });
          break;
        }
        case 'thunderChain': {
          if (this.tooSoon('thunderChain', 80)) return;
          this.tone({ freq: 2600, freqEnd: 180, type: 'sawtooth', duration: 0.42, gain: 0.055, filter: 'lowpass', filterFreq: 5200 });
          this.noise({ freq: 5200, freqEnd: 420, duration: 0.38, gain: 0.045, filter: 'highpass', filterFreq: 900 });
          this.tone({ freq: 120, freqEnd: 42, type: 'square', duration: 0.35, gain: 0.028, when: now + 0.02 });
          break;
        }
        case 'laser': {
          if (this.tooSoon('laser', 45)) return;
          this.tone({ freq: 2100, freqEnd: 320, type: 'sawtooth', duration: 0.16, gain: 0.035, filter: 'lowpass', filterFreq: 4400 });
          this.noise({ freq: 4200, freqEnd: 700, duration: 0.16, gain: 0.025 });
          break;
        }
        case 'block': {
          if (this.tooSoon('block', 100)) return;
          this.tone({ freq: 960, freqEnd: 1800, type: 'triangle', duration: 0.11, gain: 0.035 });
          this.noise({ freq: 3800, freqEnd: 1400, duration: 0.07, gain: 0.018 });
          break;
        }
        case 'boost': {
          if (this.tooSoon('boost', 260)) return;
          this.noise({ freq: 450, freqEnd: 1700, duration: 0.18, gain: 0.018, filter: 'bandpass', q: 0.8 });
          break;
        }
        case 'spawn': {
          this.tone({ freq: 280, freqEnd: 520, type: 'sine', duration: 0.4, gain: 0.03 });
          this.noise({ freq: 1800, freqEnd: 3400, duration: 0.4, gain: 0.012 });
          break;
        }
        case 'click': {
          if (this.tooSoon('click', 50)) return;
          this.tone({ freq: 560, freqEnd: 460, type: 'triangle', duration: 0.055, gain: 0.025 });
          break;
        }
        case 'evolution': {
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            this.tone({
              freq,
              freqEnd: freq * 1.005,
              type: i % 2 ? 'triangle' : 'sine',
              duration: 0.65,
              gain: 0.045 - i * 0.005,
              when: now + i * 0.075,
            });
          });
          this.noise({ freq: 1800, freqEnd: 6400, duration: 0.6, gain: 0.02 });
          break;
        }
        case 'dragonCharge': {
          this.tone({ freq: 58, freqEnd: 122, type: 'sawtooth', duration: 1.18, gain: 0.045, filter: 'lowpass', filterFreq: 420, q: 1.2 });
          this.tone({ freq: 190, freqEnd: 850, type: 'triangle', duration: 1.12, gain: 0.03, when: now + 0.02 });
          this.tone({ freq: 900, freqEnd: 2300, type: 'sine', duration: 0.9, gain: 0.014, when: now + 0.16 });
          this.noise({ freq: 320, freqEnd: 3100, duration: 1.14, gain: 0.026, filter: 'bandpass', q: 0.7 });
          break;
        }
        case 'dragonBreath': {
          this.tone({ freq: 96, freqEnd: 30, type: 'sawtooth', duration: 1.5, gain: 0.11, filter: 'lowpass', filterFreq: 680 });
          this.tone({ freq: 210, freqEnd: 52, type: 'triangle', duration: 1.35, gain: 0.06 });
          this.noise({ freq: 900, freqEnd: 140, duration: 1.45, gain: 0.09, filter: 'lowpass' });
          this.noise({ freq: 4800, freqEnd: 700, duration: 0.55, gain: 0.045, filter: 'bandpass', q: 0.8 });
          this.tone({ freq: 1350, freqEnd: 220, type: 'sawtooth', duration: 0.35, gain: 0.025, filter: 'lowpass', filterFreq: 2400 });
          break;
        }
        case 'npcWarn': {
          if (this.tooSoon('npcWarn', 180)) return;
          this.tone({ freq: 880, freqEnd: 620, type: 'triangle', duration: 0.13, gain: 0.026 });
          this.tone({ freq: 1180, freqEnd: 820, type: 'sine', duration: 0.11, gain: 0.016, when: now + 0.05 });
          break;
        }
        case 'eventHorn': {
          if (this.tooSoon('eventHorn', 800)) return;
          this.tone({ freq: 98, freqEnd: 72, type: 'sawtooth', duration: 1.15, gain: 0.055, filter: 'lowpass', filterFreq: 460 });
          this.tone({ freq: 196, freqEnd: 146, type: 'triangle', duration: 1.25, gain: 0.04, when: now + 0.04 });
          this.noise({ freq: 360, freqEnd: 120, duration: 1.1, gain: 0.025, filter: 'lowpass' });
          break;
        }
        case 'eventTide': {
          if (this.tooSoon('eventTide', 600)) return;
          [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
            this.tone({ freq, freqEnd: freq * 1.02, type: 'sine', duration: 0.5, gain: 0.028, when: now + i * 0.08 });
          });
          this.noise({ freq: 1200, freqEnd: 5200, duration: 0.55, gain: 0.018, filter: 'bandpass', q: 0.7 });
          break;
        }
        case 'eventBoom': {
          if (this.tooSoon('eventBoom', 500)) return;
          this.tone({ freq: 84, freqEnd: 24, type: 'sawtooth', duration: 1.1, gain: 0.12, filter: 'lowpass', filterFreq: 520 });
          this.noise({ freq: 2200, freqEnd: 90, duration: 0.9, gain: 0.08, filter: 'lowpass' });
          break;
        }
        case 'victory': {
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
            this.tone({ freq, freqEnd: freq * 1.01, type: 'triangle', duration: 0.9, gain: 0.052 - i * 0.005, when: now + i * 0.095 });
            this.tone({ freq: freq * 2, freqEnd: freq * 2.01, type: 'sine', duration: 0.55, gain: 0.017, when: now + i * 0.095 + 0.02 });
          });
          this.noise({ freq: 2200, freqEnd: 7000, duration: 1.0, gain: 0.028 });
          this.tone({ freq: 196, freqEnd: 392, type: 'triangle', duration: 1.2, gain: 0.03, when: now + 0.1 });
          break;
        }
        default:
          break;
      }
    },
  };

  SA.Sound = Sound;
})();
