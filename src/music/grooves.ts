// The music: what a groove is, the chord progressions it can loop, and the built-in presets.
// A bar is 4 beats, each cut in two (the beat and its swung "and": 8 steps) or in three (triplets:
// 12 steps). In a pattern 1 is a hit and 0 a rest.

export type DrumKey = 'ride' | 'hat' | 'kick' | 'snare' | 'guitar' | 'piano';
export type VoiceKey = DrumKey | 'bass' | 'click';
export type Division = 2 | 3 | 4;
export type BassStyle = 'walk' | 'two' 
  | 'tumbao'
  | 'chacha'
  | 'derecho'
  | 'majao'
  | 'mambo'
  | 'bolero'
  | 'merengue'
  | 'hiphop'
  | 'house'
  | 'funk'
  | 'popping'
  | 'disco'
  | 'krump'
  | 'dancehall'
  | 'kizomba'
  | 'zouk';
export type SnareSound = 'stick' | 'brush';
/** What the drummer keeps time on: the ride cymbal (1940s on) or the hi-hats (the swing era). */
export type TimeSound = 'ride' | 'hat';
export type BassSound = 'upright' | 'tuba' | 'electric' | 'synth';
export type GuitarSound = 'guitar' | 'banjo';
export type ProgressionId =
  | 'aaba32'
  | 'abac32'
  | 'tune16'
  | 'minor32'
  | 'swing8'
  | 'blues12'
  | 'minorBlues12'
  | 'two8'
  | 'salsa8'
  | 'son8'
  | 'latinMinor8'
  | 'bachata8'
  | 'vamp8'
  | 'streetMinor8'
  | 'house8';

/** The kind of music: each has its own presets, instruments and chords. */
export type Family = 'jazz' | 'latin' | 'street';
export const FAMILIES: { id: Family; label: string }[] = [
  { id: 'jazz', label: 'Jazz' },
  { id: 'latin', label: 'Latin' },
  { id: 'street', label: 'Street' },
];

/** What a row of the grid plays in a Latin or street groove. (A jazz groove's rows are what
 * their names say: ride, hi-hat, kick, snare, guitar, piano.) */
export type Part =
  | 'cowbell'
  | 'clave'
  | 'conga'
  | 'bongo'
  | 'guiro'
  | 'guira'
  | 'cascara'
  | 'tambora'
  | 'maracas'
  | 'arpeggio'
  | 'esnare'
  | 'kick'
  | 'snare'
  | 'clap'
  | 'hatClosed'
  | 'hatOpen'
  | 'guitar'
  | 'piano'
  | 'keys';

export const PART_NAMES: Record<Part, { label: string; short: string; sub: string }> = {
  cowbell: { label: 'Cowbell', short: 'Bell', sub: 'marks the beats' },
  clave: { label: 'Clave', short: 'Clave', sub: 'the key rhythm, over two bars' },
  conga: { label: 'Congas', short: 'Conga', sub: 'slap on 2, open tones on 4' },
  bongo: { label: 'Bongos', short: 'Bongo', sub: 'steady eighths, low on 4' },
  guiro: { label: 'Güiro', short: 'Güiro', sub: 'long scrape, two short' },
  guira: { label: 'Güira', short: 'Güira', sub: 'the metal scraper' },
  cascara: { label: 'Timbales', short: 'Timbal', sub: 'cáscara, on the shell' },
  tambora: { label: 'Tambora', short: 'Tambora', sub: 'stick on the rim, hand on the skin' },
  maracas: { label: 'Maracas', short: 'Maracas', sub: 'soft, even eighths' },
  arpeggio: { label: 'Guitar', short: 'Guitar', sub: 'gentle arpeggios' },
  esnare: { label: 'Electronic snare', short: 'Snare', sub: 'hard, where you hit' },
  kick: { label: 'Kick drum', short: 'Kick', sub: 'the low thump' },
  snare: { label: 'Snare', short: 'Snare', sub: 'backbeat on 2 and 4' },
  clap: { label: 'Clap', short: 'Clap', sub: 'on 2 and 4' },
  hatClosed: { label: 'Hi-hat', short: 'Hat', sub: 'closed, keeps time' },
  hatOpen: { label: 'Open hi-hat', short: 'Open', sub: 'on the off-beats' },
  guitar: { label: 'Guitar', short: 'Guitar', sub: 'rhythm chops' },
  piano: { label: 'Piano', short: 'Piano', sub: 'montuno' },
  keys: { label: 'Electric piano', short: 'Keys', sub: 'chord stabs' },
};

export interface Groove {
  id: string;
  name: string;
  blurb: string;
  family: Family;
  /** In a Latin or street groove, what each row of the grid plays. A row not named is not used. */
  parts?: Partial<Record<DrumKey, Part>>;
  bpm: number;
  /** Steps per beat: 2 for eighths, 3 for triplets, 4 for sixteenths. A row's pattern is one bar
   * long, or two bars in Latin grooves, where the rhythms run over two. */
  division: Division;
  /** Swing, 50–75: where the "and" lands, as a percentage of the beat. 50 is straight eighths,
   * 67 a triplet swing. With sixteenths it swings those. Not used when the division is 3. */
  swing: number;
  progression: ProgressionId;
  /** The key the chords are played in: its tonic as a pitch class, 0 for C up to 11 for B. */
  key: number;
  bass: BassStyle;
  bassSound: BassSound;
  snare: SnareSound;
  time: TimeSound;
  guitarSound: GuitarSound;
  pattern: Record<DrumKey, number[]>;
  on: Record<VoiceKey, boolean>;
  custom?: boolean;
}

