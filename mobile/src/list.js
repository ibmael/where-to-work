/* Finding a company: the search and the fields over the map, and the companies in the panel. */
import { memo, useDeferredValue, useEffect, useMemo, useRef } from 'react';
import { Animated, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { recordIn } from '../../desk/application-record.js';
import { find } from '../../desk/company-list.js';
import { metres } from '../../desk/geo.js';
import { formatDistance } from '../../desk/trip-directions.js';
import { applied, useAccount } from './account';
import { spring, still } from './motion';
import { isSaved, pick, show, useScreen } from './screen';
import { store } from './store';
import { tick } from './touch';
import { fromHere, swapLanguage, ui, useTrip } from './trip';
import { C, Chip, FONT, Icon, Say, Square } from './ui';

const ROW = 72,
  HEAD = 54;
/** What was searched. It stays while the visitor looks at a company or at another tab. */
const asked = store({ words: '', sector: '', only: [], near: false });
let y = 0; // how far the list was moved

export function Search({ top, onSearch, hidden }) {
  const { T, rtl, lang, sectors } = useTrip(),
    { words, sector } = asked.use(),
    away = useRef(null);
  away.current ??= new Animated.Value(0);
  useEffect(() => {
    spring(away.current, hidden ? -(top + 130) : 0).start();
  }, [hidden]);
  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.over, { paddingTop: top + 8, transform: [{ translateY: away.current }] }]}
    >
      <View style={styles.top}>
        <View style={styles.search}>
          <Icon name="Search" size={18} color={C.soft} />
          <TextInput
            testID="search"
            value={words}
            onChangeText={words => asked.set({ words })}
            onFocus={onSearch}
            placeholder={T('دوّر على شركة أو مجال أو حي')}
            placeholderTextColor={C.soft}
            accessibilityLabel={T('دوّر على شركة أو مجال أو حي')}
            returnKeyType="search"
            autoCorrect={false}
            selectionColor={C.act}
            maxFontSizeMultiplier={1.3}
            style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
          />
          {!!words && (
            <Square
              icon="X"
              name={T('امسح البحث')}
              size={44}
              style={styles.clear}
              onPress={() => asked.set({ words: '' })}
            />
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rtl ? 'English' : 'العربية'}
          android_ripple={{ color: '#ffffff18' }}
          onPress={swapLanguage}
          style={styles.lang}
        >
          <Say face="bold" size={14} style={styles.middle}>
            {rtl ? 'EN' : 'ع'}
          </Say>
        </Pressable>
      </View>
      <View>
        <ScrollView
          horizontal
          key={lang}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.fields}
        >
          <Chip
            label={T('الكل')}
            on={!sector}
            onPress={() => {
              tick();
              asked.set({ sector: '' });
            }}
          />
          {sectors.map(s => (
            <Chip
              key={s.slug}
              testID={`field-${s.slug}`}
              label={s.name[lang]}
              dot={COLOUR[s.slug]}
              on={s.slug === sector}
              onPress={() => {
                tick();
                asked.set({ sector: s.slug === sector ? '' : s.slug });
              }}
            />
          ))}
        </ScrollView>
      </View>
    </Animated.View>
  );
}
/** The colours of the fields, lighter than on the map because they stand on a dark ground. */
export const COLOUR = {
  technology: '#6f97ff',
  'real-estate': '#35b98a',
  construction: '#f08a3c',
  finance: '#a97bf0',
  business: '#35b3d0',
  industry: '#c9a93a',
  consumer: '#ef6a9a',
};

const Row = memo(function Row({ company, far, status, state, mail, saved }) {
  const { T } = useTrip();
  return (
    <Pressable
      testID={`company-${company.slug}`}
      accessibilityRole="button"
      android_ripple={{ color: '#ffffff14' }}
      onPress={() => pick(company.slug)}
      style={styles.row}
    >
      <View style={[styles.mark, { backgroundColor: company.look[0] }]}>
        <Icon name={company.look[1]} size={18} color="#fff" />
      </View>
      <View style={styles.words}>
        <Say face="bold" size={15} numberOfLines={1}>
          {company.name}
        </Say>
        <Say size={12.5} color={C.soft} numberOfLines={1}>
          {company.about}
        </Say>
      </View>
      <View style={styles.facts}>
        {!!state && (
          <Say size={12} face="bold" color={status === 'Rejected' ? C.soft : C.act}>
            {state}
          </Say>
        )}
        {!!far && (
          <Say size={12} color={C.soft}>
            {far}
          </Say>
        )}
        {!state && (
          <View style={styles.icons}>
            {saved && <Icon name="Bookmark" size={15} color={C.act} />}
            {mail !== undefined && (
              <View accessible accessibilityLabel={mail ? T('ليها إيميل') : T('ملهاش إيميل')}>
                <Icon name={mail ? 'MailCheck' : 'MailX'} size={16} color={mail ? C.act : C.soft} />
              </View>
            )}
          </View>
        )}
      </View>
    </Pressable>
  );
});

