/* The colours, letters and small pieces that the screens share. The colours are the site's.
   Each icon is loaded alone, because the whole set would slow the opening. */
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import Building2 from 'lucide-react-native/icons/building-2';
import Briefcase from 'lucide-react-native/icons/briefcase';
import Bus from 'lucide-react-native/icons/bus';
import Car from 'lucide-react-native/icons/car';
import Check from 'lucide-react-native/icons/check';
import CircleStop from 'lucide-react-native/icons/circle-stop';
import CornerUpLeft from 'lucide-react-native/icons/corner-up-left';
import CornerUpRight from 'lucide-react-native/icons/corner-up-right';
import Cpu from 'lucide-react-native/icons/cpu';
import Factory from 'lucide-react-native/icons/factory';
import Flag from 'lucide-react-native/icons/flag';
import Footprints from 'lucide-react-native/icons/footprints';
import Globe from 'lucide-react-native/icons/globe';
import HardHat from 'lucide-react-native/icons/hard-hat';
import Landmark from 'lucide-react-native/icons/landmark';
import LocateFixed from 'lucide-react-native/icons/locate-fixed';
import MapPinned from 'lucide-react-native/icons/map-pinned';
import Navigation from 'lucide-react-native/icons/navigation';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import Route from 'lucide-react-native/icons/route';
import Search from 'lucide-react-native/icons/search';
import Settings from 'lucide-react-native/icons/settings';
import ShoppingBag from 'lucide-react-native/icons/shopping-bag';
import TrainFront from 'lucide-react-native/icons/train-front';
import Undo2 from 'lucide-react-native/icons/undo-2';
import Volume2 from 'lucide-react-native/icons/volume-2';
import VolumeX from 'lucide-react-native/icons/volume-x';
import X from 'lucide-react-native/icons/x';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTrip } from './trip';

export const C = {
  bg: '#0f1214',
  up: '#171b1e',
  line: '#262c30',
  ink: '#eef1ee',
  soft: '#94a09b',
  act: '#d6f74c',
  on: '#10140a',
};
const ICONS = {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Briefcase,
  Bus,
  Car,
  Check,
  CircleStop,
  CornerUpLeft,
  CornerUpRight,
  Cpu,
  Factory,
  Flag,
  Footprints,
  Globe,
  HardHat,
  Landmark,
  LocateFixed,
  MapPinned,
  Navigation,
  RotateCw,
  Route,
  Search,
  Settings,
  ShoppingBag,
  TrainFront,
  Undo2,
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
          lineHeight: Math.round(size * 1.6),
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

/** A button with an icon and words. `kind`: 'main' for the next step, 'quiet' for the rest. */
export function Button({ icon, label, kind = 'quiet', on, style, ...rest }) {
  const main = kind === 'main';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={on === undefined ? undefined : { selected: on }}
      android_ripple={{ color: main ? '#00000022' : '#ffffff18' }}
      {...rest}
      style={[styles.button, main && styles.main, on && styles.on, style]}
    >
      {icon && <Icon name={icon} size={18} color={main ? C.on : on ? C.act : C.ink} />}
      <Say face="bold" size={14} color={main ? C.on : C.ink} style={styles.label}>
        {label}
      </Say>
    </Pressable>
  );
}
/** A square button with an icon only. The name is read by screen readers. */
export const Square = ({ icon, name, size = 48, style, ...rest }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={name}
    android_ripple={{ color: '#ffffff18' }}
    {...rest}
    style={[styles.square, { width: size, height: size }, style]}
  >
    <Icon name={icon} />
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
  on: { borderColor: C.act },
  label: { flexShrink: 1, textAlign: 'center' },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: C.up,
    overflow: 'hidden',
  },
});
