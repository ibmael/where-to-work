/* The panel over the map. It rests at a few heights, and moves between them by the finger or by a press on its handle. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { spring } from './motion';
import { tick } from './touch';
import { useTrip } from './trip';
import { C } from './ui';

/** `stops` are the heights it may rest at, from the lowest; `at` is the one it rests at now. */
export function Sheet({ stops, at, onStop, lift, children }) {
  const { T } = useTrip(),
    most = stops.at(-1),
    goal = stops[at],
    // what is inside is as tall as the part that can be seen, so that the end of a list is never under the edge
    [room, setRoom] = useState(goal),
    now = useRef({});
  now.current = { stops, at, most, onStop };

  useEffect(() => {
    if (goal > room) setRoom(goal);
    const run = spring(lift, goal);
    run.start(({ finished }) => finished && setRoom(goal));
    return () => run.stop();
  }, [goal]);

  const hand = useMemo(() => {
    let from = 0;
    const height = dy => Math.max(now.current.stops[0], Math.min(now.current.most, from - dy));
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        from = now.current.stops[now.current.at];
        setRoom(now.current.most);
      },
      onPanResponderMove: (_, g) => lift.setValue(height(g.dy)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        const { stops, at, onStop } = now.current,
          aim = height(g.dy) - g.vy * 180,
          next = stops.reduce((best, h, x) => (Math.abs(h - aim) < Math.abs(stops[best] - aim) ? x : best), 0);
        if (next !== at) {
          tick();
          return onStop(next);
        }
        spring(lift, stops[at]).start(({ finished }) => finished && setRoom(stops[at]));
      },
    });
  }, []);

  return (
    <Animated.View style={[styles.sheet, { height: most, transform: [{ translateY: Animated.subtract(most, lift) }] }]}>
      <View style={{ height: room }}>
        <View {...hand.panHandlers}>
          <Pressable
            testID="handle"
            accessibilityRole="button"
            accessibilityLabel={T('كبّر القايمة أو صغّرها')}
            onPress={() => onStop(at === stops.length - 1 ? Math.max(0, at - 1) : at + 1)}
            style={styles.handle}
          >
            <View style={styles.grip} />
          </Pressable>
        </View>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    backgroundColor: C.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    overflow: 'hidden',
    elevation: 16,
  },
  handle: { height: 30, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.soft },
});
