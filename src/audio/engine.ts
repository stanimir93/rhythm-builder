// The rhythm section. It schedules each beat a little ahead on the audio clock (so the timing stays
// exact whatever the UI does) and reads the store at every beat, so tempo, swing, mutes and pattern
// changes are heard straight away. The sounds are recorded samples (src/audio/samples.ts).
//
// At the top of every bar it plans that bar: the bass line, and whether the band marks the end of
// a phrase with a drum fill or a break.

import { createAudioContext } from '@/audio/context';
import { Band, Pitched, Sample, loadBand, nearest, roomImpulse } from '@/audio/samples';
import { BASS_BARS, BassNote, Chord, DrumKey, Groove, LEVEL_GAIN, PROGRESSIONS, Part, VoiceKey, chordTones, chordsIn, clampBpm, rowsOf } from '@/music/grooves';
import { useStore } from '@/state/store';

const LOOKAHEAD_S = 0.15;
const TICK_MS = 25;

const jitter = (ms: number) => ((Math.random() * 2 - 1) * ms) / 1000;
const vary = (v: number, by = 0.15) => v * (1 - by / 2 + Math.random() * by);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

interface Hit {
  vol: number;
  rate?: number;
  /** Seconds the note is held before it is damped; without it the sample rings out. */
  dur?: number;
  /** Seconds the damping takes. */
  fade?: number;
  /** Seconds to swell in, for brushes. */
  attack?: number;
  highpass?: number;
  /** Share sent to the room reverb. */
  room?: number;
}

/** Where in a beat a note falls: on it, on the middle triplet, or on the late "and". */
type Place = 'on' | 'mid' | 'late';
type FillHit = [beat: number, place: Place, vol: number];

// Snare fills over beats 3 and 4 of the last bar of a phrase, each building into the next 1.
const FILLS: FillHit[][] = [
  [[2, 'on', 0.5], [2, 'late', 0.55], [3, 'on', 0.7], [3, 'late', 0.9]],
  [[2, 'on', 0.6], [3, 'on', 0.7], [3, 'late', 0.9]],
  [[2, 'late', 0.5], [3, 'on', 0.65], [3, 'late', 0.9]],
  [[3, 'on', 0.6], [3, 'late', 0.9]],
];
const TRIPLET_FILLS: FillHit[][] = [
  [[3, 'on', 0.55], [3, 'mid', 0.7], [3, 'late', 0.9]],
  [[2, 'on', 0.5], [2, 'late', 0.55], [3, 'on', 0.65], [3, 'mid', 0.75], [3, 'late', 0.9]],
  [[2, 'late', 0.5], [3, 'on', 0.6], [3, 'late', 0.9]],
];

// Sixteenth-note fills for street grooves: [beat, sixteenth of the beat, volume].
const SIXTEENTH_FILLS: [number, number, number][][] = [
  [[3, 0, 0.6], [3, 1, 0.5], [3, 2, 0.7], [3, 3, 0.9]],
  [[2, 2, 0.5], [3, 0, 0.6], [3, 2, 0.75], [3, 3, 0.9]],
  [[3, 2, 0.7], [3, 3, 0.9]],
  [[2, 0, 0.5], [2, 3, 0.55], [3, 0, 0.6], [3, 1, 0.5], [3, 2, 0.75], [3, 3, 0.9]],
];

interface BarPlan {
  cue: 'fill' | 'break' | null;
  fill: FillHit[];
  /** Sixteenth-note fill, for street grooves. */
  fill16: [number, number, number][];
  /** Where in the bar the jazz pianist comps (in eighths, 0 to 7), and how long each chord is held
   * in beats; not the same from bar to bar, as a pianist's isn't. */
  comp: [at: number, hold: number][];
  /** Which way up the pianist and the guitarist play the chord in this bar. */
  voicing: number;
  /** The guitarist slides into the next chord from a fret below, on beat 4. */
  slide: boolean;
  /** A fixed bass line's notes for this bar, in place of the note on each beat. */
  line?: { at: number; midi: number; hold: number }[];
  /** The bass note on each beat (MIDI; 0 is a rest) and how many beats it is held. */
  bass: number[];
  hold: number[];
  shape: number;
}

/** Keeps a bass note in the instrument's sampled range. */
function fit(note: number) {
  while (note > 57) note -= 12;
  while (note < 31) note += 12;
  return note;
}