export const MIN_SWING = 50;
export const MAX_SWING = 75;

export function clampSwing(swing: number) {
  return Math.max(MIN_SWING, Math.min(MAX_SWING, Math.round(swing)));
}

/** The names of a pattern's steps: counts 1–4 for one bar, 1–8 when it runs over two. */
export function stepLabels(division: Division, length = 4 * division) {
  const inBeat = division === 2 ? ['&'] : division === 3 ? ['·', '·'] : ['e', '&', 'a'];
  return Array.from({ length: length / division }, (_, beat) => [String(beat + 1), ...inBeat]).flat();
}

/** The rows of the grid a groove uses. */
export function rowsOf(g: Groove): DrumKey[] {
  const parts = g.parts;
  return parts ? DRUM_ROWS.filter((key) => parts[key]) : DRUM_ROWS;
}

/** The parts of the band a groove has: its rows, the bass and the click. */
export function voicesOf(g: Groove): VoiceKey[] {
  const rows: VoiceKey[] = rowsOf(g);
  return VOICE_KEYS.filter((key) => key === 'bass' || key === 'click' || rows.includes(key));
}

const BASS_LINES: Record<BassStyle, string> = {
  walk: 'walking line',
  two: 'two-beat, 1 and 3',
  tumbao: 'tumbao: ahead of the beat',
  chacha: 'on 1, the and of 2, and 4',
  derecho: 'derecho: on 1, 3 and 4',
  majao: 'majao: on every beat',
  mambo: 'mambo: syncopated',
  bolero: 'slow, on 1 and 3',
  merengue: 'on 1 and 3',
  hiphop: 'low and sparse',
  house: 'on the off-beats',
  funk: 'busy, syncopated',
  popping: 'sparse, with space',
  disco: 'jumping octaves',
  krump: 'long, heavy notes',
  dancehall: 'follows the dembow',
  kizomba: 'low and rolling, with the kick',
  zouk: 'long notes with a pick-up',
};

/** How loud the listener wants a part: 1 quieter, 2 as the band is balanced, 3 louder. */
export type Level = 1 | 2 | 3;
export const LEVELS: Level[] = [1, 2, 3];
/** What a level does to a part's volume: about 6 dB down, as it is, and about 5 dB up. */
export const LEVEL_GAIN: Record<Level, number> = { 1: 0.5, 2: 1, 3: 1.8 };

export const DRUM_ROWS: DrumKey[] = ['ride', 'hat', 'kick', 'snare', 'guitar', 'piano'];
export const VOICE_KEYS: VoiceKey[] = ['ride', 'hat', 'kick', 'snare', 'bass', 'guitar', 'piano', 'click'];

/** What a part is called and does in this groove: the ride row is the hi-hats when time is kept there. */
export function voiceName(g: Groove, key: VoiceKey): { label: string; short: string; sub: string } {
  const part = key !== 'bass' && key !== 'click' ? g.parts?.[key] : undefined;
  if (part) return PART_NAMES[part];
  switch (key) {
    case 'ride':
      return g.time === 'hat'
        ? { label: 'Hi-hat time', short: 'Hats', sub: 'open on 1 and 3' }
        : { label: 'Ride cymbal', short: 'Ride', sub: 'ding, ding-a-ding' };
    case 'hat':
      return { label: 'Hi-hat foot', short: 'Hat foot', sub: g.time === 'hat' && g.on.ride ? 'part of the hi-hat time' : 'closes on 2 and 4' };
    case 'kick':
      return { label: 'Kick drum', short: 'Kick', sub: g.bass === 'two' ? 'on 1 and 3' : 'soft, feathered' };
    case 'snare':
      return { label: 'Snare', short: 'Snare', sub: g.snare === 'brush' ? 'brushes' : 'backbeat and kicks' };
    case 'bass': {
      const line = BASS_LINES[g.bass];
      if (g.bassSound === 'electric') return { label: 'Electric bass', short: 'Bass', sub: line };
      if (g.bassSound === 'synth') return { label: 'Synth bass', short: 'Bass', sub: line };
      return g.bassSound === 'tuba' ? { label: 'Tuba', short: 'Tuba', sub: line } : { label: 'Upright bass', short: 'Bass', sub: line };
    }
    case 'guitar':
      return g.guitarSound === 'banjo'
        ? { label: 'Banjo', short: 'Banjo', sub: 'chop on the off-beats' }
        : { label: 'Rhythm guitar', short: 'Guitar', sub: 'four to the bar' };
    case 'piano':
      return { label: 'Piano', short: 'Piano', sub: 'comping' };
    case 'click':
      return { label: 'Count click', short: 'Click', sub: 'accent on 1' };
  }
}

/** A chord: its root as a MIDI note in the bass register, and its quality. */
export type Quality = '6' | '7' | 'm7' | 'm6' | 'm7b5';
export type Chord = [root: number, quality: Quality];

