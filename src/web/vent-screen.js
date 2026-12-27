// The screen of the anaesthesia machine (gl/furniture.js, scene.js): what the ventilator is set to, and the pressure, flow and
// volume curves of two breaths, computed by the same engine functions as the Mechanics panel. It draws on a small 2D canvas, so
// the machine never shows a number that is not the patient's.
const LANES = [['p', '#ffc23d', 'Paw'], ['f', '#4cc3ff', 'V̇'], ['v', '#3ee08f', 'V']];

/** What the screen says: { on, mode, rows: [label, value, unit][] }. words: { rr, peep, standby } in the learner's language. */
export function ventReadout(p, on, words) {
  const v = p.vent; if (!on) return { on: false, mode: words.standby, rows: [] };
  return { on: true, mode: 'VC', rows: [['VT', String(Math.round(v.vt)), 'mL'], [words.rr, String(Math.round(v.rate)), '/min'], [words.peep, String(Math.round(v.peep ?? 0)), 'cmH₂O'], ['FiO₂', String(Math.round((v.fio2 ?? 0.21) * 100)), '%']] };
}
/** Draw it on the 2D context g (W x H pixels). eng: { mechanics, waveAt } from the engine. cycles: which breath it is, and how far
 *  into it: the scene's clock, so the curves move with the chest and the bellows. */
export function drawVent(g, W, H, p, on, eng, words, cycles = p.t * p.vent.rate / 60) {
  const r = ventReadout(p, on, words), cols = Math.round(W * 0.66), m = on && eng ? eng.mechanics(p) : null;
  g.fillStyle = '#04080a'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left';
  if (!r.on) { g.fillStyle = '#7f939b'; g.font = `600 ${Math.round(H * 0.13)}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(r.mode, W / 2, H / 2); return r; }
  g.fillStyle = '#16323a'; g.fillRect(cols, 0, 2, H);
  r.rows.forEach(([label, value, unit], i) => {
    const y = H * (i + 0.5) / 4; g.fillStyle = '#8fb3bd'; g.font = `${Math.round(H * 0.07)}px system-ui, sans-serif`; g.fillText(`${label}  ${unit}`, cols + 8, y - H * 0.075);
    g.fillStyle = '#eaf6f8'; g.font = `bold ${Math.round(H * 0.135)}px system-ui, sans-serif`; g.fillText(value, cols + 8, y + H * 0.04);
  });
  if (!m) return r;
  // the flow's lane must hold the start of expiration, which is faster than the breath in
  const span = 2 * (m.ti + m.te), now = (cycles % 2) * span / 2, top = { p: Math.max(20, m.ppeak * 1.2), f: Math.max(30, 1.15 * m.flow, -1.15 * eng.waveAt(m, m.ti + 1e-6).f), v: Math.max(300, m.vt * 1.2) };
  LANES.forEach(([k, col, name], i) => {
    const y0 = i * H / 3, h = H / 3 - 8, base = k === 'f' ? y0 + H / 6 : y0 + H / 3 - 4, sc = (k === 'f' ? h / 2 : h) / top[k];
    g.strokeStyle = '#1d3b43'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, base); g.lineTo(cols, base); g.stroke();
    g.fillStyle = col; g.font = `${Math.round(H * 0.07)}px system-ui, sans-serif`; g.fillText(name, 5, y0 + H * 0.05);
    g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath();
    for (let x = 0; x <= cols - 4; x += 3) { const s = x / cols * span; if (s > now) break; const y = base - eng.waveAt(m, s)[k] * sc; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  });
  return r;
}
