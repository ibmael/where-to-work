/* One company, the ways to reach it, and the directions while the visitor moves. */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { domain, hasSite } from '../../desk/company-list.js';
import { describeStep, formatDuration, stepIcon } from '../../desk/trip-directions.js';
import { ICON } from '../../desk/trip-guide.js';
import { minutesOf, tiny } from '../../desk/trip-progress.js';
import { ahead } from '../../desk/trip-roads.js';
import { choose, close, fromHere, leave, setHeld, start, stop, toggleVoice, trip, ui, useTrip } from './trip';
import { Button, C, Icon, Say, Square } from './ui';

const vehicle = l => (l.ride.k === 'm' ? 'TrainFront' : 'Bus');

/** What to do now, in the largest letters of the screen. */
function Turn({ g }) {
  const { T } = useTrip();
  return (
    <View style={styles.turn} accessible accessibilityLiveRegion="polite" testID="turn">
      <Icon name={g.icon ?? 'Flag'} size={42} color={C.on} />
      <View style={styles.fill}>
        {!!g.big && (
          <Say face="title" size={22} color={C.on}>
            {g.big}
          </Say>
        )}
        <Say face="bold" size={16} color={C.on}>
          {g.words ?? T('الوصول إلى الشركة')}
        </Say>
        {!!g.then && (
          <Say size={13} color={C.on}>
            {T('وبعدها {0}', g.then)}
          </Say>
        )}
      </View>
    </View>
  );
}

/** Every turn of one walk, folded until it is asked for or until the visitor is on it. */
function Turns({ leg, now }) {
  const { T, lang, words } = useTrip(),
    [open, setOpen] = useState(null),
    turns = leg.road ? ahead(leg.road.steps, -9).filter(s => s.type !== 'arrive') : [];
  if (!turns.length) return null;
  const shown = open ?? now;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: shown }}
        onPress={() => setOpen(!shown)}
        style={styles.fold}
      >
        <Say face="bold" size={13} color={C.act}>
          {T('خطوات المشي')} {shown ? '−' : '+'}
        </Say>
      </Pressable>
      {shown &&
        turns.map((s, k) => (
          <View key={k} style={styles.small}>
            <Icon name={ICON[stepIcon(s)]} size={16} color={C.soft} />
            <Say size={13} color={C.soft} style={styles.fill}>
              {T('بعد {0}، {1}', words.far(s.at - (turns[k - 1]?.at ?? 0)), describeStep(s, lang))}
            </Say>
          </View>
        ))}
    </>
  );
}

function Legs({ legs, at }) {
  const { T, words } = useTrip(),
    { called, far, mins, stopsWord } = words;
  return legs.map((l, x) => {
    if (!l.ride && tiny(l)) return null;
    const now = x === at;
    return (
      <View key={x} style={[styles.leg, x < at && styles.done]}>
        <View style={[styles.mark, l.ride && { backgroundColor: l.ride.c }, now && styles.now]}>
          <Icon name={l.ride ? vehicle(l) : 'Footprints'} size={18} color={l.ride ? '#fff' : C.ink} />
        </View>
        <View style={styles.fill}>
          {l.ride ? (
            <>
              <Say face="bold">{T('اركب {0}', called(l))}</Say>
              <Say size={13} color={C.soft}>
                {T('من {0}', l.from)}
              </Say>
              <Say size={13} color={C.soft}>
                {T('اتجاه {0}، {1}، {2}', l.toward, stopsWord(l.count), mins(l.minutes))}
              </Say>
              <Say face="bold">{T('انزل في {0}', l.to)}</Say>
            </>
          ) : (
            <>
              <Say face="bold">
                {l.change ? T('بدّل، وامشي') : T('امشي')} {mins(l.minutes)}
              </Say>
              <Say size={13} color={C.soft}>
                {T('{0} لحد {1}', far(l.walk), l.end ? T('باب الشركة') : l.to)}
              </Say>
              <Turns leg={l} now={now} />
            </>
          )}
        </View>
      </View>
    );
  });
}