/** The notes of a chord above its root, in semitones: third, fifth, and sixth or seventh. */
export function chordTones(quality: Quality) {
  const minor = quality === 'm7' || quality === 'm6' || quality === 'm7b5';
  return { third: minor ? 3 : 4, fifth: quality === 'm7b5' ? 6 : 7, top: quality === '6' || quality === 'm6' ? 9 : 10 };
}

export interface Progression {
  id: ProgressionId;
  family: Family;
  label: string;
  /** For tight spots, like beside the Play button. */
  short: string;
  sub: string;
  bars: Chord[];
  /** Bars in a phrase: the band marks the end of each with a fill or a break. */
  phrase: number;
  /** In a minor key. The chords are written in F major, or F minor. */
  minor?: boolean;
  sections?: { start: number; name: string }[];
}

const F: Chord = [41, '6'];
const F7: Chord = [41, '7'];
const D7: Chord = [38, '7'];
const Gm7: Chord = [43, 'm7'];
const C7: Chord = [36, '7'];
const Bb7: Chord = [46, '7'];
const A7: Chord = [45, '7'];
const G7: Chord = [43, '7'];

const Bb: Chord = [46, '6'];
const Bbm: Chord = [46, 'm6'];
const Dm7: Chord = [38, 'm7'];
const Fm: Chord = [41, 'm6'];
const Fm7: Chord = [41, 'm7'];
const Bbm7: Chord = [46, 'm7'];
const Gdim: Chord = [43, 'm7b5'];
const Db7: Chord = [37, '7'];
const Eb7: Chord = [39, '7'];
const Ab: Chord = [44, '6'];
const Db: Chord = [37, '6'];
const Eb: Chord = [39, '6'];

const A_SECTION: Chord[] = [F, D7, Gm7, C7, F, D7, Gm7, C7];
const A_LAST: Chord[] = [F, D7, Gm7, C7, F, F7, Bb7, F];
const ABAC_A: Chord[] = [F, F, A7, A7, D7, D7, Gm7, Gm7];
const MINOR_A: Chord[] = [Fm, Fm, Gdim, C7, Fm, Db7, Gdim, C7];
const MINOR_A_LAST: Chord[] = [Fm, Fm, Gdim, C7, Fm, Db7, C7, Fm];

export const PROGRESSIONS: Record<ProgressionId, Progression> = {
  aaba32: {
    id: 'aaba32',
    family: 'jazz',
    label: '32-bar song, AABA',
    short: 'AABA, 32 bars',
    sub: 'Like most swing tunes: hear the phrases',
    bars: [...A_SECTION, ...A_SECTION, A7, A7, D7, D7, G7, G7, C7, C7, ...A_LAST],
    phrase: 8,
    sections: [
      { start: 0, name: 'A' },
      { start: 8, name: 'A' },
      { start: 16, name: 'Bridge' },
      { start: 24, name: 'A' },
    ],
  },
  abac32: {
    id: 'abac32',
    family: 'jazz',
    label: '32-bar song, ABAC',
    short: 'ABAC, 32 bars',
    sub: 'Two halves that start alike and end differently',
    bars: [...ABAC_A, A7, A7, Dm7, Dm7, G7, G7, Gm7, C7, ...ABAC_A, Bb, Bbm, F, D7, Gm7, C7, F, C7],
    phrase: 8,
    sections: [
      { start: 0, name: 'A' },
      { start: 8, name: 'B' },
      { start: 16, name: 'A' },
      { start: 24, name: 'C' },
    ],
  },
  tune16: {
    id: 'tune16',
    family: 'jazz',
    label: '16-bar tune',
    short: '16 bars',
    sub: 'Two 8-bar phrases, like many early jazz tunes',
    bars: [F, F, C7, C7, C7, C7, F, F, F, F7, Bb, Bbm, F, D7, Gm7, C7],
    phrase: 8,
    sections: [
      { start: 0, name: 'A' },
      { start: 8, name: 'B' },
    ],
  },
  minor32: {
    id: 'minor32',
    family: 'jazz',
    label: '32-bar song, AABA, minor',
    short: 'Minor AABA',
    sub: 'A minor-key swing tune, the bridge in major',
    bars: [...MINOR_A, ...MINOR_A, Bbm7, Eb7, Ab, Ab, Bbm7, Eb7, Gdim, C7, ...MINOR_A_LAST],
    phrase: 8,
    minor: true,
    sections: [
      { start: 0, name: 'A' },
      { start: 8, name: 'A' },
      { start: 16, name: 'Bridge' },
      { start: 24, name: 'A' },
    ],
  },
  swing8: { id: 'swing8', family: 'jazz', label: 'I–VI–ii–V loop', short: 'I–VI–ii–V', sub: 'Round and round', bars: A_SECTION, phrase: 8 },
  blues12: {
    id: 'blues12',
    family: 'jazz',
    label: '12-bar blues',
    short: '12-bar blues',
    sub: 'For blues and slow drag',
    bars: [F7, Bb7, F7, F7, Bb7, Bb7, F7, D7, Gm7, C7, F7, C7],
    phrase: 12,
  },
  minorBlues12: {
    id: 'minorBlues12',
    family: 'jazz',
    label: '12-bar minor blues',
    short: 'Minor blues',
    sub: 'Darker, for slow and moody dancing',
    bars: [Fm7, Fm7, Fm7, Fm7, Bbm7, Bbm7, Fm7, Fm7, Db7, C7, Fm7, C7],
    phrase: 12,
    minor: true,
  },
  two8: { id: 'two8', family: 'jazz', label: 'Two-beat', short: 'Two-beat', sub: '1920s, tonic and dominant', bars: [F, F, C7, C7, C7, C7, F, F], phrase: 8 },
  salsa8: {
    id: 'salsa8',
    family: 'latin',
    label: 'Salsa montuno, ii–V–I–VI',
    short: 'ii–V–I–VI',
    sub: 'The four-chord loop of many salsa tunes',
    bars: [Gm7, C7, F, D7, Gm7, C7, F, D7],
    phrase: 8,
  },
  son8: { id: 'son8', family: 'latin', label: 'Son, I–IV–V–IV', short: 'I–IV–V–IV', sub: 'Three chords, round and round', bars: [F, Bb, C7, Bb, F, Bb, C7, Bb], phrase: 8 },
  latinMinor8: {
    id: 'latinMinor8',
    family: 'latin',
    label: 'Minor montuno, i–iv–V',
    short: 'Minor i–iv–V',
    sub: 'The darker salsa and cha-cha sound',
    bars: [Fm, Bbm7, C7, Fm, Fm, Bbm7, C7, C7],
    phrase: 8,
    minor: true,
  },
  bachata8: {
    id: 'bachata8',
    family: 'latin',
    label: 'Bachata, I–vi–IV–V',
    short: 'I–vi–IV–V',
    sub: 'The classic romantic four chords',
    bars: [F, Dm7, Bb, C7, F, Dm7, Bb, C7],
    phrase: 8,
  },
  vamp8: { id: 'vamp8', family: 'street', label: 'One-chord funk vamp', short: 'One-chord vamp', sub: 'All groove, no changes', bars: [F7, F7, F7, F7, F7, F7, F7, F7], phrase: 8 },
  streetMinor8: {
    id: 'streetMinor8',
    family: 'street',
    label: 'Minor loop, i–VI–III–VII',
    short: 'Minor loop',
    sub: 'A four-chord loop, as in much hip-hop',
    bars: [Fm7, Db, Ab, Eb, Fm7, Db, Ab, Eb],
    phrase: 8,
    minor: true,
  },
  house8: {
    id: 'house8',
    family: 'street',
    label: 'House, i–i–VI–VII',
    short: 'House loop',
    sub: 'Two bars home, then lift',
    bars: [Fm7, Fm7, Db, Eb, Fm7, Fm7, Db, Eb],
    phrase: 8,
    minor: true,
  },
};

