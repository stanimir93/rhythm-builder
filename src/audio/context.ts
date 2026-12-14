// Web: the browser's Web Audio API.

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

export function createAudioContext(): AudioContext | null {
  const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = w.AudioContext ?? w.webkitAudioContext;
  if (!AC) return null;
  // iPhone Safari mutes Web Audio when the ring switch is on silent, unless the page asks to play
  // like a music app.
  try {
    const nav = navigator as AudioSessionNavigator;
    if (nav.audioSession) nav.audioSession.type = 'playback';
  } catch {
    // older browsers: no audio session
  }
  return new AC({ latencyHint: 'interactive' });
}
