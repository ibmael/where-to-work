/* One company: who it is, its pages, the way there and applying to it. */
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { recordIn } from '../../desk/application-record.js';
import { applied, useAccount } from './account';
import { Apply } from './apply';
import { doorsOf } from './doors';
import { Rise } from './motion';
import { back, isSaved, showPane, toggleSaved, useScreen } from './screen';
import { tick } from './touch';
import { useTrip } from './trip';
import { C, Chip, Icon, Say, Square, Switch } from './ui';
import { Way } from './way';

/** What we know about writing to a company. Nothing is said when we do not know. */
export function MailNote({ slug }) {
  const { T } = useTrip(),
    { mailed } = useScreen();
  if (!mailed) return null;
  const has = mailed.has(slug);
  return (
    <View style={styles.fact}>
      <Icon name={has ? 'MailCheck' : 'MailX'} size={14} color={has ? C.act : C.soft} />
      <Say size={12.5} color={has ? C.act : C.soft}>
        {has ? T('ليها إيميل') : T('ملهاش إيميل')}
      </Say>
    </View>
  );
}

export function Company({ onPick, onPane }) {
  const { T, rtl, state } = useTrip(),
    { company: c, moving } = state,
    { pane } = useScreen(),
    was = applied(c.slug),
    saved = isSaved(c.slug);
  useAccount();
  if (moving)
    return (
      <View style={styles.all}>
        <Say face="title" size={15} accessibilityRole="header" numberOfLines={1} style={styles.going}>
          {c.name}
        </Say>
        <Way onPick={onPick} />
      </View>
    );
  return (
    <View style={styles.all}>
      <Rise key={c.slug} x={rtl ? -24 : 24} y={0} style={styles.top}>
        <View style={styles.line}>
          <Square testID="back" icon={rtl ? 'ArrowRight' : 'ArrowLeft'} name={T('رجوع')} onPress={back} />
          <View style={styles.fill}>
            <Say face="title" size={18} accessibilityRole="header" numberOfLines={2} style={styles.name}>
              {c.name}
            </Say>
            <Say size={13} color={C.soft} numberOfLines={1}>
              {c.about}
            </Say>
          </View>
          <Square
            testID="save"
            icon={saved ? 'BookmarkCheck' : 'Bookmark'}
            color={saved ? C.act : C.ink}
            name={saved ? T('شيلها من المحفوظة') : T('احفظ الشركة')}
            accessibilityState={{ selected: saved }}
            onPress={() => {
              tick();
              toggleSaved(c.slug);
            }}
          />
        </View>
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.doors}>
            {was ? (
              <View style={styles.fact}>
                <Icon name="CircleCheck" size={14} color={C.act} />
                <Say size={12.5} color={C.act}>
                  {recordIn(T).STATE[was.status] ?? was.status}
                </Say>
              </View>
            ) : (
              <MailNote slug={c.slug} />
            )}
            {doorsOf(c, T).map(d => (
              <Chip
                key={d.id}
                icon={d.icon}
                label={d.name}
                accessibilityRole="link"
                onPress={() => Linking.openURL(d.url).catch(() => {})}
              />
            ))}
          </ScrollView>
        </View>
        <Switch
          value={pane}
          onChange={p => {
            tick();
            showPane(p);
            onPane(p);
          }}
          options={[
            { id: 'way', icon: 'Route', name: T('وصّلني'), testID: 'pane-way' },
            { id: 'cv', icon: 'Send', name: T('قدّم'), testID: 'pane-cv' },
          ]}
        />
      </Rise>
      {pane === 'cv' ? <Apply key={`cv ${c.slug}`} company={c} /> : <Way onPick={onPick} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  going: { paddingHorizontal: 16, paddingBottom: 8 },
  top: { gap: 10, paddingHorizontal: 16, paddingBottom: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fill: { flex: 1 },
  name: { lineHeight: 27 },
  doors: { alignItems: 'center', gap: 8, paddingEnd: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingEnd: 4 },
});