export const PROGRESSION_LIST = Object.values(PROGRESSIONS);

/** The chords are written in F. */
export const HOME_KEY = 5;
export const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

export function clampKey(key: number) {
  return Number.isInteger(key) && key >= 0 && key < 12 ? key : HOME_KEY;
}

export function keyName(key: number, progression: Progression) {
  return KEY_NAMES[clampKey(key)] + (progression.minor ? ' minor' : '');
}

const transposed = new Map<string, Chord[]>();

/** The bars of a progression in a key. Roots stay within one octave of the bass register (C to B),
 * so a tune sounds as full in any key. */
export function chordsIn(id: ProgressionId, key: number): Chord[] {
  const shift = clampKey(key) - HOME_KEY;
  const name = `${id}:${shift}`;
  let bars = transposed.get(name);
  if (!bars) {
    bars = PROGRESSIONS[id].bars.map(([root, quality]): Chord => [36 + ((((root + shift - 36) % 12) + 12) % 12), quality]);
    transposed.set(name, bars);
  }
  return bars;
}

const ALL_ON: Record<VoiceKey, boolean> = {
  ride: true,
  hat: true,
  kick: true,
  snare: true,
  bass: true,
  guitar: true,
  piano: true,
  click: false,
};

const on = (changes: Partial<Record<VoiceKey, boolean>>) => ({ ...ALL_ON, ...changes });

/** What a groove has unless it says otherwise: a swing-era band on a swung-eighths grid. */
const BASE = {
  family: 'jazz' as Family,
  division: 2 as Division,
  key: HOME_KEY,
  bassSound: 'upright' as BassSound,
  guitarSound: 'guitar' as GuitarSound,
  snare: 'stick' as SnareSound,
  on: ALL_ON,
};

const SWING_TIME = [1, 0, 1, 1, 1, 0, 1, 1];
const TWO_AND_FOUR = [0, 0, 1, 0, 0, 0, 1, 0];
const FOUR_BEATS = [1, 0, 1, 0, 1, 0, 1, 0];

