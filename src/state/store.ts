import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { StateStorage, createJSONStorage, persist } from 'zustand/middleware';

import {
  BassSound,
  BassStyle,
  DRUM_ROWS,
  Division,
  DrumKey,
  Family,
  Groove,
  GuitarSound,
  Level,
  PRESETS,
  ProgressionId,
  SnareSound,
  TimeSound,
  VOICE_KEYS,
  VoiceKey,
  clampBpm,
  clampKey,
  clampSwing,
  cloneGroove,
  regrid,
  upgradeGroove,
} from '@/music/grooves';

export interface Trainer {
  /** BPM added at the start of every phrase; 0 is off. */
  step: number;
  /** Bars per phrase between speed-ups. */
  everyBars: number;
  /** It stops speeding up here. */
  target: number;
}

export type Breaks = 'off' | 'phrase' | 'chorus';

/** How the band marks the phrases of the song. */
export interface Phrasing {
  /** A drum fill into every new phrase. */
  fills: boolean;
  /** The band stops for the last bar of every phrase, or of every chorus. */
  breaks: Breaks;
}

/** The counts shown between the beats: the "and"s (halves) and the "e"s and "a"s (quarters). */
export interface Shown {
  ands: boolean;
  quarters: boolean;
}

/** As each kind of music is counted: street dance in sixteenths, swing and Latin in eighths. */
const SHOWN: Record<Family, Shown> = {
  jazz: { ands: true, quarters: false },
  latin: { ands: true, quarters: false },
  street: { ands: true, quarters: true },
};

/** Everything set up in one kind of music. */
interface Setup {
  groove: Groove;
  sourceId: string;
  trainer: Trainer;
  phrasing: Phrasing;
  spoken: boolean[];
  spokenAnds: boolean[];
  spokenQuarters: boolean[];
}

const NONE_8 = [false, false, false, false, false, false, false, false];
const freshSetup = (family: Family): Setup => {
  const p = PRESETS.find((x) => x.family === family) ?? PRESETS[0];
  return {
    groove: cloneGroove(p),
    sourceId: p.id,
    trainer: { step: 0, everyBars: 8, target: 240 },
    phrasing: { fills: true, breaks: 'off' },
    spoken: NONE_8,
    spokenAnds: NONE_8,
    spokenQuarters: [...NONE_8, ...NONE_8],
  };
};

interface State {
  /** What plays now: a copy of a preset, perhaps changed since. */
  groove: Groove;
  /** The preset it came from. */
  sourceId: string;
  myPresets: Groove[];
  trainer: Trainer;
  phrasing: Phrasing;
  /** Which of the dancer's counts 1–8 a voice says aloud; index 0 is count 1. */
  spoken: boolean[];
  /** Which of the "and"s between the counts it says: index 0 is the one after count 1. */
  spokenAnds: boolean[];
  /** Which of the "e"s and "a"s it says, the sixteenths either side of the "and": two for each
   * count, so index 0 is the "e" after count 1 and index 1 the "a". */
  spokenQuarters: boolean[];
  /** Which counts are shown between the beats, for each kind of music: street dance is counted in
   * sixteenths, swing is not. The listener's choice, kept across visits. */
  show: Record<Family, Shown>;
  /** The set-up left behind in each of the other kinds of music, to come back to. */
  others: Partial<Record<Family, Setup>>;
  /** How loud the whole band plays, 0–100. Kept across grooves: it is about the room, not the music. */
  volume: number;
  /** How loud each part is for this listener. Like the volume it is about their ears and speakers,
   * not the music, so it is kept across grooves and visits and Reset leaves it alone. */
  levels: Record<VoiceKey, Level>;

  playing: boolean;
  /** The sounds are being fetched, the first time Play is pressed. */
  loading: boolean;
  soundError: string | null;
  /** Dancer count, 1–8; 0 when stopped. */
  count: number;
  /** How far through that count the music is: 0 on it, 1 the "e", 2 the "and", 3 the "a". */
  sub: 0 | 1 | 2 | 3;
  /** Bar of the progression, from 0; -1 when stopped. */
  bar: number;
  /** What the band is doing in this bar to mark the phrase. */
  cue: 'fill' | 'break' | null;

