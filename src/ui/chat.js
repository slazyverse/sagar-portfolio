import { el, scramble } from './panel.js';

/** "Ask me anything": answers from the list in content.js, right in the page. Can also take you to the matching section. */
export class Chat {
  constructor(root, copy, { go, calm, summon }) {
    this.copy = copy; this.go = go; this.summon = summon; this.calm = calm; this.root = root;
    this.log = el('div', { className: 'log' }); this.log.setAttribute('role', 'log'); this.log.setAttribute('aria-live', 'polite');
    this.input = el('input', { type: 'text', placeholder: copy.placeholder, maxLength: 120, autocomplete: 'off', enterKeyHint: 'send' }); this.input.setAttribute('aria-label', copy.placeholder);
    this.chips = el('div', { className: 'chips' }, ...copy.suggestions.map((s) => el('button', { type: 'button', textContent: s, onclick: () => this.ask(s) })));
    this.calls = el('div', { className: 'chips calls' }, el('span', { textContent: copy.call.label }), ...copy.call.names.map((n) => el('button', { type: 'button', textContent: n, onclick: () => this.ask(`${copy.call.verb} ${n.toLowerCase()}`) }))); this.calls.setAttribute('role', 'group'); this.calls.setAttribute('aria-label', copy.call.label);
    this.form = el('form', { onsubmit: (e) => { e.preventDefault(); const v = this.input.value.trim() || this.tip; if (v) this.ask(v); } }, this.input); root.append(this.log, this.chips, this.calls, this.form);
    // The box itself shows what can be asked: every few seconds, while nobody is using it, it suggests calling an animal. Pressing Enter on a suggestion sends it.
    let turn = 0; this.tip = ''; setInterval(() => { if (document.hidden || root.classList.contains('open') || document.body.classList.contains('loading')) return; turn++; this.tip = turn % 2 ? `${copy.call.verb} ${copy.call.names[(turn >> 1) % copy.call.names.length].toLowerCase()}` : ''; this.input.classList.add('turning'); setTimeout(() => { this.input.placeholder = this.tip || copy.placeholder; this.input.classList.remove('turning'); }, calm ? 0 : 320); }, 5000);
    this.input.addEventListener('focus', () => { root.classList.add('open'); document.body.classList.add('chatting'); });
    root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.close(); });
    addEventListener('pointerdown', (e) => { if (!root.contains(e.target)) this.close(); });
  }
  close() { this.root.classList.remove('open'); document.body.classList.remove('chatting'); this.input.blur(); }
  reply(q) {
    const words = ` ${q.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ')} `; let best = null, score = 0;
    for (const a of this.copy.answers) { const s = a.ask.reduce((n, w) => n + (words.includes(` ${w} `) ? 1 + w.length * 0.1 : 0), 0); if (s > score) { score = s; best = a; } }
    return best ?? { answer: this.copy.fallback };
  }
  ask(q) {
    this.root.classList.add('open'); this.input.value = ''; clearTimeout(this.wait); const a = this.reply(q), you = el('p', { className: 'you', textContent: q }), me = el('p', { className: 'me' }), dots = el('span', { className: 'dots' }, el('i'), el('i'), el('i')); me.append(dots);
    this.log.append(you, me); while (this.log.children.length > 4) this.log.firstChild.remove();
    this.wait = setTimeout(() => { scramble(me, a.answer, 0, this.calm); if (a.summon) { this.summon(a.summon); setTimeout(() => { if (!this.input.value) this.close(); }, 3600); } if (a.go) setTimeout(() => this.go(a.go), this.calm ? 0 : 900); }, this.calm ? 0 : 520);
  }
}
