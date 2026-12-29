/* Movement, in one place. Everything runs on the phone's drawing thread, and stands still for those who ask for less motion. */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

export const EASE = Easing.bezier(0.22, 1, 0.36, 1),
  BOTH = Easing.inOut(Easing.cubic);
export const still = { on: false };
/** Read once before the first screen is drawn, and again whenever the visitor changes it. */
export const readStill = async () => {
  still.on = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
  AccessibilityInfo.addEventListener('reduceMotionChanged', on => (still.on = on));
};

export const to = (value, toValue, duration = 260, more = {}) =>
  Animated.timing(value, {
    toValue,
    duration: still.on ? 0 : duration,
    easing: EASE,
    useNativeDriver: true,
    ...more,
    ...(still.on && { delay: 0 }),
  });
export const spring = (value, toValue, more = {}) =>
  still.on
    ? to(value, toValue, 0)
    : Animated.spring(value, { toValue, stiffness: 240, damping: 28, mass: 1, useNativeDriver: true, ...more });

/** A value that follows a number. */
export const useFollow = (target, more) => {
  const value = useRef(null);
  value.current ??= new Animated.Value(target);
  useEffect(() => {
    const run = spring(value.current, target, more);
    run.start();
    return () => run.stop();
  }, [target]);
  return value.current;
};

/** Comes in from below, or from the side with `x`. Items of one list follow each other with `at`. */
export function Rise({ at = 0, y = 14, x = 0, style, children, ...rest }) {
  const t = useRef(null);
  t.current ??= new Animated.Value(still.on ? 1 : 0);
  useEffect(() => {
    const run = to(t.current, 1, 360, { delay: Math.min(at, 9) * 45 });
    run.start();
    return () => run.stop();
  }, []);
  const from = d => t.current.interpolate({ inputRange: [0, 1], outputRange: [d, 0] });
  return (
    <Animated.View
      {...rest}
      style={[style, { opacity: t.current, transform: [{ translateY: from(y) }, { translateX: from(x) }] }]}
    >
      {children}
    </Animated.View>
  );
}

/** A number that counts up to its value the first time it is seen, and moves to the new value after that. */
export function useCount(target) {
  const [n, setN] = useState(still.on ? target : 0),
    was = useRef(n);
  useEffect(() => {
    if (still.on || was.current === target) return void setN((was.current = target));
    const from = was.current,
      began = Date.now();
    let frame;
    const step = () => {
      const t = Math.min(1, (Date.now() - began) / 700);
      was.current = Math.round(from + (target - from) * EASE(t));
      setN(was.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return n;
}
