(function () {
  const ViceAudio = {
    ctx: null,
    master: null,
    sfx: null,
    music: null,
    enabled: true,
    musicEnabled: true,
    station: 0, // 0 = FLASH FM, 1 = FEVER 105, 2 = RADIO OFF
    timer: null,
    step: 0,
    wanted: 0,

    STATIONS: ['FLASH FM // SYNTHWAVE', 'FEVER 105 // MIAMI FUNK', 'RADIO OFF'],

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.music = this.ctx.createGain();

      this.master.gain.value = this.enabled ? 0.55 : 0;
      this.sfx.gain.value = 0.85;
      this.music.gain.value = this.musicEnabled && this.station !== 2 ? 0.24 : 0;

      this.sfx.connect(this.master);
      this.music.connect(this.master);
      this.master.connect(this.ctx.destination);
    },

    setEnabled(val) {
      this.enabled = val;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(val ? 0.55 : 0, this.ctx.currentTime, 0.03);
      }
    },

    setMusicEnabled(val) {
      this.musicEnabled = val;
      if (this.music && this.ctx) {
        this.music.gain.setTargetAtTime(val && this.station !== 2 ? 0.24 : 0, this.ctx.currentTime, 0.05);
      }
    },

    cycleStation() {
      this.station = (this.station + 1) % 3;
      this.setMusicEnabled(this.musicEnabled);
      return this.STATIONS[this.station];
    },

    startMusic() {
      this.init();
      if (this.timer) return;

      const flashBass = [43.65, 43.65, 51.91, 58.27, 43.65, 43.65, 65.41, 58.27];
      const flashLead = [349.23, 415.30, 523.25, 466.16, 349.23, 311.13, 261.63, 311.13];

      const feverBass = [55, 0, 55, 65.41, 73.42, 0, 82.41, 73.42];
      const feverLead = [440, 523.25, 587.33, 659.25, 587.33, 523.25, 440, 392];

      this.timer = setInterval(() => {
        if (!this.ctx || !this.enabled || !this.musicEnabled || this.station === 2 || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const idx = this.step % 8;
        const bassArr = this.station === 0 ? flashBass : feverBass;
        const leadArr = this.station === 0 ? flashLead : feverLead;

        if (bassArr[idx] > 0) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const flt = this.ctx.createBiquadFilter();
          osc.type = this.station === 0 ? 'sawtooth' : 'square';
          osc.frequency.setValueAtTime(bassArr[idx], now);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(this.wanted > 0 ? 540 : 360, now);
          flt.frequency.exponentialRampToValueAtTime(110, now + 0.16);
          gain.gain.setValueAtTime(0.3, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(flt);
          flt.connect(gain);
          gain.connect(this.music);
          osc.start(now);
          osc.stop(now + 0.18);
        }

        if (this.step % 2 === 0) {
          const lOsc = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lOsc.type = 'triangle';
          lOsc.frequency.setValueAtTime(leadArr[idx], now);
          lGain.gain.setValueAtTime(0.09, now);
          lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          lOsc.connect(lGain);
          lGain.connect(this.music);
          lOsc.start(now);
          lOsc.stop(now + 0.16);
        }

        if (this.wanted > 0 && this.step % 8 === 0) {
          const sOsc = this.ctx.createOscillator();
          const sGain = this.ctx.createGain();
          sOsc.type = 'sine';
          sOsc.frequency.setValueAtTime(680, now);
          sOsc.frequency.linearRampToValueAtTime(920, now + 0.15);
          sGain.gain.setValueAtTime(0.06, now);
          sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          sOsc.connect(sGain);
          sGain.connect(this.music);
          sOsc.start(now);
          sOsc.stop(now + 0.17);
        }

        this.step++;
      }, 175);
    },

    play(type) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      switch (type) {
        case 'pistol':
        case 'uzi': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(type === 'uzi' ? 420 : 320, now);
          osc.frequency.exponentialRampToValueAtTime(70, now + 0.07);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
        }
        case 'shotgun': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.18);
          break;
        }
        case 'carbine': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.095);
          break;
        }
        case 'jump': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.11);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.13);
          break;
        }
        case 'carEnter': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(95, now);
          osc.frequency.exponentialRampToValueAtTime(195, now + 0.18);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.21);
          break;
        }
        case 'propSmash': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(260, now);
          osc.frequency.exponentialRampToValueAtTime(65, now + 0.11);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.13);
          break;
        }
        case 'cash': {
          [880, 1174.66].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            const t = now + i * 0.05;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            osc.connect(gain);
            gain.connect(this.sfx);
            osc.start(t);
            osc.stop(t + 0.13);
          });
          break;
        }
        case 'hit': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(130, now);
          osc.frequency.exponentialRampToValueAtTime(45, now + 0.14);
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.16);
          break;
        }
        case 'explosion': {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
          gain.gain.setValueAtTime(0.32, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.connect(gain);
          gain.connect(this.sfx);
          osc.start(now);
          osc.stop(now + 0.37);
          break;
        }
        case 'mission': {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + i * 0.08;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.18, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain);
            gain.connect(this.sfx);
            osc.start(t);
            osc.stop(t + 0.3);
          });
          break;
        }
      }
    }
  };

  window.ViceAudio = ViceAudio;
})();
