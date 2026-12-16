/*
 * music.js — 原创循环背景音乐《鳞光小径 / Scale & Sunshine》
 *
 * 这轨音乐完全由 WebAudio 实时合成，不依赖任何音频文件：
 *   · 112 BPM，C 大调，I–V–vi–IV 轻快流行和声
 *   · 马林巴式主旋律 + 反拍和弦扫弦 + 弹跳贝斯
 *   · 轻鼓组 / 踩镲 / 钟琴点缀 / 短回声
 *   · 8 小节循环，A/B 两段旋律，约 17 秒一轮
 *
 * 想换成别的曲子时，只需要改下面的 CHORDS 与 MELODY；
 * 速度 / 音量 / 淡化时间在 config.js 的 music 段里。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const CFG = SA.CONFIG;

  const STEPS_PER_BAR = 16;
  const BARS = 8;
  const TOTAL_STEPS = STEPS_PER_BAR * BARS;

  const midiToFreq = (note) => 440 * Math.pow(2, (note - 69) / 12);

  // 四小节和声：C — G — Am — F；整首循环两遍，第二遍换一条更高的旋律。
  const CHORDS = [
    { bass: 36, fifth: 43, octave: 48, stab: [60, 64, 67], pad: [48, 52, 55], bell: 84 }, // C
    { bass: 43, fifth: 50, octave: 55, stab: [59, 62, 67], pad: [43, 47, 50], bell: 86 }, // G
    { bass: 45, fifth: 52, octave: 57, stab: [57, 60, 64], pad: [45, 48, 52], bell: 88 }, // Am
    { bass: 41, fifth: 48, octave: 53, stab: [57, 60, 65], pad: [41, 45, 48], bell: 89 }, // F
  ];

  // 每个小节 8 个八分音符；0 表示休止。整体是一条明亮、上口的五声音阶旋律。
  const MELODY = [
    // A 段
    [76, 79, 81, 79, 76, 74, 72, 74], // C：E5 G5 A5 G5 E5 D5 C5 D5
    [74, 79, 83, 79, 74, 71, 67, 71], // G：D5 G5 B5 G5 D5 B4 G4 B4
    [72, 76, 81, 76, 72, 71, 69, 71], // Am：C5 E5 A5 E5 C5 B4 A4 B4
    [69, 72, 77, 76, 74, 72, 69, 67], // F：A4 C5 F5 E5 D5 C5 A4 G4
    // B 段
    [79, 76, 72, 76, 79, 81, 79, 76], // C
    [83, 79, 74, 79, 81, 79, 74, 71], // G
    [84, 81, 76, 81, 84, 83, 81, 76], // Am
    [81, 77, 72, 77, 76, 74, 72, 67], // F
  ];

  // 贝斯十六分音符位置：根音、五度、高八度交替，形成向前弹跳的律动。
  const BASS_STEPS = {
    0: 'bass',
    3: 'fifth',
    6: 'octave',
    8: 'bass',
    11: 'fifth',
    14: 'octave',
  };


  // 八套地图专属的“洗脑主旋律”：不同调性、和弦进行、节奏和音色。
  // 每套保持 4 小节循环 + 8 小节变奏，方便玩家快速记住并跟着燃起来。
  const THEME_PROFILES = [
    { name: '泥土', bpm: 92, wave: 'triangle', prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], motif: [0, 3, 7, 5, 3, 0, -2, 0], lift: [7, 5, 3, 0, -2, 0, 3, 5] },
    { name: '草地', bpm: 114, wave: 'triangle', prog: [[48, 'M'], [43, 'M'], [45, 'm'], [41, 'M']], motif: [0, 4, 7, 9, 7, 4, 2, 4], lift: [9, 7, 4, 2, 4, 7, 9, 12] },
    { name: '森林', bpm: 106, wave: 'sine', prog: [[50, 'm'], [46, 'M'], [41, 'M'], [48, 'M']], motif: [0, 3, 7, 10, 7, 3, 0, -2], lift: [7, 10, 7, 3, 0, 3, 7, 10] },
    { name: '精灵之森', bpm: 118, wave: 'triangle', prog: [[54, 'm'], [50, 'M'], [45, 'M'], [52, 'M']], motif: [0, 4, 7, 11, 12, 9, 7, 4], lift: [12, 9, 7, 4, 7, 11, 12, 16] },
    { name: '火山', bpm: 134, wave: 'sawtooth', prog: [[40, 'm'], [48, 'M'], [43, 'M'], [50, 'M']], motif: [0, 3, 7, 5, 3, 0, 7, 3], lift: [7, 5, 3, 0, 7, 10, 7, 3] },
    { name: '海洋', bpm: 98, wave: 'sine', prog: [[46, 'M'], [43, 'm'], [39, 'M'], [41, 'M']], motif: [0, 4, 7, 5, 4, 2, 0, -2], lift: [7, 5, 4, 2, 0, -2, 0, 4] },
    { name: '赛博世界', bpm: 136, wave: 'square', prog: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], motif: [0, 7, 4, 9, 7, 12, 9, 4], lift: [12, 9, 7, 4, 7, 12, 15, 12] },
    { name: '动态宇宙', bpm: 142, wave: 'sawtooth', prog: [[48, 'm'], [44, 'M'], [39, 'M'], [46, 'M']], motif: [0, 3, 7, 10, 12, 10, 7, 3], lift: [12, 10, 7, 3, 7, 12, 15, 19] },
  ];

  function chordFrom(root, kind) {
    const third = kind === 'm' ? 3 : 4;
    return {
      bass: root,
      fifth: root + 7,
      octave: root + 12,
      stab: [root + 24, root + 24 + third, root + 31],
      pad: [root + 12, root + 12 + third, root + 19],
      bell: root + 48,
    };
  }

  function buildTheme(profile) {
    const chords = profile.prog.map(([root, kind]) => chordFrom(root, kind));
    const melody = [];
    for (let bar = 0; bar < BARS; bar += 1) {
      const [root] = profile.prog[bar % 4];
      const motif = bar < 4 ? profile.motif : profile.lift;
      melody.push(motif.map((step) => root + 36 + step));
    }
    return { chords, melody };
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  class MusicEngine {
    constructor(sound) {
      this.sound = sound;
      this.ctx = sound.ctx;
      this.musicCfg = (CFG.music || {});
      this.bpm = this.musicCfg.bpm || 112;
      this.stepDuration = 60 / this.bpm / 4;
      this.themeIndex = 0;
      this.themeShift = 0;
      this.leadWave = 'triangle';
      this.chords = null;
      this.melody = null;
      this.volume = this.musicCfg.volume == null ? 0.32 : this.musicCfg.volume;
      this.lookahead = this.musicCfg.lookahead == null ? 0.6 : this.musicCfg.lookahead;
      this.fadeIn = this.musicCfg.fadeIn == null ? 1.8 : this.musicCfg.fadeIn;
      this.fadeOut = this.musicCfg.fadeOut == null ? 0.7 : this.musicCfg.fadeOut;
      this.started = false;
      this.stepIndex = 0;
      this.nextStepTime = 0;
      this.targetIntensity = 0;
      this.intensity = 0;
      this._energyGain = 0.85;
      this._timer = null;
      this._ducked = false;
      this.destination = sound.master;
      this._buildOutput();
    }

    _buildOutput() {
      const ctx = this.ctx;
      if (!ctx || !this.destination) return;

      // 音乐自己的音量总线，所有音符先汇总到这里，再进入游戏主音频总线。
      this.out = ctx.createGain();
      this.out.gain.value = 0.0001;
      this.out.connect(this.destination);

      // 轻柔的八分音符回声。旋律与和弦只在末尾送一点，保持清澈。
      this.echoSend = ctx.createGain();
      this.echoSend.gain.value = 0.8;
      this.echoDelay = ctx.createDelay(1);
      this.echoDelay.delayTime.value = this.stepDuration * 2;
      this.echoFilter = ctx.createBiquadFilter();
      this.echoFilter.type = 'lowpass';
      this.echoFilter.frequency.value = 2100;
      this.echoFilter.Q.value = 0.4;
      this.echoFeedback = ctx.createGain();
      this.echoFeedback.gain.value = 0.2;
      this.echoWet = ctx.createGain();
      this.echoWet.gain.value = 0.5;

      this.echoSend.connect(this.echoDelay);
      this.echoDelay.connect(this.echoFilter);
      this.echoFilter.connect(this.echoFeedback);
      this.echoFeedback.connect(this.echoDelay);
      this.echoFilter.connect(this.echoWet);
      this.echoWet.connect(this.out);
    }

    _ensureContext() {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended' && this.ctx.resume) {
        try {
          this.ctx.resume();
        } catch (err) {
          /* 自动播放限制：等下一次用户操作 */
        }
      }
    }

    _fadeTo(target, seconds) {
      if (!this.ctx || !this.out) return;
      const now = this.ctx.currentTime;
      const gain = this.out.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(Math.max(0.0001, gain.value), now);
      gain.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.01, seconds));
    }

    start() {
      if (!this.ctx) return;
      this._ensureContext();
      if (this.started) return;
      this.started = true;
      this.stepIndex = 0;
      this.nextStepTime = this.ctx.currentTime + 0.12;
      this._fadeTo(this.volume, this.fadeIn);
      clearInterval(this._timer);
      this._timer = setInterval(() => this._tick(), 100);
      this._tick();
    }

    stop() {
      clearInterval(this._timer);
      this._timer = null;
      this.started = false;
      this._fadeTo(0.0001, this.fadeOut);
    }

    setDucked(ducked) {
      if (this._ducked === !!ducked) return;
      this._ducked = !!ducked;
      const factor = this._ducked ? 0.34 : 1;
      this._fadeTo(this.volume * factor, 0.5);
    }

    /**
     * 0 = 幼蛇平静，5 = 真龙全面爆发。
     * 保持原速，通过逐层加入和声、十六分音符琶音、踩镲与冲击来推高情绪。
     */
    setIntensity(value) {
      this.targetIntensity = clamp(Number(value) || 0, 0, 7);
    }

    setTheme(value) {
      const index = clamp(Math.round(Number(value) || 0), 0, 7);
      const profile = THEME_PROFILES[index];
      this.themeIndex = index;
      this.themeProfile = profile;
      this.themeShift = 0;
      this.leadWave = profile.wave;
      const theme = buildTheme(profile);
      this.chords = theme.chords;
      this.melody = theme.melody;
      this.bpm = profile.bpm;
      this.stepDuration = 60 / this.bpm / 4;
      if (this.echoDelay) this.echoDelay.delayTime.value = this.stepDuration * 2;
      // 换地图时从新主题的第一拍重新开始，避免半拍错位。
      this.stepIndex = 0;
      if (this.ctx) this.nextStepTime = Math.max(this.ctx.currentTime + 0.08, this.nextStepTime || 0);
    }

    _tick() {
      if (!this.started || !this.ctx) return;
      if (document.hidden || this.ctx.state !== 'running') {
        this.nextStepTime = this.ctx.currentTime + 0.12;
        return;
      }

      const now = this.ctx.currentTime;
      // 标签页被挂起一段时间后不要补播旧音符，直接从下一拍继续。
      if (this.nextStepTime < now - 0.05) this.nextStepTime = now + 0.08;

      let safety = 0;
      while (this.nextStepTime < now + this.lookahead && safety < 24) {
        this._scheduleStep(this.stepIndex, this.nextStepTime);
        this.nextStepTime += this.stepDuration;
        this.stepIndex = (this.stepIndex + 1) % TOTAL_STEPS;
        safety += 1;
      }
    }

    _scheduleStep(step, time) {
      // 向目标激动值平滑滑动，进化后约两三秒内逐层加入乐器。
      this.intensity += (this.targetIntensity - this.intensity) * 0.075;
      if (Math.abs(this.targetIntensity - this.intensity) < 0.004) this.intensity = this.targetIntensity;
      const energy = this.intensity;
      this._energyGain = 0.85 + energy * 0.07;

      const s = step % STEPS_PER_BAR;
      const bar = Math.floor(step / STEPS_PER_BAR) % BARS;
      const chord = (this.chords || CHORDS)[bar % 4];
      const melody = (this.melody || MELODY)[bar];
      const shift = this.themeShift || 0;
      const padNotes = chord.pad.map((n) => n + shift);
      const stabNotes = chord.stab.map((n) => n + shift);
      // 微小摇摆：反拍八分音符稍晚一点，听起来更有弹跳感。
      const swung = time + (s % 4 === 2 ? this.stepDuration * 0.08 : 0);
      const phraseEnd = bar === 3 || bar === 7;

      // 每小节开头铺一层很轻的和弦空气垫。
      if (s === 0) {
        this._padChord(padNotes, time, this.stepDuration * 15.5);
      }

      // 贝斯。
      if (BASS_STEPS[s]) {
        const note = chord[BASS_STEPS[s]];
        if (note != null) {
          this._bass(note + shift, swung, s === 0 || s === 8 ? 0.28 : 0.15);
        }
      }

      // 主旋律：每两个十六分音符落一个八分音符。
      if (s % 2 === 0) {
        const note = melody[s / 2];
        if (note) {
          const accent = s === 0 || s === 4 || s === 8 ? 1.08 : s === 14 && phraseEnd ? 0.8 : 1;
          const duration = s === 14 && phraseEnd ? this.stepDuration * 2.8 : this.stepDuration * 1.85;
          const pan = ((s / 2) % 2 === 0 ? -1 : 1) * 0.11 + (bar % 2 ? 0.03 : -0.03);
          this._lead(note + shift, swung, duration, accent, pan);
          // 高阶段加入高八度和声，让旋律更亮、更燃。
          if (energy > 0.6) {
            const harmonyGain = 0.24 + clamp((energy - 0.6) / 3.2, 0, 1) * 0.48;
            this._lead(note + 12 + shift, swung, duration * 0.72, accent, -pan * 0.8, harmonyGain);
          }
        }
      }

      // 反拍和弦扫弦：每小节的 2、6、10、14 十六分位置。
      if (s === 2 || s === 6 || s === 10 || s === 14) {
        this._stab(stabNotes, swung);
      }

      // 高阶段驱动层：十六分音符扫弦 / 更密的踩镲 / 额外低频冲击。
      if (energy > 1.55 && s % 2 === 1) {
        const arpNote = chord.stab[s % chord.stab.length] + 24 + shift;
        this._arp(arpNote, time + 0.006 * (s % 3), 0.0042 + (energy - 1.55) * 0.0019, s % 4 === 1 ? -0.25 : 0.25);
      }
      if (energy > 0.65 && s % 2 === 1) {
        this._hat(swung, false, 0.0032 + energy * 0.0016);
      }
      if (energy > 1.55 && (s === 6 || s === 14)) {
        this._kick(time, 0.03 + energy * 0.009);
      }
      if (energy > 2.45 && (s === 0 && (bar === 0 || bar === 4))) {
        this._crash(time);
      }
      if (energy > 3.2 && (s === 7 || s === 15)) {
        this._bass(chord.bass + 12 + shift, swung, 0.13);
      }

      // 钟琴闪光：段落起点，以及四小节句尾的一点小上扬。
      if (s === 0 && bar % 2 === 0) {
        this._bell((chord.bell + shift), time, 0.8, 0.022);
      }
      if (s === 14 && phraseEnd) {
        this._bell(chord.bell + 7 + shift, swung + this.stepDuration * 0.45, 0.35, 0.012);
      }

      // 鼓组与踩镲。
      if (s === 0 || s === 8) this._kick(time, s === 0 ? 0.105 : 0.085);
      if (s === 4 || s === 12) this._snare(time, 0.036);
      if (s % 2 === 0) this._hat(swung, s % 4 === 2, s % 4 === 2 ? 0.011 : 0.007);
      if (s === 15 && phraseEnd) {
        this._snare(time, 0.018);
        this._hat(time, true, 0.012);
      }
    }

    // ---------------------------------------------------------------------
    // 乐器
    // ---------------------------------------------------------------------
    _panner(pan) {
      if (this.ctx.createStereoPanner) {
        const node = this.ctx.createStereoPanner();
        node.pan.value = clamp(pan || 0, -1, 1);
        return node;
      }
      return this.ctx.createGain();
    }

    _attach(node, pan, echoAmount) {
      const panner = this._panner(pan || 0);
      node.connect(panner);
      panner.connect(this.out);
      if (echoAmount > 0 && this.echoSend) {
        const send = this.ctx.createGain();
        send.gain.value = echoAmount;
        panner.connect(send);
        send.connect(this.echoSend);
      }
      return panner;
    }

    _arp(note, when, gain, pan) {
      const ctx = this.ctx;
      const freq = midiToFreq(note);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 4200;
      filter.Q.value = 0.5;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(gain * this._energyGain, when + 0.003);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      filter.connect(amp);
      this._attach(amp, pan, 0.22);
      osc.start(when);
      osc.stop(when + 0.14);
    }

    _crash(when) {
      const ctx = this.ctx;
      if (!this.sound.noiseBuffer) return;
      const source = ctx.createBufferSource();
      source.buffer = this.sound.noiseBuffer;
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 2600;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(0.018 * this._energyGain, when + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.7);
      source.connect(highpass);
      highpass.connect(amp);
      this._attach(amp, 0.12, 0.2);
      source.start(when);
      source.stop(when + 0.75);
    }

    _lead(note, when, duration, accent, pan, layerGain) {
      const ctx = this.ctx;
      const freq = midiToFreq(note);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, when);
      filter.frequency.exponentialRampToValueAtTime(1700, when + Math.max(0.05, duration));
      filter.Q.value = 0.5;

      const amp = ctx.createGain();
      const peak = 0.052 * (accent || 1) * (layerGain == null ? 1 : layerGain) * this._energyGain * (0.94 + Math.random() * 0.1);
      const attack = 0.004;
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(peak, when + attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      // 三角波主体 + 高八度正弦泛音，接近木琴 / 拨弦的综合音色。
      const osc = ctx.createOscillator();
      osc.type = this.leadWave || 'triangle';
      osc.frequency.setValueAtTime(freq * 1.012, when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.026);
      const oscUpper = ctx.createOscillator();
      oscUpper.type = 'sine';
      oscUpper.frequency.setValueAtTime(freq * 2, when);
      const upperGain = ctx.createGain();
      upperGain.gain.value = 0.24;

      osc.connect(filter);
      oscUpper.connect(upperGain);
      upperGain.connect(filter);
      filter.connect(amp);
      this._attach(amp, pan, 0.16);

      osc.start(when);
      oscUpper.start(when);
      osc.stop(when + duration + 0.06);
      oscUpper.stop(when + duration + 0.06);
    }

    _bass(note, when, duration) {
      const ctx = this.ctx;
      const freq = midiToFreq(note);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(0.075 * this._energyGain, when + 0.008);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq, when);
      const subGain = ctx.createGain();
      subGain.gain.value = 0.45;

      osc.connect(filter);
      sub.connect(subGain);
      subGain.connect(filter);
      filter.connect(amp);
      this._attach(amp, 0, 0);

      osc.start(when);
      sub.start(when);
      osc.stop(when + duration + 0.05);
      sub.stop(when + duration + 0.05);
    }

    _stab(notes, when) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.8;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(0.0125 * this._energyGain, when + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);

      for (let i = 0; i < notes.length; i += 1) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(notes[i]);
        osc.connect(filter);
        osc.start(when + i * 0.011);
        osc.stop(when + 0.16 + i * 0.011);
      }
      filter.connect(amp);
      this._attach(amp, -0.06, 0.09);
    }

    _padChord(notes, when, duration) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 880;
      filter.Q.value = 0.4;

      const amp = ctx.createGain();
      const peak = 0.0036 * (0.85 + this.intensity * 0.055);
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(peak, when + 0.3);
      amp.gain.setValueAtTime(peak, when + duration - 0.45);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      for (let i = 0; i < notes.length; i += 1) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(notes[i]);
        osc.detune.value = 4 - i * 3;
        osc.connect(filter);
        osc.start(when);
        osc.stop(when + duration + 0.05);
      }
      filter.connect(amp);
      this._attach(amp, 0, 0.05);
    }

    _bell(note, when, duration, gain) {
      const ctx = this.ctx;
      const freq = midiToFreq(note);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 6500;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(gain * this._energyGain, when + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = freq * 2.76;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.22;
      osc.connect(filter);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(filter);
      filter.connect(amp);
      this._attach(amp, 0.16, 0.26);

      osc.start(when);
      shimmer.start(when);
      osc.stop(when + duration + 0.05);
      shimmer.stop(when + duration + 0.05);
    }

    _kick(when, gain) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, when);
      osc.frequency.exponentialRampToValueAtTime(46, when + 0.13);
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(gain * this._energyGain, when + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
      osc.connect(amp);
      this._attach(amp, 0, 0);
      osc.start(when);
      osc.stop(when + 0.2);
    }

    _snare(when, gain) {
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      if (!this.sound.noiseBuffer) return;
      source.buffer = this.sound.noiseBuffer;
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 1200;
      highpass.Q.value = 0.6;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(gain * this._energyGain, when + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      source.connect(highpass);
      highpass.connect(amp);
      this._attach(amp, 0.06, 0);
      source.start(when);
      source.stop(when + 0.14);

      // 一点点低频鼓身，避免噼啪声太薄。
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(185, when);
      body.frequency.exponentialRampToValueAtTime(115, when + 0.08);
      bodyGain.gain.setValueAtTime(0.0001, when);
      bodyGain.gain.linearRampToValueAtTime(gain * 0.36, when + 0.004);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
      body.connect(bodyGain);
      this._attach(bodyGain, 0, 0);
      body.start(when);
      body.stop(when + 0.12);
    }

    _hat(when, open, gain) {
      const ctx = this.ctx;
      if (!this.sound.noiseBuffer) return;
      const source = ctx.createBufferSource();
      source.buffer = this.sound.noiseBuffer;
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 6800;
      const amp = ctx.createGain();
      const duration = open ? 0.09 : 0.035;
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.linearRampToValueAtTime(gain, when + 0.002);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      source.connect(highpass);
      highpass.connect(amp);
      this._attach(amp, 0.2, 0);
      source.start(when);
      source.stop(when + duration + 0.02);
    }
  }

  SA.MusicEngine = MusicEngine;
})();
