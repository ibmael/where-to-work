/* A reminder to a company that has not answered for a week. Like the first letter, the visitor reads it and sends it from their
   own mail app, and says when it left. */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { writtenIn } from '../../desk/cv-letter.js';
import { notSent, openAgain, prepareAgain, sentAgain } from './letters';
import { Rise } from './motion';
import { useScreen } from './screen';
import { settings } from './settings';
import { done, refuse, tick } from './touch';
import { useTrip } from './trip';
import { Button, C, Field, Icon, Say } from './ui';

export function Again({ a }) {
  const { T } = useTrip(),
    [mail, setMail] = useState(null),
    [busy, setBusy] = useState(false),
    [why, setWhy] = useState(''),
    way = writtenIn(a.subject) === 'ar' ? 'rtl' : 'ltr';
  useScreen(); // the letter that waits for an answer is kept with the screens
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
  };
  const write = during(async () => {
      const ready = await prepareAgain(a);
      if (ready.why) return ready.why;
      tick();
      setMail(ready);
      return '';
    }),
    send = during(async () => {
      const subject = mail.subject.trim(),
        body = mail.body.trim();
      return subject && body ? openAgain(a, { ...mail, subject, body }) : 'empty';
    }),
    left = during(async () => {
      if (!(await sentAgain(a))) return 'down';
      done();
      return '';
    });
  const edit = change => {
    setMail({ ...mail, ...change });
    setWhy('');
  };
  const waiting = settings.pending?.again === a.id;
  return (
    <View style={styles.box}>
      {waiting ? (
        <Rise style={styles.box}>
          <Say face="bold">{T('بعتّ التذكير؟')}</Say>
          <Say size={13} color={C.soft}>
            {T('لو دوست إرسال في تطبيق الإيميل، هنفكّرك بيهم تاني بعد أسبوع لو ما ردّوش.')}
          </Say>
          <Button testID="again-sent" kind="main" icon="Check" label={T('أيوه، بعتّه')} busy={busy} onPress={left} />
          <Button icon="Undo2" label={T('لسه، ارجع للتذكير')} onPress={notSent} />
        </Rise>
      ) : mail ? (
        <Rise style={styles.box}>
          <Field
            label={T('الموضوع')}
            testID="again-subject"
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
      ) : (
        <Button testID="again" kind="main" icon="Send" label={T('ابعت تذكير')} busy={busy} onPress={write} />
      )}
      {!!why && (
        <Say size={13.5} color={why === 'none' ? C.soft : C.bad} accessibilityLiveRegion="polite">
          {WHY[why]}
        </Say>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  fill: { flex: 1 },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 9 },
});
