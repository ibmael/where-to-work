/* What the visitor applied to, who answered, and what waits for them. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  answered,
  byChannel,
  due,
  isMail,
  live,
  meets,
  recordIn,
  riyadh,
  twoWeeks,
  waits,
} from '../../desk/application-record.js';
import { change, drop, refresh, unsaid, useAccount } from './account';
import { Again } from './again';
import { sure } from './confirm';
import { Meeting } from './meeting';
import { Rise, still, to, useCount } from './motion';
import { goTo, looked, pick, useScreen } from './screen';
import { settings } from './settings';
import { done, refuse, tick } from './touch';
import { useTrip } from './trip';
import { Button, C, Chip, Icon, Say } from './ui';

const bounced = a => a.status === 'Bounced';
function Count({ n, name, hot }) {
  return (
    <View style={[styles.count, hot && styles.hot]} accessible accessibilityLabel={`${n} ${name}`}>
      <Say face="title" size={30} color={hot ? C.on : C.ink} style={styles.big}>
        {useCount(n)}
      </Say>
      <Say size={13} color={hot ? C.on : C.soft}>
        {name}
      </Say>
    </View>
  );
}

/** One column that grows from the ground. Letters are below, the rest is above them. */
function Column({ day, top, at, on, onPress, label }) {
  const grow = useRef(null),
    all = day.mail + day.other;
  grow.current ??= new Animated.Value(still.on ? 1 : 0);
  useEffect(() => {
    to(grow.current, 1, 520, { delay: at * 28 }).start();
  }, []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={styles.day}
    >
      <Animated.View style={[styles.column, { transform: [{ scaleY: grow.current }] }]}>
        {!all && <View style={styles.none} />}
        {day.other > 0 && <View style={[styles.part, { height: (day.other / top) * 84, backgroundColor: C.other }]} />}
        {day.mail > 0 && <View style={[styles.part, { height: (day.mail / top) * 84, backgroundColor: C.mail }]} />}
      </Animated.View>
      <View style={[styles.foot, on && styles.footOn]} />
    </Pressable>
  );
}
function Fortnight({ list, today }) {
  const { T, lang } = useTrip(),
    days = useMemo(() => twoWeeks(list, today), [list, today]),
    [on, setOn] = useState(() =>
      Math.max(
        0,
        days.findLastIndex(d => d.mail + d.other),
      ),
    ),
    top = Math.max(1, ...days.map(d => d.mail + d.other)),
    name = d =>
      new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }),
    told = d => T('{0}: {1} إيميل، {2} تقديم ورسايل', name(d.d), d.mail, d.other);
  return (
    <View style={styles.card}>
      <Say face="bold">{T('آخر 14 يوم')}</Say>
      <View style={styles.legend}>
        {[
          [C.mail, T('إيميل')],
          [C.other, T('تقديم ورسايل')],
        ].map(([color, text]) => (
          <View key={text} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Say size={12.5} color={C.soft}>
              {text}
            </Say>
          </View>
        ))}
      </View>
      <View style={styles.plot}>
        {days.map((d, x) => (
          <Column
            key={d.d}
            day={d}
            top={top}
            at={x}
            on={x === on}
            label={told(d)}
            onPress={() => {
              tick();
              setOn(x);
            }}
          />
        ))}
      </View>
      <Say size={13} color={C.soft} accessibilityLiveRegion="polite">
        {told(days[on])}
      </Say>
    </View>
  );
}

const State = ({ status, name }) => {
  const good = ['Interview', 'Offer'].includes(status),
    color = good ? C.on : status === 'Replied' ? C.act : ['Rejected', 'Bounced'].includes(status) ? C.bad : C.soft;
  return (
    <View style={[styles.state, good && styles.good]}>
      <Say size={12.5} face="bold" color={color}>
        {name}
      </Say>
    </View>
  );
};

