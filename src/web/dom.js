// The one DOM helper the client builds its interface with. It was copied into eight modules, each copy a little
// different (one without `dataset`, one flattening only one level), which is how they drift apart; this is their union.
/** el('button', { class, text, dataset, onclick, ...attributes }, ...children) -> HTMLElement. null, undefined and false
 *  are skipped, for both attributes and children, so a condition can be written inline; a child that is not a node
 *  becomes text. */
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
export const SVG_NS = 'http://www.w3.org/2000/svg';
/** The same, for SVG elements (their attributes need the namespace). */
export const sv = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
};
