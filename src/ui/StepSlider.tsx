// A slider with a few fixed stops, drawn as dots on a track. Drag the thumb or tap a stop.

import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { c } from '@/ui/kit';

const THUMB = 22;

export function StepSlider({
  stops,
  value,
  onChange,
  label,
  valueText,
  dimmed,
}: {
  /** How many stops there are; values run from 0 to stops − 1. */
  stops: number;
  value: number;
  onChange: (value: number) => void;
  label: string;
  /** The value in words, for screen readers. */
  valueText: string;
  /** Greys the thumb, for a part that is off. */
  dimmed?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const last = stops - 1;
  // Where the touch began: its place on the track and on the page, to follow it as it moves.
  const start = useRef({ x: 0, pageX: 0, pageY: 0, dragging: false });

  const moveTo = (x: number) => {
    const usable = width - THUMB;
    if (usable <= 0) return;
    const stop = Math.max(0, Math.min(last, Math.round(((x - THUMB / 2) / usable) * last)));
    if (stop !== value) onChange(stop);
  };

  const at = (stop: number) => (width > THUMB ? THUMB / 2 + ((width - THUMB) * stop) / last : 0);

  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      // Nothing changes when a finger lands: it may be starting to scroll the page. A sideways
      // drag moves the thumb, and a tap that stays in place jumps to the stop under it.
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.locationX, pageX: e.nativeEvent.pageX, pageY: e.nativeEvent.pageY, dragging: false };
      }}
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - start.current.pageX;
        const dy = e.nativeEvent.pageY - start.current.pageY;
        if (!start.current.dragging && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) start.current.dragging = true;
        if (start.current.dragging) moveTo(start.current.x + dx);
      }}
      onResponderRelease={(e) => {
        const moved = Math.abs(e.nativeEvent.pageX - start.current.pageX) + Math.abs(e.nativeEvent.pageY - start.current.pageY);
        if (!start.current.dragging && moved < 8) moveTo(start.current.x);
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={value}
      aria-valuetext={valueText}
      // In a browser the arrow keys move it, as they do any slider.
      {...(Platform.OS === 'web'
        ? ({
            tabIndex: 0,
            onKeyDown: (e: { key: string; preventDefault(): void }) => {
              const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              if (value + step >= 0 && value + step <= last) onChange(value + step);
            },
          } as object)
        : null)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const next = value + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
        if (next >= 0 && next <= last) onChange(next);
      }}
      style={[st.box, Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'pointer', userSelect: 'none' } as object) : null]}
    >
      {width > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[st.track, { left: THUMB / 2, right: THUMB / 2 }]} />
          <View style={[st.track, { left: THUMB / 2, width: at(value) - THUMB / 2, backgroundColor: c.brass }]} />
          {Array.from({ length: stops }, (_, stop) => (
            <View key={stop} style={[st.stop, { left: at(stop) - 4 }, value > 0 && stop <= value && { backgroundColor: c.brass }]} />
          ))}
          <View style={[st.thumb, { left: at(value) - THUMB / 2 }, dimmed && { backgroundColor: c.faint }]} />
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', top: 20, height: 4, borderRadius: 2, backgroundColor: c.lineStrong },
  stop: { position: 'absolute', top: 18, width: 8, height: 8, borderRadius: 4, backgroundColor: c.lineStrong },
  thumb: { position: 'absolute', top: 11, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: c.brass, boxShadow: '0 2px 6px rgba(0,0,0,0.4)' },
});
