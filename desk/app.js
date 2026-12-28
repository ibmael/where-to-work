import { failed } from './splash.js';

try {
  const { panel } = await import('./panel/index.js');
  await panel(document.querySelector('#m'));
} catch (error) {
  failed();
  throw error;
}
