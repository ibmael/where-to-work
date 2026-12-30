/* Signing up and in. An account needs the visitor's CV, and it says first that the email must be the one written on it. */
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { notGoogle, reasonsIn } from '../../desk/account-words.js';
import { holds } from '../../desk/cv-letter.js';
import { account, askCode, code, enter, erase, leave, newPassword, prove, putCv, setPortfolio } from './account';
import { sure } from './confirm';
import { choosePdf } from './files';
import { Rise } from './motion';
import { linesOfPdf } from './reader';
import { afterSignIn, screen } from './screen';
import { SITE } from './site';
import { done, refuse } from './touch';
import { useTrip } from './trip';
import { Button, C, Field, Icon, Press, Say, Switch } from './ui';

/** What a page of someone's work looks like. The server looks closer. */
const PAGE = /^(https?:\/\/)?[^\s/@:]+\.[^\s/@.:]{2,}([/?#]\S*)?$/i;
/** What was filled in, for someone who comes back from the code to correct their address. */
let filled = null;
const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const sizeOf = (n, T) =>
  n < 1e6 ? T('{0} كيلوبايت', Math.max(1, Math.round(n / 1024))) : T('{0} ميجا', (n / 1048576).toFixed(1));

function PickCv({ cv, onPick, wrong }) {
  const { T } = useTrip();
  return (
    <View>
      <Press
        testID="pick-cv"
        accessibilityRole="button"
        onPress={onPick}
        style={[styles.pick, cv && styles.has, wrong && styles.wrong]}
      >
        <Icon name={cv ? 'Check' : 'Paperclip'} size={22} color={C.act} />
        <View style={styles.fill}>
          <Say face="bold" numberOfLines={1}>
            {cv ? cv.name : T('ارفع الـCV بتاعك')}
          </Say>
          <Say size={12.5} color={C.soft}>
            {cv ? T('{0}، {1}', sizeOf(cv.size, T), T('اضغط عشان تغيّره')) : T('PDF لحد 3 ميجا. ده اللي هتقدّم بيه.')}
          </Say>
        </View>
      </Press>
      {!!wrong && (
        <Say size={12.5} color={C.bad} accessibilityLiveRegion="polite">
          {wrong}
        </Say>
      )}
    </View>
  );
}

/** Keeps the chosen file and what is wrong with it. */
const useCv = (WHY, first = null) => {
  const [cv, setCv] = useState(first),
    [wrong, setWrong] = useState(''),
    pick = async () => {
      const got = await choosePdf().catch(() => ({ why: 'not-pdf' }));
      if (!got) return;
      if (got.why) return (refuse(), setWrong(WHY[got.why]));
      setWrong('');
      setCv(got);
    };
  return { cv, wrong, setWrong, pick };
};

const Tick = ({ on, onPress, children, testID }) => (
  <Pressable
    testID={testID}
    accessibilityRole="checkbox"
    accessibilityState={{ checked: on }}
    onPress={onPress}
    style={styles.tick}
  >
    <View style={[styles.square, on && styles.ticked]}>{on && <Icon name="Check" size={15} color={C.on} />}</View>
    <Say size={14} style={styles.fill}>
      {children}
    </Say>
  </Pressable>
);

/** A field stops saying what was wrong as soon as it is being corrected. */
const mending = (no, setNo) => (field, set) => text => {
  set(text);
  if (no[field]) setNo({});
};

export function Gate({ onForgot }) {
  const { T, all, lang } = useTrip(),
    WHY = reasonsIn(T),
    [fresh, setFresh] = useState(true),
    [email, setEmail] = useState(filled?.email ?? ''),
    [has, setHas] = useState(!!filled?.folio),
    [folio, setFolio] = useState(filled?.folio ?? ''),
    [password, setPassword] = useState(''),
    [same, setSame] = useState(false),
    [no, setNo] = useState({}), // which field is wrong, and why
    mend = mending(no, setNo),
    [busy, setBusy] = useState(''),
    [right, setRight] = useState(''), // an address that is not in the CV, after the visitor said that it is right
    cv = useCv(WHY, filled?.cv),
    wanted = screen.wanted && all.find(c => c.slug === screen.wanted);
  // what was wrong was said in the other language
  useEffect(() => {
    setNo({});
    cv.setWrong('');
  }, [lang]);
  const refused = (field, why) => {
    refuse();
    setBusy('');
    field === 'cv' ? cv.setWrong(why) : setNo({ [field]: why });
  };
  const go = async () => {
    const who = email.trim();
    setNo({});
    if (!ADDRESS.test(who)) return refused('email', WHY['bad-email']);
    if (fresh && !cv.cv) return refused('cv', WHY['no-cv']);
    const page = fresh && has ? folio.trim() : '';
    if (page && !PAGE.test(page)) return refused('folio', WHY['bad-page']);
    if (password.length < 6) return refused('password', WHY['bad-password']);
    if (fresh && !same) return refused('same', T('أكّد الأول إن ده الإيميل المكتوب في الـCV'));
    // An address that is not in the CV is asked about once.
    if (fresh && right !== who) {
      setBusy(T('بنراجع الـCV…'));
      const lines = await linesOfPdf(cv.cv.uri);
      if (lines && holds(lines, who) === false) {
        const yes = await sure({
          title: T('الإيميل ده صح؟'),
          words: T('{0} مش مكتوب في الـCV اللي رفعته.', `\u2068${who}\u2069`),
          yes: T('صح، كمّل'),
          no: T('هراجعه'),
        });
        if (!yes) return setBusy('');
        setRight(who);
      }
    }
    setBusy(fresh ? T('بنرفع الـCV…') : T('لحظة…'));
    filled = fresh ? { email: who, cv: cv.cv, folio: page } : null;
    const why = await enter(fresh, who, password, cv.cv, page);
    if (why) {
      const field =
        {
          'bad-password': 'password',
          wrong: 'password',
          taken: 'email',
          'bad-email': 'email',
          'no-cv': 'cv',
          'not-pdf': 'cv',
          'big-cv': 'cv',
          'bad-page': 'folio',
        }[why] ?? 'all';
      return refused(field, WHY[why] ?? WHY.down);
    }
    done();
    if (account.email) filled = null;
    if (account.cv) afterSignIn();
  };
  return (
    <Rise style={styles.form}>
      <Say face="title" size={26} accessibilityRole="header">
        {fresh ? T('اعمل حسابك') : T('تسجيل الدخول')}
      </Say>
      {wanted && <Say color={C.act}>{T('عشان تقدّم على {0}', wanted.name)}</Say>}
      <Switch
        value={fresh ? 'new' : 'old'}
        onChange={v => {
          setFresh(v === 'new');
          setNo({});
        }}
        options={[
          { id: 'new', name: T('حساب جديد'), testID: 'gate-new' },
          { id: 'old', name: T('عندي حساب'), testID: 'gate-old' },
        ]}
      />
      <Field
        testID="email"
        latin
        label={T('إيميل التقديم')}
        note={T('نفس الإيميل المكتوب في الـCV، عشان الشركات هترد عليه.')}
        wrong={no.email}
        value={email}
        onChangeText={mend('email', setEmail)}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoComplete="email"
        maxLength={254}
        returnKeyType="next"
      />
      {fresh && <PickCv cv={cv.cv} wrong={cv.wrong} onPick={cv.pick} />}
      {fresh && (
        <View style={styles.ask}>
          <Say face="bold" size={13.5}>
            {T('عندك بورتفوليو؟')}{' '}
            <Say size={12.5} color={C.soft}>
              {T('اختياري')}
            </Say>
          </Say>
          <Switch
            value={has ? 'yes' : 'no'}
            onChange={v => {
              setHas(v === 'yes');
              if (no.folio) setNo({});
            }}
            options={[
              { id: 'yes', name: T('أيوه'), testID: 'folio-yes' },
              { id: 'no', name: T('لسه'), testID: 'folio-no' },
            ]}
          />
          {has ? (
            <PageField
              note={T('هيتضاف في رسايلك للشركات.')}
              wrong={no.folio}
              value={folio}
              onChangeText={mend('folio', setFolio)}
            />
          ) : (
            <Say size={12.5} color={C.soft}>
              {T('مش مشكلة. تقدر تضيفه بعدين من «حسابي».')}
            </Say>
          )}
        </View>
      )}
      <Field
        testID="password"
        secret
        label={T('كلمة السر')}
        note={fresh ? T('أي 6 حروف أو أرقام تفتكرهم') : ''}
        wrong={no.password}
        value={password}
        onChangeText={mend('password', setPassword)}
        autoComplete={fresh ? 'new-password' : 'current-password'}
        maxLength={200}
        returnKeyType="done"
      />
      {fresh && (
        <Tick testID="same" on={same} onPress={() => mend('same', setSame)(!same)}>
          {T('أيوه، ده الإيميل المكتوب في الـCV بتاعي')}
        </Tick>
      )}
      {!!(no.same || no.all) && (
        <Say color={C.bad} accessibilityLiveRegion="polite">
          {no.same || no.all}
        </Say>
      )}
      <Button
        testID="enter"
        kind="main"
        busy={!!busy}
        label={busy || (fresh ? T('اعمل الحساب') : T('ادخل'))}
        onPress={go}
      />
      {!fresh && <Button kind="plain" label={T('نسيت كلمة السر؟')} onPress={() => onForgot(email.trim())} />}
      <Say size={12.5} color={C.soft}>
        {T(
          'بنحفظ إيميلك والـCV والشركات اللي سجّلتها بس. الـCV بيظهر لك إنت بس، وتقدر تمسح الحساب وكل اللي فيه في أي وقت.',
        )}
      </Say>
      <Button
        kind="plain"
        icon="ShieldCheck"
        label={T('الخصوصية')}
        onPress={() => Linking.openURL(`${SITE}/privacy.html`).catch(() => {})}
      />
    </Rise>
  );
}

function PageField(rest) {
  const { T } = useTrip();
  return (
    <Field
      testID="folio"
      latin
      label={T('لينك البورتفوليو')}
      placeholder="github.com/name"
      keyboardType="url"
      autoComplete="url"
      maxLength={200}
      returnKeyType="done"
      {...rest}
    />
  );
}

/** A new account waits here until its address is shown to belong to whoever opened it. */
export function Prove({ email }) {
  const { T } = useTrip(),
    WHY = reasonsIn(T),
    [digits, setDigits] = useState(''),
    [no, setNo] = useState(''),
    [busy, setBusy] = useState(''),
    [again, setAgain] = useState(false),
    [left, setLeft] = useState(0),
    { sent } = code;
  useEffect(() => {
    const look = () => setLeft(Math.max(0, Math.ceil((code.next - Date.now()) / 1000)));
    look();
    const clock = setInterval(look, 1000);
    return () => clearInterval(clock);
  }, [again, busy]);
  const during = async (what, run) => {
    if (busy) return;
    setBusy(what);
    setNo('');
    const why = await run();
    setBusy('');
    if (why) {
      refuse();
      setNo(WHY[why] ?? WHY.down);
    }
    return !why;
  };
  const check = async value => {
    if (value.length < 6) return (refuse(), setNo(T('الكود 6 أرقام')));
    if (!(await during('code', () => prove(value)))) return setDigits('');
    filled = null;
    done();
    if (account.cv) afterSignIn();
  };
  const who = `\u2068${email}\u2069`;
  return (
    <Rise style={styles.form}>
      <Icon name="MailCheck" size={40} color={C.act} />
      <Say face="title" size={26} accessibilityRole="header">
        {T('أكّد إيميلك')}
      </Say>
      <Say color={C.soft} testID="proving">
        {again
          ? T('بعتنا كود جديد لـ {0}. الكود اللي قبله ما بقاش شغّال.', who)
          : sent === null
            ? T('الحساب {0} مستني الكود اللي وصله بالإيميل.', who)
            : sent
              ? T('بعتنا كود من 6 أرقام لـ {0}. هيوصل خلال دقيقة.', who)
              : T('الحساب {0} اتعمل، بس الكود ما اتبعتش.', who)}
      </Say>
      <Field
        testID="code"
        latin
        label={T('الكود')}
        note={T('مش لاقيه؟ بص في Spam.')}
        wrong={no}
        value={digits}
        onChangeText={text => {
          // digits from an Arabic keyboard are the same code
          const clean = text
            .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632)
            .replace(/\D/g, '')
            .slice(0, 6);
          setDigits(clean);
          if (no) setNo('');
          if (clean.length === 6 && clean !== digits) check(clean);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={6}
      />
      <Button testID="prove" kind="main" label={T('أكّد')} busy={busy === 'code'} onPress={() => check(digits)} />
      <Button
        testID="code-again"
        label={left ? T('كود تاني بعد {0} ثانية', left) : T('ابعت كود تاني')}
        disabled={left > 0 || !!busy}
        busy={busy === 'again'}
        onPress={async () => {
          if (await during('again', askCode)) {
            setAgain(true);
            setDigits('');
            done();
          }
        }}
      />
      {/@(gmail|googlemail)\.com$/i.test(email) && (
        <Button
          kind="plain"
          label={T('الكود ما بيوصلش؟ أكّد من الموقع بحساب Google')}
          onPress={() => Linking.openURL(SITE).catch(() => {})}
        />
      )}
      <Button
        testID="other-email"
        kind="plain"
        label={T('الإيميل غلط؟ غيّره')}
        disabled={!!busy}
        onPress={() => during('other', async () => ((await erase()) ? '' : 'down'))}
      />
      <Button
        kind="plain"
        label={T('اخرج')}
        disabled={!!busy}
        onPress={() => {
          filled = null;
          leave();
        }}
      />
    </Rise>
  );
}

/** The visitor's own page, which their letters lead to. */
export function Portfolio({ onDone }) {
  const { T } = useTrip(),
    WHY = reasonsIn(T),
    had = account.portfolio,
    [page, setPage] = useState(had),
    [no, setNo] = useState(''),
    [busy, setBusy] = useState('');
  const save = async (what, value) => {
    if (what === 'save' && !PAGE.test(value)) return (refuse(), setNo(WHY['bad-page']));
    setBusy(what);
    const why = await setPortfolio(value);
    setBusy('');
    if (why) return (refuse(), setNo(WHY[why] ?? WHY.down));
    done();
    onDone();
  };
  return (
    <Rise style={styles.form}>
      <Say face="title" size={24} accessibilityRole="header">
        {had ? T('البورتفوليو بتاعك') : T('ضيف البورتفوليو بتاعك')}
      </Say>
      <Say color={C.soft}>{T('اللينك ده بيتضاف في كل رسالة جديدة تبعتها لشركة.')}</Say>
      <PageField
        wrong={no}
        value={page}
        onChangeText={text => {
          setPage(text);
          setNo('');
        }}
      />
      <Button
        testID="save-folio"
        kind="main"
        label={T('احفظ')}
        busy={busy === 'save'}
        disabled={!!busy}
        onPress={() => save('save', page.trim())}
      />
      {!!had && (
        <Button
          icon="Trash2"
          label={T('شيل البورتفوليو')}
          busy={busy === 'drop'}
          disabled={!!busy}
          onPress={() => save('drop', '')}
        />
      )}
      <Button kind="plain" label={T('رجوع')} onPress={onDone} />
    </Rise>
  );
}

/** For an account without a CV, and for changing the CV of one that has it. */
export function NewCv({ onDone }) {
  const { T } = useTrip(),
    WHY = reasonsIn(T),
    { cv, wrong, setWrong, pick } = useCv(WHY),
    [busy, setBusy] = useState(false),
    missing = !account.cv;
  const save = async () => {
    if (!cv) return (refuse(), setWrong(WHY['no-cv']));
    setBusy(true);
    const why = await putCv(cv);
    setBusy(false);
    if (why) return (refuse(), setWrong(WHY[why] ?? WHY.down));
    done();
    onDone?.();
    if (missing) afterSignIn();
  };
  return (
    <Rise style={styles.form}>
      <Say face="title" size={24} accessibilityRole="header">
        {missing ? T('ناقص الـCV بتاعك') : T('غيّر الـCV')}
      </Say>
      <Say color={C.soft}>{T('ارفعه مرة واحدة، وهتقدّم بيه من صفحة أي شركة.')}</Say>
      <PickCv cv={cv} wrong={wrong} onPick={pick} />
      <Button kind="main" label={busy ? T('بنرفع الـCV…') : T('احفظ الـCV')} busy={busy} onPress={save} />
      {!missing && <Button kind="plain" label={T('رجوع')} onPress={onDone} />}
    </Rise>
  );
}

export function NewPassword({ onDone, onForgot }) {
  const { T } = useTrip(),
    WHY = reasonsIn(T),
    [current, setCurrent] = useState(''),
    [next, setNext] = useState(''),
    [no, setNo] = useState({}),
    mend = mending(no, setNo),
    [busy, setBusy] = useState(false),
    [changed, setChanged] = useState(false);
  const save = async () => {
    if (!current) return (refuse(), setNo({ current: T('اكتب كلمة السر الحالية') }));
    if (next.length < 6) return (refuse(), setNo({ next: WHY['bad-password'] }));
    setNo({});
    setBusy(true);
    const why = await newPassword(current, next);
    setBusy(false);
    if (!why) return (done(), setChanged(true));
    refuse();
    setNo({ [{ 'wrong-current': 'current', 'bad-password': 'next' }[why] ?? 'all']: WHY[why] ?? WHY.down });
  };
  if (changed)
    return (
      <Rise style={styles.form}>
        <Icon name="CircleCheck" size={40} color={C.act} />
        <Say face="title" size={24} accessibilityRole="header">
          {T('كلمة السر اتغيّرت')}
        </Say>
        <Say color={C.soft}>{T('ادخل بيها المرة الجاية. الأجهزة التانية خرجت من حسابك.')}</Say>
        <Button kind="main" label={T('تمام')} onPress={onDone} />
      </Rise>
    );
  return (
    <Rise style={styles.form}>
      <Say face="title" size={24} accessibilityRole="header">
        {T('غيّر كلمة السر')}
      </Say>
      <Field
        secret
        label={T('كلمة السر الحالية')}
        wrong={no.current}
        value={current}
        onChangeText={mend('current', setCurrent)}
        autoComplete="current-password"
        maxLength={200}
      />
      <Field
        secret
        label={T('كلمة السر الجديدة')}
        note={T('أي 6 حروف أو أرقام تفتكرهم')}
        wrong={no.next}
        value={next}
        onChangeText={mend('next', setNext)}
        autoComplete="new-password"
        maxLength={200}
      />
      {!!no.all && <Say color={C.bad}>{no.all}</Say>}
      <Button kind="main" label={T('احفظ كلمة السر')} busy={busy} onPress={save} />
      <Button kind="plain" label={T('مش فاكر الحالية؟')} onPress={() => onForgot(account.email)} />
      <Button kind="plain" label={T('رجوع')} onPress={onDone} />
    </Rise>
  );
}

/** Google proves whose address it is, and that step belongs to the site. */
export function Forgot({ email, onDone }) {
  const { T } = useTrip(),
    other = notGoogle(email ?? '');
  return (
    <Rise style={styles.form}>
      <Say face="title" size={24} accessibilityRole="header">
        {T('نسيت كلمة السر؟')}
      </Say>
      <Say color={C.soft}>
        {other
          ? T('الإيميل ده مش على Google، فمش هنقدر نتأكد إنه بتاعك. استرجاع كلمة السر شغّال مع Gmail بس دلوقتي.')
          : T(
              'هنفتحلك الموقع. Google هتأكد إن الإيميل بتاعك، وتكتب كلمة سر جديدة، وترجع تدخل بيها هنا. الـCV وتقديماتك هيفضلوا زي ما هم.',
            )}
      </Say>
      {!other && (
        <Button
          kind="main"
          icon="KeyRound"
          label={T('أكّد بحساب Google')}
          onPress={() => Linking.openURL(`${SITE}/?forgot`).catch(() => {})}
        />
      )}
      <Button kind="plain" label={T('رجوع')} onPress={onDone} />
    </Rise>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  ask: { gap: 8 },
  fill: { flex: 1 },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.soft,
    backgroundColor: C.up,
  },
  has: { borderStyle: 'solid', borderColor: C.act },
  wrong: { borderColor: C.bad },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  square: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: C.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticked: { backgroundColor: C.act, borderColor: C.act },
});
