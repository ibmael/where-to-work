/* Reads the words of the CV. The site's own reader runs in a small hidden window, on this phone; the file is not sent anywhere. */
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { factsOf, sound } from '../../desk/cv-letter.js';
import { base64Of } from './files.js';
import { SITE } from './site.js';
import { store } from './store.js';

const PAGE = `<!doctype html><script type="module">
const tell = x => window.ReactNativeWebView.postMessage(JSON.stringify(x));
try {
  const { linesOf } = await import('${SITE}/cv-text.js');
  window.read = async (id, data) => {
    try {
      const lines = await linesOf(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))]));
      tell({ id, lines: [...lines], arabic: lines.arabic });
    } catch (e) { tell({ id, error: String(e) }); }
  };
  tell({ ready: true });
} catch (e) { tell({ error: String(e) }); }
</script>`;

const work = store({ job: null });
let count = 0,
  read = { uri: '', lines: null };

/** The lines of a PDF, or null when they could not be read in time. */
export async function linesOfPdf(uri) {
  if (read.uri === uri && read.lines) return read.lines;
  const data = await base64Of(uri).catch(() => null);
  if (!data) return null;
  const id = ++count;
  work.state.job?.done(null);
  const lines = await new Promise(ok => {
    const late = setTimeout(() => ok(null), 20_000);
    work.set({ job: { id, data, done: l => (clearTimeout(late), ok(l)) } });
  });
  if (work.state.job?.id === id) work.set({ job: null });
  if (lines) read = { uri, lines };
  return lines;
}
/** What the CV says, for writing a letter. A CV that cannot be read gives an almost empty letter, which its owner completes. */
export const factsOfPdf = async uri => factsOf((await linesOfPdf(uri)) ?? sound(['']));
export const forgetLines = () => (read = { uri: '', lines: null });

/** Drawn once in the app. It holds a window only while there is a file to read. */
export function Reader() {
  const { job } = work.use(),
    web = useRef(null),
    ready = useRef(false);
  const start = () => web.current?.injectJavaScript(`window.read(${job.id}, ${JSON.stringify(job.data)}); true;`);
  useEffect(() => {
    if (!job) ready.current = false;
    else if (ready.current) start();
  }, [job]);
  if (!job) return null;
  return (
    <View
      style={styles.away}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <WebView
        ref={web}
        source={{ html: PAGE, baseUrl: `${SITE}/` }}
        originWhitelist={[SITE]}
        onError={() => job.done(null)}
        onMessage={({ nativeEvent }) => {
          const m = JSON.parse(nativeEvent.data);
          if (m.ready) {
            ready.current = true;
            return start();
          }
          if (m.error) console.warn(`[cv] ${m.error}`);
          if (m.id === undefined || m.id === job.id)
            job.done(m.lines ? Object.assign(m.lines, { arabic: m.arabic }) : null);
        }}
      />
    </View>
  );
}
const styles = StyleSheet.create({ away: { position: 'absolute', width: 1, height: 1, opacity: 0 } });
