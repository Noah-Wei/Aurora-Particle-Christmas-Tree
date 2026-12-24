import type { SongId } from './cardConfig';

interface NoteEvent {
  /** Time offset in beats from start of loop */
  beat: number;
  /** MIDI note number (60 = C4) */
  midi: number;
  /** Duration in beats */
  dur: number;
  /** Velocity 0..1 */
  vel: number;
  /** Voice layer */
  layer: 'melody' | 'harmony';
}

interface SongScore {
  bpm: number;
  loopBeats: number;
  notes: NoteEvent[];
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Helper to build note arrays cleanly
function buildScore(
  bpm: number,
  loopBeats: number,
  melodyTuples: [number, number, number, number?][],
  harmonyTuples: [number, number, number, number?][]
): SongScore {
  const notes: NoteEvent[] = [];
  for (const [beat, midi, dur, vel = 0.85] of melodyTuples) {
    notes.push({ beat, midi, dur, vel, layer: 'melody' });
  }
  for (const [beat, midi, dur, vel = 0.34] of harmonyTuples) {
    notes.push({ beat, midi, dur, vel, layer: 'harmony' });
  }
  notes.sort((a, b) => a.beat - b.beat);
  return { bpm, loopBeats, notes };
}

// 1. We Wish You a Merry Christmas (G major, sparkling celesta waltz)
// MIDI reference: G4=67, A4=69, B4=71, C5=72, D5=74, E5=76, F#5=78, G5=79, A5=81
// Harmony: G3=55, B3=59, C4=60, D4=62, E4=64, F#4=66
const WISH_SCORE = buildScore(
  134,
  48,
  [
    // Pickup & Bar 1-4: We wish you a merry Christmas (x3) & Happy New Year
    [0, 74, 1, 0.78], // D5
    [1, 79, 1, 0.92], // G5
    [2, 79, 0.5, 0.76], // G5
    [2.5, 81, 0.5, 0.8], // A5
    [3, 79, 0.5, 0.78], // G5
    [3.5, 78, 0.5, 0.75], // F#5
    [4, 76, 1, 0.88], // E5
    [5, 76, 1, 0.8], // E5
    [6, 76, 1, 0.82], // E5

    [7, 81, 1, 0.94], // A5
    [8, 81, 0.5, 0.78], // A5
    [8.5, 83, 0.5, 0.84], // B5
    [9, 81, 0.5, 0.8], // A5
    [9.5, 79, 0.5, 0.76], // G5
    [10, 78, 1, 0.88], // F#5
    [11, 74, 1, 0.8], // D5
    [12, 74, 1, 0.82], // D5

    [13, 83, 1, 0.96], // B5
    [14, 83, 0.5, 0.8], // B5
    [14.5, 84, 0.5, 0.86], // C6
    [15, 83, 0.5, 0.82], // B5
    [15.5, 81, 0.5, 0.78], // A5
    [16, 79, 1, 0.9], // G5
    [17, 76, 1, 0.82], // E5
    [18, 74, 0.5, 0.74], // D5
    [18.5, 74, 0.5, 0.76], // D5

    [19, 76, 1, 0.88], // E5
    [20, 81, 1, 0.92], // A5
    [21, 78, 1, 0.86], // F#5
    [22, 79, 2.2, 0.95], // G5

    // Section B: Good tidings we bring to you and your kin
    [24, 74, 1, 0.78], // D5
    [25, 79, 1, 0.9], // G5
    [26, 79, 1, 0.84], // G5
    [27, 79, 1, 0.86], // G5
    [28, 78, 2, 0.88], // F#5
    [30, 78, 1, 0.8], // F#5
    [31, 79, 1, 0.86], // G5
    [32, 78, 1, 0.82], // F#5
    [33, 76, 1, 0.84], // E5
    [34, 74, 2, 0.88], // D5

    // Good tidings for Christmas and a Happy New Year
    [36, 81, 1, 0.9], // A5
    [37, 83, 1, 0.94], // B5
    [38, 81, 1, 0.86], // A5
    [39, 79, 1, 0.88], // G5
    [40, 86, 1, 0.96], // D6
    [41, 74, 1, 0.8], // D5
    [42, 74, 0.5, 0.74], // D5
    [42.5, 74, 0.5, 0.76], // D5
    [43, 76, 1, 0.88], // E5
    [44, 81, 1, 0.92], // A5
    [45, 78, 1, 0.88], // F#5
    [46, 79, 2.0, 0.96], // G5
  ],
  [
    // Delicate arpeggiated music-box accompaniment
    [1, 55, 2.5, 0.34], [2, 62, 1.5, 0.28], [3, 67, 1.5, 0.28],
    [4, 60, 2.5, 0.34], [5, 67, 1.5, 0.28], [6, 72, 1.5, 0.26],
    [7, 57, 2.5, 0.34], [8, 64, 1.5, 0.28], [9, 69, 1.5, 0.28],
    [10, 62, 2.5, 0.34], [11, 66, 1.5, 0.28], [12, 69, 1.5, 0.26],
    [13, 59, 2.5, 0.34], [14, 67, 1.5, 0.28], [15, 71, 1.5, 0.28],
    [16, 60, 2.5, 0.34], [17, 64, 1.5, 0.28], [18, 67, 1.5, 0.26],
    [19, 60, 1.5, 0.32], [20, 57, 1.5, 0.32], [21, 62, 1.5, 0.32],
    [22, 55, 2.2, 0.38], [23, 62, 1.5, 0.28],

    [25, 55, 2.5, 0.34], [26, 62, 1.5, 0.26], [27, 67, 1.5, 0.28],
    [28, 62, 2.5, 0.34], [29, 66, 1.5, 0.26], [30, 69, 1.5, 0.28],
    [31, 64, 2.5, 0.32], [32, 67, 1.5, 0.26], [33, 71, 1.5, 0.26],
    [34, 62, 2.5, 0.34], [35, 69, 1.5, 0.28],
    [37, 55, 2.5, 0.34], [38, 62, 1.5, 0.28], [39, 67, 1.5, 0.28],
    [40, 62, 2.5, 0.34], [41, 66, 1.5, 0.28], [42, 69, 1.5, 0.26],
    [43, 60, 1.5, 0.32], [44, 57, 1.5, 0.32], [45, 62, 1.5, 0.32],
    [46, 55, 2.2, 0.38], [47, 62, 1.5, 0.26],
  ]
);

// 2. Silent Night (C major, dreamy 6/8 lullaby -> 3 beats per bar)
// G4=67, A4=69, E4=64, D5=74, B4=71, C5=72, E5=76, F5=77, G5=79
const SILENT_SCORE = buildScore(
  84,
  36,
  [
    // Silent night, holy night (G4. A4 G4 | E4.) x2
    [0, 79, 1.5, 0.88], [1.5, 81, 0.5, 0.76], [2, 79, 1, 0.8],
    [3, 76, 3, 0.84],
    [6, 79, 1.5, 0.88], [7.5, 81, 0.5, 0.76], [8, 79, 1, 0.8],
    [9, 76, 3, 0.84],

    // All is calm, all is bright (D5 D5 | B4. | C5 C5 | G4.)
    [12, 86, 2, 0.94], [14, 86, 1, 0.82],
    [15, 83, 3, 0.88],
    [18, 84, 2, 0.92], [20, 84, 1, 0.82],
    [21, 79, 3, 0.86],

    // Round yon virgin, mother and child (A4 A4 | C5. B4 A4 | G4. A4 G4 | E4.)
    [24, 81, 2, 0.88], [26, 81, 1, 0.8],
    [27, 84, 1.5, 0.92], [28.5, 83, 0.5, 0.78], [29, 81, 1, 0.82],
    [30, 79, 1.5, 0.88], [31.5, 81, 0.5, 0.76], [32, 79, 1, 0.8],
    [33, 76, 3, 0.84],
  ],
  [
    // Soft broken lullaby chords
    [0, 60, 2.5, 0.34], [1, 64, 2, 0.26], [2, 67, 1.8, 0.28],
    [3, 60, 2.5, 0.32], [4, 67, 2, 0.26], [5, 72, 1.8, 0.26],
    [6, 60, 2.5, 0.34], [7, 64, 2, 0.26], [8, 67, 1.8, 0.28],
    [9, 60, 2.5, 0.32], [10, 67, 2, 0.26], [11, 72, 1.8, 0.26],

    [12, 55, 2.5, 0.34], [13, 62, 2, 0.28], [14, 67, 1.8, 0.28],
    [15, 55, 2.5, 0.32], [16, 65, 2, 0.26], [17, 71, 1.8, 0.26],
    [18, 60, 2.5, 0.34], [19, 64, 2, 0.28], [20, 67, 1.8, 0.28],
    [21, 60, 2.5, 0.32], [22, 67, 2, 0.26], [23, 72, 1.8, 0.26],

    [24, 53, 2.5, 0.34], [25, 60, 2, 0.28], [26, 65, 1.8, 0.28],
    [27, 53, 2.5, 0.32], [28, 65, 2, 0.26], [29, 69, 1.8, 0.28],
    [30, 60, 2.5, 0.34], [31, 64, 2, 0.26], [32, 67, 1.8, 0.28],
    [33, 60, 2.8, 0.34], [34, 67, 2, 0.26], [35, 72, 1.8, 0.26],
  ]
);

// 3. Jingle Bells (C major sparkling music box chorus, 4/4)
// C5=72, D5=74, E5=76, F5=77, G5=79
const JINGLE_SCORE = buildScore(
  132,
  32,
  [
    // Jingle bells, jingle bells, jingle all the way
    [0, 76, 1, 0.88], [1, 76, 1, 0.84], [2, 76, 2, 0.92],
    [4, 76, 1, 0.88], [5, 76, 1, 0.84], [6, 76, 2, 0.92],
    [8, 76, 1, 0.88], [9, 79, 1, 0.94], [10, 72, 1.5, 0.88], [11.5, 74, 0.5, 0.8],
    [12, 76, 3.5, 0.94],

    // Oh what fun it is to ride in a one-horse open sleigh
    [16, 77, 1, 0.9], [17, 77, 1, 0.86], [18, 77, 1.5, 0.9], [19.5, 77, 0.5, 0.82],
    [20, 77, 1, 0.88], [21, 76, 1, 0.86], [22, 76, 1, 0.84], [23, 76, 0.5, 0.78], [23.5, 76, 0.5, 0.78],
    [24, 79, 1, 0.94], [25, 79, 1, 0.88], [26, 77, 1, 0.86], [27, 74, 1, 0.84],
    [28, 72, 3.5, 0.96],
  ],
  [
    [0, 60, 2, 0.34], [1, 67, 1.2, 0.26], [2, 64, 2, 0.3], [3, 67, 1.2, 0.26],
    [4, 60, 2, 0.34], [5, 67, 1.2, 0.26], [6, 64, 2, 0.3], [7, 67, 1.2, 0.26],
    [8, 60, 2, 0.34], [9, 64, 1.5, 0.28], [10, 67, 2, 0.3],
    [12, 60, 2.5, 0.34], [13, 64, 1.5, 0.26], [14, 67, 1.8, 0.28], [15, 72, 1.2, 0.24],

    [16, 53, 2, 0.34], [17, 60, 1.2, 0.26], [18, 65, 2, 0.3], [19, 69, 1.2, 0.26],
    [20, 60, 2, 0.34], [21, 64, 1.5, 0.28], [22, 67, 2, 0.3], [23, 72, 1.2, 0.24],
    [24, 55, 2, 0.34], [25, 62, 1.5, 0.28], [26, 65, 2, 0.3], [27, 71, 1.2, 0.26],
    [28, 60, 3.2, 0.38], [29, 64, 2, 0.28], [30, 67, 2, 0.28],
  ]
);

const SCORES: Record<SongId, SongScore> = {
  wish: WISH_SCORE,
  silent: SILENT_SCORE,
  jingle: JINGLE_SCORE,
};

export class CrystalMusicBox {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;