  loadPreset(id: string): void;
  /** Puts the groove back as its preset has it, and every part back at the middle level. */
  reset(): void;
  /** Switches to another kind of music, starting from its first preset. */
  setFamily(family: Family): void;
  setBpm(bpm: number): void;
  setSwing(swing: number): void;
  toggleVoice(key: VoiceKey): void;
  toggleCount(n: number): void;
  toggleAnd(n: number): void;
  toggleQuarter(index: number): void;
  /** Has exactly one group of a list spoken (all of it, or those at the indexes given) and the
   * rest of that list not; or, when that is already so, none of the list. */
  sayGroup(list: 'spoken' | 'spokenAnds' | 'spokenQuarters', indexes?: number[]): void;
  sayNothing(): void;
  /** Shows or hides the "and"s, or the "e"s and "a"s, in the kind of music that is playing. */
  setShown(what: keyof Shown, shown: boolean): void;
  toggleStep(key: DrumKey, step: number): void;
  setDivision(division: Division): void;
  setBass(bass: BassStyle): void;
  setBassSound(bassSound: BassSound): void;
  setSnare(snare: SnareSound): void;
  setTime(time: TimeSound): void;
  setGuitarSound(guitarSound: GuitarSound): void;
  setProgression(id: ProgressionId): void;
  setKey(key: number): void;
  savePreset(name: string): Groove;
  deletePreset(id: string): void;
  setTrainer(t: Partial<Trainer>): void;
  setPhrasing(p: Partial<Phrasing>): void;
  setVolume(volume: number): void;
  setLevel(key: VoiceKey, level: Level): void;
  /** The stop of a part's slider: 0 turns it off, 1 to 3 turn it on at that level. */
  setStop(key: VoiceKey, stop: number): void;
}

const MIDDLE_LEVELS = Object.fromEntries(VOICE_KEYS.map((key) => [key, 2])) as Record<VoiceKey, Level>;

/** What is kept for good in a browser; the rest lasts for the tab's session. */
const KEPT = ['myPresets', 'volume', 'levels', 'show'];
/** Kept by older versions under another name; read so it can be carried over, never written. */
const KEPT_BEFORE = ['showAnds'];
const keptPart = (state: Record<string, unknown> | undefined, keys = KEPT) =>
  Object.fromEntries(keys.filter((key) => state?.[key] !== undefined).map((key) => [key, state?.[key]]));

const allPresets = (s: Pick<State, 'myPresets'>) => [...PRESETS, ...s.myPresets];

interface Saved {
  version?: number;
  state?: Record<string, unknown>;
}

function parse(text: string | null): Saved | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as Saved;
  } catch {
    return null;
  }
}

function browserStore(kind: 'sessionStorage' | 'localStorage') {
  try {
    return typeof window !== 'undefined' ? window[kind] : undefined;
  } catch {
    // Storage can be blocked, in private windows for one.
    return undefined;
  }
}

/** Where the state is kept. In a browser, what is set up now (tempo, mutes, pattern, volume…) lasts
 * for the tab's session: a refresh brings it back, and a new visit starts from the presets as they
 * come. The presets the user saved, the volume and the level of each part are theirs to keep, so
 * those stay for good. The native apps have no sessions and keep everything. */
