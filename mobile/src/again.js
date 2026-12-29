/* A reminder to a company that has not answered for a week. Like the first letter, the visitor reads it and sends it from their
   own mail app, and says when it left. */
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { recordIn } from '../../desk/application-record.js';
import { writtenIn } from '../../desk/cv-letter.js';
import { Writing } from './apply';
import { notSent, openAgain, prepareAgain, sentAgain } from './letters';
import { Rise } from './motion';
import { useScreen } from './screen';
import { settings } from './settings';
import { done, refuse } from './touch';
import { useTrip } from './trip';
import { Button, C, Field, Icon, Say } from './ui';

export function Again({ a, today, room, onBack, onSent }) {
  const { T } = useTrip(),
    { ago } = recordIn(T),
    [mail, setMail] = useState(null),
    [busy, setBusy] = useState(false),
    [why, setWhy] = useState(''),
    [turn, setTurn] = useState(0),
    waiting = settings.pending?.again === a.id,
    writes = !waiting && !mail,
    way = writtenIn(a.subject) === 'ar' ? 'rtl' : 'ltr';
  useScreen(); // the letter that waits for an answer is kept with the screens
  useEffect(() => {
    const press = BackHandler.addEventListener('hardwareBackPress', () => (onBack(), true));
    return () => press.remove();
  }, [onBack]);
  useEffect(() => {
    if (!writes) return;
    let gone = false;
    setWhy('');
    prepareAgain(a).then(ready => {
      if (gone) return;
      if (ready.why) setWhy(ready.why);
      else setMail(ready);
    });
    return () => void (gone = true);
  }, [a.id, writes, turn]);
  const WHY = {
    cv: T('الـCV ما اتفتحش. جرّب تاني.'),
    to: T('إيميل الشركة ما وصلش. اتأكد من النت وجرّب تاني.'),
    none: T('مفيش إيميل للشركة دي. كلّمهم من موقعهم أو LinkedIn، ودوس «تابعت معاهم».'),
    empty: T('اكتب الموضوع والرسالة الأول.'),
    'no-mail': T('مفيش تطبيق إيميل على الموبايل. نزّل Gmail وادخل بإيميلك، وارجع ابعتها.'),
    mail: T('تطبيق الإيميل ما اتفتحش. جرّب تاني.'),
    down: T('ما اتسجّلتش. اتأكد من النت وجرّب تاني.'),
  };
  const during = run => async () => {
      setBusy(true);
      setWhy('');
      const no = await run();
      setBusy(false);
      setWhy(no);
      if (no) refuse();
    },
    send = during(async () => {
      const subject = mail.subject.trim(),
        body = mail.body.trim();
      return subject && body ? openAgain(a, { ...mail, subject, body }) : 'empty';
    }),
    left = during(async () => {
      if (!(await sentAgain(a))) return 'down';
      done();
      onSent();
      return '';
    }),
    edit = change => {
      setMail({ ...mail, ...change });
      setWhy('');
    };
  return (
    <ScrollView contentContainerStyle={[room, styles.box]} keyboardShouldPersistTaps="handled">
      <Say face="title" size={24} accessibilityRole="header">
        {waiting ? T('بعتّ التذكير؟') : T('تذكير لـ {0}', a.company)}
      </Say>
      <Say color={C.soft}>
        {waiting
          ? T('لو دوست إرسال في تطبيق الإيميل، هنفكّرك بيهم تاني بعد أسبوع لو ما ردّوش.')
          : T('قدّمت {0}، ولسه ما ردّوش. راجع الرسالة وعدّلها قبل ما تبعت.', ago(a.sentOn, today))}
      </Say>
      {waiting ? (
        <>
          <Button testID="again-sent" kind="main" icon="Check" label={T('أيوه، بعتّه')} busy={busy} onPress={left} />
          <Button icon="Undo2" label={T('لسه، ارجع للتذكير')} onPress={notSent} />
        </>
      ) : mail ? (
        <Rise style={styles.box}>
          <Field
            label={T('الموضوع')}
            testID="again-subject"
            wraps
            dir={way}
            maxLength={200}
            value={mail.subject}
            onChangeText={subject => edit({ subject })}
          />
          <Field
            label={T('الرسالة')}
            testID="again-body"
            dir={way}
            multiline
            scrollEnabled={false}
            maxLength={5000}
            value={mail.body}
            onChangeText={body => edit({ body })}
          />
          <View style={styles.clip}>
            <Icon name="Paperclip" size={16} color={C.act} />
            <Say size={13} style={styles.fill} numberOfLines={1}>
              {mail.file.name}
            </Say>
          </View>
          <Say size={13} color={C.soft}>
            {T('هتوصل لـ {0}', `\u2068${mail.to}\u2069`)}
          </Say>
          <Button
            testID="again-send"
            kind="main"
            icon="Send"
            label={T('افتحها في إيميلي وابعتها')}
            busy={busy}
            onPress={send}
          />
        </Rise>
      ) : why ? (
        why !== 'none' && <Button icon="RefreshCw" label={T('جرّب تاني')} onPress={() => setTurn(turn + 1)} />
      ) : (
        <Writing />
      )}
      {!!why && (
        <Say color={why === 'none' ? C.soft : C.bad} accessibilityLiveRegion="polite">
          {WHY[why]}
        </Say>
      )}
      <Button icon="Undo2" label={T('رجوع لتقديماتي')} onPress={onBack} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { gap: 14 },
  fill: { flex: 1 },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 9 },
});
