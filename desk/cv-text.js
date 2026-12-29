/* The words of a PDF, read in the browser. The file goes nowhere. The phone app opens this same file inside itself. */
import { sound } from './cv-letter.js';

/** The lines of a PDF, in the order they were written. */
export const linesOf = async file => {
  const pdf = await import('./lib/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    const doc = await task.promise;
    let out = '';
    for (let n = 1; n <= Math.min(5, doc.numPages); n++) {
      let y = null;
      for (const x of (await (await doc.getPage(n)).getTextContent()).items) {
        if (x.str === undefined) continue;
        if (y !== null && Math.abs(x.transform[5] - y) > 4 && !out.endsWith('\n')) out += '\n';
        y = x.transform[5];
        out += x.str + (x.hasEOL ? '\n' : '');
      }
      out += '\n';
    }
    return sound(out.split('\n'));
  } finally {
    task.destroy();
  }
};