function Moving() {
  const { T, words, state, settings } = useTrip(),
    { far, mins, clock } = words,
    g = trip.guide(),
    next = trip.onward(),
    quiet = trip.quiet(),
    [, look] = useState(0);
  // the signal can go quiet without any news, so an open screen looks at the clock too
  useEffect(() => {
    const beat = setInterval(() => look(n => n + 1), 5000);
    return () => clearInterval(beat);
  }, []);
  return (
    <>
      {g ? <Turn g={g} /> : <ActivityIndicator color={C.act} />}
      {g && (
        <View>
          <View style={styles.line}>
            <Say face="title" size={20} color={C.act}>
              {mins(g.minutes)}
            </Say>
            <Say size={14} color={C.soft} style={styles.fill}>
              {T('توصل الشركة {0}', clock(g.minutes))}
            </Say>
          </View>
          <Say size={13.5} color={C.soft}>
            {[
              g.left === undefined ? '' : `${far(g.left)}${g.goal ? ` ${T('لحد {0}', g.goal)}` : ''}`,
              g.street && T('إنت على {0}', g.street),
            ]
              .filter(Boolean)
              .join(T('، '))}
          </Say>
        </View>
      )}
      {!!quiet && <Say color={C.act}>{quiet}</Say>}
      <View style={styles.hands}>
        {!!next && <Button icon="Check" label={next} on style={styles.fill} onPress={() => trip.step(1)} />}
        <Button testID="stop" icon="CircleStop" label={T('وقّف')} onPress={stop} />
      </View>
      <View style={styles.hands}>
        {!ui.held && <Button icon="LocateFixed" label={T('ارجع لمكاني')} onPress={() => setHeld(true)} />}
        {ui.speaks && (
          <Button
            icon={settings.voice ? 'Volume2' : 'VolumeX'}
            label={settings.voice ? T('الإرشاد الصوتي شغّال') : T('شغّل الإرشاد الصوتي')}
            onPress={toggleVoice}
          />
        )}
        {state.by === 'transit' && state.leg > 0 && (
          <Button icon="Undo2" label={T('الخطوة اللي قبلها')} onPress={() => trip.step(-1)} />
        )}
      </View>
      <Say size={13} color={C.soft}>
        {ui.warning === 'background'
          ? T('التتبّع والشاشة مقفولة ما اشتغلش. خلّي التطبيق مفتوح قدامك.')
          : ui.warning === 'notes'
            ? T('الإشعارات مقفولة، فالاتجاهات مش هتظهر والشاشة مقفولة. الصوت هيكمّل.')
            : T('اقفل الشاشة براحتك، وهنكمّل نقولك الطريق.')}
      </Say>
      {!ui.speaks && (
        <Say size={13} color={C.soft}>
          {T('الموبايل مفيهوش صوت بالعربي. نزّله من إعدادات «تحويل النص إلى كلام».')}
        </Say>
      )}
      {state.by === 'transit' && trip.legs() && <Legs legs={trip.legs()} at={state.leg} />}
    </>
  );
}