/** A bar of walking bass: the root on 1, a shape through the chord, and a step into the next chord.
 * The shape changes from bar to bar, as a bassist's does. */
function walk(chord: Chord, next: Chord, lastShape: number) {
  const root = chord[0];
  const { third, fifth, top } = chordTones(chord[1]);
  const shapes = [
    [0, third, fifth],
    [0, 2, third],
    [0, fifth, third],
    [0, fifth, top],
    [12, top, fifth],
  ];
  let shape = Math.floor(Math.random() * shapes.length);
  if (shape === lastShape) shape = (shape + 1) % shapes.length;
  const notes = shapes[shape].map((interval) => fit(root + interval));
  const into =
    next[0] === root
      ? [root + third, root + fifth, root + top].map(fit)
      : [next[0] - 1, next[0] - 1, next[0] + 1, next[0] + 2, fit(next[0] - 5)];
  const choices = into.filter((n) => n !== notes[2]);
  return { bass: [...notes, pick(choices)], hold: [0.95, 0.95, 0.95, 0.95], shape };
}

/** A bar of two-beat bass: root on 1, fifth on 3, and now and then a step up into a new chord. */
function twoBeat(chord: Chord, next: Chord) {
  const root = chord[0];
  const stepUp = next[0] !== root && Math.random() < 0.3;
  return {
    bass: [root, 0, fit(root - 12 + chordTones(chord[1]).fifth), stepUp ? next[0] - 1 : 0],
    hold: [1.7, 0, stepUp ? 0.95 : 1.7, 0.9],
    shape: -1,
  };
}

/** A bar of a repeating bass line (salsa tumbao, a hip-hop or funk line): its notes for this chord. */
function fixedLine(notes: BassNote[], chord: Chord, next: Chord) {
  const root = fit(chord[0]);
  const fifth = fit(chord[0] - 12 + chordTones(chord[1]).fifth);
  const midi = (n: BassNote['note']) =>
    n === 'root' ? root : n === 'fifth' ? fifth : n === 'octave' ? fit(root + 12) : n === 'next' ? fit(next[0]) : fit(next[0] === chord[0] ? root - 2 : next[0] - 1);
  return notes.map((n) => ({ at: n.at, midi: midi(n.note), hold: n.hold }));
}

// How a swing pianist comps: a few short chords around the beat, different every bar. Each is
// [eighth of the bar, beats held]. Off-beat chords are short stabs; the odd one on the beat rings.
const COMPS: [number, number][][] = [
  [[0, 1.2], [3, 0.4]], // the Charleston rhythm
  [[3, 0.4], [7, 0.5]],
  [[1, 0.4], [4, 1]],
  [[3, 0.5]],
  [[2, 0.8], [5, 0.4]],
  [[7, 0.6]],
  [[1, 0.4], [3, 0.4], [6, 0.8]],
  [[0, 1.5]],
  [],
];

