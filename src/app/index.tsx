import Ionicons from '@expo/vector-icons/Ionicons';
import Slider from '@react-native-community/slider';
import { ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { engine } from '@/audio/engine';
import { FAMILIES, Level, MAX_BPM, MAX_SWING, MIN_BPM, MIN_SWING, PROGRESSIONS, keyName, sectionOf, voiceName, voicesOf } from '@/music/grooves';
import { useIsChanged, usePresets, useStore } from '@/state/store';
import { ChordPicker } from '@/ui/ChordPicker';
import { StepSlider } from '@/ui/StepSlider';
import { Card, Label, ResetButton, RoundButton, Screen, Segmented, c, font, s } from '@/ui/kit';

const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8];
const LEVEL_NAMES: Record<Level, string> = { 1: 'quieter', 2: 'middle', 3: 'louder' };

function swingName(swing: number) {
  if (swing <= 51) return 'Straight';
  if (swing < 61) return 'Light';
  if (swing < 66) return 'Medium';
  if (swing <= 67) return 'Triplet';
  return 'Heavy';
}

/** Keeps the taps of the last 2.5 s and sets the tempo from their average gap. */
function tapTempo(taps: number[], setBpm: (bpm: number) => void) {
  const now = Date.now();
  const recent = taps.filter((x) => now - x < 2500).concat(now);
  taps.splice(0, taps.length, ...recent);
  if (recent.length >= 3) setBpm(60000 / ((recent[recent.length - 1] - recent[0]) / (recent.length - 1)));
}

