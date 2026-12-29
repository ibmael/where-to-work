/* The colours, letters and small pieces that the screens share. The colours are the site's.
   Each icon is loaded alone, because the whole set would slow the opening. */
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import Bell from 'lucide-react-native/icons/bell';
import Bookmark from 'lucide-react-native/icons/bookmark';
import BookmarkCheck from 'lucide-react-native/icons/bookmark-check';
import Briefcase from 'lucide-react-native/icons/briefcase';
import BriefcaseBusiness from 'lucide-react-native/icons/briefcase-business';
import Building2 from 'lucide-react-native/icons/building-2';
import Bus from 'lucide-react-native/icons/bus';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import Car from 'lucide-react-native/icons/car';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CircleDashed from 'lucide-react-native/icons/circle-dashed';
import CircleStop from 'lucide-react-native/icons/circle-stop';
import Copy from 'lucide-react-native/icons/copy';
import CornerUpLeft from 'lucide-react-native/icons/corner-up-left';
import CornerUpRight from 'lucide-react-native/icons/corner-up-right';
import Cpu from 'lucide-react-native/icons/cpu';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Factory from 'lucide-react-native/icons/factory';
import FileText from 'lucide-react-native/icons/file-text';
import Flag from 'lucide-react-native/icons/flag';
import Footprints from 'lucide-react-native/icons/footprints';
import Globe from 'lucide-react-native/icons/globe';
import HardHat from 'lucide-react-native/icons/hard-hat';
import KeyRound from 'lucide-react-native/icons/key-round';
import Landmark from 'lucide-react-native/icons/landmark';
import Languages from 'lucide-react-native/icons/languages';
import LocateFixed from 'lucide-react-native/icons/locate-fixed';
import LogIn from 'lucide-react-native/icons/log-in';
import LogOut from 'lucide-react-native/icons/log-out';
import Mail from 'lucide-react-native/icons/mail';
import MailCheck from 'lucide-react-native/icons/mail-check';
import MailX from 'lucide-react-native/icons/mail-x';
import Map from 'lucide-react-native/icons/map';
import MapPinned from 'lucide-react-native/icons/map-pinned';
import Navigation from 'lucide-react-native/icons/navigation';
import Paperclip from 'lucide-react-native/icons/paperclip';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import Route from 'lucide-react-native/icons/route';
import Search from 'lucide-react-native/icons/search';
import Send from 'lucide-react-native/icons/send';
import Settings from 'lucide-react-native/icons/settings';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import ShoppingBag from 'lucide-react-native/icons/shopping-bag';
import Sparkles from 'lucide-react-native/icons/sparkles';
import TrainFront from 'lucide-react-native/icons/train-front';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Undo2 from 'lucide-react-native/icons/undo-2';
import User from 'lucide-react-native/icons/user';
import Volume2 from 'lucide-react-native/icons/volume-2';
import VolumeX from 'lucide-react-native/icons/volume-x';
import X from 'lucide-react-native/icons/x';
import { useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { spring } from './motion';
import { useTrip } from './trip';

export const C = {
  bg: '#0f1214',
  up: '#171b1e',
  line: '#262c30',
  ink: '#eef1ee',
  soft: '#94a09b',
  act: '#d6f74c',
  on: '#10140a',
  bad: '#ff9b8a',
  mail: '#338ced',
  other: '#e76624',
};
const ICONS = {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  BriefcaseBusiness,
  Building2,
  Bus,
  CalendarClock,
  Car,
  Check,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleStop,
  Copy,
  CornerUpLeft,
  CornerUpRight,
  Cpu,
  Eye,
  EyeOff,
  Factory,
  FileText,
  Flag,
  Footprints,
  Globe,
  HardHat,
  KeyRound,
  Landmark,
  Languages,
  LocateFixed,
  LogIn,
  LogOut,
  Mail,
  MailCheck,
  MailX,
  Map,
  MapPinned,
  Navigation,
  Paperclip,
  RefreshCw,
  RotateCw,
  Route,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Trash2,
  Undo2,
  User,
  Volume2,
  VolumeX,
  X,
};
export function Icon({ name, size = 20, color = C.ink }) {
  const Shape = ICONS[name] ?? Flag;
  return <Shape size={size} color={color} strokeWidth={2} />;
}

const FACE = {
  text: 'IBMPlexSansArabic_400Regular',
  bold: 'IBMPlexSansArabic_600SemiBold',
  title: 'Alexandria_700Bold',
};
/** Text in the app's letters, on the side where its language starts. */
export function Say({ face = 'text', size = 15, color = C.ink, style, ...rest }) {
  const { rtl } = useTrip();
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[
        {
          fontFamily: FACE[face],
          fontSize: size,
          // Android cuts what is outside the line, and the dots under ي in the title letters go deep: 1.9 is the least
          ...(face === 'title'
            ? { lineHeight: Math.round(size * 1.95), marginVertical: -Math.round(size * 0.17) }
            : { lineHeight: Math.round(size * 1.6) }),
          color,
          textAlign: 'left', // Android turns it round by itself inside a right-to-left screen
          writingDirection: rtl ? 'rtl' : 'ltr',
        },
        style,
      ]}
    />
  );
}
export const FONT = FACE;