class Engine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private room: GainNode | null = null;
  private band: Band | null = null;
  private loading: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private uiTimers: ReturnType<typeof setTimeout>[] = [];
  private plan: BarPlan | null = null;
  /** The band comes back in on the next 1, after a fill or a break. */
  private landing = false;
  /** The master level last set, to change it only when the volume setting does. */
  private heard = -1;

  private ensure() {
    this.loading ??= this.setUp().catch((e: unknown) => {
      this.loading = null;
      useStore.setState({ soundError: e instanceof Error ? e.message : 'The sounds could not be loaded' });
      return false;
    });
    return this.loading;
  }

  private async setUp() {
    const ctx = this.ctx ?? createAudioContext();
    if (!ctx) throw new Error('Sound plays in the web version for now');
    // Resume in the same tap that pressed Play, before any await: browsers only allow sound then.
    void ctx.resume();
    if (!this.ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 3;
      const master = ctx.createGain();
      master.gain.value = this.level();
      master.connect(comp);
      comp.connect(ctx.destination);
      const reverb = ctx.createConvolver();
      reverb.buffer = roomImpulse(ctx);
      const room = ctx.createGain();
      room.gain.value = 0.5;
      room.connect(reverb);
      reverb.connect(master);
      this.ctx = ctx;
      this.master = master;
      this.room = room;
    }
    this.band = await loadBand(ctx);
    return true;
  }

  async start() {
    if (this.timer || useStore.getState().loading) return;
    void this.ctx?.resume();
    useStore.setState({ loading: !this.band, soundError: null });
    const ok = await this.ensure();
    useStore.setState({ loading: false });
    if (!ok || !this.ctx || this.timer) return;
    await this.ctx.resume();
    this.beat = 0;
    this.plan = null;
    this.landing = false;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    useStore.setState({ playing: true });
    this.tick();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.uiTimers.forEach(clearTimeout);
    this.uiTimers = [];
    useStore.setState({ playing: false, count: 0, sub: 0, bar: -1, cue: null });
  }

  toggle() {
    if (this.timer) this.stop();
    else void this.start();
  }

  /** The master level for the volume setting. Squared, so the slider feels even to the ear. */
  private level() {
    return 0.8 * Math.pow(useStore.getState().volume / 100, 2);
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx) return;
    const level = this.level();
    if (this.master && level !== this.heard) {
      // Glide there, so dragging the slider doesn't crackle.
      this.master.gain.setTargetAtTime(level, ctx.currentTime, 0.03);
      this.heard = level;
    }
    // After the tab slept, don't play a burst of missed beats: carry on from now.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      this.scheduleBeat(this.beat, this.nextTime);
      this.nextTime += 60 / useStore.getState().groove.bpm;
      this.beat++;
    }
  }

  private planBar(g: Groove, barIndex: number): BarPlan {
    const { phrasing } = useStore.getState();
    const prog = PROGRESSIONS[g.progression];
    const bars = chordsIn(g.progression, g.key);
    const chord = bars[barIndex];
    const next = bars[(barIndex + 1) % bars.length];
    const phraseEnd = (barIndex + 1) % prog.phrase === 0;
    const chorusEnd = barIndex === prog.bars.length - 1;
    const isBreak = (phrasing.breaks === 'phrase' && phraseEnd) || (phrasing.breaks === 'chorus' && chorusEnd);
    const fixed = BASS_BARS[g.bass];
    const line = fixed
      ? { bass: [0, 0, 0, 0], hold: [0, 0, 0, 0], shape: -1, line: fixedLine(fixed, chord, next) }
      : g.bass === 'walk'
        ? walk(chord, next, this.plan?.shape ?? -1)
        : twoBeat(chord, next);
    return {
      cue: isBreak ? 'break' : phrasing.fills && phraseEnd ? 'fill' : null,
      fill: pick(g.division === 3 ? TRIPLET_FILLS : FILLS),
      fill16: pick(SIXTEENTH_FILLS),
      // Not the comp or the voicing of the bar before.
      comp: pick(COMPS.filter((c) => c !== this.plan?.comp)),
      voicing: ((this.plan?.voicing ?? 0) + 1 + Math.floor(Math.random() * 2)) % 3,
      slide: next[0] !== chord[0] && Math.random() < 0.35,
      ...line,
    };
  }

  private scheduleBeat(b: number, t: number) {
    const ctx = this.ctx!;
    const band = this.band!;
    const { groove: g, trainer, spoken, spokenAnds, spokenQuarters, levels } = useStore.getState();
    // How loud the listener has each part: quieter, as balanced, or louder.
    const lv = (key: VoiceKey) => LEVEL_GAIN[levels[key]];
    const prog = PROGRESSIONS[g.progression];
    const barIndex = Math.floor(b / 4) % prog.bars.length;
    const beatInBar = b % 4;

    // Speed trainer: a little faster at the start of every phrase.
    if (trainer.step > 0 && b > 0 && b % (4 * trainer.everyBars) === 0 && g.bpm < trainer.target) {
      useStore.getState().setBpm(clampBpm(Math.min(trainer.target, g.bpm + trainer.step)));
    }

    if (beatInBar === 0 || !this.plan) this.plan = this.planBar(g, barIndex);
    const plan = this.plan;
    const spb = 60 / g.bpm;
    const steps = g.division;
    // When each step of the beat sounds: the swung "and", or even triplets.
    // With sixteenths the swing is theirs: the "e" and the "a" land late, the "and" stays put.
    const offset = (step: number) =>
      steps === 2 ? (step ? spb * (g.swing / 100) : 0) : steps === 3 ? (spb * step) / 3 : (spb / 2) * (Math.floor(step / 2) + (step % 2 ? g.swing / 100 : 0));
    // Where the "and" of the beat falls.
    const andAt = steps === 4 ? spb / 2 : offset(steps - 1);
    // And the sixteenths either side of it, the "e" and the "a" of "one e and a".
    const eAt = steps === 4 ? offset(1) : andAt / 2;
    const aAt = steps === 4 ? offset(3) : (andAt + spb) / 2;
    const place = (where: Place) => (where === 'on' ? 0 : where === 'mid' ? spb / 3 : andAt);
    const bars = chordsIn(g.progression, g.key);
    const chord = bars[barIndex];
    const walking = g.bass === 'walk';
    const p = g.pattern;
    const on = g.on;
    const backbeat = beatInBar % 2 === 1;
    const brush = g.snare === 'brush';
    const snare = (time: number, vol: number) =>
      brush
        ? this.hit(band.snare, time, { vol: vary(vol * 1.6) * lv('snare'), attack: 0.012, highpass: 1800, dur: 0.12, fade: 0.12, room: 0.4 })
        : this.hit(band.snare, time, { vol: vary(vol * 1.7) * lv('snare'), room: 0.3 });

    // Back in on the 1 after a fill or a break: a crash and a firm kick.
    if (this.landing && beatInBar === 0 && !g.parts) {
      this.landing = false;
      if (on.ride || on.hat) this.hit(band.crash, t, { vol: (brush ? 0.16 : 0.26) * lv('ride'), room: 0.3 });
      if (on.kick) this.hit(band.kick, t, { vol: 0.75 * lv('kick'), dur: 0.25, fade: 0.1 });
    }
    if (plan.cue && beatInBar === 3) this.landing = true;

    if (g.parts) {
      this.scheduleParts(g, g.parts, b, t, plan, chord, offset, lv);
    } else if (plan.cue === 'break') {
      // The whole band hits the 1 together and stops; only the count carries on.
      if (beatInBar === 0) {
        if (on.kick) this.hit(band.kick, t, { vol: 0.75 * lv('kick'), dur: 0.25, fade: 0.1 });
        if (on.snare) snare(t, 0.4);
        if (on.ride || on.hat) this.hit(band.hatClosed, t, { vol: 0.54 * lv(on.ride ? 'ride' : 'hat'), room: 0.15 });
        if (on.bass) this.bass(g, chord[0], t, spb * 0.45, lv('bass'));
        if (on.guitar) this.guitar(g, t, chord, Math.min(0.14, spb * 0.4), true, lv('guitar'));
        if (on.piano) this.piano(t, chord, 0.3, lv('piano'));
      }
    } else {
      const filling = plan.cue === 'fill' && beatInBar >= 2;
      for (let step = 0; step < steps; step++) {
        const s = beatInBar * steps + step;
        const tt = t + offset(step);
        const onBeat = step === 0;
        if (on.ride && p.ride[s]) {
          if (g.time === 'hat') {
            // Swing-era time: the hats open on 1 and 3 and close on 2 and 4.
            if (onBeat && !backbeat) this.hit(band.hatOpen, tt + jitter(3), { vol: vary(0.42) * lv('ride'), dur: spb * 0.9, fade: 0.06, room: 0.15 });
            // The hats and the bass drum are what a dancer steps to, so they sit well forward.
            else if (onBeat) this.hit(band.hatClosed, tt + jitter(3), { vol: vary(0.59) * lv('ride'), rate: vary(1, 0.03), room: 0.15 });
            else this.hit(band.hatSoft, tt + jitter(3), { vol: vary(0.37) * lv('ride'), rate: vary(1, 0.03), room: 0.15 });
          } else {
            // The skip note is quieter than the beats, and 2 and 4 lean in: that's the swing ride.
            this.hit(band.ride, tt + jitter(3), { vol: vary(!onBeat ? 0.34 : backbeat ? 0.6 : 0.48) * lv('ride'), room: 0.25 });
          }
        }
        // With time kept on the hats, their closing on 2 and 4 is already the foot.
        if (on.hat && p.hat[s] && !(g.time === 'hat' && on.ride)) this.hit(band.hat, tt + jitter(2), { vol: vary(0.37) * lv('hat'), room: 0.15 });
        if (on.kick && p.kick[s]) this.hit(band.kick, tt, { vol: vary(g.bass === 'two' ? 0.66 : 0.44, 0.1) * lv('kick'), dur: 0.25, fade: 0.1 });
        if (on.snare && p.snare[s] && !filling) snare(tt + jitter(4), onBeat ? 0.34 : 0.26);
        if (on.guitar && p.guitar[s]) {
          // Four to the bar, but not four of the same: the chord turns over halfway through the
          // bar, 2 and 4 are leaned on, and now and then beat 4 slides up into the next chord.
          const sliding = plan.slide && beatInBar === 3 && onBeat;
          const from: Chord = sliding ? [bars[(barIndex + 1) % bars.length][0] - 1, bars[(barIndex + 1) % bars.length][1]] : chord;
          this.guitar(g, tt + jitter(5), from, Math.min(backbeat ? 0.13 : 0.09, spb * 0.35), backbeat, lv('guitar'), plan.voicing + (beatInBar >= 2 ? 1 : 0));
        }
        // With a two-beat bass the pianist keeps the written rhythm (the "pah" of oom-pah).
        if (on.piano && walking === false && p.piano[s]) this.piano(tt + jitter(6), chord, onBeat ? spb : spb * 0.6, lv('piano'), plan.voicing + beatInBar);
      }
      // Over a walking bass the pianist comps: a few chords placed around the beat, new every bar.
      if (on.piano && walking) {
        for (const [eighth, hold] of plan.comp) {
          if (Math.floor(eighth / 2) !== beatInBar) continue;
          const late = eighth % 2 === 1;
          // A chord on the last "and" of the bar belongs to the next bar: it is played early.
          const ahead = late && beatInBar === 3 ? bars[(barIndex + 1) % bars.length] : chord;
          this.piano(t + (late ? andAt : 0) + jitter(8), ahead, spb * hold, lv('piano') * (late ? 0.9 : 1), plan.voicing);
        }
      }
      if (filling && on.snare) {
        for (const [beat, where, vol] of plan.fill) if (beat === beatInBar) snare(t + place(where) + jitter(3), vol * 0.5);
      }
      if (on.bass && plan.bass[beatInBar]) this.bass(g, plan.bass[beatInBar], t + jitter(4), spb * plan.hold[beatInBar], lv('bass'), beatInBar === 0);
    }

    if (on.click) this.click(t, beatInBar === 0, lv('click'));
    if (spoken[b % 8]) this.hit(band.counts[b % 8], t, { vol: 0.75 });
    // The "and" after a count falls where the band's off-beat does: swung, or on the last triplet.
    if (spokenAnds[b % 8]) this.hit(band.and, t + andAt, { vol: 0.65 });
    if (spokenQuarters[(b % 8) * 2]) this.hit(band.countE, t + eAt, { vol: 0.6 });
    if (spokenQuarters[(b % 8) * 2 + 1]) this.hit(band.countA, t + aAt, { vol: 0.6 });

    // Show the count when the beat is heard, not when it is scheduled.
    const delay = Math.max(0, (t - ctx.currentTime) * 1000);
    const cue = plan.cue;
    this.uiTimers.push(setTimeout(() => useStore.setState({ count: (b % 8) + 1, sub: 0, bar: barIndex, cue }), delay));
    // And the "e", the "and" and the "a" after it, as each comes by.
    [eAt, andAt, aAt].forEach((at, i) => this.uiTimers.push(setTimeout(() => useStore.setState({ sub: (i + 1) as 1 | 2 | 3 }), delay + at * 1000)));
    if (this.uiTimers.length > 64) this.uiTimers = this.uiTimers.slice(-16);
  }

  /** A beat of a Latin or street groove: each row of the grid plays the part the groove gives it. */
  private scheduleParts(
    g: Groove,
    parts: Partial<Record<DrumKey, Part>>,
    b: number,
    t: number,
    plan: BarPlan,
    chord: Chord,
    offset: (step: number) => number,
    lv: (key: VoiceKey) => number,
  ) {
    const band = this.band!;
    const spb = 60 / g.bpm;
    const steps = g.division;
    const beatInBar = b % 4;
    const on = g.on;
    const latin = g.family === 'latin';
    const rows = rowsOf(g);
    const drums = rows.filter((key) => !['guitar', 'piano', 'keys', 'arpeggio'].includes(parts[key]!));
    const anyDrum = drums.find((key) => on[key]);

    // Back in on the 1 after a fill or a break.
    if (this.landing && beatInBar === 0) {
      this.landing = false;
      if (anyDrum) this.hit(band.crash, t, { vol: 0.22 * lv(anyDrum), room: 0.3 });
    }

    if (plan.cue === 'break') {
      // Everyone hits the 1 together and stops; only the count carries on.
      if (beatInBar === 0) {
        for (const key of rows) if (on[key]) this.part(g, parts[key]!, t, 0, 0, chord, lv(key), true);
        if (on.bass) this.bass(g, fit(chord[0]), t, spb * 0.45, lv('bass'), true);
      }
      return;
    }

    const filling = plan.cue === 'fill' && beatInBar >= 2;
    for (const key of rows) {
      if (!on[key]) continue;
      const row = g.pattern[key];
      const part = parts[key]!;
      // The fill takes over from the snare, or in a Latin band from the bell and the timbales.
      if (filling && (part === 'snare' || part === 'esnare' || part === 'cascara' || (latin && part === 'cowbell'))) continue;
      for (let step = 0; step < steps; step++) {
        // A pattern two bars long is read from the bar the music is in.
        const s = (b * steps + step) % row.length;
        if (row[s]) this.part(g, part, t + offset(step) + jitter(3), s / steps, step, chord, lv(key));
      }
    }
    if (filling) {
      const key = rows.find((k) => on[k] && (latin ? parts[k] === 'cascara' || parts[k] === 'cowbell' || parts[k] === 'conga' || parts[k] === 'bongo' || parts[k] === 'tambora' || parts[k] === 'esnare' : parts[k] === 'snare' || parts[k] === 'esnare' || parts[k] === 'clap' || parts[k] === 'kick'));
      if (key) {
        if (steps === 4) {
          for (const [beat, six, vol] of plan.fill16) {
            if (beat === beatInBar) this.hit(latin ? band.perc.timbale : band.snare, t + offset(six) + jitter(3), { vol: vary(vol * 0.75) * lv(key), room: 0.3 });
          }
        } else {
          for (const [beat, where, vol] of plan.fill) {
            if (beat === beatInBar && where !== 'mid') {
              this.hit(latin ? band.perc.timbale : band.snare, t + (where === 'on' ? 0 : offset(steps - 1)) + jitter(3), { vol: vary(vol * 0.75) * lv(key), rate: where === 'on' ? 1 : 0.84, room: 0.3 });
            }
          }
        }
      }
    }
    if (plan.cue && beatInBar === 3) this.landing = true;

    if (on.bass) {
      // In the bar of a fill the bass still plays; it is what carries a dancer through.
      for (const n of plan.line ?? []) {
        if (Math.floor(n.at) !== beatInBar) continue;
        // A note between the beats falls where the grid puts it, swing included.
        const inBeat = n.at - beatInBar;
        const at = steps === 3 ? inBeat * spb : offset(Math.round(inBeat * steps));
        this.bass(g, n.midi, t + at + jitter(3), spb * n.hold, lv('bass'), n.at === 0);
      }
    }
  }

  /** One note of a Latin or street part. `beat` is where in the pattern it falls, in beats. */
  private part(g: Groove, part: Part, t: number, beat: number, step: number, chord: Chord, level: number, accent = false) {
    const band = this.band!;
    const perc = band.perc;
    const spb = 60 / g.bpm;
    const onBeat = step === 0;
    const inBar = beat % 4;
    switch (part) {
      case 'cowbell':
        // Low and open on the beat, higher and lighter between.
        return this.hit(perc.cowbell, t, { vol: vary(onBeat ? 0.5 : 0.32) * level, rate: onBeat ? 0.84 : 1, dur: 0.22, fade: 0.08, room: 0.2 });
      case 'clave':
        return this.hit(perc.clave, t, { vol: vary(0.6, 0.08) * level, room: 0.25 });
      case 'conga':
        // The tumbao: a slap on 2, open tones on 4 and its "and", and soft touches elsewhere.
        if (inBar >= 3) return this.hit(inBar === 3 ? perc['conga-open'] : perc['conga-low'], t, { vol: vary(0.62) * level, room: 0.2 });
        if (inBar === 1) return this.hit(perc['conga-slap'], t, { vol: vary(0.6) * level, room: 0.2 });
        return this.hit(perc['conga-slap'], t, { vol: vary(0.28) * level, rate: 0.9, dur: 0.08, fade: 0.05, room: 0.15 });
      case 'bongo':
        // The martillo: accents on the beats, the low drum on 4.
        if (inBar === 3) return this.hit(perc['bongo-low'], t, { vol: vary(0.62) * level, room: 0.2 });
        return this.hit(perc['bongo-hi'], t, { vol: vary(onBeat ? 0.5 : 0.3) * level, rate: onBeat ? 1 : 1.06, room: 0.2 });
      case 'guiro':
        // A long scrape on the beat, short ones after it.
        return inBar % 2 === 0 && onBeat
          ? this.hit(perc['guiro-long'], t, { vol: vary(0.45) * level, room: 0.15 })
          : this.hit(perc['guiro-short'], t, { vol: vary(0.36) * level, room: 0.15 });
      case 'guira':
        return this.hit(perc.cabasa, t, { vol: vary(onBeat ? 0.5 : 0.34) * level, rate: onBeat ? 1 : 1.08, room: 0.15 });
      case 'cascara':
        return this.hit(perc.sidestick, t, { vol: vary(0.5) * level, rate: 1.15, room: 0.25 });
      case 'tambora':
        // Stood in for by other drums: the stick on the wood on 1 and 3, a slap on 2, and the
        // open skin on 4 and its "and", rolling into the next bar.
        if (inBar >= 3) return this.hit(perc['conga-low'], t, { vol: vary(0.65) * level, rate: 0.85, room: 0.2 });
        if (inBar === 1 || !onBeat) return this.hit(perc['conga-slap'], t, { vol: vary(onBeat ? 0.55 : 0.3) * level, rate: 0.85, room: 0.2 });
        return this.hit(perc.sidestick, t, { vol: vary(0.5) * level, rate: 0.9, room: 0.2 });
      case 'maracas':
        return this.hit(perc.maracas, t, { vol: vary(onBeat ? 0.34 : 0.24) * level, room: 0.15 });
      case 'arpeggio': {
        // One note of the chord at a time, up and back.
        const [low, high] = this.voicing(chord);
        const notes = [chord[0] + 12, low, high, low];
        return this.pitched(band.guitar, notes[Math.round(beat * 2) % 4], t, { vol: vary(onBeat ? 0.36 : 0.28) * level, dur: spb * 1.2, fade: 0.15, room: 0.3 });
      }
      case 'esnare':
        return this.hit(perc.esnare, t, { vol: vary(0.8, 0.06) * level, room: 0.3 });
      case 'kick':
        return this.hit(band.kick, t, { vol: vary(accent || beat === 0 ? 0.75 : 0.66, 0.08) * level, dur: 0.25, fade: 0.1 });
      case 'snare':
        // On 2 and 4 it cracks; anywhere else it is a ghost note.
        return onBeat && (inBar === 1 || inBar === 3 || accent)
          ? this.hit(band.snare, t, { vol: vary(0.75, 0.08) * level, room: 0.3 })
          : this.hit(band.snare, t, { vol: vary(0.22) * level, room: 0.2 });
      case 'clap':
        return this.hit(perc.clap, t, { vol: vary(0.55, 0.08) * level, room: 0.35 });
      case 'hatClosed':
        return this.hit(step % 2 === 0 ? band.hatClosed : band.hatSoft, t, { vol: vary(onBeat ? 0.47 : step === 2 ? 0.37 : 0.27) * level, rate: vary(1, 0.03), room: 0.1 });
      case 'hatOpen':
        return this.hit(band.hatOpen, t, { vol: vary(0.35) * level, dur: spb * 0.4, fade: 0.05, room: 0.15 });
      case 'guitar':
        return this.guitar({ ...g, guitarSound: 'guitar' }, t, chord, Math.min(0.12, spb * 0.3), onBeat, level);
      case 'piano':
        return this.piano(t, chord, spb * 0.45, level);
      case 'keys': {
        const v = vary(0.24, 0.2) * level;
        return this.voicing(chord).forEach((m, i) => this.pitched(band.keys, m, t + i * 0.004, { vol: v, dur: Math.max(0.2, spb * (g.division === 4 ? 0.7 : 0.5)), fade: 0.12, room: 0.3 }));
      }
    }
  }

  // ---- sounds ----

  private hit(sample: Sample, time: number, h: Hit) {
    const ctx = this.ctx!;
    const t = Math.max(time, ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    if (h.rate) src.playbackRate.value = h.rate;
    const g = ctx.createGain();
    const vol = h.vol * sample.gain;
    if (h.attack) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + h.attack);
    } else {
      g.gain.setValueAtTime(vol, t);
    }
    let stopAt: number | undefined;
    if (h.dur !== undefined) {
      const fade = h.fade ?? 0.05;
      g.gain.setTargetAtTime(0, t + h.dur, fade / 3);
      stopAt = t + h.dur + fade * 2;
    }
    let node: AudioNode = src;
    if (h.highpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = h.highpass;
      src.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.master!);
    if (h.room) {
      const send = ctx.createGain();
      send.gain.value = h.room;
      g.connect(send);
      send.connect(this.room!);
    }
    src.start(t, sample.onset);
    if (stopAt) src.stop(stopAt);
  }

  private pitched(inst: Pitched, midi: number, time: number, h: Hit) {
    const { sample, rate } = nearest(inst, midi);
    this.hit(sample, time, { ...h, rate });
  }

  /** Upright bass, or the tuba of a 1920s band, which plays shorter notes: it has to breathe. */
  private bass(g: Groove, midi: number, t: number, dur: number, level: number, accent = false) {
    if (g.bassSound === 'synth') this.pitched(this.band!.sbass, midi, t, { vol: vary(accent ? 0.6 : 0.54, 0.08) * level, dur, fade: 0.05 });
    else if (g.bassSound === 'electric') this.pitched(this.band!.ebass, midi, t, { vol: vary(accent ? 0.62 : 0.55, 0.1) * level, dur, fade: 0.06, room: 0.05 });
    else if (g.bassSound === 'tuba') this.pitched(this.band!.tuba, midi, t, { vol: vary(accent ? 0.62 : 0.54, 0.1) * level, dur: dur * 0.6, fade: 0.08, room: 0.2 });
    else this.pitched(this.band!.bass, midi, t, { vol: vary(accent ? 0.6 : 0.5, 0.1) * level, dur, fade: 0.08, room: 0.05 });
  }

  /** The chord, one of three ways up: players do not sit on one shape. Kept in the middle of the
   * keyboard, clear of the bass and never shrill. */
  private voicing([root, quality]: Chord, which = 0) {
    const { third, fifth, top } = chordTones(quality);
    // A ninth colours every chord but the half-diminished, where it would clash.
    const colour = quality === 'm7b5' ? fifth : 14;
    const shapes = [
      [third, top, 12 + fifth],
      [top, 12 + third, 12 + fifth],
      [third, fifth, top, colour],
    ];
    return shapes[((which % 3) + 3) % 3].map((interval) => {
      let note = root + 12 + interval;
      while (note > 74) note -= 12;
      while (note < 52) note += 12;
      return note;
    });
  }

  /** The chord chop: a rhythm guitar, Freddie Green style, or a banjo. Strummed low to high, and
   * never quite the same strum twice. */
  private guitar(g: Groove, t: number, chord: Chord, dur: number, accent: boolean, level: number, which = 0) {
    const [low, high] = this.voicing(chord, which).sort((a, b) => a - b);
    const strum = 0.006 + Math.random() * 0.006;
    if (g.guitarSound === 'banjo') {
      [low, high, chord[0] + 24].forEach((m, i) =>
        this.pitched(this.band!.banjo, m, t + i * strum, { vol: vary(accent ? 0.2 : 0.16) * level, dur: dur * 1.5, fade: 0.06, room: 0.15 }),
      );
    } else {
      [chord[0] + 12, low, high].forEach((m, i) =>
        this.pitched(this.band!.guitar, m, t + i * strum, { vol: vary(accent ? 0.25 : 0.17, 0.25) * level, dur, fade: 0.05, room: 0.15 }),
      );
    }
  }

  private piano(t: number, chord: Chord, dur: number, level: number, which = 0) {
    const v = vary(0.26, 0.4) * level;
    // The top note sings a little; the hands do not land dead together.
    const notes = this.voicing(chord, which).sort((a, b) => a - b);
    notes.forEach((m, i) =>
      this.pitched(this.band!.piano, m, t + i * (0.003 + Math.random() * 0.005), { vol: v * (i === notes.length - 1 ? 1.15 : 0.9), dur: Math.max(0.2, dur), fade: 0.18, room: 0.3 }),
    );
  }

  private click(t: number, accent: boolean, level: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = accent ? 1600 : 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime((accent ? 0.35 : 0.2) * level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + 0.07);
  }
}

export const engine = new Engine();
