const GLYPHS = '0123456789/<>-_ABCDEFGHKLMNRSTXYZ';
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** Types text in behind a few scrambling characters. Returns a function that finishes it at once. */
export function scramble(node, text, delay = 0, calm = false) {
  if (calm) { node.textContent = text; return () => {}; }
  node.textContent = ''; let id, t0;
  const rate = Math.max(0.05, text.length / 750); // characters per ms, long text types faster
  const tick = (t) => {
    t0 ??= t; const k = Math.floor((t - t0 - delay) * rate);
    if (k >= text.length + 3) { node.textContent = text; return; }
    if (k > 0) node.textContent = text.slice(0, Math.max(0, k - 3)) + [...text.slice(Math.max(0, k - 3), k)].map((c) => (c === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(id); node.textContent = text; };
}

/** Bottom-left text. One mode per section, plus the details of an open project. */
export class Panel {
  constructor(root, content, on) { Object.assign(this, { root, content, on, mode: '', cancels: [] }); }

  show(mode, project) {
    const key = mode + (project?.slug ?? ''); if (key === this.mode) return;
    this.mode = key; this.cancels.forEach((f) => f()); this.cancels = []; this.items = null; this.root.replaceChildren(); this.root.classList.toggle('on', !!mode); this.root.dataset.mode = mode;
    if (!mode) return;
    const { content: C, on } = this, queue = []; let delay = mode === 'detail' ? 300 : 0; const step = mode === 'detail' ? 90 : 65;
    const typed = (node, text) => { queue.push([node, text, delay]); delay += step; return node; };
    const button = (label, onclick, className = '') => typed(el('button', { type: 'button', className, onclick }), label);
    const block = (heading, text, ...rest) => el('div', { className: 'block' }, typed(el('h2'), heading), ...(text ? [typed(el('p', { className: 'text' }), text)] : []), ...rest);

    if (mode === 'work') {
      const h = typed(el('h2'), C.workHeading); this.items = C.projects.map((p, i) => button(`-> ${p.title.join(' ')}`, () => on.pick(i)));
      this.root.append(el('div', { className: 'block list' }, h, el('ul', {}, ...this.items.map((b) => el('li', {}, b))))); if (on.touch) this.root.append(el('p', { className: 'tip' }, (this.count = el('b')), ' Tap the card to open it'));
    } else if (mode === 'detail') {
      const a = (this.article = el('article', { tabIndex: -1 })), i = C.projects.indexOf(project), next = C.projects[(i + 1) % C.projects.length]; a.setAttribute('aria-label', project.title.join(' '));
      a.append(typed(el('h3'), project.title.join(' ')), typed(el('p', { className: 'meta' }), project.meta), typed(el('p', { className: 'text' }), project.text));
      if (project.about) a.append(button(`-> ${project.button}`, () => on.play(), 'play'));
      if (project.facts?.length) a.append(el('dl', {}, ...project.facts.map(([k, v]) => el('div', {}, typed(el('dt'), k), typed(el('dd'), v)))));
      if (project.links.length) a.append(el('div', { className: 'links' }, ...project.links.map((l) => typed(el('a', { href: l.url, target: '_blank', rel: 'noopener' }), l.label))));
      this.root.append(a, el('div', { className: 'ends' }, button('<- Close', () => on.close(), 'close'), button(`Next: ${next.title.join(' ')} ->`, () => on.next(), 'next'))); // outside the text, so on a phone they stay put while it scrolls
    } else if (mode === 'studio') this.root.append(block(C.studio.heading, C.studio.text));
    else if (mode === 'skills') this.root.append(block(C.skills.heading, C.skills.text));
    else if (mode === 'build') this.root.append(block(C.build.heading, ''));
    else if (mode === 'type') {
      this.items = on.finishes.map((f, i) => button(f, () => on.finish(i), 'swatch')); this.root.append(block(on.touch ? C.build.promptTouch : C.build.prompt, '', ...(on.touch ? [button(`-> ${C.build.keys}`, () => on.keys(), 'keys')] : []), el('div', { className: 'row' }, ...this.items)));
    } else if (mode === 'story') this.root.append(block(C.story.heading, ''));
    else if (mode === 'play') this.root.append(block(C.play.title, on.touch ? C.play.touch : C.play.text));
    for (const [n, t, d] of queue) this.cancels.push(scramble(n, t, d, on.calm));
  }
  current(i) { if (this.count) this.count.textContent = `${String(i + 1).padStart(2, '0')}/${String(this.items?.length ?? 0).padStart(2, '0')}`; this.items?.forEach((b, j) => b.setAttribute('aria-current', String(i === j))); }
}
