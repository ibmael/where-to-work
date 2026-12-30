/* One question in the middle of the screen, before something that cannot be taken back. */
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Rise, still } from './motion';
import { store } from './store';
import { refuse } from './touch';
import { useTrip } from './trip';
import { Button, C, Say } from './ui';

const box = store({ asked: null });

/** Resolves to whether the visitor said yes. The back button, a press outside and the other button all mean no.
    `bad` marks an answer that deletes. */
export const sure = question =>
  new Promise(done => {
    box.state.asked?.done(false);
    refuse();
    box.set({ asked: { ...question, done } });
  });
const answer = yes => {
  const { asked } = box.state;
  box.set({ asked: null });
  asked?.done(yes);
};

export function Confirm() {
  const { asked } = box.use(),
    { T, rtl } = useTrip();
  if (!asked) return null;
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={still.on ? 'none' : 'fade'}
      onRequestClose={() => answer(false)}
    >
      <View style={[styles.all, { direction: rtl ? 'rtl' : 'ltr' }]}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => answer(false)} />
        <Rise style={styles.box}>
          <Say face="title" size={19} accessibilityRole="header">
            {asked.title}
          </Say>
          <Say color={C.soft} testID="sure-words">
            {asked.words}
          </Say>
          <View style={styles.pair}>
            <Button
              testID="sure-yes"
              kind={asked.bad ? 'bad' : 'main'}
              icon={asked.bad ? 'Trash2' : undefined}
              label={asked.yes}
              style={[styles.half, asked.bad && styles.bad]}
              onPress={() => answer(true)}
            />
            <Button
              testID="sure-no"
              label={asked.no ?? T('لأ، ارجع')}
              style={styles.half}
              onPress={() => answer(false)}
            />
          </View>
        </Rise>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#080a0bb8' },
  box: {
    width: '100%',
    maxWidth: 380,
    gap: 10,
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.up,
  },
  pair: { flexDirection: 'row', gap: 10, marginTop: 10 },
  half: { flex: 1 },
  bad: { borderColor: C.bad },
});
