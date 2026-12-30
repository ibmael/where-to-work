/* Applying to one company: from "you need an account" to "it was sent". */
import { useEffect, useRef, useState } from 'react';
import { Animated, Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { recordIn } from '../../desk/application-record.js';
import { account, applied, record, refresh, useAccount } from './account';
import { doorsOf } from './doors';
import { askToRing } from './bell';
import { before, draftOf, keepDraft, notSent, openMail, prepare, sent, waitingFor } from './letters';
import { Rise, still, to as move } from './motion';
import { cheer, goTo, signInFor } from './screen';
import { done, refuse } from './touch';
import { useTrip } from './trip';
import { Button, C, Field, Icon, Say, Switch } from './ui';

/** The letter while it is being written: lines that fill from their beginning. */
const LINES = [0.42, 0.96, 0.88, 0.7, 0, 0.92, 0.84, 0.36];
export function Writing() {
  const { T, rtl } = useTrip(),
    t = useRef(null);
  t.current ??= new Animated.Value(still.on ? 1 : 0);
  useEffect(() => {
    if (still.on) return;
    const run = Animated.loop(
      Animated.sequence([move(t.current, 1, 1700), Animated.delay(250), move(t.current, 0, 250)]),
    );
    run.start();
    return () => run.stop();
  }, []);
  return (
    <View style={styles.paper} accessible accessibilityLabel={T('بنكتب رسالتك من الـCV…')}>
      {LINES.map((w, x) => (
        <Animated.View
          key={x}
          style={[
            styles.stroke,
            {
              width: `${w * 100}%`,
              transformOrigin: rtl ? 'right' : 'left',
              transform: [
                {
                  scaleX: t.current.interpolate({
                    inputRange: [x / LINES.length, (x + 1) / LINES.length],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            },
          ]}
        />
      ))}
      <Say size={13} color={C.soft}>
        {T('بنكتب رسالتك من الـCV…')}
      </Say>
    </View>
  );
}

const Note = ({ icon, title, words, children }) => (
  <Rise style={styles.note}>
    <View style={styles.round}>
      <Icon name={icon} size={24} color={C.act} />
    </View>
    <Say face="title" size={18}>
      {title}
    </Say>
    {!!words && <Say color={C.soft}>{words}</Say>}
    {children}
  </Rise>
);

/** For a company without a published address, or for someone who applied by another way. */
function Elsewhere({ company, open }) {
  const { T } = useTrip(),
    [busy, setBusy] = useState(''),
    [failed, setFailed] = useState(false),
    log = async source => {
      setBusy(source);
      setFailed(false);
      const ok = await record(company, source);
      setBusy('');
      if (!ok) return (refuse(), setFailed(true));
      done();
      cheer(company.slug);
      askToRing(T);
    };
  return (
    <View style={styles.box}>
      <Say face="bold">{open ? T('قدّم من صفحات الشركة') : T('قدّمت من مكان تاني؟')}</Say>
      {open &&
        doorsOf(company, T).map(d => (
          <Button key={d.id} icon={d.icon} label={d.name} onPress={() => Linking.openURL(d.url).catch(() => {})} />
        ))}
      <Say size={13} color={C.soft}>
        {T('سجّلها هنا عشان تتابعها مع الباقي.')}
      </Say>
      <View style={styles.pair}>
        {[
          ['Company site', T('من موقعهم')],
          ['LinkedIn jobs', T('من LinkedIn')],
        ].map(([source, name]) => (
          <Button
            key={source}
            label={name}
            busy={busy === source}
            disabled={!!busy}
            style={styles.fill}
            onPress={() => log(source)}
          />
        ))}
      </View>
      {failed && <Say color={C.bad}>{T('ما اتسجّلش، الحسابات مش بترد. جرّب تاني.')}</Say>}
    </View>
  );
}

function Letter({ company, ready, again }) {
  const { T } = useTrip(),
    [lang, setLang] = useState(ready.lang),
    [draft, setDraft] = useState(() => draftOf(ready.facts, company, ready.lang)),
    [why, setWhy] = useState(''),
    [busy, setBusy] = useState(false),
    { facts, to, file } = ready,
    [sentOn, setSentOn] = useState(ready.sentOn),
    [told, setTold] = useState(false), // that a letter went there before: the next press means it
    [held, setHeld] = useState(false),
    { today } = useAccount(),
    edit = change => {
      const next = { ...draft, ...change };
      setDraft(next);
      keepDraft(company, lang, next);
      setWhy('');
    },
    WHY = {
      empty: T('اكتب الموضوع والرسالة الأول.'),
      'no-mail': T('مفيش تطبيق إيميل على الموبايل. نزّل Gmail وادخل بإيميلك، وارجع ابعتها.'),
      mail: T('تطبيق الإيميل ما اتفتحش. جرّب تاني.'),
      check: T('ما قدرناش نراجع إنت بعتّ لهم قبل كده ولا لأ، فما اتبعتش حاجة. جرّب تاني.'),
      before: T(
        'بعتّ لنفس الإيميل ده قبل كده: {0}. ما اتبعتش حاجة دلوقتي. لو متأكد، دوس تاني.',
        sentOn && recordIn(T).ago(sentOn, today),
      ),
    },
    send = async () => {
      if (!draft.subject.trim() || !draft.body.trim()) return (refuse(), setWhy('empty'));
      setBusy(true);
      setWhy('');
      const day = await before(company);
      if (day === null || (day && !told)) {
        setBusy(false);
        refuse();
        if (day) {
          setSentOn(day);
          setTold(true);
          // the second half of a double press is not an answer
          setHeld(true);
          setTimeout(() => setHeld(false), 1200);
        }
        return setWhy(day ? 'before' : 'check');
      }
      const no = await openMail(company, { to, file, subject: draft.subject.trim(), body: draft.body.trim() });
      setBusy(false);
      if (no) refuse();
      setWhy(no);
    };
  return (
    <Rise style={styles.stack}>
      <Say size={13.5} color={C.soft}>
        {facts.readable && (facts.summary || facts.skills.length > 1 || facts.title)
          ? T('مكتوبة من كلام الـCV بتاعك. راجعها وعدّلها قبل ما تبعت.')
          : T('ماقدرناش نقرا كلام كفاية من الـCV، فكمّل الرسالة بنفسك.')}
      </Say>
      <Switch
        value={lang}
        onChange={l => {
          setLang(l);
          setDraft(draftOf(facts, company, l));
        }}
        options={[
          { id: 'ar', name: 'العربية', testID: 'letter-ar' },
          { id: 'en', name: 'English', testID: 'letter-en' },
        ]}
      />
      <Field
        label={T('الموضوع')}
        testID="subject"
        wraps
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        maxLength={200}
        value={draft.subject}
        onChangeText={subject => edit({ subject })}
      />
      <Field
        label={T('الرسالة')}
        testID="body"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        multiline
        scrollEnabled={false}
        maxLength={5000}
        value={draft.body}
        onChangeText={body => edit({ body })}
      />
      <View style={styles.clip}>
        <Icon name="Paperclip" size={17} color={C.act} />
        <Say size={13.5} style={styles.fill} numberOfLines={1}>
          {file.name}
        </Say>
      </View>
      {to ? (
        <>
          <Say size={13.5} color={C.soft}>
            {T('هتوصل لـ {0}', `\u2068${to}\u2069`)}
          </Say>
          {!!sentOn && why !== 'before' && (
            <Say size={13.5} face="bold" testID="wrote-before">
              {T('بعتّ لنفس الإيميل ده قبل كده: {0}.', recordIn(T).ago(sentOn, today))}
            </Say>
          )}
          <Button
            testID="send"
            disabled={held}
            kind="main"
            icon="Send"
            label={told ? T('ابعت تاني') : T('افتحها في إيميلي وابعتها')}
            busy={busy}
            onPress={send}
          />
          <Say size={13} color={C.soft}>
            {T('هتفتح جاهزة ومعاها الـCV. ابعتها من {0} عشان الرد يرجعلك عليه.', `\u2068${account.email}\u2069`)}
          </Say>
        </>
      ) : (
        <>
          <Say color={to === null ? C.soft : C.bad}>
            {to === null
              ? T('الشركة دي مش ناشرة إيميل. خد الرسالة معاك وقدّم من صفحاتها.')
              : T('إيميل الشركة ما وصلش. اتأكد من النت وجرّب تاني.')}
          </Say>
          {to === undefined && <Button icon="RefreshCw" label={T('جرّب تاني')} onPress={again} />}
          <Button
            icon="Copy"
            label={T('انسخ الرسالة أو شاركها')}
            onPress={() => Share.share({ message: draft.body }).catch(() => {})}
          />
        </>
      )}
      {!!why && (
        <Say color={C.bad} accessibilityLiveRegion="polite">
          {WHY[why]}
        </Say>
      )}
      <Elsewhere company={company} open={to === null} />
    </Rise>
  );
}

function Asked({ company, pending }) {
  const { T } = useTrip(),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  return (
    <Note
      icon="MailCheck"
      title={T('بعتّ الرسالة؟')}
      words={T('لو دوست إرسال في تطبيق الإيميل، هنسجّلها في تقديماتك ونفكّرك تتابعها بعد أسبوع.')}
    >
      <Button
        testID="was-sent"
        kind="main"
        icon="Check"
        label={T('أيوه، سجّلها')}
        busy={busy}
        onPress={async () => {
          setBusy(true);
          setFailed(false);
          const ok = await sent(company, pending);
          setBusy(false);
          ok ? done() : refuse();
          setFailed(!ok);
          if (ok) askToRing(T);
        }}
      />
      <Button icon="Undo2" label={T('لسه، ارجع للرسالة')} onPress={() => notSent(pending)} />
      {failed && <Say color={C.bad}>{T('ما اتسجّلش، الحسابات مش بترد. جرّب تاني.')}</Say>}
    </Note>
  );
}

function Steps({ company }) {
  const { T } = useTrip(),
    { email, known, cv, today, portfolio } = useAccount(),
    was = applied(company.slug),
    pending = waitingFor(company.slug),
    [ready, setReady] = useState(null),
    [turn, setTurn] = useState(0),
    writes = !!email && !!cv && !was && !pending;
  useEffect(() => {
    if (!writes) return;
    let gone = false;
    setReady(null);
    prepare(company).then(r => gone || setReady(r));
    return () => void (gone = true);
  }, [company.slug, writes, cv, turn]);
  const again = () => setTurn(turn + 1);

  if (!known) return <Writing />;
  if (email === null)
    return (
      <Note
        icon="Send"
        title={T('قدّم بالـCV بتاعك')}
        words={T('ارفع الـCV مرة واحدة. هنكتبلك رسالة لكل شركة من كلامه، وتبعتها من إيميلك.')}
      >
        <Button
          testID="need-account"
          kind="main"
          icon="LogIn"
          label={T('اعمل حساب أو ادخل')}
          onPress={() => signInFor(company.slug)}
        />
      </Note>
    );
  if (email === undefined)
    return (
      <Note icon="RefreshCw" title={T('الحسابات مش بترد')} words={T('الخريطة شغّالة عادي. اتأكد من النت وجرّب تاني.')}>
        <Button icon="RefreshCw" label={T('جرّب تاني')} onPress={refresh} />
      </Note>
    );
  if (was) {
    const { STATE, ago } = recordIn(T);
    return (
      <Note
        icon="CircleCheck"
        title={T('قدّمت هنا {0}', ago(was.sentOn, today))}
        words={`${T('الحالة:')} ${STATE[was.status] ?? was.status}`}
      >
        <Button icon="Send" label={T('افتح تقديماتي')} onPress={() => goTo('work')} />
      </Note>
    );
  }
  if (!cv)
    return (
      <Note icon="Paperclip" title={T('ناقص الـCV بتاعك')} words={T('ارفعه مرة واحدة، وهتقدّم بيه من صفحة أي شركة.')}>
        <Button kind="main" icon="Paperclip" label={T('ارفع الـCV بتاعك')} onPress={() => signInFor(company.slug)} />
      </Note>
    );
  if (pending) return <Asked company={company} pending={pending} />;
  if (!ready) return <Writing />;
  if (ready.why)
    return (
      <Note icon="FileText" title={T('الـCV ما اتفتحش. جرّب تاني.')}>
        <Button icon="RefreshCw" label={T('جرّب تاني')} onPress={again} />
      </Note>
    );
  return <Letter key={portfolio} company={company} ready={ready} again={again} />;
}

export const Apply = ({ company }) => (
  <ScrollView contentContainerStyle={styles.pane} keyboardShouldPersistTaps="handled" testID="apply">
    <Steps company={company} />
  </ScrollView>
);

const styles = StyleSheet.create({
  pane: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 32 },
  stack: { gap: 12 },
  fill: { flex: 1 },
  pair: { flexDirection: 'row', gap: 8 },
  paper: { gap: 11, padding: 18, borderRadius: 18, backgroundColor: C.up },
  stroke: { height: 9, borderRadius: 5, backgroundColor: C.line },
  note: { gap: 10, padding: 18, borderRadius: 20, backgroundColor: C.up },
  round: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bg,
  },
  clip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.up,
  },
  box: { gap: 10, marginTop: 8, paddingTop: 18, borderTopWidth: 1, borderColor: C.line },
});
