/* =========================================================
   Audio procédural — Web Audio API
   Aucun fichier externe : musiques et effets sont synthétisés.
   ========================================================= */

const NOTE = {
  A2: 110.0,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F2: 87.31,
  G2: 98.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
  E6: 1318.5,
};

const CHORDS = [
  [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.A4],
  [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.F5],
  [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
  [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.G5],
];

const BASS = [NOTE.A2, NOTE.F2, NOTE.C3, NOTE.G2];

export class AudioEngine {
  constructor(settings = {}) {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.musicTimer = null;
    this.step = 0;
    this.nextTime = 0;
    this.musicPlaying = false;
    this.unlocked = false;
    this.ducked = false;
    this.settings = {
      music: true,
      musicVolume: 42,
      sfx: true,
      sfxVolume: 70,
      muted: false,
      ...settings,
    };
  }

  ensure() {
    if (this.ctx) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;

    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);

      this.noiseBuffer = this.createNoiseBuffer();
      this.applySettings(this.settings);
      return true;
    } catch (err) {
      console.warn('[Pingu] Web Audio indisponible.', err);
      this.ctx = null;
      return false;
    }
  }

  createNoiseBuffer() {
    const length = Math.floor(this.ctx.sampleRate * 0.5);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const muted = this.settings.muted;
    const musicGain = muted || !this.settings.music
      ? 0
      : (this.settings.musicVolume / 100) * 0.22 * (this.ducked ? 0.35 : 1);
    const sfxGain = muted || !this.settings.sfx
      ? 0
      : (this.settings.sfxVolume / 100) * 0.55;

    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(musicGain, now, 0.06);
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setTargetAtTime(sfxGain, now, 0.03);
  }

  setDucked(ducked) {
    this.ducked = ducked;
    this.applySettings({});
  }

  unlock() {
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.settings.music && !this.musicPlaying) this.startMusic();
  }

  /* ---------------- Musique ---------------- */
  startMusic() {
    if (!this.ensure() || this.musicPlaying) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.musicPlaying = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 90);
    this.applySettings({});
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  scheduleMusic() {
    if (!this.ctx || !this.musicPlaying) return;
    if (this.ctx.state === 'suspended') return;
    const stepDuration = 60 / 92 / 2; // croches à 92 BPM

    while (this.nextTime < this.ctx.currentTime + 0.4) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 32;
      this.nextTime += stepDuration;
    }
  }

  playStep(step, when) {
    const bar = Math.floor(step / 8) % 4;
    const local = step % 8;
    const chord = CHORDS[bar];

    if (local === 0) {
      this.tone({
        freq: BASS[bar],
        when,
        dur: 1.2,
        type: 'sine',
        gain: 0.16,
        attack: 0.02,
        release: 0.6,
        bus: this.musicBus,
      });

      // Nappe glacée
      chord.slice(1).forEach((freq, i) => {
        this.tone({
          freq,
          when: when + i * 0.015,
          dur: 2.2,
          type: 'sine',
          gain: 0.028,
          attack: 0.5,
          release: 1.2,
          bus: this.musicBus,
          detune: i * 3,
        });
      });
    }

    if (local % 2 === 0) {
      const note = chord[(local / 2) % chord.length] * 2;
      this.tone({
        freq: note,
        when,
        dur: 0.5,
        type: 'triangle',
        gain: 0.045,
        attack: 0.01,
        release: 0.35,
        bus: this.musicBus,
      });
    }

    if (local === 6 && bar === 2) {
      this.tone({
        freq: NOTE.E6,
        when,
        dur: 0.9,
        type: 'sine',
        gain: 0.022,
        attack: 0.01,
        release: 0.8,
        bus: this.musicBus,
      });
    }
  }

  /* ---------------- Synthèse ---------------- */
  tone({ freq, when, dur, type = 'sine', gain = 0.1, attack = 0.005, release = 0.1, bus, detune = 0, slideTo = null }) {
    if (!this.ctx) return;
    const t0 = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    }
    osc.detune.value = detune;

    const peak = Math.max(0.0001, gain);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(peak, t0 + Math.max(0.005, attack));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.03, dur));

    osc.connect(env);
    env.connect(bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    osc.addEventListener('ended', () => {
      env.disconnect();
    });
  }

  noise({ when, dur = 0.12, gain = 0.1, freq = 1200, q = 0.7, type = 'lowpass', bus }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = when ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(Math.max(0.0001, gain), t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(bus || this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  /* ---------------- Effets ---------------- */
  play(name) {
    if (!this.ensure() || this.settings.muted || !this.settings.sfx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;

    switch (name) {
      case 'jump':
        this.tone({ freq: 360, slideTo: 760, when: now, dur: 0.13, type: 'square', gain: 0.09 });
        break;
      case 'land':
        this.noise({ when: now, dur: 0.1, gain: 0.1, freq: 320 });
        this.tone({ freq: 150, slideTo: 80, when: now, dur: 0.1, type: 'sine', gain: 0.08 });
        break;
      case 'collect':
        this.tone({ freq: NOTE.A5, when: now, dur: 0.09, type: 'triangle', gain: 0.1 });
        this.tone({ freq: NOTE.E6, when: now + 0.06, dur: 0.16, type: 'triangle', gain: 0.1 });
        break;
      case 'hurt':
        this.tone({ freq: 260, slideTo: 70, when: now, dur: 0.34, type: 'sawtooth', gain: 0.11 });
        this.noise({ when: now, dur: 0.2, gain: 0.1, freq: 900 });
        break;
      case 'stomp':
        this.tone({ freq: 200, slideTo: 60, when: now, dur: 0.16, type: 'square', gain: 0.1 });
        this.noise({ when: now, dur: 0.12, gain: 0.08, freq: 700 });
        break;
      case 'button':
        this.tone({ freq: 620, when: now, dur: 0.05, type: 'square', gain: 0.08 });
        this.tone({ freq: 930, when: now + 0.05, dur: 0.08, type: 'square', gain: 0.07 });
        break;
      case 'unlock':
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((freq, i) => {
          this.tone({ freq, when: now + i * 0.08, dur: 0.3, type: 'triangle', gain: 0.09 });
        });
        break;
      case 'win':
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G5, NOTE.C6].forEach((freq, i) => {
          this.tone({ freq, when: now + i * 0.11, dur: 0.5, type: 'triangle', gain: 0.1 });
        });
        this.tone({ freq: NOTE.C3, when: now, dur: 1.2, type: 'sine', gain: 0.12 });
        break;
      case 'lose':
        [NOTE.G4, NOTE.E4, NOTE.C4, NOTE.A3].forEach((freq, i) => {
          this.tone({ freq, when: now + i * 0.16, dur: 0.5, type: 'sawtooth', gain: 0.06 });
        });
        break;
      case 'select':
        this.tone({ freq: 740, when: now, dur: 0.06, type: 'triangle', gain: 0.06 });
        break;
      case 'pause':
        this.tone({ freq: 440, when: now, dur: 0.08, type: 'sine', gain: 0.06 });
        this.tone({ freq: 330, when: now + 0.08, dur: 0.12, type: 'sine', gain: 0.05 });
        break;
      case 'checkpoint':
        this.tone({ freq: NOTE.G4, when: now, dur: 0.12, type: 'triangle', gain: 0.08 });
        this.tone({ freq: NOTE.D5, when: now + 0.1, dur: 0.22, type: 'triangle', gain: 0.08 });
        break;
      case 'flood':
        this.noise({ when: now, dur: 0.4, gain: 0.06, freq: 500, type: 'bandpass' });
        break;
      default:
        break;
    }
  }
}
