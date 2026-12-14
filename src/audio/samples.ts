// The band's recorded sounds: fetched and decoded once, the first time Play is pressed.
// Files live in public/samples (see scripts/fetch-samples.sh for where they come from).

export interface Sample {
  buffer: AudioBuffer;
  /** Seconds of silence before the sound starts (MP3s carry some), skipped on playback. */
  onset: number;
  /** Brings every sample to the same peak level. */
  gain: number;
}

/** A pitched instrument: samples keyed by MIDI note, every three semitones. */
export type Pitched = Map<number, Sample>;

export interface Band {
  kick: Sample;
  snare: Sample;
  /** The hi-hat closed with the foot. */
  hat: Sample;
  hatClosed: Sample;
  /** A lighter closed hit, for the skip note between the beats. */
  hatSoft: Sample;
  hatOpen: Sample;
  ride: Sample;
  crash: Sample;
  bass: Pitched;
  piano: Pitched;
  guitar: Pitched;
  banjo: Pitched;
  tuba: Pitched;
  /** Electric bass and electric piano, for Latin and street grooves. */
  ebass: Pitched;
  sbass: Pitched;
  keys: Pitched;
  /** Latin percussion and the hand clap. */
  perc: Record<Perc, Sample>;
  /** The spoken counts, "one" to "eight". */
  counts: Sample[];
  /** The spoken "and", for the counts between the beats. */
  and: Sample;
  /** The spoken "e" and "a", for the sixteenths either side of it. */
  countE: Sample;
  countA: Sample;
}

const PERC = [
  'cowbell',
  'clave',
  'conga-slap',
  'conga-open',
  'conga-low',
  'bongo-hi',
  'bongo-low',
  'guiro-short',
  'guiro-long',
  'cabasa',
  'timbale',
  'sidestick',
  'clap',
  'esnare',
  'maracas',
] as const;
export type Perc = (typeof PERC)[number];

const PITCHED = {
  bass: [31, 34, 37, 40, 43, 46, 49, 52, 55],
  piano: [52, 55, 58, 61, 64, 67, 70, 73, 76],
  guitar: [49, 52, 55, 58, 61, 64, 67],
  banjo: [52, 55, 58, 61, 64, 67, 70],
  tuba: [31, 34, 37, 40, 43, 46, 49, 52, 55],
  ebass: [31, 34, 37, 40, 43, 46, 49, 52, 55],
  sbass: [31, 34, 37, 40, 43, 46, 49, 52, 55],
  keys: [52, 55, 58, 61, 64, 67, 70, 73, 76],
};

async function load(ctx: BaseAudioContext, path: string): Promise<Sample> {
  // Relative, so the app works wherever it is served from: a domain's root or a folder of it.
  const res = await fetch(`samples/${path}.mp3`);
  if (!res.ok) throw new Error(`Couldn't load the sound ${path} (${res.status})`);
  const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  let first = 0;
  while (first < data.length && Math.abs(data[first]) < peak * 0.02) first++;
  return { buffer, onset: Math.max(0, first / buffer.sampleRate - 0.002), gain: peak > 0 ? Math.min(10, 1 / peak) : 1 };
}

async function loadPitched(ctx: BaseAudioContext, dir: keyof typeof PITCHED): Promise<Pitched> {
  const notes = PITCHED[dir];
  const samples = await Promise.all(notes.map((m) => load(ctx, `${dir}/${m}`)));
  return new Map(notes.map((m, i) => [m, samples[i]]));
}

export async function loadBand(ctx: BaseAudioContext): Promise<Band> {
  const [kick, snare, hat, hatClosed, hatSoft, hatOpen, ride, crash, bass, piano, guitar, banjo, tuba, ebass, sbass, keys, perc, counts, and, countE, countA] = await Promise.all([
    load(ctx, 'drums/kick'),
    load(ctx, 'drums/snare'),
    load(ctx, 'drums/hat'),
    load(ctx, 'drums/hat-closed'),
    load(ctx, 'drums/hat-closed-soft'),
    load(ctx, 'drums/hat-open'),
    load(ctx, 'drums/ride'),
    load(ctx, 'drums/crash'),
    loadPitched(ctx, 'bass'),
    loadPitched(ctx, 'piano'),
    loadPitched(ctx, 'guitar'),
    loadPitched(ctx, 'banjo'),
    loadPitched(ctx, 'tuba'),
    loadPitched(ctx, 'ebass'),
    loadPitched(ctx, 'sbass'),
    loadPitched(ctx, 'keys'),
    Promise.all(PERC.map((name) => load(ctx, `perc/${name}`))),
    Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map((n) => load(ctx, `count/${n}`))),
    load(ctx, 'count/and'),
    load(ctx, 'count/e'),
    load(ctx, 'count/a'),
  ]);
  const percussion = Object.fromEntries(PERC.map((name, i) => [name, perc[i]])) as Record<Perc, Sample>;
  return { kick, snare, hat, hatClosed, hatSoft, hatOpen, ride, crash, bass, piano, guitar, banjo, tuba, ebass, sbass, keys, perc: percussion, counts, and, countE, countA };
}

/** The sample closest to a note, and the playback rate that re-pitches it to that note. */
export function nearest(inst: Pitched, midi: number) {
  let best = -1;
  for (const m of inst.keys()) if (best < 0 || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
  return { sample: inst.get(best)!, rate: Math.pow(2, (midi - best) / 12) };
}

/** A small room: a synthetic impulse response, so the dry samples sit in one space. */
export function roomImpulse(ctx: BaseAudioContext) {
  const length = Math.floor(ctx.sampleRate * 1.3);
  const ir = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      smooth = smooth * 0.6 + (Math.random() * 2 - 1) * 0.4;
      d[i] = smooth * Math.exp(-i / (ctx.sampleRate * 0.28));
    }
  }
  return ir;
}
