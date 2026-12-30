/* The three places of the app. A light moves under the one that is open. */
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { total, urgent, useAccount } from './account';
import { useFollow } from './motion';
import { goTo, useScreen } from './screen';
import { tick } from './touch';
import { useTrip } from './trip';
import { C, Icon, Say } from './ui';

export const TABS = 62;
export function Tabs({ bottom, hidden }) {
  const { T, rtl } = useTrip(),
    { tab } = useScreen(),
    [wide, setWide] = useState(0),
    list = [
      ['map', 'Map', T('الخريطة')],
      ['work', 'Send', T('تقديماتي')],
      ['me', 'User', T('حسابي')],
    ],
    each = wide / list.length,
    at = list.findIndex(([id]) => id === tab),
    slide = useFollow(at * each * (rtl ? -1 : 1)),
    away = useFollow(hidden ? TABS + bottom + 20 : 0);
  useAccount();
  // the number is how many companies were applied to; the dot says that something waits for the visitor
  const news = urgent(),
    sent = total();
  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'auto'}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.bar, { height: TABS + bottom, paddingBottom: bottom, transform: [{ translateY: away }] }]}
      onLayout={e => setWide(e.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.under, { width: each, transform: [{ translateX: slide }] }]}>
        <View style={styles.light} />
      </Animated.View>
      {list.map(([id, icon, name]) => (
        <Pressable
          key={id}
          testID={`tab-${id}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === tab }}
          accessibilityLabel={
            id === 'work'
              ? [name, sent && T('التقديمات: {0}', sent), news && T('{0} محتاجينك', news)].filter(Boolean).join('، ')
              : name
          }
          android_ripple={{ color: '#ffffff12', borderless: true }}
          onPress={() => {
            tick();
            goTo(id);
          }}
          style={styles.tab}
        >
          <View>
            <Icon name={icon} size={22} color={id === tab ? C.act : C.soft} />
            {id === 'work' && sent > 0 && (
              <View style={styles.badge} testID="sent-count">
                <Say face="bold" size={10.5} color={C.on} style={styles.count} maxFontSizeMultiplier={1}>
                  {sent}
                </Say>
              </View>
            )}
            {id === 'work' && news > 0 && <View style={styles.dot} testID="needs-you" />}
          </View>
          <Say
            face={id === tab ? 'bold' : 'text'}
            size={11.5}
            color={id === tab ? C.ink : C.soft}
            maxFontSizeMultiplier={1.2}
          >
            {name}
          </Say>
        </Pressable>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: C.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    elevation: 24,
  },
  under: { position: 'absolute', top: 0, start: 0, alignItems: 'center' },
  light: { width: 34, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: C.act },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  badge: {
    position: 'absolute',
    top: -5,
    end: -10,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: C.act,
  },
  count: { lineHeight: 14 },
  dot: {
    position: 'absolute',
    top: -3,
    start: -8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.bad,
  },
});
