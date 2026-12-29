/* When the interview is: choosing it with the phone's own calendar and clock, and the way there. */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { meets, riyadh } from '../../desk/application-record.js';
import { change } from './account';
import { askToRing } from './bell';
import { pick } from './screen';
import { done, refuse } from './touch';
import { useTrip } from './trip';
import { Button, C, Icon, Say } from './ui';

/** Resolves to the chosen moment, or to null when the window was closed. The clock in it is the one of Riyadh. */
const choose = (mode, value, T) =>
  new Promise(ok =>
    DateTimePickerAndroid.open({
      mode,
      value,
      minimumDate: mode === 'date' ? new Date() : undefined,
      timeZoneName: 'Asia/Riyadh',
      positiveButton: { label: T('تمام') },
      negativeButton: { label: T('رجوع') },
      onChange: ({ type }, date) => ok(type === 'set' ? date : null),
    }),
  );

export function Meeting({ a }) {
  const { T, settings } = useTrip(),
    [busy, setBusy] = useState(''),
    [failed, setFailed] = useState(false),
    at = meets(a);
  const save = async (id, meetsAt) => {
    setBusy(id);
    setFailed(false);
    const ok = await change(a.id, { meetsAt });
    setBusy('');
    ok ? done() : refuse();
    setFailed(!ok);
    if (ok && meetsAt) await askToRing(T);
  };
  const set = async () => {
    const first = new Date(at > Date.now() ? at : riyadh.from(`${riyadh.day(Date.now() + 864e5)}T10:00`)),
      day = await choose('date', first, T),
      time = day && (await choose('time', first, T));
    if (time) await save('set', riyadh.from(`${riyadh.day(+day)}T${riyadh.field(+time).slice(11)}`));
  };
  return (
    <View style={styles.box}>
      <View style={styles.line}>
        <Icon name="CalendarClock" size={18} color={C.act} />
        <Say face="bold" style={styles.fill} testID="meets">
          {at ? riyadh.words(at, settings.lang) : T('المقابلة إمتى؟')}
        </Say>
      </View>
      {!at && (
        <Say size={13} color={C.soft}>
          {T('حدّد الميعاد بتوقيت الرياض، وهننبّهك قبلها بيوم وقبلها بساعتين.')}
        </Say>
      )}
      <View style={styles.acts}>
        <Button
          testID="set-meets"
          kind={at ? undefined : 'main'}
          label={at ? T('غيّر الميعاد') : T('حدّد الميعاد')}
          busy={busy === 'set'}
          onPress={set}
        />
        {!!a.slug && !!at && <Button kind="main" icon="Navigation" label={T('وصّلني')} onPress={() => pick(a.slug)} />}
        {!!a.meetsAt && <Button label={T('شيل الميعاد')} busy={busy === 'drop'} onPress={() => save('drop', '')} />}
      </View>
      {failed && <Say color={C.bad}>{T('ما اتسجّلتش. اتأكد من النت وجرّب تاني.')}</Say>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  fill: { flex: 1 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
