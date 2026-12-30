/* One question in the middle of the screen, before something that cannot be taken back. */
import { $, esc } from './dom.js';
import { T } from './lang.js';
import { sound } from './sound.js';

/** Resolves to whether the visitor said yes. Escape, a press outside and the other button all mean no.
    `bad` marks an answer that deletes. */
export const sure = ({ title, words, yes, no = T('لأ، ارجع'), bad }) =>
  new Promise(done => {
    const box = document.createElement('dialog');
    box.className = 'sure';
    box.setAttribute('aria-labelledby', 'sure-title');
    box.setAttribute('aria-describedby', 'sure-words');
    box.innerHTML = `
      <h2 id="sure-title">${esc(title)}</h2>
      <p id="sure-words">${esc(words)}</p>
      <div><button type="button" value="yes" class="${bad ? 'yes bad' : 'yes'}">${esc(yes)}</button>
      <button type="button" value="" class="no" autofocus>${esc(no)}</button></div>`;
    // a press on the edge of the box itself is inside it, so only the dim part counts
    box.onclick = e => {
      const b = e.target.closest('button');
      const r = box.getBoundingClientRect(),
        out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (b) box.close(b.value);
      else if (out) box.close('');
    };
    box.onclose = () => {
      box.remove();
      done(box.returnValue === 'yes');
    };
    $('#m').append(box);
    sound.play('tab');
    box.showModal();
  });