  private currentSong: SongId = 'wish';
  private playing = false;
  private pausedByVisibility = false;

  private schedulerTimer: number | null = null;
  private songStartTime = 0;
  private nextNoteIndex = 0;
  private loopCount = 0;

  private handleVisibilityChange = (): void => {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.playing) {
        this.pausedByVisibility = true;
        void this.ctx.suspend();
      }
    } else if (this.pausedByVisibility) {
      this.pausedByVisibility = false;
      if (this.playing) {
        void this.ctx.resume();
      }
    }
  };

  constructor(initialSong: SongId = 'wish') {
    this.currentSong = initialSong;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.76;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createAuroraImpulse(this.ctx, 2.35, 2.8);

      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.42;

      this.dryGain.connect(compressor);
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createAuroraImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * Math.min(1, i / (rate * 0.015));
        const white = Math.random() * 2 - 1;
        // Soft lowpass damping so reverb feels icy & silky rather than harsh
        lp = lp * 0.76 + white * 0.24;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  public unlockAndStart(song?: SongId): void {
    if (song) {
      this.currentSong = song;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playing = true;
    this.resetPlaybackClock();
    this.startScheduler();
  }

  public setSong(song: SongId): void {
    this.currentSong = song;
    if (this.playing && this.ctx) {
      this.resetPlaybackClock();
    }
  }

  public getSong(): SongId {
    return this.currentSong;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public togglePlay(): boolean {
    if (this.playing) {
      this.stopMusic();
      return false;
    }
    this.unlockAndStart();
    return true;
  }

  public stopMusic(): void {
    this.playing = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private resetPlaybackClock(): void {
    if (!this.ctx) return;
    this.songStartTime = this.ctx.currentTime + 0.14;
    this.nextNoteIndex = 0;
    this.loopCount = 0;
  }

  private startScheduler(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }
    this.scheduleUpcomingNotes();
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleUpcomingNotes();
    }, 60);
  }

  private scheduleUpcomingNotes(): void {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;

    const score = SCORES[this.currentSong];
    const secPerBeat = 60 / score.bpm;
    const lookAhead = 0.24;
    const now = this.ctx.currentTime;

    while (true) {
      const note = score.notes[this.nextNoteIndex];
      const noteTime = this.songStartTime + (this.loopCount * score.loopBeats + note.beat) * secPerBeat;
      if (noteTime > now + lookAhead) {
        break;
      }

      if (noteTime >= now - 0.04) {
        const playTime = Math.max(now + 0.005, noteTime);
        this.triggerMusicBoxNote(playTime, note.midi, note.dur * secPerBeat, note.vel, note.layer);
      }

      this.nextNoteIndex++;
      if (this.nextNoteIndex >= score.notes.length) {
        this.nextNoteIndex = 0;
        this.loopCount++;
      }
    }
  }

  private triggerMusicBoxNote(
    time: number,
    midi: number,
    durSec: number,
    velocity: number,
    layer: 'melody' | 'harmony'
  ): void {
    if (!this.ctx || !this.dryGain || !this.reverbNode) return;
    const freq = midiToFreq(midi);
    const decay = layer === 'melody' ? Math.max(1.25, durSec * 1.45) : Math.max(1.4, durSec * 1.3);

    const voiceGain = this.ctx.createGain();
    const peak = (layer === 'melody' ? 0.2 : 0.095) * velocity;

    voiceGain.gain.setValueAtTime(0.0001, time);
    voiceGain.gain.linearRampToValueAtTime(peak, time + 0.006);
    voiceGain.gain.exponentialRampToValueAtTime(peak * 0.34, time + 0.16);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    // Subtle stereo panning by pitch (lower slightly left, higher slightly right)
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-0.55, Math.min(0.55, ((midi - 72) / 20) * 0.45));
      voiceGain.connect(panner);
      panner.connect(this.dryGain);
      panner.connect(this.reverbNode);
    } else {
      voiceGain.connect(this.dryGain);
      voiceGain.connect(this.reverbNode);
    }

    // 1. Pure warm fundamental
    const osc1 = this.ctx.createOscillator();
    osc1.type = layer === 'melody' ? 'sine' : 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.connect(voiceGain);
    osc1.start(time);
    osc1.stop(time + decay + 0.05);

    if (layer === 'melody') {
      // 2. Soft octave shimmer
      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);
      g2.gain.setValueAtTime(0.16, time);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + decay * 0.42);
      osc2.connect(g2);
      g2.connect(voiceGain);
      osc2.start(time);
      osc2.stop(time + decay * 0.45);

      // 3. Crystalline music-box tine metallic ping (~2.995x harmonic, crisp short decay)
      const osc3 = this.ctx.createOscillator();
      const g3 = this.ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 3.004, time);
      g3.gain.setValueAtTime(0.085, time);
      g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
      osc3.connect(g3);
      g3.connect(voiceGain);
      osc3.start(time);
      osc3.stop(time + 0.14);
    }
  }

  /** Rising crystalline arpeggio when lighting up the tree */
  public playLightUpChord(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    const chord = [67, 71, 74, 78, 79, 83, 86, 91];
    chord.forEach((midi, idx) => {
      this.triggerMusicBoxNote(now + idx * 0.068, midi, 1.8, 0.72 + idx * 0.03, 'melody');
    });
  }

  /** Delicate bell chime when clicking a crystal wishing ornament */
  public playOrnamentChime(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scale = [79, 81, 83, 86, 88, 91, 93, 95];
    const midi = scale[index % scale.length];
    const now = ctx.currentTime + 0.01;
    this.triggerMusicBoxNote(now, midi, 1.3, 0.82, 'melody');
    this.triggerMusicBoxNote(now + 0.055, midi + 7, 1.0, 0.45, 'melody');
  }

  /** Sparkling fairy-dust cascade for top star fireworks */
  public playStarFirework(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = [83, 86, 91, 95, 98, 91, 95];
    notes.forEach((midi, i) => {
      this.triggerMusicBoxNote(now + i * 0.048, midi, 1.1, 0.62, 'melody');
    });
  }

  /** Ethereal high twinkle for clicking the night sky */
  public playShootingStar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const start = 88 + Math.floor(Math.random() * 6);
    this.triggerMusicBoxNote(now, start, 0.9, 0.48, 'melody');
    this.triggerMusicBoxNote(now + 0.06, start + 5, 0.9, 0.36, 'melody');
  }

  /** Dreamy shimmer sweep when morphing between tree and galaxy nebula */
  public playMorphSwoosh(toNebula: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = toNebula ? [86, 83, 79, 74, 71] : [71, 74, 79, 83, 86];
    notes.forEach((midi, i) => {
      this.triggerMusicBoxNote(now + i * 0.055, midi, 1.2, 0.5, 'melody');
    });
  }

  /** Dazzling starburst bloom cascade when the Christmas tree explodes into the Crystal Starfield Cosmos */
  public playStarburstBloom(): void {
    if (!this.playing) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    // Warm sparkling bass resonance + glittering ascending crystal arpeggio
    this.triggerMusicBoxNote(now, 64, 2.2, 0.52, 'harmony');
    this.triggerMusicBoxNote(now + 0.03, 71, 2.1, 0.48, 'harmony');
    const burst = [76, 79, 83, 86, 91, 95, 98, 95];
    burst.forEach((midi, i) => {
      this.triggerMusicBoxNote(now + 0.04 + i * 0.046, midi, 1.5, 0.64, 'melody');
    });
  }

  /** Gentle harmonic sonar & crystal chime when toggling the JNMU Starlight Medical Imaging Easter Egg */
  public playImagingScanChime(enabled: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    if (enabled) {
      // Soft MRI resonant harmonic fifth + ascending crystalline scan pulse
      this.triggerMusicBoxNote(now, 69, 2.0, 0.42, 'harmony');
      this.triggerMusicBoxNote(now + 0.04, 76, 1.9, 0.45, 'harmony');
      const sweep = [81, 84, 88, 93, 96];
      sweep.forEach((midi, i) => {
        this.triggerMusicBoxNote(now + 0.06 + i * 0.062, midi, 1.4, 0.56, 'melody');
      });
    } else {
      // Calm descending resolution back to warm tree
      const notes = [88, 84, 81, 76];
      notes.forEach((midi, i) => {
        this.triggerMusicBoxNote(now + i * 0.055, midi, 1.1, 0.44, 'melody');
      });
    }
  }

  /** Ethereal snowy cathedral bell cascade when discovering the Harbin Easter Egg */
  public playHarbinChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    // Resonant low cathedral bell + sparkling frost celesta cascade
    this.triggerMusicBoxNote(now, 60, 2.8, 0.68, 'harmony');
    this.triggerMusicBoxNote(now + 0.04, 67, 2.6, 0.55, 'harmony');
    const bells = [72, 76, 79, 83, 86, 91, 96];
    bells.forEach((midi, i) => {
      this.triggerMusicBoxNote(now + 0.08 + i * 0.085, midi, 2.0, 0.62 + i * 0.03, 'melody');
    });
  }

  public dispose(): void {
    this.stopMusic();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