/** Gives a little under the finger. */
const Moving = Animated.createAnimatedComponent(Pressable);
export function Press({ style, onPressIn, onPressOut, ...rest }) {
  const size = useRef(null);
  size.current ??= new Animated.Value(1);
  return (
    <Moving
      {...rest}
      onPressIn={e => (spring(size.current, 0.965, { stiffness: 500 }).start(), onPressIn?.(e))}
      onPressOut={e => (spring(size.current, 1, { stiffness: 400, damping: 18 }).start(), onPressOut?.(e))}
      style={[style, { transform: [{ scale: size.current }] }]}
    />
  );
}

/** A button with an icon and words. `kind`: 'main' for the next step, 'quiet' for the rest, 'plain' without an edge. */
export function Button({ icon, label, kind = 'quiet', on, busy, disabled, style, ...rest }) {
  const main = kind === 'main',
    ink = main ? C.on : kind === 'bad' ? C.bad : C.ink;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy, ...(on !== undefined && { selected: on }) }}
      android_ripple={{ color: main ? '#00000022' : '#ffffff18' }}
      disabled={disabled || busy}
      {...rest}
      style={[
        styles.button,
        main && styles.main,
        kind === 'plain' && styles.plain,
        on && styles.on,
        disabled && !busy && styles.off,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size={18} color={ink} />
      ) : (
        icon && <Icon name={icon} size={18} color={on ? C.act : ink} />
      )}
      <Say face="bold" size={14} color={ink} style={styles.label}>
        {label}
      </Say>
    </Press>
  );
}