const storage: StateStorage = {
  getItem: (name) => {
    const session = browserStore('sessionStorage');
    const local = browserStore('localStorage');
    if (!session || !local) return AsyncStorage.getItem(name);
    const now = parse(session.getItem(name));
    const kept = parse(local.getItem(name));
    if (!now && !kept) return null;
    const forGood = { myPresets: [], ...keptPart(kept?.state, [...KEPT, ...KEPT_BEFORE]) };
    if (!now) return JSON.stringify({ version: kept?.version, state: forGood });
    // The older of the two versions, so presets saved by an older version are still upgraded.
    return JSON.stringify({ version: Math.min(now.version ?? 0, kept?.version ?? now.version ?? 0), state: { ...now.state, ...forGood } });
  },
  setItem: (name, value) => {
    const session = browserStore('sessionStorage');
    const local = browserStore('localStorage');
    if (!session || !local) return AsyncStorage.setItem(name, value);
    const saved = parse(value);
    session.setItem(name, value);
    local.setItem(name, JSON.stringify({ version: saved?.version, state: keptPart(saved?.state) }));
  },
  removeItem: (name) => {
    const session = browserStore('sessionStorage');
    const local = browserStore('localStorage');
    if (!session || !local) return AsyncStorage.removeItem(name);
    session.removeItem(name);
    local.removeItem(name);
  },
};

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const change = (fn: (g: Groove) => Partial<Groove>) => set((s) => ({ groove: { ...s.groove, ...fn(s.groove) } }));
      return {
        groove: cloneGroove(PRESETS[0]),
        sourceId: PRESETS[0].id,
        myPresets: [],
        trainer: { step: 0, everyBars: 8, target: 240 },
        phrasing: { fills: true, breaks: 'off' },
        spoken: [false, false, false, false, false, false, false, false],
        spokenAnds: [false, false, false, false, false, false, false, false],
        spokenQuarters: [...NONE_8, ...NONE_8],
        show: SHOWN,
        others: {},
        volume: 50,
        levels: MIDDLE_LEVELS,
        playing: false,
        loading: false,
        soundError: null,
        count: 0,
        sub: 0,
        bar: -1,
        cue: null,

        loadPreset: (id) => {
          const p = allPresets(get()).find((x) => x.id === id);
          if (p) set({ groove: cloneGroove(p), sourceId: p.id });
        },
        reset: () => {
          get().loadPreset(get().sourceId);
          set({ levels: MIDDLE_LEVELS });
        },
        setFamily: (family) => {
          const s = get();
          if (s.groove.family === family) return;
          // What was set up here is kept, and what was left there comes back.
          const leaving: Setup = {
            groove: s.groove,
            sourceId: s.sourceId,
            trainer: s.trainer,
            phrasing: s.phrasing,
            spoken: s.spoken,
            spokenAnds: s.spokenAnds,
            spokenQuarters: s.spokenQuarters,
          };
          const { [family]: coming, ...rest } = s.others;
          set({ ...(coming ?? freshSetup(family)), others: { ...rest, [s.groove.family]: leaving } });
        },
        setBpm: (bpm) => change(() => ({ bpm: clampBpm(bpm) })),
        setSwing: (swing) => change(() => ({ swing: clampSwing(swing) })),
        toggleVoice: (key) => change((g) => ({ on: { ...g.on, [key]: !g.on[key] } })),
        sayGroup: (list, indexes) =>
          set((s) => {
            const inGroup = (i: number) => !indexes || indexes.includes(i);
            const exactly = s[list].every((v, i) => v === inGroup(i));
            return { [list]: s[list].map((_, i) => !exactly && inGroup(i)) } as Pick<State, typeof list>;
          }),
        sayNothing: () => set({ spoken: NONE_8, spokenAnds: NONE_8, spokenQuarters: [...NONE_8, ...NONE_8] }),
        toggleQuarter: (index) => set((s) => ({ spokenQuarters: s.spokenQuarters.map((v, i) => (i === index ? !v : v)) })),
        setShown: (what, shown) => set((s) => ({ show: { ...s.show, [s.groove.family]: { ...s.show[s.groove.family], [what]: shown } } })),
        toggleAnd: (n) => set((s) => ({ spokenAnds: s.spokenAnds.map((v, i) => (i === n - 1 ? !v : v)) })),
        toggleCount: (n) => set((s) => ({ spoken: s.spoken.map((v, i) => (i === n - 1 ? !v : v)) })),
        toggleStep: (key, step) =>
          change((g) => {
            const row = [...g.pattern[key]];
            row[step] = row[step] ? 0 : 1;
            return { pattern: { ...g.pattern, [key]: row }, on: row.some(Boolean) ? { ...g.on, [key]: true } : g.on };
          }),
        setDivision: (division) =>
          change((g) => {
            const pattern = { ...g.pattern };
            for (const key of DRUM_ROWS) pattern[key] = regrid(g.pattern[key], g.division, division);
            return { division, pattern };
          }),
        setBass: (bass) => change(() => ({ bass })),
        setBassSound: (bassSound) => change(() => ({ bassSound })),
        setSnare: (snare) => change(() => ({ snare })),
        setTime: (time) => change(() => ({ time })),
        setGuitarSound: (guitarSound) => change(() => ({ guitarSound })),
        setProgression: (progression) => change(() => ({ progression })),
        setKey: (key) => change(() => ({ key: clampKey(key) })),
        savePreset: (name) => {
          const g = get().groove;
          const saved: Groove = {
            ...cloneGroove(g),
            id: 'my-' + Date.now().toString(36),
            name: name.trim() || 'My groove',
            blurb: 'Your own groove, built from ' + (allPresets(get()).find((p) => p.id === get().sourceId)?.name ?? 'a preset'),
            custom: true,
          };
          set((s) => ({ myPresets: [...s.myPresets, saved], groove: cloneGroove(saved), sourceId: saved.id }));
          return saved;
        },
        deletePreset: (id) =>
          set((s) => {
            const myPresets = s.myPresets.filter((p) => p.id !== id);
            return s.sourceId === id ? { myPresets, sourceId: PRESETS[0].id } : { myPresets };
          }),
        setTrainer: (t) => set((s) => ({ trainer: { ...s.trainer, ...t } })),
        setPhrasing: (p) => set((s) => ({ phrasing: { ...s.phrasing, ...p } })),
        setLevel: (key, level) => set((s) => ({ levels: { ...s.levels, [key]: level } })),
        setStop: (key, stop) =>
          set((s) => ({
            groove: { ...s.groove, on: { ...s.groove.on, [key]: stop > 0 } },
            levels: stop >= 1 && stop <= 3 ? { ...s.levels, [key]: stop as Level } : s.levels,
          })),
        setVolume: (volume) => set({ volume: Math.max(0, Math.min(100, Math.round(volume))) }),
      };
    },
    {
      name: 'jazz-rhythm',
      version: 6,
      storage: createJSONStorage(() => storage),
      // Older versions saved grooves without the parts added since (a number for the swing, the
      // grid, hi-hat time, banjo and tuba). A built-in preset is loaded afresh, so it gets the
      // band it has now; the user's own grooves keep how they sounded. From version 3 on only the
      // key and then the kind of music were added, so what plays is kept as it is and gets the key
      // it always had, F, and the kind there was, jazz.
      migrate: (persisted, version) => {
        const state = persisted as { groove?: Partial<Groove>; myPresets?: Partial<Groove>[]; sourceId?: string; showAnds?: boolean; show?: Record<Family, Shown> };
        // Hiding the "and"s used to be one choice for everything; it carries over to each kind of music.
        if (version < 6 && state.showAnds === false && !state.show) {
          state.show = { jazz: { ...SHOWN.jazz, ands: false }, latin: { ...SHOWN.latin, ands: false }, street: { ...SHOWN.street, ands: false } };
        }
        delete state.showAnds;
        const builtIn = PRESETS.find((p) => p.id === state.sourceId);
        const groove = builtIn && version < 3 ? cloneGroove(builtIn) : state.groove && upgradeGroove(state.groove);
        // A new visit brings only the saved presets; then there is no groove to carry over.
        return { ...state, ...(groove ? { groove } : {}), myPresets: state.myPresets?.map(upgradeGroove) ?? [] } as unknown as State;
      },
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<State>;
        // A part with no level saved, or a broken one, plays at the middle.
        const levels = { ...MIDDLE_LEVELS };
        for (const key of VOICE_KEYS) if ([1, 2, 3].includes(saved.levels?.[key] as number)) levels[key] = saved.levels![key];
        const show = { ...SHOWN };
        for (const f of Object.keys(SHOWN) as Family[]) {
          const kept = saved.show?.[f];
          if (kept) show[f] = { ands: kept.ands !== false, quarters: kept.quarters === true };
        }
        const spokenQuarters = saved.spokenQuarters?.length === 16 ? saved.spokenQuarters : current.spokenQuarters;
        return { ...current, ...saved, levels, show, spokenQuarters };
      },
      partialize: (s) => ({
        groove: s.groove,
        sourceId: s.sourceId,
        myPresets: s.myPresets,
        trainer: s.trainer,
        phrasing: s.phrasing,
        spoken: s.spoken,
        spokenAnds: s.spokenAnds,
        spokenQuarters: s.spokenQuarters,
        show: s.show,
        others: s.others,
        volume: s.volume,
        levels: s.levels,
      }),
    },
  ),
);

/** The presets of the kind of music that is playing. */
export function usePresets() {
  const myPresets = useStore((s) => s.myPresets);
  const family = useStore((s) => s.groove.family);
  return [...PRESETS, ...myPresets].filter((p) => p.family === family);
}

/** A groove as text that is the same whatever order its fields were written in. */
function fingerprint(g: Groove) {
  const sorted = (value: unknown): unknown =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, sorted(v)]),
        )
      : value;
  return JSON.stringify(sorted(g));
}

/** Whether what plays differs from the preset it came from: tempo, swing, mutes, band or pattern,
 * or the level of any part. */
export function useIsChanged() {
  const groove = useStore((s) => s.groove);
  const sourceId = useStore((s) => s.sourceId);
  const myPresets = useStore((s) => s.myPresets);
  const source = [...PRESETS, ...myPresets].find((p) => p.id === sourceId);
  const levels = useStore((s) => s.levels);
  const louder = VOICE_KEYS.some((key) => levels[key] !== 2);
  return !!source && (louder || fingerprint(source) !== fingerprint({ ...groove, id: source.id, name: source.name, blurb: source.blurb, custom: source.custom }));
}