const REST_16 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** Son clave, "2-3": two strokes in the first bar (on 2 and 3), three in the second. */
const SON_CLAVE_2_3 = [0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
/** The conga tumbao: a slap on 2 and two open tones on 4 and its "and". */
const CONGA_TUMBAO = [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1];

/** A Latin band: straight eighths, an upright bass, rhythms two bars long. */
const LATIN = { ...BASE, family: 'latin' as Family, swing: 50, time: 'ride' as TimeSound };
/** A street-dance beat: sixteenths and an electric bass. */
const STREET = { ...BASE, family: 'street' as Family, division: 4 as Division, bassSound: 'electric' as BassSound, time: 'ride' as TimeSound };

/** A jazz rhythm section as it comes: drums and bass. The guitar (or banjo) and the piano are
 * there to turn up, but start switched off. */
const JAZZ = { ...BASE, on: on({ guitar: false, piano: false }) };

export const PRESETS: Groove[] = [
  {
    ...JAZZ,
    id: 'lindy',
    name: 'Lindy Hop',
    blurb: 'Swing-era rhythm section: hi-hat time and a walking bass',
    bpm: 150,
    swing: 64,
    progression: 'aaba32',
    bass: 'walk',
    time: 'hat',
    pattern: {
      ride: SWING_TIME,
      hat: TWO_AND_FOUR,
      kick: FOUR_BEATS,
      snare: [0, 0, 0, 0, 0, 0, 0, 1],
      guitar: FOUR_BEATS,
      piano: [0, 0, 0, 1, 0, 0, 0, 1],
    },
  },
  {
    ...JAZZ,
    id: 'balboa',
    name: 'Balboa',
    blurb: 'Fast and smooth: light hi-hats, brushes and a light swing',
    bpm: 220,
    swing: 58,
    progression: 'aaba32',
    bass: 'walk',
    time: 'hat',
    snare: 'brush',
    pattern: {
      ride: SWING_TIME,
      hat: TWO_AND_FOUR,
      kick: FOUR_BEATS,
      snare: FOUR_BEATS,
      guitar: FOUR_BEATS,
      piano: [0, 0, 0, 0, 0, 1, 0, 0],
    },
  },
  {
    ...JAZZ,
    id: 'charleston',
    name: 'Charleston',
    blurb: '1920s two-beat: tuba and the Charleston rhythm',
    bpm: 200,
    swing: 56,
    progression: 'two8',
    bass: 'two',
    bassSound: 'tuba',
    guitarSound: 'banjo',
    time: 'hat',
    pattern: {
      ride: [0, 0, 0, 0, 0, 0, 0, 0],
      hat: TWO_AND_FOUR,
      kick: [1, 0, 0, 0, 1, 0, 0, 0],
      snare: [1, 0, 0, 1, 0, 0, 0, 0],
      guitar: TWO_AND_FOUR,
      piano: [1, 0, 0, 1, 0, 0, 0, 0],
    },
    on: on({ ride: false, guitar: false, piano: false }),
  },
  {
    ...JAZZ,
    id: 'shag',
    name: 'Collegiate Shag',
    blurb: 'Bouncy up-tempo swing with a two-beat bass for hopping steps',
    bpm: 190,
    swing: 60,
    progression: 'swing8',
    bass: 'two',
    time: 'hat',
    pattern: {
      ride: SWING_TIME,
      hat: TWO_AND_FOUR,
      kick: [1, 0, 0, 0, 1, 0, 0, 0],
      snare: TWO_AND_FOUR,
      guitar: FOUR_BEATS,
      piano: [1, 0, 0, 0, 1, 0, 0, 0],
    },
  },
  {
    ...JAZZ,
    id: 'solo',
    name: 'Solo Jazz',
    blurb: 'Driving ride-cymbal swing with snare kicks for jazz steps',
    bpm: 165,
    swing: 64,
    progression: 'aaba32',
    bass: 'walk',
    time: 'ride',
    pattern: {
      ride: SWING_TIME,
      hat: TWO_AND_FOUR,
      kick: FOUR_BEATS,
      snare: [0, 0, 0, 1, 0, 0, 0, 0],
      guitar: FOUR_BEATS,
      piano: [0, 1, 0, 0, 0, 1, 0, 0],
    },
  },
  {
    ...JAZZ,
    id: 'blues',
    name: 'Slow Blues',
    blurb: '12-bar blues in slow triplets, with a backbeat',
    bpm: 66,
    division: 3,
    swing: 67,
    progression: 'blues12',
    bass: 'walk',
    time: 'ride',
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0],
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      snare: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0],
      guitar: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      piano: [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1],
    },
    on: on({ guitar: false, piano: false }),
  },
  {
    ...JAZZ,
    id: 'ecs',
    name: 'East Coast',
    blurb: 'Relaxed swing with a clear backbeat for 6-count patterns',
    bpm: 130,
    swing: 64,
    progression: 'swing8',
    bass: 'walk',
    time: 'ride',
    pattern: {
      ride: SWING_TIME,
      hat: TWO_AND_FOUR,
      kick: FOUR_BEATS,
      snare: TWO_AND_FOUR,
      guitar: FOUR_BEATS,
      piano: [0, 0, 0, 1, 0, 0, 0, 1],
    },
  },

  // ---- Latin: straight eighths, and rhythms that run over two bars (the dancer's 1 to 8) ----
  {
    ...LATIN,
    id: 'salsa',
    name: 'Salsa',
    blurb: 'Clave, congas, cowbell and a piano montuno, with the bass ahead of the beat',
    bpm: 180,
    progression: 'salsa8',
    bass: 'tumbao',
    parts: { ride: 'cowbell', hat: 'clave', kick: 'conga', snare: 'cascara', guitar: 'guiro', piano: 'piano' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: SON_CLAVE_2_3,
      kick: CONGA_TUMBAO,
      snare: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1],
      guitar: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      piano: [1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    },
    on: on({ snare: false }),
  },
  {
    ...LATIN,
    id: 'bachata',
    name: 'Bachata derecho',
    blurb: 'The verse of a bachata: guitar, bongos and an even güira, with the bass on 1, 3 and 4',
    bpm: 130,
    progression: 'bachata8',
    bass: 'derecho',
    bassSound: 'electric',
    parts: { ride: 'guira', hat: 'cowbell', kick: 'bongo', guitar: 'guitar' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kick: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: REST_16,
      guitar: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      piano: REST_16,
    },
    on: on({ hat: false, snare: false, piano: false }),
  },
  {
    ...LATIN,
    id: 'bachata-majao',
    name: 'Bachata majao',
    blurb: 'The chorus: the bass hits every beat and the bongo player moves to the cowbell',
    bpm: 130,
    progression: 'bachata8',
    bass: 'majao',
    bassSound: 'electric',
    parts: { ride: 'guira', hat: 'cowbell', kick: 'bongo', guitar: 'guitar' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kick: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: REST_16,
      guitar: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      piano: REST_16,
    },
    on: on({ kick: false, snare: false, piano: false }),
  },
  {
    ...LATIN,
    id: 'bachata-mambo',
    name: 'Bachata mambo',
    blurb: 'The instrumental break, the busiest part: a syncopated bass and guitar, bongos and cowbell together',
    bpm: 130,
    progression: 'bachata8',
    bass: 'mambo',
    bassSound: 'electric',
    parts: { ride: 'guira', hat: 'cowbell', kick: 'bongo', guitar: 'guitar' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      kick: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      snare: REST_16,
      guitar: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1],
      piano: REST_16,
    },
    on: on({ snare: false, piano: false }),
  },
  {
    ...LATIN,
    id: 'kizomba',
    name: 'Kizomba',
    blurb: 'Slow and smooth: a soft kick on every beat, the rim answering in 3 + 3 + 2, a shaker and a deep bass',
    bpm: 92,
    division: 4,
    progression: 'latinMinor8',
    bass: 'kizomba',
    bassSound: 'synth',
    parts: { ride: 'maracas', hat: 'cascara', kick: 'kick', piano: 'keys' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: REST_16,
      guitar: REST_16,
      piano: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    on: on({ snare: false, guitar: false }),
  },
  {
    ...LATIN,
    id: 'zouk',
    name: 'Zouk',
    blurb: 'Boom, chick-chick: the kick on 1 and 3, the snare late on the "a" and the "and" after it',
    bpm: 86,
    division: 4,
    progression: 'latinMinor8',
    bass: 'zouk',
    bassSound: 'electric',
    parts: { ride: 'hatClosed', kick: 'kick', snare: 'esnare', piano: 'keys' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: REST_16,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      guitar: REST_16,
      piano: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    },
    on: on({ hat: false, guitar: false }),
  },
  {
    ...LATIN,
    id: 'chacha',
    name: 'Cha-cha-chá',
    blurb: 'Slower and even: cowbell on every beat, and the cha-cha-chá on 4-and-1',
    bpm: 120,
    progression: 'latinMinor8',
    bass: 'chacha',
    parts: { ride: 'cowbell', hat: 'clave', kick: 'conga', guitar: 'guiro', piano: 'piano' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: SON_CLAVE_2_3,
      kick: CONGA_TUMBAO,
      snare: REST_16,
      guitar: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      piano: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
    },
    on: on({ hat: false, snare: false }),
  },
  {
    ...LATIN,
    id: 'bolero',
    name: 'Bolero',
    blurb: 'Slow and romantic: guitar arpeggios, soft maracas and a sparse bass',
    bpm: 90,
    progression: 'bachata8',
    bass: 'bolero',
    parts: { ride: 'maracas', kick: 'bongo', guitar: 'arpeggio' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: REST_16,
      kick: [1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1],
      snare: REST_16,
      guitar: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      piano: REST_16,
    },
    on: on({ hat: false, snare: false, piano: false }),
  },
  {
    ...LATIN,
    id: 'merengue',
    name: 'Merengue',
    blurb: 'A fast two-beat march: tambora and güira, with the bass on 1 and 3',
    bpm: 150,
    progression: 'son8',
    bass: 'merengue',
    bassSound: 'electric',
    parts: { ride: 'guira', kick: 'tambora', piano: 'piano' },
    pattern: {
      ride: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      hat: REST_16,
      kick: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
      snare: REST_16,
      guitar: REST_16,
      piano: [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    },
    on: on({ hat: false, snare: false, guitar: false }),
  },

  // ---- Street: sixteenths, one bar ----
  {
    ...STREET,
    id: 'hiphop',
    name: 'Hip-hop',
    blurb: 'Boom-bap: a heavy kick, snare on 2 and 4, lazy swung hats',
    bpm: 92,
    swing: 58,
    progression: 'streetMinor8',
    bass: 'hiphop',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'snare', guitar: 'clap', piano: 'keys' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      piano: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    },
    on: on({ guitar: false }),
  },
  {
    ...STREET,
    id: 'popping',
    name: 'Popping',
    blurb: 'Electro-funk: sparse and heavy, a big snare and clap on 2 and 4 where you hit, and a synth bass',
    bpm: 102,
    swing: 50,
    progression: 'vamp8',
    bass: 'popping',
    bassSound: 'synth',
    parts: { ride: 'hatClosed', kick: 'kick', snare: 'esnare', guitar: 'clap', piano: 'keys' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: REST_16,
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      piano: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    on: on({ hat: false }),
  },
  {
    ...STREET,
    id: 'funk',
    name: 'Locking',
    blurb: '70s funk: busy sixteenth hats, a syncopated kick, guitar chops and a strong one',
    bpm: 116,
    swing: 52,
    progression: 'vamp8',
    bass: 'funk',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'snare', guitar: 'guitar', piano: 'keys' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      piano: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    ...STREET,
    id: 'breaking',
    name: 'Breaking',
    blurb: 'A breakbeat: a syncopated drum break with ghost notes on the snare, and little else',
    bpm: 118,
    swing: 52,
    progression: 'vamp8',
    bass: 'hiphop',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'snare', guitar: 'guitar' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      kick: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1],
      guitar: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      piano: REST_16,
    },
    on: on({ guitar: false, piano: false }),
  },
  {
    ...STREET,
    id: 'krump',
    name: 'Krump',
    blurb: 'Slow, heavy and sparse: a hard kick and snare with a long synth bass under them',
    bpm: 80,
    swing: 50,
    progression: 'streetMinor8',
    bass: 'krump',
    bassSound: 'synth',
    parts: { ride: 'hatClosed', kick: 'kick', snare: 'esnare', guitar: 'clap', piano: 'keys' },
    pattern: {
      ride: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
      hat: REST_16,
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      piano: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    on: on({ hat: false, piano: false }),
  },
  {
    ...STREET,
    id: 'dancehall',
    name: 'Dancehall',
    blurb: 'The dembow: a kick on every beat and the snare cutting across it in 3 + 3 + 2',
    bpm: 100,
    swing: 50,
    progression: 'streetMinor8',
    bass: 'dancehall',
    bassSound: 'synth',
    parts: { ride: 'hatClosed', kick: 'kick', snare: 'esnare', piano: 'keys' },
    pattern: {
      ride: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      hat: REST_16,
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      guitar: REST_16,
      piano: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    },
    on: on({ hat: false, guitar: false }),
  },
  {
    ...STREET,
    id: 'newjack',
    name: 'New jack swing',
    blurb: 'Late-80s R&B: hard drums with swung sixteenths, a snare and clap on 2 and 4',
    bpm: 110,
    swing: 62,
    progression: 'streetMinor8',
    bass: 'funk',
    bassSound: 'synth',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'esnare', guitar: 'clap', piano: 'keys' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      piano: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    },
  },
  {
    ...STREET,
    id: 'waacking',
    name: 'Waacking',
    blurb: 'Disco: four on the floor, an open hat on every off-beat and a bass that jumps octaves',
    bpm: 122,
    swing: 50,
    progression: 'house8',
    bass: 'disco',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'snare', guitar: 'guitar', piano: 'keys' },
    pattern: {
      ride: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      guitar: [0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0],
      piano: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    ...STREET,
    id: 'house',
    name: 'House',
    blurb: 'Four on the floor, claps on 2 and 4, open hats on the off-beats',
    bpm: 124,
    swing: 50,
    progression: 'house8',
    bass: 'house',
    parts: { ride: 'hatClosed', hat: 'hatOpen', kick: 'kick', snare: 'snare', guitar: 'clap', piano: 'keys' },
    pattern: {
      ride: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: REST_16,
      guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      piano: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    },
    on: on({ snare: false }),
  },
];

