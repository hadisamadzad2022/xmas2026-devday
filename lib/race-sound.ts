const JINGLE = [
  659, 659, 659, 0, 659, 659, 659, 0,
  659, 784, 523, 587, 659, 0, 0, 0,
  698, 698, 698, 698, 698, 659, 659, 659,
  659, 587, 587, 659, 587, 784, 0, 0,
];

export class RaceSound {
  private audio?: AudioContext;
  private gain?: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private step = 0;
  private muted = false;
  private disposed = false;
  private finishUntil = 0;

  unlock() {
    if (this.muted || this.disposed || !window.AudioContext) return;
    try {
      if (!this.audio) {
        this.audio = new AudioContext();
        this.gain = this.audio.createGain();
        this.gain.gain.value = 0.15;
        this.gain.connect(this.audio.destination);
      }
      if (this.audio.state !== "running") void this.audio.resume().catch(() => {});
    } catch {
      // Unavailable audio must not block race controls.
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.audio && this.gain) this.gain.gain.setTargetAtTime(muted ? 0 : 0.15, this.audio.currentTime, 0.019);
    if (muted) this.stopMusic();
    else this.unlock();
  }

  startMusic() {
    if (this.timer !== undefined || !this.playing) return;
    const beat = () => {
      const frequency = JINGLE[this.step++ % JINGLE.length];
      if (frequency) {
        this.tone(frequency, 0, 0.18, 0.19, "triangle");
        this.tone(frequency * 2, 0, 0.09, 0.08);
      }
      if (this.step % 2 === 0) {
        this.tone(4186, 0, 0.055, 0.075);
        this.tone(5312, 0.013, 0.041, 0.05);
      }
    };
    beat();
    this.timer = setInterval(beat, 230);
  }

  stopMusic() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  countdown(count: number) {
    this.tone(count === 1 ? 784 : count === 2 ? 659 : 523, 0, 0.155, 0.52, "triangle");
  }

  go() { this.chime([659, 784, 1047], 0.07, 0.18, 0.59); }
  coin() { this.chime([1760, 2200, 2637], 0.027, 0.12, 0.48); }
  jump() { this.tone(245, 0, 0.27, 0.42, "sine", 1050); }
  skid() { this.tone(492, 0, 0.16, 0.22, "triangle", 172); }

  crash() {
    [126, 91, 65].forEach((frequency, index) => this.tone(frequency, index * 0.032, 0.17, 0.34 - index * 0.06, "sawtooth"));
  }

  finish() {
    this.stopMusic();
    const audio = this.audio;
    if (!audio || !this.playing) return;
    this.chime([523, 659, 784, 1047], 0.115, 0.28, 0.58);
    this.finishUntil = audio.currentTime + 0.66;
  }

  dispose() {
    this.disposed = true;
    this.stopMusic();
    const audio = this.audio;
    if (!audio) return;
    const close = () => { if (audio.state !== "closed") void audio.close().catch(() => {}); };
    const remaining = this.finishUntil - audio.currentTime;
    if (remaining > 0) setTimeout(close, remaining * 1000);
    else close();
  }

  private get playing() {
    return !this.muted && !this.disposed && this.audio?.state === "running" && Boolean(this.gain);
  }

  private chime(notes: number[], gap: number, duration: number, level: number) {
    notes.forEach((frequency, index) => this.tone(frequency, index * gap, duration, level - index * 0.045, "triangle"));
  }

  private tone(frequency: number, delay: number, duration: number, level: number, type: OscillatorType = "sine", endFrequency?: number) {
    const audio = this.audio, master = this.gain;
    if (!audio || !master || !this.playing) return;
    const start = audio.currentTime + delay;
    const end = start + duration;
    const oscillator = audio.createOscillator(), envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end);
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.linearRampToValueAtTime(level, start + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(envelope).connect(master);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(start);
    oscillator.stop(end + 0.01);
  }
}
