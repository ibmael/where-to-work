/* The CV on this phone: choosing it, and the copy that is attached to a letter. The copy is in the app's own cache. */
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

const MOST = 3 * 1024 * 1024;
const folder = () => new Directory(Paths.cache, 'cv');

/** Resolves to the chosen PDF, to `{ why }` when it cannot be used, or to null when nothing was chosen. */
export async function choosePdf() {
  const got = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  if (got.canceled) return null;
  const { name, uri } = got.assets[0],
    file = new File(uri);
  if (!file.size) return { why: 'no-cv' };
  if (file.size > MOST) return { why: 'big-cv' };
  const bytes = await file.bytes();
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') return { why: 'not-pdf' };
  return { name, uri, bytes, size: bytes.length };
}
export async function keepPdf(name, bytes) {
  clearPdf();
  folder().create({ intermediates: true, idempotent: true });
  const file = new File(folder(), name);
  await file.write(bytes);
  return { name, uri: file.uri, bytes, size: bytes.length };
}
/** Nobody's CV stays on the phone after they sign out. */
export function clearPdf() {
  try {
    if (folder().exists) folder().delete();
  } catch {
    // the phone empties the cache by itself later
  }
}
export const base64Of = uri => new File(uri).base64();
