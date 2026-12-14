import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const c = {
  bg: '#15172A',
  surface: '#1F2238',
  raised: '#2A2E4A',
  line: '#3A3F63',
  lineStrong: '#4A507A',
  text: '#F5EBDD',
  muted: '#B9B2C9',
  faint: '#6B6F8E',
  brass: '#F0A93B',
  ink: '#15172A',
};

export const font = {
  display: 'Fraunces_700Bold',
  displaySemi: 'Fraunces_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

/** A tab's page: scrolls, and keeps to a phone's width on a big screen. */
export function Screen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: 32, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 760, paddingHorizontal: 20, gap: 20 }}>{children}</View>
    </ScrollView>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <View style={s.segmented} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const sel = o.id === value;
        return (
          <Pressable
            key={String(o.id)}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: sel }}
            aria-checked={sel}
            style={[s.segment, sel && { backgroundColor: c.text }]}
          >
            <Text numberOfLines={1} style={[s.segmentText, sel && { color: c.ink }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function RoundButton({ onPress, label, children, size = 48 }: { onPress: () => void; label: string; children: ReactNode; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.round, { width: size, height: size, borderRadius: size / 2 }, pressed && { backgroundColor: c.raised }]}
    >
      {children}
    </Pressable>
  );
}

/** Puts the preset back as it was saved. Shown only once something has been changed. */
export function ResetButton({ onPress, name }: { onPress: () => void; name: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Reset ${name}`}
      style={({ pressed }) => [s.reset, pressed && { backgroundColor: c.raised }]}
    >
      <Text style={s.resetText}>↺ Reset</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  reset: { height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: c.brass, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontFamily: font.semi, fontSize: 14, color: c.brass },
  label: { fontFamily: font.semi, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: c.muted },
  card: { backgroundColor: c.surface, borderRadius: 20, padding: 16 },
  segmented: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: 22, padding: 3, gap: 2 },
  segment: { flex: 1, minHeight: 38, paddingHorizontal: 8, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: font.semi, fontSize: 13, color: c.muted },
  round: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: font.display, fontSize: 32, lineHeight: 36, color: c.text },
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: c.muted },
});
