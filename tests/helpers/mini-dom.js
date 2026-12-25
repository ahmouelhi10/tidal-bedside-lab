// A minimal stand-in for the page, for the client classes that only move, show and hide elements (phone.js). No layout: an
// element is "drawn" unless it, or something it stands in, is hidden. install() puts it in place of `document` and
// `matchMedia`; phone(true | false | 'side' | 'narrow') says which screen it is and tells the listeners, as turning the phone does.
class MiniNode {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.dataset = {}; this.style = {}; this.hidden = false; this.title = ''; this.attrs = {}; this._text = ''; this._on = {}; this._cls = new Set();
    const c = this._cls; this.classList = { add: (...k) => k.forEach(x => c.add(x)), remove: (...k) => k.forEach(x => c.delete(x)), contains: (k) => c.has(k), toggle: (k, v = !c.has(k)) => { if (v) c.add(k); else c.delete(k); return v; } };
  }
  get nodeType() { return 1; }
  get className() { return [...this._cls].join(' '); } set className(v) { this._cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach(x => this._cls.add(x)); }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); } set textContent(v) { for (const c of this.children) c.parentNode = null; this.children = []; this._text = String(v); }
  get firstChild() { return this.children[0] || null; }
  remove() { const p = this.parentNode; if (p) { p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; } }
  _put(i, nodes) { for (const n of nodes) { n.remove?.(); this.children.splice(i++, 0, n); n.parentNode = this; } }
  append(...n) { for (const x of n) this._put(this.children.length - (x.parentNode === this ? 1 : 0), [x]); }
  prepend(...n) { this._put(0, n); }
  after(...n) { let at = this; for (const x of n) { x.remove(); at.parentNode._put(at.parentNode.children.indexOf(at) + 1, [x]); at = x; } }
  contains(n) { for (let a = n; a; a = a.parentNode) if (a === this) return true; return false; }
  closest(sel) { const hit = (a) => (sel.startsWith('.') ? a._cls.has(sel.slice(1)) : a.tagName === sel.toUpperCase()); for (let a = this; a; a = a.parentNode) if (hit(a)) return a; return null; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'hidden') this.hidden = true; if (k === 'title') this.title = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this._on[type] ??= []).push(fn); }
  /** an event on this element, then on each it stands in (as a click travels up the page) */
  fire(type, e = {}) { const ev = { type, target: this, ...e }; for (let a = this; a; a = a.parentNode) for (const fn of a._on[type] || []) fn(ev); }
  click() { this.fire('click'); }
  setPointerCapture() {}
  getClientRects() { for (let a = this; a; a = a.parentNode) if (a.hidden) return []; return [this.getBoundingClientRect()]; }
  getBoundingClientRect() { return this.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
}
class MiniText { constructor(s) { this.textContent = s; } get nodeType() { return 3; } remove() {} }

export function install() {
  let screen = false; const mqs = [];
  const on = { document: {} }, body = new MiniNode('body');
  globalThis.document = { documentElement: {}, body, createElement: (t) => new MiniNode(t), createTextNode: (s) => new MiniText(s), addEventListener: (type, fn) => { (on.document[type] ??= []).push(fn); } };
  globalThis.matchMedia = (q) => {
    const kind = q.includes(',') ? 'phone' : q.includes('max-width') ? 'narrow' : 'side';      // the three queries of phone.js: "a phone" (a list of two), "a tablet or a narrow window" (it has a widest width) and "a phone on its side"
    const m = { fns: [], get matches() { return kind === 'phone' ? screen === true || screen === 'side' : screen === kind; }, addEventListener: (_, fn) => m.fns.push(fn) }; mqs.push(m); return m;
  };
  return { body, node: (cls = '', tag = 'div') => { const n = new MiniNode(tag); n.className = cls; return n; }, phone(v) { screen = v; for (const m of mqs) for (const fn of m.fns) fn(); }, touch: (target) => { for (const fn of on.document.pointerdown || []) fn({ target }); } };
}
