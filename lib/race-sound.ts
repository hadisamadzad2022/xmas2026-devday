export class RaceSound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private runningTimer: number | null = null;
  private musicStep = 0;
  private readonly jingleBells = [
    659, 659, 659, 0, 659, 659, 659, 0,
    659, 784, 523, 587, 659, 0, 0, 0,
    698, 698, 698, 698, 698, 659, 659, 659,
    659, 587, 587, 659, 587, 784, 0, 0,
  ];

  async unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.18;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") await this.context.resume();
  }

  startRunning() {
    if (!this.context || this.runningTimer !== null) return;
    this.playMusicNote();
    this.runningTimer = window.setInterval(() => this.playMusicNote(), 230);
  }

  stopRunning() {
    if (this.runningTimer !== null) {
      window.clearInterval(this.runningTimer);
      this.runningTimer = null;
    }
  }

  crash() {
    if (!this.context || !this.master) return;
    [110, 82, 65].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.008, 0.22, "sawtooth", 0.55 - index * 0.1), index * 35);
    });
    this.sparkleNoise();
  }

  jump() {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(240, start);
    oscillator.frequency.exponentialRampToValueAtTime(1160, start + 0.32);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.28, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + 0.39);
  }

  bonk() {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    [155, 118].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.004, 0.13 - index * 0.025, "square", 0.42 - index * 0.12), index * 18);
    });
  }

  skid() {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    const duration = 0.32;
    const buffer = this.context.createBuffer(1, this.context.sampleRate * duration, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const envelope = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * envelope;
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2600, start);
    filter.frequency.exponentialRampToValueAtTime(1500, start + duration);
    filter.Q.value = 5;
    gain.gain.value = 0.18;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  countdown(value: number) {
    if (!this.context || !this.master) return;
    const frequency = value === 1 ? 784 : value === 2 ? 659 : 523;
    this.tone(frequency, 0.02, 0.16, "triangle", 0.6);
  }

  go() {
    if (!this.context || !this.master) return;
    [659, 784, 1047].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.012, 0.18, "triangle", 0.72), index * 70);
    });
  }

  coin() {
    if (!this.context || !this.master) return;
    [1760, 2200, 2637, 3520].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.008, 0.12, "sine", 0.7 - index * 0.08), index * 28);
    });
    this.sparkleNoise();
  }

  finish() {
    if (!this.context || !this.master) return;
    [82, 98, 82, 98, 82, 98, 82, 98].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.006, 0.09, "triangle", 0.24), index * 55);
    });
    [523, 659, 784, 1047].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.025, 0.32, "triangle", 0.75 - index * 0.08), 460 + index * 130);
    });
  }

  dispose() {
    this.stopRunning();
    void this.context?.close();
    this.context = null;
    this.master = null;
  }

  private playMusicNote() {
    if (!this.context || !this.master) return;
    const frequency = this.jingleBells[this.musicStep % this.jingleBells.length];
    this.musicStep++;
    if (frequency) {
      this.tone(frequency, 0.012, 0.19, "triangle", 0.24);
      this.tone(frequency * 2, 0.006, 0.08, "sine", 0.11);
    }
    if (this.musicStep % 2 === 0) this.sleighBellTick();
  }

  private sleighBellTick() {
    if (!this.context || !this.master) return;
    [4200, 5100].forEach((frequency, index) => {
      window.setTimeout(() => this.tone(frequency, 0.002, 0.035, "sine", 0.12 - index * 0.025), index * 12);
    });
  }

  private sparkleNoise() {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    const duration = 0.16;
    const buffer = this.context.createBuffer(1, this.context.sampleRate * duration, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const envelope = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * envelope;
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.value = 2600;
    gain.gain.value = 0.12;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  private tone(frequency: number, attack: number, duration: number, type: OscillatorType, level: number) {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
}
