/* The app: the map with its panel, the applications and the account, and the opening over them. */
import * as Splash from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Keyboard,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { refresh, useAccount, wake } from './src/account';
import { planNotices, usePressed } from './src/bell';
import { Board } from './src/board';
import { Cheer } from './src/cheer';
import { CityMap, Safe } from './src/city-map';
import { Company } from './src/company';
import { Confirm } from './src/confirm';
import { List, Search } from './src/list';
import { Me } from './src/me';
import { readStill, Rise } from './src/motion';
import { Opening } from './src/opening';
import { Reader } from './src/reader';
import { back, cheer, goTo, lookAt, readMailed, useScreen } from './src/screen';
import { keep, loadSettings, settings } from './src/settings';
import { Sheet } from './src/sheet';
import { Tabs, TABS } from './src/tabs';
import { begin, fromHere, useTrip } from './src/trip';
import { Button, C, Say, Square } from './src/ui';

Splash.preventAutoHideAsync().catch(() => {});
Splash.setOptions({ fade: true, duration: 250 });

function Screen() {
  const {
      T,
      rtl,
      state,
      settings: { lang },
    } = useTrip(),
    { applications, known } = useAccount(),
    { look, taken } = usePressed(),
    { company, moving } = state,
    { tab, pane, sent, opened } = useScreen(),
    room = useSafeAreaInsets(),
    { width, height } = useWindowDimensions(),
    [at, setAt] = useState(1),
    [picking, setPicking] = useState(false),
    [keys, setKeys] = useState(0),
    [mapReady, setMapReady] = useState(false),
    [opening, setOpening] = useState(true),
    first = useRef(!settings.seen).current,
    lift = useRef(null);

  // the heights that the panel may rest at, for what is in it
  const bars = TABS + room.bottom,
    kind = picking ? 'picking' : moving ? 'moving' : company ? 'company' : 'list',
    stops = {
      picking: [150 + room.bottom],
      moving: [height * 0.34, height * 0.56],
      company: [190 + room.bottom, height * 0.56, height - room.top - 8],
      list: [bars + 88, height * 0.5, height - room.top - 116],
    }[kind].map(Math.round),
    stop = Math.min(at, stops.length - 1),
    seen = stops[stop],
    over = tab !== 'map';
  lift.current ??= new Animated.Value(seen);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', e => setKeys(e.endCoordinates.height)),
      hidden = Keyboard.addListener('keyboardDidHide', () => setKeys(0)),
      // the statuses may have changed on the site while the app was away
      awake = AppState.addEventListener('change', now => now === 'active' && refresh());
    return () => (shown.remove(), hidden.remove(), awake.remove());
  }, []);
  // an application that was changed anywhere, or another language, changes what the phone will say later
  useEffect(() => {
    if (known) planNotices(applications, T, lang);
  }, [applications, known, lang]);
  useEffect(() => {
    if (!look) return;
    taken();
    if (!moving) lookAt(look);
  }, [look]);
  // a letter needs the whole height, and a way needs the map
  useEffect(() => {
    Keyboard.dismiss();
    setAt(company && pane === 'cv' && !moving ? 2 : 1);
  }, [company?.slug, moving]);
  useEffect(() => {
    if (sent) {
      Keyboard.dismiss();
      setAt(0);
    }
  }, [sent]);
  useEffect(() => {
    const press = BackHandler.addEventListener('hardwareBackPress', () => {
      if (picking) setPicking(false);
      else if (over) goTo('map');
      else if (company && !moving) back();
      else return false; // the app goes behind the others, and a trip goes on
      return true;
    });
    return () => press.remove();
  }, [company, moving, picking, over]);

  const drawn = useCallback(() => void Splash.hideAsync().catch(() => {}), []),
    ended = useCallback(() => {
      keep({ seen: true });
      setOpening(false);
    }, []);
  const page = { paddingTop: room.top + 16, paddingBottom: bars + 24 };
  return (
    <View style={[styles.all, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="light" />
      <View
        style={StyleSheet.absoluteFill}
        importantForAccessibility={over || opening ? 'no-hide-descendants' : 'auto'}
      >
        <Safe>
          <CityMap
            picking={picking}
            onPicked={() => setPicking(false)}
            onReady={() => setMapReady(true)}
            opened={opened}
            top={company ? room.top : room.top + 108}
            bottom={Math.min(seen, height * 0.56)}
          />
        </Safe>
        <Search top={room.top} hidden={kind !== 'list'} onSearch={() => setAt(2)} />
        {kind === 'list' && at < 2 && (
          <Animated.View style={[styles.locate, { transform: [{ translateY: Animated.multiply(lift.current, -1) }] }]}>
            <Square icon="LocateFixed" name={T('مكاني على الخريطة')} onPress={fromHere} style={styles.float} />
          </Animated.View>
        )}
        <Sheet stops={stops} at={stop} onStop={setAt} lift={lift.current}>
          <View style={[styles.all, { paddingBottom: Math.max(keys, kind === 'list' ? 0 : room.bottom) }]}>
            {picking ? (
              <View style={styles.pick}>
                <Say face="bold">{T('دوس على الخريطة في المكان اللي هتتحرك منه')}</Say>
                <Button icon="X" label={T('رجوع')} onPress={() => setPicking(false)} />
              </View>
            ) : company ? (
              <Company onPick={() => setPicking(true)} onPane={p => (p === 'cv' ? setAt(2) : at === 2 && setAt(1))} />
            ) : (
              <List bottom={bars + 12} />
            )}
          </View>
        </Sheet>
        {!!sent && company && (
          <Cheer
            key={sent}
            size={{ width, height }}
            goal={[width / 2, room.top + (height - seen - room.top) / 2]}
            name={company.name}
            onDone={() => {
              cheer(null);
              setAt(1);
            }}
          />
        )}
      </View>
      {tab === 'work' && (
        <Rise y={18} style={[StyleSheet.absoluteFill, styles.all, { paddingBottom: keys }]}>
          <Board top={page.paddingTop} bottom={page.paddingBottom} />
        </Rise>
      )}
      {tab === 'me' && (
        <Rise y={18} style={[StyleSheet.absoluteFill, styles.all, { paddingBottom: keys }]}>
          <ScrollView contentContainerStyle={[page, styles.page]} keyboardShouldPersistTaps="handled" testID="me">
            <Me />
          </ScrollView>
        </Rise>
      )}
      {/* a page that is scrolled goes under the clock of the phone, not through it */}
      {over && <View pointerEvents="none" style={[styles.clock, { height: room.top }]} />}
      <Tabs bottom={room.bottom} hidden={!over && kind !== 'list'} />
      <Reader />
      <Confirm />
      {opening && <Opening size={{ width, height }} ready={mapReady} full={first} onDrawn={drawn} onDone={ended} />}
    </View>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([loadSettings(), readStill()]).then(() => {
      begin();
      setReady(true);
      wake();
      readMailed();
    });
  }, []);
  return <SafeAreaProvider>{ready ? <Screen /> : <View style={styles.all} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: C.bg },
  locate: { position: 'absolute', bottom: 14, end: 14 },
  clock: { position: 'absolute', top: 0, start: 0, end: 0, backgroundColor: C.bg },
  float: { backgroundColor: C.bg, elevation: 8 },
  page: { flexGrow: 1, paddingHorizontal: 18 },
  pick: { flex: 1, gap: 12, paddingHorizontal: 18 },
});
