/* The opening: Riyadh drawn from its companies and its metro, each in its real place. A light looks among them, then the
   visitor goes down into the one it chose, and the map is there. The first time is the whole of it; after that it is short. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import metro from '../../desk/metro.json';
import { withJobs } from './doors';
import { COLOUR } from './list';
import { BOTH, Rise, still, to } from './motion';
import { setOpened } from './screen';
import { useTrip } from './trip';
import { C, Say } from './ui';

const Track = Animated.createAnimatedComponent(Path);
const SQUEEZE = Math.cos((24.71 * Math.PI) / 180),
  flat = ([x, y]) => [(x - 46.69) * SQUEEZE, 24.712 - y],
  RINGS = 4;

/** The city as shapes, sized to the screen. Each ring of dots is one drawing, so that 1001 dots move as four. */
const draw = (all, w, h) => {
  const s = Math.min(w / 0.24, (h * 0.56) / 0.25),
    put = at => {
      const [a, b] = flat(at);
      return [w / 2 + a * s, h * 0.4 + b * s];
    },
    rings = Array.from({ length: RINGS }, () => ({})),
    dot = ([x, y]) => `M${(x - 1.9).toFixed(1)} ${y.toFixed(1)}a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0`;
  for (const c of all) {
    const ring = rings[Math.min(RINGS - 1, Math.floor(Math.hypot(...flat(c.at)) / 0.04))],
      colour = COLOUR[c.sector] ?? C.soft;
    ring[colour] = (ring[colour] ?? '') + dot(put(c.at));
  }
  const near = all.filter(c => {
    const [a, b] = flat(c.at);
    return Math.abs(a) < 0.06 && Math.abs(b) < 0.07 && c.name.length < 24;
  });
  return {
    rings,
    lines: metro.map(l => {
      const p = l.stops.map(x => put(x.at));
      return {
        colour: l.color,
        d: `M${p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}`,
        long: p.reduce((n, q, x) => (x ? n + Math.hypot(q[0] - p[x - 1][0], q[1] - p[x - 1][1]) : 0), 0),
      };
    }),
    lights: [11, 48, 85].map(k => near[k % near.length]).map(c => ({ name: c.name, at: put(c.at) })),
  };
};

const later = () => {
  let resolve;
  const promise = new Promise(ok => (resolve = ok));
  return { promise, resolve };
};

