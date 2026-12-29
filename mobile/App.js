/* The one screen of the app: the map above, and the companies or the way below. */
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CityMap, Safe } from './src/city-map';
import { List } from './src/list';
import { loadSettings } from './src/settings';
import { begin, close, fromHere, useTrip } from './src/trip';
import { Button, C, Say, Square } from './src/ui';
import { Way } from './src/way';

function Screen() {
  const { T, rtl, state } = useTrip(),
    { company, moving } = state,
    room = useSafeAreaInsets(),
    { height } = useWindowDimensions(),
    [tall, setTall] = useState(false),
    [picking, setPicking] = useState(false),
    [keys, setKeys] = useState(0),
    share = picking ? 0.2 : moving ? 0.56 : tall ? 0.82 : 0.52;

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', e => setKeys(e.endCoordinates.height)),
      hidden = Keyboard.addListener('keyboardDidHide', () => setKeys(0));
    return () => (shown.remove(), hidden.remove());
  }, []);
  useEffect(() => {
    if (company) {
      Keyboard.dismiss();
      setTall(false);
    }
  }, [company]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (picking) setPicking(false);
      else if (company && !moving) close();
      else return false; // the app goes behind the others, and a trip goes on
      return true;
    });
    return () => back.remove();
  }, [company, moving, picking]);

  const panel = Math.round(height * share);
  return (
    <View style={[styles.all, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="light" />
      <View style={styles.map}>
        <Safe>
          <CityMap picking={picking} onPicked={() => setPicking(false)} />
        </Safe>
        {!moving && !picking && !company && (
          <Square
            icon="LocateFixed"
            name={T('مكاني على الخريطة')}
            onPress={fromHere}
            style={[styles.locate, { top: room.top + 12 }]}
          />
        )}
      </View>
      <View style={[styles.panel, { height: panel, paddingBottom: Math.max(keys, room.bottom) }]}>
        {picking ? (
          <View style={styles.pick}>
            <Say face="bold">{T('دوس على الخريطة في المكان اللي هتتحرك منه')}</Say>
            <Button icon="X" label={T('رجوع')} onPress={() => setPicking(false)} />
          </View>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={T('كبّر القايمة أو صغّرها')}
              onPress={() => setTall(!tall)}
              disabled={moving}
              style={styles.handle}
            >
              <View style={styles.grip} />
            </Pressable>
            {company ? <Way onPick={() => setPicking(true)} /> : <List onSearch={() => setTall(true)} />}
          </>
        )}
      </View>
    </View>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSettings().then(() => {
      begin();
      setReady(true);
    });
  }, []);
  return <SafeAreaProvider>{ready ? <Screen /> : <View style={styles.all} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: C.bg },
  map: { flex: 1 },
  locate: { position: 'absolute', end: 12 },
  panel: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    overflow: 'hidden',
  },
  handle: { height: 28, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 44, height: 4, borderRadius: 2, backgroundColor: C.soft },
  pick: { flex: 1, gap: 12, padding: 18 },
});
