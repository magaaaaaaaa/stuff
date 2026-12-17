// ==UserScript==
// @name         Puffer Party Recorder
// @namespace    stuff.puffer-party-recorder
// @version      1.0.0
// @description  Writes down every category (and the answers people give) while YOU play Puffer Party. Read-only: it never sends anything to the game.
// @match        https://krillion.io/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STORE_KEY = 'ppRecorder.v1';
  const ROOM_WS = /^wss:\/\/party\.krillion\.io\/rooms\/([^/]+)\/ws/;

  // ---------------------------------------------------------------- storage

  function emptyStore() {
    return { version: 1, questions: [], answers: [], rejects: [], seen: {} };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.version === 1) return s;
    } catch (_) { /* fall through */ }
    return emptyStore();
  }

  let store = load();
  let saveTimer = null;

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) { /* quota */ }
      renderPanel();
    }, 150);
  }

  // Remember what we already wrote down, so snapshots and reconnects
  // never create duplicates.
  function once(key) {
    if (store.seen[key]) return false;
    store.seen[key] = 1;
    return true;
  }

  // ---------------------------------------------------------------- recording

  // Per game: the category texts we know (by index) and the category in play.
  const games = new Map();

  function gameState(gameId) {
    let g = games.get(gameId);
    if (!g) { g = { texts: new Map(), current: null }; games.set(gameId, g); }
    return g;
  }

  // A game is one round of passing until someone wins; the room keeps
  // its code across games, so key on both the game id and number.
  function gameKey(meta) {
    return `${meta.gameId || 'unknown'}#${meta.gameNumber ?? 0}`;
  }

  function recordQuestion(room, meta, category) {
    if (!category || !category.text) return;
    const gameId = gameKey(meta);
    gameState(gameId).texts.set(category.index, category.text);
    if (!once(`q|${gameId}|${category.index}`)) return;
    store.questions.push({
      text: category.text,
      room,
      gameId: meta.gameId ?? null,
      gameNumber: meta.gameNumber ?? null,
      index: category.index,
      seenAt: new Date().toISOString(),
    });
    save();
  }

  function recordEvent(room, meta, ev) {
    const gameId = gameKey(meta);
    const g = gameState(gameId);
    if (ev.kind === 'category') { g.current = ev.index; return; }
    if (ev.seq == null || !once(`e|${gameId}|${ev.seq}`)) return;

    const question = g.texts.get(g.current) || '';
    if (ev.kind === 'pass' && ev.answer) {
      store.answers.push({
        question, categoryIndex: g.current, answer: ev.answer, tier: ev.tier ?? null,
        room, gameId: meta.gameId ?? null, gameNumber: meta.gameNumber ?? null, at: ev.at ?? null,
      });
      save();
    } else if (ev.kind === 'reject' && ev.text) {
      store.rejects.push({
        question, categoryIndex: g.current, text: ev.text, why: ev.why ?? null,
        room, gameId: meta.gameId ?? null, gameNumber: meta.gameNumber ?? null, at: ev.at ?? null,
      });
      save();
    }
  }

  // Mirror of the room state we need: game meta, the current category, events.
  const rooms = new Map();

  function handleMessage(room, raw) {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch (_) { return; }
    if (!msg || typeof msg !== 'object') return;

    let meta = rooms.get(room) || {};
    let category = null;
    let events = [];

    if (msg.t === 'snap' && msg.room) {
      meta = { gameId: msg.room.gameId, gameNumber: msg.room.gameNumber };
      category = msg.room.category;
      events = msg.room.events || [];
    } else if (msg.t === 'patch' && msg.patch) {
      const set = msg.patch.set || {};
      if ('gameId' in set) meta = { ...meta, gameId: set.gameId };
      if ('gameNumber' in set) meta = { ...meta, gameNumber: set.gameNumber };
      if ('category' in set) category = set.category;
      events = msg.patch.eventsAll || msg.patch.events || [];
    } else {
      return;
    }
    rooms.set(room, meta);

    // The category text first, so answers that follow can be tied to it.
    if (category) recordQuestion(room, meta, category);
    const sorted = [...events].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
    for (const ev of sorted) recordEvent(room, meta, ev);
    if (category) gameState(gameKey(meta)).current = category.index;
  }

  // ---------------------------------------------------------------- listening

  // Wrap WebSocket so we get a copy of what the room sends. We only ever
  // add a 'message' listener; nothing is sent and nothing is changed.
  const NativeWebSocket = window.WebSocket;
  class RecordingWebSocket extends NativeWebSocket {
    constructor(url, protocols) {
      super(url, protocols);
      const m = ROOM_WS.exec(String(url));
      if (m) {
        const room = decodeURIComponent(m[1]);
        showPanel();
        this.addEventListener('message', (e) => {
          try { handleMessage(room, e.data); } catch (err) { console.warn('[pp-recorder]', err); }
        });
      }
    }
  }
  window.WebSocket = RecordingWebSocket;

  // ---------------------------------------------------------------- export

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function stamp() { return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'); }

  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  // One row per distinct question, with how often it came up and every answer seen.
  function questionsCsv() {
    const byText = new Map();
    for (const q of store.questions) {
      const row = byText.get(q.text) || { text: q.text, times: 0, first: q.seenAt, answers: new Map() };
      row.times++;
      byText.set(q.text, row);
    }
    for (const a of store.answers) {
      const row = byText.get(a.question);
      if (!row) continue;
      const key = a.answer.trim().toLowerCase();
      const ans = row.answers.get(key) || { answer: a.answer, tier: a.tier, count: 0 };
      ans.count++;
      row.answers.set(key, ans);
    }
    const lines = ['question,times_seen,first_seen,answers (tier x count)'];
    for (const r of byText.values()) {
      const answers = [...r.answers.values()]
        .sort((x, y) => y.count - x.count)
        .map((a) => `${a.answer} (${a.tier || '?'} x${a.count})`)
        .join('; ');
      lines.push([r.text, r.times, r.first, answers].map(csvCell).join(','));
    }
    return lines.join('\n') + '\n';
  }

  function distinctQuestionCount() {
    return new Set(store.questions.map((q) => q.text)).size;
  }

  // ---------------------------------------------------------------- panel

  let panel = null;

  function showPanel() {
    if (panel) return;
    const mount = () => {
      if (panel || !document.body) return;
      panel = document.createElement('div');
      panel.id = 'pp-recorder';
      panel.style.cssText = [
        'position:fixed', 'right:12px', 'bottom:12px', 'z-index:2147483647',
        'background:rgba(7,27,45,.92)', 'color:#e4f4ff', 'border:1px solid #527b91',
        'border-radius:10px', 'padding:8px 10px', 'font:12px/1.4 system-ui,sans-serif',
        'box-shadow:0 4px 16px rgba(0,0,0,.4)', 'max-width:260px',
      ].join(';');
      panel.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;font-weight:600">
          <span style="width:8px;height:8px;border-radius:50%;background:#ff5a5a;display:inline-block"></span>
          Recording questions
          <button data-act="min" title="Minimise" style="margin-left:auto">–</button>
        </div>
        <div data-body>
          <div data-stats style="margin:6px 0"></div>
          <div data-last style="margin:0 0 6px;opacity:.8;font-style:italic"></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button data-act="csv">Export CSV</button>
            <button data-act="json">Export JSON</button>
            <button data-act="clear">Clear</button>
          </div>
        </div>`;
      for (const b of panel.querySelectorAll('button')) {
        b.style.cssText = 'background:#12324d;color:#e4f4ff;border:1px solid #527b91;border-radius:6px;padding:2px 8px;cursor:pointer;font:inherit';
      }
      panel.addEventListener('click', (e) => {
        const act = e.target && e.target.getAttribute && e.target.getAttribute('data-act');
        if (act === 'csv') download(`puffer-party-questions-${stamp()}.csv`, questionsCsv(), 'text/csv');
        if (act === 'json') download(`puffer-party-log-${stamp()}.json`, JSON.stringify(store, null, 2), 'application/json');
        if (act === 'clear' && confirm('Delete every recorded question and answer?')) {
          store = emptyStore(); games.clear();
          try { localStorage.removeItem(STORE_KEY); } catch (_) { /* ignore */ }
          renderPanel();
        }
        if (act === 'min') {
          const body = panel.querySelector('[data-body]');
          body.style.display = body.style.display === 'none' ? '' : 'none';
        }
      });
      document.body.appendChild(panel);
      renderPanel();
    };
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount, { once: true });
  }

  function renderPanel() {
    if (!panel) return;
    panel.querySelector('[data-stats]').textContent =
      `${distinctQuestionCount()} questions · ${store.questions.length} rounds · ${store.answers.length} answers`;
    const last = store.questions[store.questions.length - 1];
    panel.querySelector('[data-last]').textContent = last ? `Last: ${last.text}` : 'Waiting for the first category…';
  }

  // Handy from the browser console too.
  window.ppRecorder = {
    data: () => store,
    csv: questionsCsv,
    exportCsv: () => download(`puffer-party-questions-${stamp()}.csv`, questionsCsv(), 'text/csv'),
    exportJson: () => download(`puffer-party-log-${stamp()}.json`, JSON.stringify(store, null, 2), 'application/json'),
  };
})();
