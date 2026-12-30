/* The moment after a letter was sent: it flies from the visitor to the company on the map, and lands there. */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { BOTH, still, to } from './motion';
import { total } from './account';
import { useTrip } from './trip';
import { C, Icon, Say } from './ui';

export function Cheer({ size: { width: w, height: h }, goal, name, onDone }) {
  const { T, rtl } = useTrip(),
    v = useRef(null),
    count = useRef(total());
  v.current ??= { fly: new Animated.Value(0), land: new Animated.Value(0), word: new Animated.Value(0) };
  const { fly, land, word } = v.current,
    side = rtl ? -1 : 1,
    between = (value, inputRange, outputRange) => value.interpolate({ inputRange, outputRange });
  useEffect(() => {
    const run = Animated.sequence([
      ...(still.on
        ? []
        : [
            Animated.delay(250),
            to(fly, 1, 950, { easing: BOTH }),
            Animated.parallel([to(land, 1, 700), to(word, 1, 300)]),
          ]),
      ...(still.on ? [to(word, 1, 0)] : []),
      Animated.delay(1700),
      to(word, 0, 200),
    ]);
    run.start(({ finished }) => finished && onDone());
    return () => run.stop();
  }, []);
  const from = [w / 2 - side * w * 0.3, h * 0.86],
    bend = [w / 2 + side * w * 0.28, h * 0.5];
  return (
    <View style={[StyleSheet.absoluteFill, styles.all]} pointerEvents="none">
      <Animated.View
        style={[
          styles.plane,
          {
            opacity: between(fly, [0, 0.08, 0.94, 1], [0, 1, 1, 0]),
            transform: [
              { translateX: between(fly, [0, 0.5, 1], [from[0], bend[0], goal[0]]) },
              { translateY: between(fly, [0, 0.5, 1], [from[1], bend[1], goal[1]]) },
              { rotate: between(fly, [0, 0.5, 1], [`${side * 10}deg`, `${side * -20}deg`, `${side * -60}deg`]) },
              { scale: between(fly, [0, 0.4, 1], [0.7, 1.25, 0.5]) },
            ],
          },
        ]}
      >
        <Icon name="Send" size={26} color={C.on} />
      </Animated.View>
      {[1, 1.7].map(k => (
        <Animated.View
          key={k}
          style={[
            styles.ring,
            {
              left: goal[0] - 45,
              top: goal[1] - 45,
              opacity: between(land, [0, 0.05, 1], [0, 0.9, 0]),
              transform: [{ scale: between(land, [0, 1], [0.15, k]) }],
            },
          ]}
        />
      ))}
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.word,
          { top: goal[1] + 34, opacity: word, transform: [{ translateY: between(word, [0, 1], [12, 0]) }] },
        ]}
      >
        <View style={styles.pill}>
          <Icon name="Check" size={18} color={C.on} />
          <Say face="bold" color={C.on} numberOfLines={1} style={styles.shrink}>
            {T('اتسجّلت: {0}', name)}
          </Say>
        </View>
        <View style={[styles.pill, styles.nth]}>
          <Say face="bold" size={13} testID="nth">
            {T('التقديم رقم {0}', count.current)}
          </Say>
        </View>
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  all: { direction: 'ltr', elevation: 30 },
  plane: {
    position: 'absolute',
    left: -26,
    top: -26,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.act,
  },
  ring: { position: 'absolute', width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: C.act },
  word: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: C.act,
  },
  nth: { marginTop: 6, paddingVertical: 4, backgroundColor: C.up },
  shrink: { flexShrink: 1 },
});
