// How a game reaches its room's relay. Every transport has the same shape:
//   open(), send(obj), close(), and the callbacks onopen(), onmessage(obj),
//   onclose(reason).
//
// - WsTransport: a WebSocket (the online server, and the test relay).
// - LanTransport: the Android app's Wi-Fi play (android/.../Lan.java). The
//   phone that hosts runs the relay itself; the others connect to it over the
//   local network. The connection lives in the app, not in the page, so it
//   survives the page being reloaded (a new map in the lobby).

export class WsTransport {
  constructor(url) { this.url = url; this.ws = null; this.onopen = this.onmessage = this.onclose = null; }
  open() {
    let ws;
    try { ws = new WebSocket(this.url); } catch { setTimeout(() => this.onclose && this.onclose('net'), 0); return; }
    this.ws = ws;
    ws.onopen = () => { if (this.ws === ws && this.onopen) this.onopen(); };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (this.onmessage) this.onmessage(m);
    };
    ws.onclose = () => { if (this.ws === ws) { this.ws = null; if (this.onclose) this.onclose('net'); } };
    ws.onerror = () => {};
  }
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { const ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch { /* gone */ } }
}

/** the Android app's Wi-Fi play (null outside the app) */
export const lan = (typeof window !== 'undefined' && window.AndroidLan) || null;

// Events from the app arrive in window.__lan({e, ...}); the transport and the
// room finder share them.
const lanListeners = new Set();
if (lan) window.__lan = (ev) => { for (const f of [...lanListeners]) f(ev); };
export function onLan(f) { lanListeners.add(f); return () => lanListeners.delete(f); }

export class LanTransport {
  /** how: { host: { name, map } } or { join: { ip, port } } */
  constructor(how) { this.how = how; this.off = null; this.onopen = this.onmessage = this.onclose = null; }
  open() {
    this.off = onLan((ev) => {
      if (ev.e === 'open') { if (this.onopen) this.onopen(); }
      else if (ev.e === 'msgs') { for (const m of ev.list || []) if (this.onmessage && m && typeof m === 'object') this.onmessage(m); }
      else if (ev.e === 'close') { this.drop(); if (this.onclose) this.onclose(ev.why || 'net'); }
      else if (ev.e === 'err' && (ev.code === 'join' || ev.code === 'port')) { this.drop(); if (this.onclose) this.onclose(ev.code); }
    });
    // after a page reload the app is still connected: carry on
    let st = {};
    try { st = JSON.parse(lan.status()) || {}; } catch { /* old app */ }
    if (st.connected) { setTimeout(() => this.onopen && this.onopen(), 0); return; }
    if (this.how.host) lan.host(this.how.host.name || '', this.how.host.map || '');
    else lan.join(this.how.join.ip, this.how.join.port | 0);
  }
  send(m) { lan.send(JSON.stringify(m)); }
  close() { this.drop(); lan.leave(); }
  drop() { if (this.off) { this.off(); this.off = null; } }
}