const ONE_OR_OTHER = { sent: 'unsent', unsent: 'sent' };
export function List({ bottom }) {
  const { T, lang, all, state } = useTrip(),
    { words, sector, only, near } = asked.use(),
    { mailed, version } = useScreen(),
    { email, applications } = useAccount(),
    later = useDeferredValue(words),
    rows = useRef(null),
    fade = useRef(null),
    first = useRef(true),
    me = state.me,
    { STATE } = recordIn(T);
  fade.current ??= new Animated.Value(1);
  const found = useMemo(() => {
    const pass = {
      saved: c => isSaved(c.slug),
      mail: c => mailed?.has(c.slug),
      unsent: c => !applied(c.slug),
      sent: c => applied(c.slug),
    };
    const list = find(all, later, sector).filter(c => only.every(k => pass[k](c)));
    return near && me ? list.sort((a, b) => metres(a.at, me.at) - metres(b.at, me.at)) : list;
  }, [all, later, sector, only, near, me, mailed, version, applications]);

  useEffect(() => show(found), [found]);
  // another question starts from the top, and its answer comes in softly
  useEffect(() => {
    if (first.current) return void (first.current = false);
    y = 0;
    rows.current?.scrollToOffset({ offset: 0, animated: false });
    if (still.on) return;
    fade.current.setValue(0);
    spring(fade.current, 1).start();
  }, [later, sector, only, near]);

  const flip = k => {
    tick();
    asked.set({ only: only.includes(k) ? only.filter(x => x !== k) : [...only.filter(x => x !== ONE_OR_OTHER[k]), k] });
  };
  return (
    <View style={styles.all}>
      <View style={styles.head}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.fields}
        >
          <Say size={13} face="bold" accessibilityLiveRegion="polite" testID="found">
            {T('{0} شركة', found.length)}
          </Say>
          <Chip
            testID="near"
            icon="LocateFixed"
            label={ui.finding ? T('بندوّر على مكانك…') : T('الأقرب ليك')}
            on={near && !!me}
            onPress={() => {
              tick();
              asked.set({ near: !near || !me });
              if (!me) fromHere();
            }}
          />
          {mailed && (
            <Chip
              testID="only-mail"
              icon="MailCheck"
              label={T('ليها إيميل')}
              on={only.includes('mail')}
              onPress={() => flip('mail')}
            />
          )}
          <Chip
            testID="only-saved"
            icon="Bookmark"
            label={T('محفوظة')}
            on={only.includes('saved')}
            onPress={() => flip('saved')}
          />
          {!!email && (
            <Chip
              icon="CircleDashed"
              label={T('ما قدّمتش')}
              on={only.includes('unsent')}
              onPress={() => flip('unsent')}
            />
          )}
          {!!email && (
            <Chip icon="CircleCheck" label={T('قدّمت')} on={only.includes('sent')} onPress={() => flip('sent')} />
          )}
        </ScrollView>
      </View>
      <Animated.View
        style={[
          styles.all,
          {
            opacity: fade.current,
            transform: [{ translateY: fade.current.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
          },
        ]}
      >
        <FlatList
          ref={rows}
          contentOffset={{ x: 0, y }}
          contentContainerStyle={{ paddingBottom: bottom }}
          onScroll={e => (y = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={100}
          data={found}
          keyExtractor={c => c.slug}
          renderItem={({ item }) => (
            <Row
              company={item}
              lang={lang}
              far={me ? formatDistance(metres(item.at, me.at), lang) : ''}
              status={applied(item.slug)?.status}
              state={STATE[applied(item.slug)?.status] ?? ''}
              mail={mailed ? mailed.has(item.slug) : undefined}
              saved={isSaved(item.slug)}
            />
          )}
          getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <Say color={C.soft} style={styles.none}>
              {only.includes('saved') && !words && !sector
                ? T('لسه ما حفظتش شركات. افتح شركة ودوس على العلامة اللي جنب اسمها.')
                : words
                  ? T('مفيش شركة بالاسم ده')
                  : T('مفيش شركات بالاختيارات دي')}
            </Say>
          }
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  over: { position: 'absolute', top: 0, start: 0, end: 0 },
  top: { flexDirection: 'row', gap: 8, paddingHorizontal: 14 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 52,
    paddingStart: 16,
    borderRadius: 18,
    backgroundColor: C.bg,
    elevation: 8,
  },
  input: { flex: 1, height: 52, paddingVertical: 0, color: C.ink, fontFamily: FONT.text, fontSize: 15 },
  clear: { backgroundColor: 'transparent' },
  lang: {
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: C.bg,
    elevation: 8,
    overflow: 'hidden',
  },
  middle: { textAlign: 'center' },
  fields: { alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  head: { height: HEAD },
  none: { padding: 24, textAlign: 'center' },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  mark: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  facts: { alignItems: 'flex-end', gap: 2 },
  icons: { flexDirection: 'row', gap: 8 },
});
