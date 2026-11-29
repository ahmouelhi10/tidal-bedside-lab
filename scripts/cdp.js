// Headless Chrome over the DevTools protocol with no dependency (Node's built-in WebSocket): finding the browser, a protocol
// connection and a timeout helper. Shared by the smoke test (scripts/smoke.js) and the live check (scripts/live-check.js).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const win = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
  const mac = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];
  for (const p of process.platform === 'win32' ? win : process.platform === 'darwin' ? mac : []) if (fs.existsSync(p)) return p;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try { return execFileSync('which', [name], { encoding: 'utf8' }).trim() || null; } catch { /* not installed */ }
  }
  return null;
}

export /** A DevTools-protocol connection: send(method, params, sessionId) -> result; on(method, fn) for events. */
function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl), pending = new Map(), handlers = new Map(); let id = 0;
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else if (msg.method) for (const fn of handlers.get(msg.method) || []) fn(msg.params, msg.sessionId);
  };
  return {
    ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('DevTools connection failed')); }),
    send: (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); }),
    on: (method, fn) => { (handlers.get(method) || handlers.set(method, []).get(method)).push(fn); },
    close: () => ws.close(),
  };
}

export const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out: ${what}`)), ms).unref())]);