export default function PlayScreen() {
  const groove = useStore((st) => st.groove);
  const changed = useIsChanged();
  const sourceId = useStore((st) => st.sourceId);
  const playing = useStore((st) => st.playing);
  const loading = useStore((st) => st.loading);
  const soundError = useStore((st) => st.soundError);
  const trainer = useStore((st) => st.trainer);
  const phrasing = useStore((st) => st.phrasing);
  const levels = useStore((st) => st.levels);
  const { setBpm, setSwing, toggleVoice, loadPreset, reset, setFamily, setTrainer, setPhrasing, setStop } = useStore.getState();
  const phraseBars = PROGRESSIONS[groove.progression].phrase;
  const presets = usePresets();
  const [picking, setPicking] = useState(false);
  const taps = useRef<number[]>([]);
  const tap = () => tapTempo(taps.current, setBpm);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 }}>
          <View style={{ flex: 1, maxWidth: 360 }}>
            <Segmented label="Style of music" options={FAMILIES} value={groove.family} onChange={setFamily} />
          </View>
          <VolumeButton />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={[s.h1, { flex: 1 }]}>{groove.name}</Text>
          {changed ? <ResetButton name={groove.name} onPress={reset} /> : null}
        </View>
        <Text style={s.body}>{changed ? `Changed from the ${groove.name} preset. Reset puts it back.` : groove.blurb}</Text>
      </View>

      <CountCard />

      <View style={{ gap: 10 }}>
        <View style={st.bpmRow}>
          <RoundButton label="Slower" onPress={() => setBpm(groove.bpm - 2)}>
            <Ionicons name="remove" size={22} color={c.text} />
          </RoundButton>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={st.bpm} accessibilityLabel={`${groove.bpm} beats per minute`}>
              {groove.bpm}
            </Text>
            <Text style={st.bpmUnit}>BPM</Text>
          </View>
          <RoundButton label="Faster" onPress={() => setBpm(groove.bpm + 2)}>
            <Ionicons name="add" size={22} color={c.text} />
          </RoundButton>
        </View>
        <Slider
          accessibilityLabel="Tempo"
          minimumValue={MIN_BPM}
          maximumValue={MAX_BPM}
          step={1}
          value={groove.bpm}
          onValueChange={setBpm}
          minimumTrackTintColor={c.brass}
          maximumTrackTintColor={c.line}
          thumbTintColor={c.brass}
          style={{ width: '100%', height: 32 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={st.small}>{`${MIN_BPM} very slow`}</Text>
          <Text style={st.small}>{groove.family === 'jazz' ? `${MAX_BPM} fast Balboa` : `${MAX_BPM} fast`}</Text>
        </View>
        <View style={st.transport}>
          <Pressable onPress={tap} accessibilityRole="button" style={({ pressed }) => [st.pill, pressed && { backgroundColor: c.raised }]}>
            <Text style={st.pillText}>Tap tempo</Text>
          </Pressable>
          <Pressable onPress={() => engine.toggle()} accessibilityRole="button" accessibilityLabel={playing ? 'Stop' : 'Play'} style={st.play}>
            {loading ? (
              <ActivityIndicator size="large" color={c.ink} accessibilityLabel="Loading the sounds" />
            ) : (
              <Ionicons name={playing ? 'pause' : 'play'} size={34} color={c.ink} style={playing ? undefined : { marginLeft: 4 }} />
            )}
          </Pressable>
          <Pressable
            onPress={() => setPicking(true)}
            accessibilityRole="button"
            accessibilityLabel={`Chords: ${PROGRESSIONS[groove.progression].short} in ${keyName(groove.key, PROGRESSIONS[groove.progression])}. Change`}
            style={st.chords}
          >
            <Label style={{ fontSize: 10 }}>Chords in {keyName(groove.key, PROGRESSIONS[groove.progression])}</Label>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
              <Text style={[st.pillText, { flexShrink: 1 }]} numberOfLines={1}>
                {PROGRESSIONS[groove.progression].short}
              </Text>
              <Ionicons name="chevron-down" size={14} color={c.muted as string} />
            </View>
          </Pressable>
        </View>
        {loading ? <Text style={st.small}>Loading the band…</Text> : null}
        {soundError ? <Text style={st.small}>{soundError}</Text> : null}
      </View>

      <View style={{ gap: 8 }}>
        <Label>Presets</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {presets.map((p) => {
            const sel = p.id === sourceId;
            return (
              <Pressable
                key={p.id}
                onPress={() => loadPreset(p.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: sel }}
                style={[st.chip, sel && { backgroundColor: c.brass, borderColor: c.brass }]}
              >
                <Text style={[st.chipName, sel && { color: c.ink }]} numberOfLines={1}>
                  {p.custom ? '★ ' : ''}
                  {p.name}
                </Text>
                <Text style={[st.chipSub, sel && { color: c.ink }]}>{p.bpm} BPM</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {groove.division === 3 ? (
        <View style={{ gap: 8 }}>
          <Label>Swing</Label>
          <Text style={s.body}>This groove is in triplets, three notes to the beat, so there is no swing to set.</Text>
        </View>
      ) : (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Label>Swing</Label>
          <Text style={st.small}>{swingName(groove.swing)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <RoundButton size={44} label="Less swing" onPress={() => setSwing(groove.swing - 1)}>
            <Ionicons name="remove" size={20} color={c.text} />
          </RoundButton>
          <Slider
            accessibilityLabel="Swing"
            minimumValue={MIN_SWING}
            maximumValue={MAX_SWING}
            step={1}
            value={groove.swing}
            onValueChange={setSwing}
            minimumTrackTintColor={c.brass}
            maximumTrackTintColor={c.line}
            thumbTintColor={c.brass}
            style={{ flex: 1, height: 32 }}
          />
          <RoundButton size={44} label="More swing" onPress={() => setSwing(groove.swing + 1)}>
            <Ionicons name="add" size={20} color={c.text} />
          </RoundButton>
          <Text style={st.swing} accessibilityLabel={`Swing ${groove.swing} percent`}>
            {groove.swing}%
          </Text>
        </View>
        <Text style={st.small}>
          {groove.division === 4
            ? 'How late the “e” and the “a” land: 50% is straight sixteenths, 67% a full shuffle.'
            : 'How late the “and” lands in the beat: 50% is straight, 67% is a triplet swing.'}
        </Text>
      </View>
      )}

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Label>The band</Label>
          <Text style={st.small}>Tap a name to turn it off</Text>
        </View>
        <View style={{ gap: 6 }}>
          {voicesOf(groove).map((key) => {
            const isOn = groove.on[key];
            const v = voiceName(groove, key);
            // Where the slider stands: 0 is off, then the listener's level for the part.
            const stop = isOn ? levels[key] : 0;
            return (
              <View key={key} style={[st.tile, isOn ? st.tileOn : st.tileOff]}>
                <Pressable
                  onPress={() => toggleVoice(key)}
                  accessibilityRole="switch"
                  accessibilityLabel={v.label}
                  accessibilityState={{ checked: isOn }}
            aria-checked={isOn}
                  style={st.tileHead}
                >
                  <View style={[st.dot, isOn ? { backgroundColor: c.brass } : { borderWidth: 1.5, borderColor: c.faint }]} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[st.tileName, !isOn && { color: c.muted }]} numberOfLines={1}>
                      {v.label}
                    </Text>
                    <Text style={st.tileSub} numberOfLines={1}>
                      {isOn ? v.sub : 'off'}
                    </Text>
                  </View>
                </Pressable>
                <View style={st.tileSlider}>
                  <StepSlider
                    stops={4}
                    value={stop}
                    onChange={(next) => setStop(key, next)}
                    label={`${v.label} level`}
                    valueText={stop ? `${stop} of 3, ${LEVEL_NAMES[stop as Level]}` : 'off'}
                    dimmed={!isOn}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <Card style={{ gap: 10 }}>
        <View style={{ gap: 4 }}>
          <Label>Phrasing</Label>
          <Text style={s.body}>
            {phrasing.breaks !== 'off'
              ? `The band hits the 1 and stops for the last bar of every ${phrasing.breaks === 'chorus' ? 'chorus' : `${phraseBars}-bar phrase`}, then comes back in on the next 1. Keep dancing through it.`
              : phrasing.fills
                ? `A drum fill leads into every new ${phraseBars}-bar phrase, so you can hear it coming.`
                : 'Off: every bar is played the same.'}
          </Text>
        </View>
        <View style={st.setting}>
          <Text style={st.settingName}>Drum fills</Text>
          <View style={{ flex: 1 }}>
            <Segmented
              label="Drum fills"
              options={[
                { id: 'off', label: 'Off' },
                { id: 'on', label: 'On' },
              ]}
              value={phrasing.fills ? 'on' : 'off'}
              onChange={(v) => setPhrasing({ fills: v === 'on' })}
            />
          </View>
        </View>
        <View style={st.setting}>
          <Text style={st.settingName}>Breaks</Text>
          <View style={{ flex: 1 }}>
            <Segmented
              label="Breaks"
              options={[
                { id: 'off', label: 'Off' },
                { id: 'phrase', label: 'Phrase' },
                { id: 'chorus', label: 'Chorus' },
              ]}
              value={phrasing.breaks}
              onChange={(breaks) => setPhrasing({ breaks })}
            />
          </View>
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={{ gap: 4 }}>
          <Label>Speed trainer</Label>
          <Text style={s.body}>
            {trainer.step > 0
              ? `Adds ${trainer.step} BPM every ${trainer.everyBars} bars while playing, up to ${trainer.target}.`
              : 'Off. Turn it on to get a little faster every phrase.'}
          </Text>
        </View>
        <Segmented
          label="BPM added every phrase"
          options={[
            { id: 0, label: 'Off' },
            { id: 2, label: '+2' },
            { id: 4, label: '+4' },
            { id: 8, label: '+8' },
          ]}
          value={trainer.step}
          onChange={(step) => setTrainer({ step })}
        />
        {trainer.step > 0 ? (
          <View style={st.bpmRow}>
            <Text style={s.body}>Stop at</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <RoundButton size={40} label="Lower target" onPress={() => setTrainer({ target: Math.max(MIN_BPM, trainer.target - 10) })}>
                <Ionicons name="remove" size={18} color={c.text} />
              </RoundButton>
              <Text style={[st.pillText, { minWidth: 64, textAlign: 'center' }]}>{trainer.target} BPM</Text>
              <RoundButton size={40} label="Higher target" onPress={() => setTrainer({ target: Math.min(MAX_BPM, trainer.target + 10) })}>
                <Ionicons name="add" size={18} color={c.text} />
              </RoundButton>
            </View>
          </View>
        ) : null}
      </Card>

      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={st.backdrop} onPress={() => setPicking(false)} accessibilityLabel="Close">
          {/* Taps inside the sheet must not close it. */}
          <Pressable style={st.sheet} onPress={() => {}} accessible={false}>
            <View style={st.sheetHead}>
              <Text style={st.sheetTitle}>Chords and key</Text>
              <Pressable onPress={() => setPicking(false)} accessibilityRole="button" style={st.done}>
                <Text style={st.doneText}>Done</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18 }}>
              <ChordPicker />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

/** The dancer's 8-count, lit in time, and where the band is in the song. Its own component so the
 * count's many updates redraw only this. */
/** The volume of the whole band: a speaker button that opens a small panel with the slider. */
function VolumeButton() {
  const volume = useStore((st) => st.volume);
  const { setVolume } = useStore.getState();
  const button = useRef<ComponentRef<typeof View>>(null);
  // Where the panel goes: under the button, its right edge in line with the button's.
  const [panel, setPanel] = useState<{ top: number; right: number } | null>(null);
  const screen = useWindowDimensions();
  // Unmuting goes back to where the volume was.
  const beforeMute = useRef(50);
  const toggleMute = () => {
    if (volume) beforeMute.current = volume;
    setVolume(volume ? 0 : beforeMute.current);
  };
  const icon = volume === 0 ? 'volume-mute' : volume < 50 ? 'volume-low' : 'volume-high';
  const open = () => button.current?.measureInWindow((x, y, width, height) => setPanel({ top: y + height + 8, right: Math.max(12, screen.width - x - width) }));
  return (
    <>
      <View ref={button} collapsable={false}>
        <RoundButton size={44} label={`Volume, ${volume} percent`} onPress={open}>
          <Ionicons name={icon} size={20} color={c.text} />
        </RoundButton>
      </View>
      <Modal visible={!!panel} transparent animationType="fade" onRequestClose={() => setPanel(null)}>
        {/* The backdrop closes it; the panel sits over the backdrop, so taps in it don't. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setPanel(null)} accessibilityLabel="Close volume" />
        <View style={[st.volumePanel, panel ?? undefined, { width: Math.min(320, screen.width - 24) }]}>
            <RoundButton size={44} label={volume ? 'Mute' : 'Unmute'} onPress={toggleMute}>
              <Ionicons name={icon} size={20} color={c.text} />
            </RoundButton>
            <Slider
              accessibilityLabel="Volume"
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={volume}
              onValueChange={setVolume}
              minimumTrackTintColor={c.brass}
              maximumTrackTintColor={c.line}
              thumbTintColor={c.brass}
              style={{ flex: 1, height: 32 }}
            />
            <Text style={st.swing} accessibilityLabel={`Volume ${volume} percent`}>
              {volume}%
            </Text>
        </View>
      </Modal>
    </>
  );
}

function CountCard() {
  const count = useStore((st) => st.count);
  const bar = useStore((st) => st.bar);
  const spoken = useStore((st) => st.spoken);
  const cue = useStore((st) => st.cue);
  const progressionId = useStore((st) => st.groove.progression);
  const spokenAnds = useStore((st) => st.spokenAnds);
  const spokenQuarters = useStore((st) => st.spokenQuarters);
  const sub = useStore((st) => st.sub);
  const shown = useStore((st) => st.show[st.groove.family]);
  const { toggleCount, toggleAnd, toggleQuarter, setShown } = useStore.getState();
  const { width } = useWindowDimensions();
  const prog = PROGRESSIONS[progressionId];
  const section = bar >= 0 ? sectionOf(prog, bar) : undefined;
  // Which cell is lit: the count, or the latest shown "e", "and" or "a" the music has passed.
  const lit = sub === 0 ? 0 : sub === 1 ? (shown.quarters ? 1 : 0) : sub === 2 ? (shown.ands ? 2 : shown.quarters ? 1 : 0) : shown.quarters ? 3 : shown.ands ? 2 : 0;
  const glow = { backgroundColor: c.brass, borderColor: c.brass };
  const indexOf = (n: number, which: 1 | 3) => (n - 1) * 2 + (which === 1 ? 0 : 1);

  // Three rows at every width, each button where it falls in time. The beat is cut in quarters:
  // the count, then the "e" a quarter on, the "and" at the half and the "a" at three quarters.
  // Three quarters of margin either side keeps the counts centred and leaves room for the last "a".
  const EDGE = 12;
  const quarter = (Math.min(width, 760) - 40 - 24 - 2 * EDGE) / 34;
  const phone = quarter < 14;
  const at = (n: number, which: 0 | 1 | 2 | 3) => `${((3 + (n - 1) * 4 + which) / 34) * 100}%` as const;
  const clamp = (v: number, low: number, high: number) => Math.round(Math.max(low, Math.min(high, v)));
  const countSize = clamp(quarter * 4 - 6, 22, 38);
  const andWidth = clamp(quarter * 4 - 8, 20, 32);
  const quarterWidth = clamp(quarter * 2 - 1, 12, 30);
  const rowHeights = { counts: countSize + 4, ands: phone ? 38 : 32, quarters: phone ? 40 : 32 };

  const number = (n: number) => {
    const active = count === n && lit === 0;
    const on = spoken[n - 1];
    return (
      <View key={n} style={[st.spot, { left: at(n, 0) }]}>
        <Pressable
          onPress={() => toggleCount(n)}
          hitSlop={phone ? 2 : 4}
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          aria-checked={on}
          accessibilityLabel={`Say count ${n}`}
          style={[st.count, { width: countSize, height: countSize, borderRadius: countSize / 2 }, on ? st.countOn : st.countOff, active && glow]}
        >
          <Text style={[st.countText, { color: active ? c.ink : on ? c.brass : c.muted }]}>{n}</Text>
        </Pressable>
      </View>
    );
  };
  /** An "e", "and" or "a". On a phone it is a bare letter until it is switched on, as tall as its
   * row so the thumb has the most to hit; on wider screens a box, the "e"s and "a"s fainter. */
  const between = (n: number, which: 1 | 2 | 3) => {
    const on = which === 2 ? spokenAnds[n - 1] : spokenQuarters[indexOf(n, which)];
    const active = count === n && lit === which;
    const name = which === 1 ? 'e' : which === 2 ? 'and' : 'a';
    const size = which === 2 ? { width: andWidth, height: phone ? rowHeights.ands : 30 } : { width: quarterWidth, height: phone ? rowHeights.quarters : 30 };
    const off = phone ? st.bareOff : which === 2 ? st.countOff : st.dimOff;
    return (
      <View key={`${n}-${which}`} style={[st.spot, { left: at(n, which) }]}>
        <Pressable
          onPress={() => (which === 2 ? toggleAnd(n) : toggleQuarter(indexOf(n, which)))}
          hitSlop={{ top: 4, bottom: 4, left: which === 2 ? 3 : 0, right: which === 2 ? 3 : 0 }}
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          aria-checked={on}
          accessibilityLabel={`Say the ${name} after count ${n}`}
          style={[st.between, size, on ? st.countOn : off, active && glow]}
        >
          <Text style={[st.andText, { color: active ? c.ink : on ? c.brass : which === 2 ? c.muted : c.faint }]}>{which === 1 ? 'e' : which === 2 ? '&' : 'a'}</Text>
        </Pressable>
      </View>
    );
  };
  // A hidden row gives up its height, so the card is only as tall as what it shows. The counts
  // and the other buttons keep their places across the card.
  const counts = (
    <View style={{ gap: phone ? 2 : 8, paddingHorizontal: EDGE }}>
      <View style={{ height: rowHeights.counts }}>{COUNTS.map((n) => number(n))}</View>
      {shown.ands ? <View style={{ height: rowHeights.ands }}>{COUNTS.map((n) => between(n, 2))}</View> : null}
      {shown.quarters ? <View style={{ height: rowHeights.quarters }}>{COUNTS.flatMap((n) => [between(n, 1), between(n, 3)])}</View> : null}
    </View>
  );

  return (
    <View style={{ gap: 8 }}>
      {/* Which counts between the beats are shown, above the card on the right. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
        {/* Where the music is in the form, while it plays. */}
        <Text style={[st.small, { flex: 1, paddingHorizontal: 4 }]} numberOfLines={1}>
          {bar >= 0 ? `Bar ${bar + 1} of ${prog.bars.length}${section ? ` · ${section}` : ''}${cue ? ` · ${cue}` : ''}` : ''}
        </Text>
        <ShowToggle label="&" name="the ands" on={shown.ands} onPress={() => setShown('ands', !shown.ands)} />
        <ShowToggle label="e a" name="the e and a" on={shown.quarters} onPress={() => setShown('quarters', !shown.quarters)} />
      </View>
      <Card style={{ gap: 6, paddingHorizontal: 12 }}>
        {counts}
      </Card>
      <SayChips />
    </View>
  );
}

const ALL_8 = [0, 1, 2, 3, 4, 5, 6, 7];
/** In the list of spoken "e"s and "a"s the "e"s are the even places and the "a"s the odd. */
const E_S = [0, 2, 4, 6, 8, 10, 12, 14];
const A_S = [1, 3, 5, 7, 9, 11, 13, 15];
/** Quick ways to choose which counts are spoken. Tapping a chip has exactly its group spoken in
 * its row (the counts, the "and"s, or the "e"s and "a"s), in place of what was; tapping the lit
 * chip turns that row off. */
function SayChips() {
  const spoken = useStore((st) => st.spoken);
  const spokenAnds = useStore((st) => st.spokenAnds);
  const spokenQuarters = useStore((st) => st.spokenQuarters);
  const shown = useStore((st) => st.show[st.groove.family]);
  const { sayGroup, sayNothing } = useStore.getState();
  const whole = (list: boolean[]) => list.every(Boolean);
  const any = [...spoken, ...spokenAnds, ...spokenQuarters].some(Boolean);
  // Every count and everything shown between them: "one e and a two e and a".
  const everything = whole(spoken) && (!shown.ands || whole(spokenAnds)) && (!shown.quarters || whole(spokenQuarters));
  // A chip is lit only when its group is exactly what is spoken in its row, so one chip at most
  // is lit for the counts, one for the "and"s and one for the "e"s and "a"s.
  const just = (list: boolean[], indexes: number[]) => !everything && list.every((v, i) => v === indexes.includes(i));
  const sayEverything = () => {
    if (everything) return sayNothing();
    useStore.setState({
      spoken: spoken.map(() => true),
      ...(shown.ands ? { spokenAnds: spokenAnds.map(() => true) } : {}),
      ...(shown.quarters ? { spokenQuarters: spokenQuarters.map(() => true) } : {}),
    });
  };
  return (
    <View style={st.say} accessibilityRole="toolbar" accessibilityLabel="Counts said aloud">
      <SayChip label="Counts" name="every count" on={just(spoken, ALL_8)} onPress={() => sayGroup('spoken')} />
      {shown.ands ? <SayChip label="&" name="every and" on={just(spokenAnds, ALL_8)} onPress={() => sayGroup('spokenAnds')} /> : null}
      {shown.quarters ? (
        <>
          <SayChip label="e" name="every e" on={just(spokenQuarters, E_S)} onPress={() => sayGroup('spokenQuarters', E_S)} />
          <SayChip label="a" name="every a" on={just(spokenQuarters, A_S)} onPress={() => sayGroup('spokenQuarters', A_S)} />
          <SayChip label="e a" name="every e and a" on={just(spokenQuarters, [...E_S, ...A_S])} onPress={() => sayGroup('spokenQuarters')} />
        </>
      ) : null}
      {shown.ands || shown.quarters ? <SayChip label="Everything" name="everything shown" on={everything} onPress={sayEverything} /> : null}
      <Pressable onPress={sayNothing} disabled={!any} hitSlop={6} accessibilityRole="button" accessibilityLabel="Say nothing" style={st.sayClear}>
        <Text style={[st.sayText, { color: any ? c.muted : c.faint }]}>Clear</Text>
      </Pressable>
    </View>
  );
}

function SayChip({ label, name, on, onPress }: { label: string; name: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={`Say ${name}`}
      style={[st.sayChip, on && { backgroundColor: c.brass, borderColor: c.brass }]}
    >
      <Text style={[st.sayText, { color: on ? c.ink : c.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Shows or hides a row of the counts between the beats. */
function ShowToggle({ label, name, on, onPress }: { label: string; name: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={`Show ${name}`}
      style={[st.showToggle, on && { borderColor: c.lineStrong, backgroundColor: c.raised }]}
    >
      <Text style={[st.andText, { color: on ? c.text : c.faint }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bpmRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bpm: { fontFamily: font.displaySemi, fontSize: 64, lineHeight: 70, color: c.text, fontVariant: ['tabular-nums'] },
  bpmUnit: { fontFamily: font.semi, fontSize: 13, letterSpacing: 1.3, color: c.muted },
  small: { fontFamily: font.body, fontSize: 12, color: c.muted },
  transport: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  pill: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: font.semi, fontSize: 14, color: c.text },
  volumePanel: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.lineStrong, boxShadow: '0 12px 32px rgba(0,0,0,0.5)' },
  chords: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8, 9, 20, 0.7)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: c.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: c.line },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 10 },
  sheetTitle: { fontFamily: font.bold, fontSize: 17, color: c.text },
  done: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  doneText: { fontFamily: font.bold, fontSize: 15, color: c.brass },
  play: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: c.brass,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 24px rgba(240,169,59,0.35)',
  },
  chip: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, justifyContent: 'center', gap: 2 },
  chipName: { fontFamily: font.semi, fontSize: 14, color: c.text },
  chipSub: { fontFamily: font.body, fontSize: 11, color: c.muted },
  tile: { height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  tileHead: { flex: 1, minWidth: 0, height: 56, paddingLeft: 12, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tileSlider: { width: 150, paddingRight: 10 },
  tileOn: { backgroundColor: c.raised, borderWidth: 1, borderColor: c.lineStrong },
  tileOff: { borderWidth: 1, borderStyle: 'dashed', borderColor: c.line },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tileName: { fontFamily: font.semi, fontSize: 14, color: c.text },
  tileSub: { fontFamily: font.body, fontSize: 11, color: c.muted },
  count: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  countOn: { borderColor: c.brass, backgroundColor: 'rgba(240,169,59,0.14)' },
  countOff: { borderColor: c.line },
  andText: { fontFamily: font.bold, fontSize: 13 },
  dimOff: { borderColor: c.line, backgroundColor: 'transparent' },
  bareOff: { borderColor: 'transparent', backgroundColor: 'transparent' },
  /** A point on a row: what is put in it is centred on that point. */
  spot: { position: 'absolute', top: 0, bottom: 0, width: 0, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  between: { borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  say: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  sayChip: { height: 34, minWidth: 44, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  sayClear: { height: 34, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  sayText: { fontFamily: font.semi, fontSize: 13 },
  showToggle: { minWidth: 40, height: 30, paddingHorizontal: 10, borderRadius: 15, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  swing: { fontFamily: font.semi, fontSize: 16, color: c.text, minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingName: { fontFamily: font.semi, fontSize: 14, color: c.text, width: 84 },
  countText: { fontFamily: font.bold, fontSize: 14 },
});