/** A note of a fixed bass line: where in the bar it starts (in beats, from 0), which note of the
 * chord it is, and how many beats it is held. "next" is the root of the chord to come, played
 * early; "approach" is the note a step below it. */
export interface BassNote {
  at: number;
  note: 'root' | 'fifth' | 'octave' | 'next' | 'approach';
  hold: number;
}

/** The bass lines that repeat bar after bar. (Walking and two-beat lines are made up as they go.) */
export const BASS_BARS: Partial<Record<BassStyle, BassNote[]>> = {
  // Salsa: no note on 1. The fifth on the "and" of 2, then the next chord's root on 4, held over.
  tumbao: [
    { at: 1.5, note: 'fifth', hold: 1.4 },
    { at: 3, note: 'next', hold: 2.3 },
  ],
  chacha: [
    { at: 0, note: 'root', hold: 1.4 },
    { at: 1.5, note: 'fifth', hold: 1.4 },
    { at: 3, note: 'next', hold: 0.9 },
  ],
  derecho: [
    { at: 0, note: 'root', hold: 1.8 },
    { at: 2, note: 'fifth', hold: 0.9 },
    { at: 3, note: 'root', hold: 0.9 },
  ],
  // Bachata's chorus: a note on every beat.
  majao: [
    { at: 0, note: 'root', hold: 0.9 },
    { at: 1, note: 'root', hold: 0.9 },
    { at: 2, note: 'fifth', hold: 0.9 },
    { at: 3, note: 'root', hold: 0.9 },
  ],
  // Bachata's instrumental break: off the beat, pushing into the next bar.
  mambo: [
    { at: 0, note: 'root', hold: 0.9 },
    { at: 1.5, note: 'fifth', hold: 0.45 },
    { at: 2.5, note: 'octave', hold: 0.45 },
    { at: 3, note: 'fifth', hold: 0.45 },
    { at: 3.5, note: 'approach', hold: 0.45 },
  ],
  bolero: [
    { at: 0, note: 'root', hold: 1.9 },
    { at: 2, note: 'fifth', hold: 1.8 },
  ],
  merengue: [
    { at: 0, note: 'root', hold: 0.9 },
    { at: 2, note: 'fifth', hold: 0.9 },
  ],
  popping: [
    { at: 0, note: 'root', hold: 0.7 },
    { at: 2.5, note: 'root', hold: 0.3 },
    { at: 3, note: 'octave', hold: 0.3 },
  ],
  disco: [
    { at: 0, note: 'root', hold: 0.4 },
    { at: 0.5, note: 'octave', hold: 0.4 },
    { at: 1, note: 'root', hold: 0.4 },
    { at: 1.5, note: 'octave', hold: 0.4 },
    { at: 2, note: 'root', hold: 0.4 },
    { at: 2.5, note: 'octave', hold: 0.4 },
    { at: 3, note: 'fifth', hold: 0.4 },
    { at: 3.5, note: 'octave', hold: 0.4 },
  ],
  krump: [
    { at: 0, note: 'root', hold: 1.6 },
    { at: 2.5, note: 'root', hold: 1.2 },
  ],
  kizomba: [
    { at: 0, note: 'root', hold: 0.7 },
    { at: 0.75, note: 'root', hold: 0.6 },
    { at: 1.5, note: 'fifth', hold: 0.45 },
    { at: 2, note: 'root', hold: 0.7 },
    { at: 2.75, note: 'fifth', hold: 0.6 },
    { at: 3.5, note: 'approach', hold: 0.45 },
  ],
  zouk: [
    { at: 0, note: 'root', hold: 1.4 },
    { at: 1.5, note: 'root', hold: 0.45 },
    { at: 2, note: 'fifth', hold: 1.2 },
    { at: 3.5, note: 'approach', hold: 0.45 },
  ],
  dancehall: [
    { at: 0, note: 'root', hold: 0.6 },
    { at: 0.75, note: 'root', hold: 0.5 },
    { at: 2, note: 'root', hold: 0.6 },
    { at: 2.75, note: 'fifth', hold: 0.5 },
  ],
  hiphop: [
    { at: 0, note: 'root', hold: 1.3 },
    { at: 1.75, note: 'root', hold: 0.25 },
    { at: 2.5, note: 'root', hold: 0.9 },
    { at: 3.5, note: 'approach', hold: 0.45 },
  ],
  house: [
    { at: 0.5, note: 'root', hold: 0.4 },
    { at: 1.5, note: 'root', hold: 0.4 },
    { at: 2.5, note: 'octave', hold: 0.4 },
    { at: 3.5, note: 'root', hold: 0.4 },
  ],
  funk: [
    { at: 0, note: 'root', hold: 0.6 },
    { at: 0.75, note: 'root', hold: 0.2 },
    { at: 1.5, note: 'octave', hold: 0.3 },
    { at: 2.25, note: 'root', hold: 0.4 },
    { at: 3, note: 'fifth', hold: 0.4 },
    { at: 3.5, note: 'approach', hold: 0.4 },
  ],
};