export function Opening({ size: { width: w, height: h }, ready, full, onDrawn, onDone }) {
  const { T, all } = useTrip(),
    city = useMemo(() => draw(all, w, h), []),
    hops = full ? city.lights : city.lights.slice(0, 1),
    [lit, setLit] = useState(0),
    v = useRef(null),
    is = useRef({ ready });
  is.current.ready = ready;
  v.current ??= {
    rings: city.rings.map(() => new Animated.Value(still.on ? 1 : 0)),
    line: new Animated.Value(still.on ? 1 : 0),
    x: new Animated.Value(hops[0].at[0]),
    y: new Animated.Value(hops[0].at[1]),
    light: new Animated.Value(still.on ? 1 : 0),
    name: new Animated.Value(0),
    beat: new Animated.Value(0),
    dive: new Animated.Value(0),
    gone: new Animated.Value(1),
  };
  const { rings, line, x, y, light, name, beat, dive, gone } = v.current,
    middle = [w / 2, h * 0.32],
    seen = useRef(null);
  seen.current ??= later();

  useEffect(() => {
    let left = false;
    const run = a => new Promise(ok => a.start(ok)),
      wait = ms => new Promise(ok => setTimeout(ok, ms)),
      pace = full ? 1 : 0.6;
    const go = async () => {
      if (!still.on) {
        // the picture that Android shows first fades away; before that nobody sees the city being drawn
        await seen.current.promise;
        await wait(200);
        if (left) return;
        await run(
          Animated.parallel([
            Animated.stagger(
              110 * pace,
              rings.map(r => to(r, 1, 520 * pace)),
            ),
            to(line, 1, 1100 * pace, { useNativeDriver: false, easing: BOTH }),
            to(light, 1, 300, { delay: 600 * pace }),
          ]),
        );
        const pulse = Animated.loop(to(beat, 1, 1100));
        pulse.start();
        for (let k = 0; k < hops.length && !left; k++) {
          if (k) {
            await run(to(name, 0, 90));
            setLit(k);
            await run(
              Animated.parallel([
                to(x, hops[k].at[0], 380, { easing: BOTH }),
                to(y, hops[k].at[1], 380, { easing: BOTH }),
              ]),
            );
          }
          await run(to(name, 1, 160));
          await wait(full ? 430 : 120);
        }
      }
      // the map may still be coming, but nobody waits for it for long
      for (let n = 0; n < 25 && !is.current.ready && !left; n++) await wait(100);
      if (left) return;
      setOpened();
      if (still.on) await run(Animated.timing(gone, { toValue: 0, duration: 200, useNativeDriver: true }));
      else
        await run(
          Animated.parallel([to(name, 0, 100), to(dive, 1, 760, { easing: BOTH }), to(gone, 0, 360, { delay: 380 })]),
        );
      if (!left) onDone();
    };
    go();
    return () => void (left = true);
  }, []);

  const [lx, ly] = hops[lit].at,
    // while going down, the chosen company comes to where the map has its middle
    down = {
      transformOrigin: [lx, ly, 0],
      transform: [
        { translateX: dive.interpolate({ inputRange: [0, 1], outputRange: [0, middle[0] - lx] }) },
        { translateY: dive.interpolate({ inputRange: [0, 1], outputRange: [0, middle[1] - ly] }) },
        { scale: dive.interpolate({ inputRange: [0, 1], outputRange: [1, 7] }) },
      ],
    };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.all, { opacity: gone }]} testID="opening">
      {/* a press goes straight to the map */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={T('افتح الخريطة')}
        onPress={() => {
          setOpened();
          onDone();
        }}
        onLayout={() => {
          onDrawn();
          requestAnimationFrame(() => requestAnimationFrame(seen.current.resolve));
        }}
        style={StyleSheet.absoluteFill}
      >
        <Animated.View style={[StyleSheet.absoluteFill, down]} pointerEvents="none">
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            {city.lines.map(l => (
              <Track
                key={l.d}
                d={l.d}
                stroke={l.colour}
                strokeWidth={2}
                strokeOpacity={0.6}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={[l.long, l.long]}
                strokeDashoffset={line.interpolate({ inputRange: [0, 1], outputRange: [l.long, 0] })}
              />
            ))}
          </Svg>
          {city.rings.map((ring, k) => (
            <Animated.View
              key={k}
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: rings[k],
                  transformOrigin: [w / 2, h * 0.4, 0],
                  transform: [{ scale: rings[k].interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }],
                },
              ]}
            >
              <Svg width={w} height={h}>
                {Object.entries(ring).map(([colour, d]) => (
                  <Path key={colour} d={d} fill={colour} />
                ))}
              </Svg>
            </Animated.View>
          ))}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.light,
            {
              opacity: light,
              transform: [
                {
                  translateX: Animated.add(
                    x,
                    dive.interpolate({ inputRange: [0, 1], outputRange: [0, middle[0] - lx] }),
                  ),
                },
                {
                  translateY: Animated.add(
                    y,
                    dive.interpolate({ inputRange: [0, 1], outputRange: [0, middle[1] - ly] }),
                  ),
                },
              ],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.beat,
              {
                opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
                transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.4] }) }],
              },
            ]}
          />
          <View style={styles.point} />
          <Animated.View style={[styles.name, { opacity: name }]}>
            <Say face="bold" size={14} color={C.on} numberOfLines={1}>
              {hops[lit].name}
            </Say>
          </Animated.View>
        </Animated.View>
        {full && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.words,
              { opacity: dive.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) },
            ]}
          >
            <Rise at={4}>
              <Say face="title" size={34} style={styles.big}>
                {T('شغلك الجاي')}
              </Say>
            </Rise>
            <Rise at={7}>
              <Say face="title" size={34} color={C.act} style={styles.big}>
                {T('نقطة من دول')}
              </Say>
            </Rise>
            <Rise at={9}>
              <Say size={14} color={C.soft} style={styles.count}>
                {T('{0} شركة في الرياض، {1} منهم ليهم صفحة وظائف', all.length, withJobs)}
              </Say>
            </Rise>
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  all: { backgroundColor: C.bg, overflow: 'hidden', direction: 'ltr' }, // the city is not turned round with the language
  light: {
    position: 'absolute',
    left: -110,
    top: -60,
    width: 220,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beat: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.act },
  point: { width: 13, height: 13, borderRadius: 7, backgroundColor: C.act },
  name: {
    position: 'absolute',
    bottom: 74,
    maxWidth: 220,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: C.act,
  },
  words: { position: 'absolute', left: 24, right: 24, bottom: '11%' },
  big: { textAlign: 'center', marginVertical: -8 },
  count: { textAlign: 'center', marginTop: 10 },
});