function Row({ a, open, onOpen, onRemind, today }) {
  const { T } = useTrip(),
    { STATE, ago, channelOf } = recordIn(T),
    [busy, setBusy] = useState(''),
    [failed, setFailed] = useState(false),
    act = (id, run) => async () => {
      setBusy(id);
      setFailed(false);
      const ok = await run();
      setBusy('');
      ok ? done() : refuse();
      setFailed(!ok);
    };
  return (
    <View style={[styles.item, open && styles.open]}>
      <Pressable
        testID={`row-${a.id}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        android_ripple={{ color: '#ffffff10' }}
        onPress={onOpen}
        style={styles.line}
      >
        <View style={styles.fill}>
          <Say face="bold" numberOfLines={1}>
            {a.company}
          </Say>
          <Say size={12.5} color={C.soft} numberOfLines={1}>
            {T('{0}، {1}', channelOf(a), ago(a.sentOn, today))}
          </Say>
        </View>
        <State status={a.status} name={STATE[a.status] ?? a.status} />
      </Pressable>
      {open && (
        <Rise y={-8} style={styles.more}>
          {!!a.subject && (
            <Say size={13.5} color={C.soft}>
              {a.subject}
            </Say>
          )}
          {!!a.reply && <Say size={13.5}>{a.reply}</Say>}
          {!!a.nextStep && (
            <Say size={13.5} color={C.act}>
              {a.nextStep}
            </Say>
          )}
          {!!a.email && (
            <Say size={13} color={C.soft}>
              {a.email}
            </Say>
          )}
          {a.status === 'Interview' && <Meeting a={a} />}
          {due(a, today) && (
            <Button testID="again" kind="main" icon="Send" label={T('ابعت تذكير')} onPress={onRemind} />
          )}
          <Say size={13} face="bold">
            {T('إيه اللي حصل؟')}
          </Say>
          <View style={styles.acts}>
            {['Applied', 'Replied', 'Interview', 'Offer', 'Rejected', ...(isMail(a) ? ['Bounced'] : [])].map(s => (
              <Chip
                key={s}
                testID={`set-${s}`}
                label={STATE[s]}
                on={s === a.status || (s === 'Applied' && waits(a))}
                disabled={!!busy || s === a.status}
                onPress={act(s, () => change(a.id, { status: s }))}
              />
            ))}
          </View>
          <View style={styles.acts}>
            {due(a, today) && (
              <Button
                icon="Check"
                label={T('تابعت معاهم')}
                busy={busy === 'follow'}
                onPress={act('follow', () => change(a.id, { followedUp: true }))}
              />
            )}
            {!!a.slug && <Button icon="MapPinned" label={T('على الخريطة')} onPress={() => pick(a.slug)} />}
            <Button
              icon="Trash2"
              kind="bad"
              testID="drop"
              label={T('امسح')}
              busy={busy === 'drop'}
              onPress={async () => {
                const yes = await sure({
                  title: T('تمسح التقديم ده؟'),
                  words: T('تقديمك على {0} هيتشال من الداشبورد، ومش هيرجع.', `\u2068${a.company}\u2069`),
                  yes: T('امسح'),
                  bad: true,
                });
                if (yes) act('drop', () => drop(a.id))();
              }}
            />
          </View>
          {failed && <Say color={C.bad}>{T('ما اتسجّلتش. اتأكد من النت وجرّب تاني.')}</Say>}
        </Rise>
      )}
    </View>
  );
}

const Need = ({ icon, name, words, onPress, at }) => (
  <Rise at={at}>
    <Pressable accessibilityRole="button" android_ripple={{ color: '#ffffff10' }} onPress={onPress} style={styles.need}>
      <Icon name={icon} size={20} color={C.act} />
      <View style={styles.fill}>
        <Say face="bold" numberOfLines={1}>
          {name}
        </Say>
        <Say size={13} color={C.soft}>
          {words}
        </Say>
      </View>
    </Pressable>
  </Rise>
);

/** Before there is anything to show: what will be here, and the way to the first one. */
function Empty({ title, words, button, icon, onPress }) {
  return (
    <Rise style={styles.empty}>
      <View style={styles.round}>
        <Icon name={icon} size={30} color={C.act} />
      </View>
      <Say face="title" size={24} accessibilityRole="header" style={styles.middle}>
        {title}
      </Say>
      <Say color={C.soft} style={styles.middle}>
        {words}
      </Say>
      <Button kind="main" label={button} onPress={onPress} />
    </Rise>
  );
}

export function Board({ top, bottom }) {
  const { T, all: companies } = useTrip(),
    { email, known, applications, today, away } = useAccount(),
    [tab, setTab] = useState('all'),
    [open, setOpen] = useState(null),
    [pulling, setPulling] = useState(false),
    [reminds, setReminds] = useState(null),
    page = useRef(null),
    tabsAt = useRef(0),
    aims = useRef(false),
    a = useMemo(() => applications.filter(live), [applications]);
  const { look } = useScreen();
  useEffect(() => {
    if (!look || !known) return;
    looked();
    if (look.tab === 'due' && look.id) return setReminds(look.id);
    setReminds(null);
    setTab(look.tab);
    setOpen(look.id ?? null);
  }, [look, known]);
  const TABS = [
    ['all', T('الكل'), () => true],
    ['wait', T('مستني رد'), waits],
    ['reply', T('ردّوا'), answered],
    ['due', T('متابعة'), x => due(x, today)],
    ['mail', T('إيميلات'), isMail],
    ...(a.some(bounced) ? [['bounce', T('ما وصلتش'), bounced]] : []),
  ];
  const room = { paddingTop: top, paddingBottom: bottom, paddingHorizontal: 16 };
  if (!known) return null;
  if (!email)
    return (
      <View style={[styles.all, styles.alone, room]}>
        {email === null ? (
          <Empty
            icon="Send"
            title={T('هنا هتتابع تقديماتك')}
            words={T('مين مستني رد، ومين رد عليك، وإمتى تكلّمهم تاني. محتاج حساب عشان نحفظها لك.')}
            button={T('اعمل حساب أو ادخل')}
            onPress={() => goTo('me')}
          />
        ) : (
          <Empty
            icon="RefreshCw"
            title={T('الحسابات مش بترد')}
            words={T('الخريطة شغّالة عادي. اتأكد من النت وجرّب تاني.')}
            button={T('جرّب تاني')}
            onPress={refresh}
          />
        )}
      </View>
    );
  const late = a.find(x => x.id === reminds && due(x, today));
  if (late)
    return (
      <Again
        key={late.id}
        a={late}
        today={today}
        room={room}
        onBack={() => setReminds(null)}
        onSent={() => {
          setReminds(null);
          // the last one of them: an empty list would be left
          if (a.filter(x => due(x, today)).length < 2) setTab('all');
        }}
      />
    );
  const { pending } = settings,
    aim = () =>
      aims.current && page.current?.scrollToOffset({ offset: Math.max(0, tabsAt.current - 12), animated: !still.on }),
    see = (id, row = null) => {
      setTab(id);
      setOpen(row);
    },
    /** From what needs the visitor to the row itself, which is under the chart. */
    show = (id, row) => {
      see(id, row);
      aims.current = true;
      aim();
      // the row grows a little later, and only then is there room to go all the way
      setTimeout(() => (aims.current = false), 700);
    },
    /** The letters that were opened in the mail app, and that nobody said were sent. */
    asks = [...pending.filter(p => p.again), ...unsaid()].flatMap((p, k) => {
      const again = p.again && a.find(x => x.id === p.again && due(x, today));
      if (again)
        return (
          <Need
            key={`again ${p.again}`}
            at={k}
            icon="MailCheck"
            name={T('بعتّ تذكير {0}؟', again.company)}
            words={T('قولنا عشان ما نفكّركش بيها قبل أسبوع')}
            onPress={() => setReminds(again.id)}
          />
        );
      return companies.some(c => c.slug === p.slug) ? (
        <Need
          key={p.slug}
          at={k}
          icon="MailCheck"
          name={T('بعتّ رسالة {0}؟', p.name)}
          words={T('قولنا عشان نسجّلها ونفكّرك تتابعها')}
          onPress={() => pick(p.slug, 'cv')}
        />
      ) : (
        []
      );
    });
  if (!a.length)
    return (
      <View style={[styles.all, styles.alone, room]}>
        {asks}
        <Empty
          icon="Map"
          title={T('لسه ما قدّمتش')}
          words={T('اختار شركة من الخريطة ودوس «قدّم». هنكتبلك الرسالة، وهتلاقيها هنا بعد ما تبعتها.')}
          button={T('افتح الخريطة')}
          onPress={() => goTo('map')}
        />
      </View>
    );
  const n = f => a.filter(f).length,
    talks = a.filter(x => ['Interview', 'Offer'].includes(x.status)),
    talkOf = x =>
      meets(x) && (meets(x) > Date.now() ? riyadh.words(meets(x), settings.lang) : T('ميعادها عدّى. قول إيه اللي حصل')),
    later = a.filter(x => due(x, today)),
    // the tab of returned letters goes with the last of them
    rows = a
      .filter((TABS.find(([id]) => id === tab) ?? TABS[0])[2])
      .sort((x, y) => (y.repliedOn || y.sentOn).localeCompare(x.repliedOn || x.sentOn));
  return (
    <FlatList
      ref={page}
      onContentSizeChange={aim}
      style={styles.all}
      contentContainerStyle={room}
      data={rows}
      extraData={open}
      keyExtractor={x => x.id}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          progressViewOffset={top}
          colors={[C.on]}
          progressBackgroundColor={C.act}
          onRefresh={async () => {
            setPulling(true);
            await refresh();
            setPulling(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.head}>
          <Say face="title" size={26} accessibilityRole="header">
            {T('تقديماتي')}
          </Say>
          {away && (
            <Say size={13} color={C.soft} accessibilityLiveRegion="polite" testID="away">
              {T('مفيش اتصال دلوقتي. دي آخر نسخة محفوظة على الموبايل.')}
            </Say>
          )}
          <View style={styles.counts}>
            <Count n={a.length} name={T('قدّمت')} />
            <Count n={n(waits)} name={T('مستنيين رد')} />
            <Count n={n(answered)} name={T('ردّوا')} />
            <Count n={talks.length} name={T('مقابلات')} hot={talks.length > 0} />
          </View>
          {(asks.length > 0 || talks.length > 0 || later.length > 0) && (
            <View style={styles.needs}>
              <Say face="bold">{T('محتاجك دلوقتي')}</Say>
              {asks}
              {talks.map((x, k) => (
                <Need
                  key={x.id}
                  at={k}
                  icon="Sparkles"
                  name={x.company}
                  words={
                    talkOf(x) || x.nextStep || (x.status === 'Offer' ? T('جالك عرض، ردّ عليهم') : T('جهّز للمقابلة'))
                  }
                  onPress={() => show('reply', x.id)}
                />
              ))}
              {later.length > 0 && (
                <Need
                  at={talks.length}
                  icon="RefreshCw"
                  name={later.length === 1 ? T('متابعة واحدة ميعادها جه') : T('{0} متابعة ميعادها جه', later.length)}
                  words={T('عدّى أسبوع من غير رد. افتحها وابعتلهم تذكير')}
                  onPress={() => (later.length === 1 ? setReminds(later[0].id) : show('due'))}
                />
              )}
            </View>
          )}
          <Fortnight list={a} today={today} />
          <View style={styles.wide} onLayout={e => (tabsAt.current = e.nativeEvent.layout.y)}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {TABS.map(([id, name, f]) => (
                <Chip
                  key={id}
                  testID={`only-${id}`}
                  label={name}
                  count={n(f)}
                  on={id === tab}
                  onPress={() => (tick(), see(id))}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <Row
          a={item}
          today={today}
          open={open === item.id}
          onOpen={() => setOpen(open === item.id ? null : item.id)}
          onRemind={() => setReminds(item.id)}
        />
      )}
      ListEmptyComponent={
        <Say color={C.soft} style={styles.nothing}>
          {T('مفيش حاجة هنا')}
        </Say>
      }
      ListFooterComponent={<Channels list={a} />}
    />
  );
}

function Channels({ list }) {
  const { T } = useTrip(),
    { channelOf } = recordIn(T);
  return (
    <View style={[styles.card, styles.last]}>
      <Say face="bold">{T('الرد بييجي منين')}</Say>
      {byChannel(list, channelOf).map(([name, v]) => (
        <View key={name} style={styles.channel}>
          <View style={styles.key}>
            <Say size={14} style={styles.fill}>
              {name}
            </Say>
            <Say size={13} color={C.soft}>
              {T('ردّوا {0} من {1}', v.back, v.sent)}
            </Say>
          </View>
          <View style={styles.track}>
            <View style={[styles.part, styles.share, { width: `${(v.back / v.sent) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  alone: { justifyContent: 'center' },
  fill: { flex: 1 },
  middle: { textAlign: 'center' },
  head: { gap: 16, paddingBottom: 12 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  count: {
    flexGrow: 1,
    flexBasis: '46%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: C.up,
  },
  hot: { backgroundColor: C.act },
  big: { lineHeight: 42 },
  needs: { gap: 8 },
  need: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.act,
  },
  card: { gap: 10, padding: 16, borderRadius: 20, backgroundColor: C.up },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  plot: { flexDirection: 'row', height: 100 },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  column: { width: 13, height: 90, justifyContent: 'flex-end', gap: 2, transformOrigin: 'bottom' },
  part: { minHeight: 4, borderRadius: 4 },
  none: { height: 3, borderRadius: 2, backgroundColor: C.line },
  foot: { width: 13, height: 3, marginTop: 5, borderRadius: 2 },
  footOn: { backgroundColor: C.ink },
  wide: { marginHorizontal: -16 },
  tabs: { gap: 8, paddingHorizontal: 16 },
  item: { borderRadius: 16, overflow: 'hidden' },
  open: { backgroundColor: C.up, marginVertical: 6 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 66,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  state: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 9 },
  good: { backgroundColor: C.act },
  more: { gap: 10, paddingHorizontal: 12, paddingBottom: 14 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nothing: { padding: 24, textAlign: 'center' },
  last: { marginTop: 16 },
  channel: { gap: 6 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden' },
  share: { height: 6, backgroundColor: C.act, minHeight: 6 },
  empty: { gap: 14, alignItems: 'center', paddingHorizontal: 12 },
  round: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.up,
  },
});