export const MIN_BPM = 30;
export const MAX_BPM = 320;

export function clampBpm(bpm: number) {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));
}

export function cloneGroove(g: Groove): Groove {
  const pattern = {} as Record<DrumKey, number[]>;
  for (const key of DRUM_ROWS) pattern[key] = [...g.pattern[key]];
  return { ...g, pattern, on: { ...g.on }, ...(g.parts ? { parts: { ...g.parts } } : {}) };
}

/** A pattern row moved to another grid: beats stay, the "and" becomes the last triplet and back.
 * The middle triplet has no place in eighths and is dropped. */
export function regrid(row: number[], from: Division, to: Division) {
  if (from === to) return [...row];
  const out = new Array<number>(4 * to).fill(0);
  for (let beat = 0; beat < 4; beat++) {
    out[beat * to] = row[beat * from] ?? 0;
    out[beat * to + to - 1] = row[beat * from + from - 1] ?? 0;
  }
  return out;
}

const OLD_FEELS: Record<string, number> = { straight: 50, light: 58, medium: 64, heavy: 70 };

/** A groove saved by an older version, with everything added since filled in. */
export function upgradeGroove(saved: Partial<Groove> & { feel?: string }): Groove {
  const { feel, ...rest } = saved;
  return cloneGroove({
    ...BASE,
    time: 'ride',
    swing: OLD_FEELS[feel ?? ''] ?? 64,
    ...rest,
  } as Groove);
}

/** The section a bar falls in (A, Bridge…), when the progression has sections. */
export function sectionOf(progression: Progression, barIndex: number) {
  const sections = progression.sections;
  if (!sections) return undefined;
  let name = sections[0].name;
  for (const s of sections) if (barIndex >= s.start) name = s.name;
  return name;
}
