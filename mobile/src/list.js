/* Finding a company by its name, its field or its district. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { find } from '../../desk/company-list.js';
import { open, swapLanguage, useTrip } from './trip';
import { C, FONT, Icon, Say, Square } from './ui';

const ROW = 72,
  HEAD = 26;
const Row = ({ company, rtl }) => (
  <Pressable
    testID={`company-${company.slug}`}
    accessibilityRole="button"
    android_ripple={{ color: '#ffffff14' }}
    onPress={() => open(company.slug)}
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
    <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} color={C.soft} />
  </Pressable>
);

/** What was searched, and how far the list was moved. A visitor who comes back from a company finds the list as it was. */
const last = { words: '', sector: '', y: 0 };

export function List({ onSearch }) {
  const { T, rtl, lang, all, sectors } = useTrip(),
    [words, setWords] = useState(last.words),
    [sector, setSector] = useState(last.sector),
    rows = useRef(null),
    found = useMemo(() => find(all, words, sector), [all, words, sector]);
  useEffect(() => {
    if (words === last.words && sector === last.sector) return;
    Object.assign(last, { words, sector, y: 0 });
    rows.current?.scrollToOffset({ offset: 0, animated: false });
  }, [words, sector]);
  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <View style={styles.search}>
          <Icon name="Search" size={18} color={C.soft} />
          <TextInput
            testID="search"
            value={words}
            onChangeText={setWords}
            onFocus={onSearch}
            placeholder={T('دوّر على شركة أو مجال أو حي')}
            placeholderTextColor={C.soft}
            accessibilityLabel={T('دوّر على شركة أو مجال أو حي')}
            returnKeyType="search"
            autoCorrect={false}
            maxFontSizeMultiplier={1.3}
            style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
          />
          {!!words && (
            <Square icon="X" name={T('امسح البحث')} size={40} style={styles.clear} onPress={() => setWords('')} />
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rtl ? 'English' : 'العربية'}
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
          {[{ slug: '', name: { ar: T('الكل'), en: T('الكل') } }, ...sectors].map(s => (
            <Pressable
              key={s.slug}
              accessibilityRole="button"
              accessibilityState={{ selected: s.slug === sector }}
              onPress={() => setSector(s.slug)}
              style={[styles.field, s.slug === sector && styles.chosen]}
            >
              <Say size={13} color={s.slug === sector ? C.on : C.ink}>
                {s.name[lang]}
              </Say>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <FlatList
        ref={rows}
        contentOffset={{ x: 0, y: last.y }}
        onScroll={e => (last.y = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={100}
        data={found}
        keyExtractor={c => c.slug}
        renderItem={({ item }) => <Row company={item} rtl={rtl} />}
        getItemLayout={(_, index) => ({ length: ROW, offset: HEAD + ROW * index, index })}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Say size={12.5} color={C.soft} style={styles.count} accessibilityLiveRegion="polite">
            {found.length ? T('{0} شركة', found.length) : T('مفيش شركة بالاسم ده')}
          </Say>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  top: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingStart: 14,
    borderRadius: 14,
    backgroundColor: C.up,
  },
  input: { flex: 1, height: 50, paddingVertical: 0, color: C.ink, fontFamily: FONT.text, fontSize: 15 },
  clear: { backgroundColor: 'transparent' },
  lang: { width: 50, height: 50, borderRadius: 14, justifyContent: 'center', backgroundColor: C.up },
  middle: { textAlign: 'center' },
  fields: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  field: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
  },
  chosen: { backgroundColor: C.act, borderColor: C.act },
  count: { paddingHorizontal: 16, height: HEAD },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  mark: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
});
