# Rhythm Builder

A swing and jazz rhythm section for dance practice: presets (Lindy Hop, Balboa, Charleston,
Collegiate Shag, Solo Jazz, Slow Blues, East Coast), tempo from 50 to 320 BPM, swing from 50% to 75%
or a triplet grid, a band you can mute part by part, and a dancer's 8-count (tap a number to have a
voice say it) with the bar and section of the song. The band marks the phrases: a drum fill into
each one, and optional breaks where it stops for a bar. The bass line varies from bar to bar. A
speed trainer, and a pattern builder (hi-hat or ride time, sticks or brushes, guitar or banjo,
upright or tuba) that saves your own presets.

Expo (React Native) with React Native for Web. Sound plays on the web for now.

## Run it

```bash
npm install
npm run web          # dev server, http://localhost:8081
npm run build:web    # static build into dist/
npm run typecheck && npm run lint
```

## How it's put together

| Where | What |
| --- | --- |
| `src/music/grooves.ts` | Grooves, presets, chord progressions. A bar is 8 steps: each beat and its swung "and". Eight chord structures (AABA, ABAC, 16-bar, minor AABA, I–VI–ii–V loop, blues, minor blues, two-beat), written in F and played in the key the groove names (`chordsIn`). |
| | A groove has a `family` (jazz, latin, street), chosen with the switch at the top of the Play tab; presets and chord loops are listed per family. Latin (Salsa, Cha-cha-chá, Bachata) and street (Hip-hop, House, Funk) grooves name what each grid row plays in `parts`; Latin patterns are two bars of eighths (counts 1–8), street patterns one bar of sixteenths, and their bass lines repeat from `BASS_BARS`. |
| | The count card can say and show the counts between the beats: the “and”s and, for sixteenths, the “e”s and “a”s. Which of those rows are shown is kept per family in localStorage (`show`; street shows both by default, jazz and Latin only the “and”s). The set-up left in each family (groove, spoken counts, phrasing, speed trainer) is kept for the session in `others`, so switching back returns to it. The card is three rows at every width (counts, “and”s, “e”s and “a”s), each button placed where it falls in the beat and the counts centred; a hidden row gives up its height, and the rest keep their places across the card. On a phone the “e”, “&” and “a” are bare letters until switched on. The Say chips under the card switch whole groups of spoken counts on and off (`sayGroup`). |
| `src/audio/engine.ts` | The scheduler: plays each beat a little ahead on the audio clock and reads the store every beat, so changes are heard at once. |
| `src/audio/samples.ts` | Loads the recorded samples in `public/samples` (FluidR3_GM, MIT, except the hi-hats and bass drum: Big Rusty Drums, CC0; `scripts/fetch-samples.sh` downloads them). Pitched instruments are sampled every three semitones and re-pitched. |
| `src/audio/context.ts` | Web Audio on the web. `context.native.ts` returns none yet: the native apps can use `react-native-audio-api`, which has the same API. |
| `src/state/store.ts` | Zustand store. On the web the current set-up (groove, mutes, volume, speed trainer) is kept in sessionStorage, so a refresh restores it and a new visit starts from the presets as they come; saved presets, the volume and the level of each part (1 quieter, 2 middle, 3 louder) are kept in localStorage. Native keeps everything in AsyncStorage. |
| `src/app/` | Expo Router: one screen, `index.tsx`. (The Build screen, a step grid for editing patterns and saving presets, was removed; it is in the git history before this change.) |

## Deploying

GitHub Pages, at **https://stanimir93.github.io/rhythm-builder/**. Every push to `main` runs
`.github/workflows/pages.yml`, which builds the web app (`npx expo export --platform web`) and
publishes `dist`. The app is served from the `/rhythm-builder` folder, set as
`experiments.baseUrl` in `app.json`; the sounds, icon and manifest are fetched by relative paths.

## Ideas

- Better samples: a real brush kit, a studio-recorded upright bass and archtop guitar.
- A recorded or licensed count voice (the current one is a macOS system voice, personal use only).
- 2-bar patterns, longer breaks, horn riffs.
- Native iOS/Android sound through `react-native-audio-api`.
