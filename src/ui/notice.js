import { el } from './panel.js';

/** Tells a visitor whose browser draws without its graphics chip why the site is slow and which switch to turn on. Small, in a corner, once per visit.
 *  plain: there is no 3D at all, so they are reading the text version. */
export function notice(copy, plain = false) {
  try { if (sessionStorage.getItem('slow-notice')) return; } catch { /* private mode */ }
  const ua = navigator.userAgent, edge = /Edg\//.test(ua), kind = /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : 'other', address = /Android/.test(ua) ? null : copy.address[edge ? 'edge' : kind];
  const box = el('aside', { id: 'notice' }), done = () => { box.remove(); try { sessionStorage.setItem('slow-notice', '1'); } catch { /* private mode */ } }; box.setAttribute('role', 'status');
  const row = el('div', { className: 'row' }); if (address && navigator.clipboard) row.append(el('button', { type: 'button', textContent: copy.copy, onclick: (e) => navigator.clipboard.writeText(address).then(() => { e.target.textContent = copy.copied; }, () => {}) })); row.append(el('button', { type: 'button', className: 'close', textContent: copy.close, onclick: done })); // browsers don't let a page link to their settings, so the address is copied instead
  box.append(el('h2', { textContent: copy.title }), el('p', { textContent: plain ? copy.none : copy.text }), el('p', { className: 'where', textContent: copy.where[kind] }), row); document.body.append(box);
}
