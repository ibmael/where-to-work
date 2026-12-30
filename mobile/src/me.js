/* The visitor's own page: their email, their CV, the language, and leaving. */
import { useEffect, useState } from 'react';
import { AppState, BackHandler, Linking, StyleSheet, View } from 'react-native';
import app from '../app.json';
import { account, erase, leave, refresh, useAccount } from './account';
import { letRing, rings } from './bell';
import { sure } from './confirm';
import { Forgot, Gate, NewCv, NewPassword, Portfolio, Prove } from './gate';
import { Rise } from './motion';
import { SITE } from './site';
import { swapLanguage, useTrip } from './trip';
import { Button, C, Icon, Press, Say, Switch } from './ui';

const Row = ({ icon, name, words, onPress, color = C.ink, ...rest }) => (
  <Press accessibilityRole="button" onPress={onPress} {...rest} style={styles.row}>
    <Icon name={icon} size={20} color={color === C.ink ? C.soft : color} />
    <View style={styles.fill}>
      <Say face="bold" color={color}>
        {name}
      </Say>
      {!!words && (
        <Say size={13} color={C.soft} numberOfLines={1}>
          {words}
        </Say>
      )}
    </View>
  </Press>
);

export function Me() {
  const { T, lang } = useTrip(),
    { email, known, cv, portfolio, proving, applications } = useAccount(),
    [step, setStep] = useState(''),
    [forgot, setForgot] = useState(''),
    [busy, setBusy] = useState(''),
    [failed, setFailed] = useState(false),
    [loud, setLoud] = useState(true);
  useEffect(() => {
    const look = () => rings().then(setLoud);
    look();
    // the answer may have been changed in the phone's settings
    const back = AppState.addEventListener('change', now => now === 'active' && look());
    return () => back.remove();
  }, []);
  useEffect(() => {
    if (!step) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => (setStep(''), true));
    return () => back.remove();
  }, [step]);
  // someone else's half-finished step does not wait for the next person
  useEffect(() => setStep(''), [email]);
  const ask = mail => {
    setForgot(mail);
    setStep('forgot');
  };
  if (step === 'forgot') return <Forgot email={forgot} onDone={() => setStep('')} />;
  if (step === 'pass') return <NewPassword onDone={() => setStep('')} onForgot={ask} />;
  if (step === 'folio') return <Portfolio onDone={() => setStep('')} />;
  if (step === 'cv') return <NewCv onDone={() => setStep('')} />;

  const tongue = (
    <Switch
      value={lang}
      onChange={l => l !== lang && swapLanguage()}
      options={[
        { id: 'ar', name: 'العربية', testID: 'lang-ar' },
        { id: 'en', name: 'English', testID: 'lang-en' },
      ]}
    />
  );
  if (!known) return null;
  if (email === null)
    return (
      <View style={styles.stack}>
        {proving ? <Prove key={proving} email={proving} /> : <Gate onForgot={ask} />}
        {tongue}
      </View>
    );
  if (email === undefined)
    return (
      <Rise style={styles.stack}>
        <Say face="title" size={24} accessibilityRole="header">
          {T('الحسابات مش بترد')}
        </Say>
        <Say color={C.soft}>{T('الخريطة شغّالة عادي. اتأكد من النت وجرّب تاني.')}</Say>
        <Button kind="main" icon="RefreshCw" label={T('جرّب تاني')} onPress={refresh} />
        {tongue}
      </Rise>
    );
  return (
    <Rise style={styles.stack}>
      <Say face="title" size={26} accessibilityRole="header">
        {T('حسابي')}
      </Say>
      <View style={styles.card}>
        <View style={styles.row}>
          <Icon name="Mail" size={20} color={C.act} />
          <View style={styles.fill}>
            <Say size={13} color={C.soft}>
              {T('بتقدّم بالإيميل ده')}
            </Say>
            <Say face="bold" testID="who" numberOfLines={1}>
              {email}
            </Say>
          </View>
        </View>
        {!!cv && (
          <Row icon="Paperclip" name={cv} words={T('وبالـCV ده. اضغط عشان تغيّره')} onPress={() => setStep('cv')} />
        )}
        <Row
          testID="folio-row"
          icon="Globe"
          name={portfolio ? portfolio.replace(/^https?:\/\/(www\.)?/, '') : T('ضيف البورتفوليو بتاعك')}
          words={portfolio ? T('البورتفوليو. اضغط عشان تغيّره') : T('هيتضاف في رسايلك للشركات.')}
          onPress={() => setStep('folio')}
        />
      </View>
      {!cv && <NewCv />}
      {tongue}
      <View style={styles.card}>
        <Row
          icon="Bell"
          name={T('التنبيهات')}
          words={loud ? T('شغّالة: المقابلات والمتابعة') : T('مقفولة. اضغط عشان تشغّلها')}
          onPress={() => letRing(T).then(rings).then(setLoud)}
        />
        <Row icon="KeyRound" name={T('غيّر كلمة السر')} onPress={() => setStep('pass')} />
        <Row
          icon="ShieldCheck"
          name={T('الخصوصية')}
          onPress={() => Linking.openURL(`${SITE}/privacy.html`).catch(() => {})}
        />
        <Row
          testID="leave"
          icon="LogOut"
          name={busy === 'leave' ? T('لحظة…') : T('اخرج')}
          disabled={!!busy}
          onPress={async () => {
            setBusy('leave');
            await leave();
            setBusy('');
          }}
        />
        <Row
          testID="erase"
          icon="Trash2"
          color={C.bad}
          name={T('امسح حسابي')}
          disabled={!!busy}
          onPress={async () => {
            const yes = await sure({
              title: T('تمسح حسابك؟'),
              words: T(
                'حساب {0} هيتمسح، ومعاه الـCV وكل تقديماتك ({1}). مش هيرجعوا.',
                `\u2068${email}\u2069`,
                applications.length,
              ),
              yes: T('امسح حسابي'),
              bad: true,
            });
            if (!yes) return;
            setBusy('erase');
            const ok = await erase();
            setBusy('');
            if (account.email) setFailed(!ok);
          }}
        />
      </View>
      {failed && <Say color={C.bad}>{T('ما نفعش. جرّب تاني')}</Say>}
      <Say size={12.5} color={C.soft}>
        WhereToWork {app.expo.version}
      </Say>
    </Rise>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  fill: { flex: 1 },
  card: { borderRadius: 20, backgroundColor: C.up, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