/** A line to write in, with its name above it and what is wrong below it. `dir` is for words in the other language. */
/** `wraps` is one line of words that may be too long for the screen: all of it is seen, and it still takes no new line. */
export function Field({ label, note, wrong, secret, latin, dir, wraps, style, ...rest }) {
  const { T, rtl } = useTrip(),
    way = dir ?? (rtl && !latin && !secret ? 'rtl' : 'ltr'),
    [near, setNear] = useState(false),
    [seen, setSeen] = useState(false);
  return (
    <View style={style}>
      <Say face="bold" size={13.5}>
        {label}
      </Say>
      <View style={[styles.field, near && styles.near, wrong && styles.wrong]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={wrong || note}
          placeholderTextColor={C.soft}
          selectionColor={C.act}
          maxFontSizeMultiplier={1.3}
          secureTextEntry={secret && !seen}
          autoCorrect={!latin && !secret}
          autoCapitalize={latin || secret ? 'none' : 'sentences'}
          {...rest}
          {...(wraps && {
            multiline: true,
            scrollEnabled: false,
            submitBehavior: 'blurAndSubmit',
            onChangeText: words => rest.onChangeText(words.replace(/\s*\n\s*/g, ' ')),
          })}
          onFocus={() => setNear(true)}
          onBlur={() => setNear(false)}
          style={[
            styles.write,
            rest.multiline && styles.long,
            wraps && styles.wraps,
            // an address or a password is written from the left in both languages
            { textAlign: way === 'rtl' ? 'right' : 'left', writingDirection: way },
          ]}
        />
        {secret && (
          <Square
            icon={seen ? 'EyeOff' : 'Eye'}
            name={seen ? T('خبّي كلمة السر') : T('ورّيني كلمة السر')}
            onPress={() => setSeen(!seen)}
            style={styles.bare}
          />
        )}
      </View>
      {!!(wrong || note) && (
        <Say size={12.5} color={wrong ? C.bad : C.soft} accessibilityLiveRegion={wrong ? 'polite' : 'none'}>
          {wrong || note}
        </Say>
      )}
    </View>
  );
}

/** Two or more choices in one frame, with a light that slides to the chosen one. */
export function Switch({ options, value, onChange, style }) {
  const { rtl } = useTrip(),
    [wide, setWide] = useState(0),
    each = (wide - 8) / options.length,
    at = options.findIndex(o => o.id === value),
    slide = useRef(null),
    goal = at * each * (rtl ? -1 : 1);
  slide.current ??= new Animated.Value(0);
  const was = useRef(0);
  useLayoutEffect(() => {
    if (!wide) return;
    if (was.current === wide) spring(slide.current, goal).start();
    else slide.current.setValue(goal); // the first drawing, or another width: nothing slides
    was.current = wide;
  }, [wide, goal]);
  return (
    <View style={[styles.switch, style]} onLayout={e => setWide(e.nativeEvent.layout.width)}>
      {wide > 0 && (
        <Animated.View style={[styles.chosen, { width: each, transform: [{ translateX: slide.current }] }]} />
      )}
      {options.map(o => (
        <Pressable
          key={o.id}
          testID={o.testID}
          accessibilityRole="button"
          accessibilityState={{ selected: o.id === value }}
          onPress={() => onChange(o.id)}
          style={styles.choice}
        >
          {o.icon && <Icon name={o.icon} size={17} color={o.id === value ? C.on : C.soft} />}
          <Say face="bold" size={14} color={o.id === value ? C.on : C.soft} numberOfLines={1}>
            {o.name}
          </Say>
        </Pressable>
      ))}
    </View>
  );
}

/** A small button that stays pressed: a filter, a tab of a list, or a state. */
export const Chip = ({ label, icon, on, dot, count, ...rest }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected: !!on }}
    android_ripple={{ color: '#ffffff18' }}
    hitSlop={4}
    {...rest}
    style={[styles.chip, on && styles.main]}
  >
    {dot && <View style={[styles.dot, { backgroundColor: on ? C.on : dot }]} />}
    {icon && <Icon name={icon} size={15} color={on ? C.on : C.soft} />}
    <Say size={13} face={on ? 'bold' : 'text'} color={on ? C.on : C.ink}>
      {label}
    </Say>
    {count !== undefined && (
      <Say size={12} color={on ? C.on : C.soft}>
        {count}
      </Say>
    )}
  </Pressable>
);

/** A square button with an icon only. The name is read by screen readers. */
export const Square = ({ icon, name, size = 48, color, style, ...rest }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={name}
    android_ripple={{ color: '#ffffff18' }}
    {...rest}
    style={[styles.square, { width: size, height: size }, style]}
  >
    <Icon name={icon} color={color} />
  </Pressable>
);

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  main: { backgroundColor: C.act, borderColor: C.act },
  plain: { borderColor: 'transparent' },
  on: { borderColor: C.act },
  off: { opacity: 0.45 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.up,
  },
  near: { borderColor: C.act },
  wrong: { borderColor: C.bad },
  write: { flex: 1, minHeight: 50, paddingHorizontal: 14, color: C.ink, fontFamily: FACE.text, fontSize: 15 },
  wraps: { paddingVertical: 12, lineHeight: 22 },
  long: { minHeight: 220, paddingVertical: 12, lineHeight: 24, textAlignVertical: 'top' },
  bare: { backgroundColor: 'transparent' },
  switch: { flexDirection: 'row', height: 48, padding: 4, borderRadius: 15, backgroundColor: C.up },
  chosen: { position: 'absolute', top: 4, bottom: 4, start: 4, borderRadius: 11, backgroundColor: C.act },
  choice: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { flexShrink: 1, textAlign: 'center' },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: C.up,
    overflow: 'hidden',
  },
});