function Choosing({ onPick }) {
  const { T, lang, words, state } = useTrip(),
    { mins } = words,
    { me, by, options, on, car, carError, far, there } = state,
    WHY = {
      refused: T('التطبيق محتاج مكانك عشان يوصّلك. اسمح له من إعدادات الموبايل.'),
      rough: T('الموبايل بيدّي مكانك التقريبي بس. اختار «دقيق» من إعدادات الموبايل عشان نوصّلك صح.'),
      off: T('خدمة الموقع مقفولة في الموبايل. افتحها وجرّب تاني.'),
      silent: T('معرفناش نحدد مكانك. اطلع مكان مكشوف وجرّب تاني.'),
    },
    problem =
      WHY[ui.why] ??
      (!me
        ? ''
        : far
          ? T('إنت بعيد عن الرياض، فمش هنقدر نرسم طريق')
          : by === 'car'
            ? carError && T('معرفناش نجيب طريق العربية دلوقتي. جرّب تاني')
            : options && !options.length && T('مفيش محطة مترو أو باص قريبة كفاية من المكانين')),
    best = trip.fastest(),
    ready = by === 'car' ? car : trip.legs();
  return (
    <>
      {there && (
        <Say face="title" size={40} style={styles.there}>
          {T('وصلت')}
        </Say>
      )}
      {me && !far && !there && (
        <View style={styles.hands}>
          {[
            ['transit', 'TrainFront', T('مترو وباص'), best === null ? T('مفيش') : mins(best)],
            ['car', 'Car', T('عربية'), car ? formatDuration(car.seconds, lang) : carError ? T('؟') : '…'],
          ].map(([id, icon, name, time]) => (
            <Pressable
              key={id}
              testID={id}
              accessibilityRole="button"
              accessibilityState={{ selected: by === id }}
              onPress={() => choose(id)}
              style={[styles.kind, by === id && styles.kindOn]}
            >
              <Icon name={icon} color={by === id ? C.act : C.soft} />
              <Say size={13} color={C.soft}>
                {name}
              </Say>
              <Say face="bold" size={17}>
                {time}
              </Say>
            </Pressable>
          ))}
        </View>
      )}
      {!!problem && <Say color={C.act}>{problem}</Say>}
      {(ui.why === 'refused' || ui.why === 'rough') && (
        <Button icon="Settings" label={T('افتح الإعدادات')} onPress={() => Linking.openSettings()} />
      )}
      {by === 'transit' && options?.length > 1 && !there && (
        <View style={styles.hands}>
          {options.map((o, x) => (
            <Pressable
              key={x}
              accessibilityRole="button"
              accessibilityState={{ selected: x === on }}
              onPress={() => trip.option(x)}
              style={[styles.option, x === on && styles.kindOn]}
            >
              <View style={styles.line}>
                {o.legs.some(l => l.ride) ? (
                  o.legs
                    .filter(l => l.ride)
                    .map((l, k) => (
                      <View key={k} style={[styles.badge, { backgroundColor: l.ride.c }]}>
                        <Icon name={vehicle(l)} size={13} color="#fff" />
                        <Say face="bold" size={12} color="#fff">
                          {l.ride.n}
                        </Say>
                      </View>
                    ))
                ) : (
                  <Icon name="Footprints" size={18} />
                )}
              </View>
              <Say face="bold" size={14}>
                {mins(minutesOf(o.legs))}
              </Say>
            </Pressable>
          ))}
        </View>
      )}
      {!there &&
        (me?.live && ready ? (
          <Button testID="start" kind="main" icon="Navigation" label={T('يلا نتحرك')} onPress={start} />
        ) : (
          !me && (
            <Button
              testID="from-here"
              kind="main"
              icon="Route"
              disabled={ui.finding}
              label={ui.finding ? T('بندوّر على مكانك…') : T('هات الطريق من مكاني')}
              onPress={fromHere}
            />
          )
        ))}
      <View style={styles.hands}>
        <Button icon="MapPinned" label={me ? T('غيّر نقطة البداية') : T('اختار نقطة')} onPress={onPick} />
        {me && !me.live && <Button icon="LocateFixed" label={T('هات الطريق من مكاني')} onPress={fromHere} />}
        {me && <Button icon="X" label={T('شيل الطريق')} onPress={leave} />}
      </View>
      {by === 'transit' && trip.legs() && !there && <Legs legs={trip.legs()} at={-1} />}
      {by === 'transit' && trip.legs() && (
        <Say size={11.5} color={C.soft}>
          {T(
            'المحطات والمسارات من البيانات المفتوحة للهيئة الملكية لمدينة الرياض (2024 للباص). الدقايق تقديرية، فراجع مواعيد الباص على تطبيق درب.',
          )}{' '}
          {T('طرق المشي من OpenStreetMap عن طريق FOSSGIS.')}
        </Say>
      )}
    </>
  );
}

export function Way({ onPick }) {
  const { T, rtl, state } = useTrip(),
    { company: c, moving } = state;
  return (
    <ScrollView key={c.slug + moving} contentContainerStyle={styles.pane}>
      <View style={styles.line}>
        {!moving && <Square icon={rtl ? 'ArrowRight' : 'ArrowLeft'} name={T('رجوع')} onPress={close} />}
        <View style={styles.fill}>
          <Say face="title" size={moving ? 15 : 19} accessibilityRole="header" numberOfLines={2}>
            {c.name}
          </Say>
          {!moving && (
            <Say size={13} color={C.soft}>
              {c.about}
            </Say>
          )}
        </View>
      </View>
      {!moving && hasSite(c) && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${T('موقع الشركة')} ${domain(c)}`}
          onPress={() => Linking.openURL(c.web).catch(() => {})}
          style={styles.site}
        >
          <Icon name="Globe" size={16} color={C.act} />
          <Say size={14}>{domain(c)}</Say>
        </Pressable>
      )}
      {moving ? <Moving /> : <Choosing onPick={onPick} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pane: { gap: 14, paddingHorizontal: 16, paddingBottom: 32 },
  fill: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  site: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' },
  turn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    minHeight: 92,
    borderRadius: 18,
    backgroundColor: C.act,
  },
  hands: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { flex: 1, gap: 2, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  kindOn: { borderColor: C.act },
  option: { gap: 4, padding: 10, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.line },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, borderRadius: 7 },
  leg: { flexDirection: 'row', gap: 12 },
  done: { opacity: 0.4 },
  mark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.up,
  },
  now: { borderWidth: 2, borderColor: C.act },
  fold: { minHeight: 44, justifyContent: 'center' },
  small: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  there: { textAlign: 'center' },
});
