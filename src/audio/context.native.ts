// iOS and Android: not wired up yet. The engine is written against the Web Audio API, so the
// native apps can use react-native-audio-api (the same API on the phone) when they are built.

export function createAudioContext(): AudioContext | null {
  return null;
}
