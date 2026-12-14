// Choosing what the band plays over: the chord structure and its key. Shown in a sheet.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { KEY_NAMES, PROGRESSIONS, PROGRESSION_LIST, keyName } from '@/music/grooves';
import { useStore } from '@/state/store';
import { Label, c, font } from '@/ui/kit';

export function ChordPicker() {
  const progression = useStore((st) => st.groove.progression);
  const currentKey = useStore((st) => st.groove.key);
  const family = useStore((st) => st.groove.family);
  const { setProgression, setKey } = useStore.getState();
  return (
    <>
      <View style={{ gap: 8 }}>
        <Label>Chords</Label>
        {PROGRESSION_LIST.filter((p) => p.family === family).map((p) => {
          const sel = p.id === progression;
          return (
            <Pressable
              key={p.id}
              onPress={() => setProgression(p.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: sel }}
            aria-checked={sel}
              style={[st.option, sel && { backgroundColor: c.raised, borderColor: c.brass }]}
            >
              <Text style={st.optionName}>{p.label}</Text>
              <Text style={st.small} numberOfLines={1}>
                {p.bars.length} bars · {p.sub}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        <Label>Key: {keyName(currentKey, PROGRESSIONS[progression])}</Label>
        <View style={st.keys} accessibilityRole="radiogroup" accessibilityLabel="Key">
          {KEY_NAMES.map((label, key) => {
            const sel = key === currentKey;
            return (
              <Pressable
                key={label}
                onPress={() => setKey(key)}
                accessibilityRole="radio"
                accessibilityLabel={`Key of ${label}`}
                accessibilityState={{ checked: sel }}
            aria-checked={sel}
                style={[st.key, sel && { backgroundColor: c.brass, borderColor: c.brass }]}
              >
                <Text style={[st.keyText, sel && { color: c.ink }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

const st = StyleSheet.create({
  small: { fontFamily: font.body, fontSize: 12, color: c.muted },
  option: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: c.line, justifyContent: 'center', gap: 2 },
  optionName: { fontFamily: font.semi, fontSize: 14, color: c.text },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  key: { width: '15%', flexGrow: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontFamily: font.semi, fontSize: 14, color: c.text },
});
