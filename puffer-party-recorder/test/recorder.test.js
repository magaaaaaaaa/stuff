// Offline test: fakes krillion.io/party/TEST and a room WebSocket that sends
// the same message shapes Puffer Party uses (snap / patch with events), then
// checks what the recorder wrote down. Nothing here talks to the real game.
//
//   node test/recorder.test.js
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const userscript = fs.readFileSync(path.join(__dirname, '..', 'puffer-party-recorder.user.js'), 'utf8');

// Installed before the userscript, standing in for the browser's WebSocket.
function fakeWebSocket() {
  class FakeWS extends EventTarget {
    constructor(url) {
      super();
      this.url = url;
      this.readyState = 1;
      this.sent = [];
      window.__sockets = (window.__sockets || []).concat(this);
    }
    send(d) { this.sent.push(d); }
    close() {}
    deliver(obj) {
      const e = new MessageEvent('message', { data: JSON.stringify(obj) });
      if (this.onmessage) this.onmessage(e);
      this.dispatchEvent(e);
    }
  }
  FakeWS.OPEN = 1;
  window.WebSocket = FakeWS;
}

const cat = (index, text) => ({ index, text, threshold: 8, accepted: 0 });
const ev = (seq, kind, extra) => ({ seq, at: 1000 + seq, kind, ...extra });

const messages = [
  // Joined mid-game: category 1 is in play, two answers already passed.
  { t: 'snap', room: {
    code: 'TEST', version: 1, phase: 'round', gameId: 'g1', gameNumber: 1,
    category: cat(1, 'Name something in an aerosol can'),
    events: [
      ev(1, 'start', { holderId: 'a' }),
      ev(2, 'category', { why: 'start', index: 1, holderId: 'a' }),
      ev(3, 'pass', { from: 'a', to: 'b', answer: 'Hairspray', tier: 'plankton' }),
      ev(4, 'pass', { from: 'b', to: 'c', answer: 'Fake snow', tier: 'deepcut' }),
    ],
    players: [], chat: [],
  } },
  // A reconnect sends the same snapshot again: must not duplicate anything.
  { t: 'snap', room: {
    code: 'TEST', version: 1, phase: 'round', gameId: 'g1', gameNumber: 1,
    category: cat(1, 'Name something in an aerosol can'),
    events: [
      ev(2, 'category', { why: 'start', index: 1, holderId: 'a' }),
      ev(3, 'pass', { from: 'a', to: 'b', answer: 'Hairspray', tier: 'plankton' }),
      ev(4, 'pass', { from: 'b', to: 'c', answer: 'Fake snow', tier: 'deepcut' }),
    ],
    players: [], chat: [],
  } },
  { t: 'patch', patch: { base: 1, v: 2, events: [
    ev(5, 'reject', { playerId: 'c', text: 'hairspray', why: 'repeat' }),
    ev(6, 'pass', { from: 'c', to: 'a', answer: 'Hairspray', tier: 'plankton' }),
  ] } },
  // Puffer pops: last answer of category 1 and the switch to category 2 in one patch.
  { t: 'patch', patch: { base: 2, v: 3, set: { category: cat(2, 'Name a way to cook eggs') }, events: [
    ev(7, 'pass', { from: 'a', to: 'b', answer: 'Whipped cream', tier: 'plankton' }),
    ev(8, 'pop', { playerId: 'b', livesLeft: 1 }),
    ev(9, 'category', { why: 'pop', index: 2, holderId: 'c' }),
  ] } },
  { t: 'patch', patch: { base: 3, v: 4, events: [
    ev(10, 'pass', { from: 'c', to: 'a', answer: 'Shakshuka', tier: 'deepcut' }),
  ] } },
  { t: 'ack', cid: 'x', ok: true },
  { t: 'pong' },
  // Next game in the same room (auto-join): new number, events restart at 1.
  { t: 'patch', patch: { base: 4, v: 5, set: { phase: 'round', gameNumber: 2, category: cat(1, 'Name a way to cook eggs') }, eventsAll: [
    ev(1, 'start', { holderId: 'a' }),
    ev(2, 'category', { why: 'start', index: 1, holderId: 'a' }),
    ev(3, 'pass', { from: 'a', to: 'b', answer: 'Omelette', tier: 'schooler' }),
  ] } },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html><head></head><body><h1>fake room</h1></body></html>',
  }));
  await page.addInitScript(fakeWebSocket);
  await page.addInitScript(userscript);
  await page.goto('https://krillion.io/party/TEST');

  // The game's own code would do this; a non-room socket must be ignored.
  await page.evaluate(() => {
    new WebSocket('wss://example.com/other');
    const ws = new WebSocket('wss://party.krillion.io/rooms/TEST/ws?key=k&token=t');
    ws.onmessage = () => { window.__pageGotMessages = (window.__pageGotMessages || 0) + 1; };
  });
  for (const m of messages) {
    await page.evaluate((m) => window.__sockets[1].deliver(m), m);
  }
  await page.waitForTimeout(400); // debounced save

  const store = await page.evaluate(() => JSON.parse(localStorage.getItem('ppRecorder.v1')));
  const pageGot = await page.evaluate(() => window.__pageGotMessages);
  const sent = await page.evaluate(() => window.__sockets.map((s) => s.sent.length));
  const panelText = await page.innerText('#pp-recorder');
  const csv = await page.evaluate(() => window.ppRecorder.csv());

  assert.deepStrictEqual(store.questions.map((q) => [q.text, q.gameNumber, q.index]), [
    ['Name something in an aerosol can', 1, 1],
    ['Name a way to cook eggs', 1, 2],
    ['Name a way to cook eggs', 2, 1],
  ]);
  assert.deepStrictEqual(store.answers.map((a) => [a.question, a.answer, a.tier]), [
    ['Name something in an aerosol can', 'Hairspray', 'plankton'],
    ['Name something in an aerosol can', 'Fake snow', 'deepcut'],
    ['Name something in an aerosol can', 'Hairspray', 'plankton'],
    ['Name something in an aerosol can', 'Whipped cream', 'plankton'],
    ['Name a way to cook eggs', 'Shakshuka', 'deepcut'],
    ['Name a way to cook eggs', 'Omelette', 'schooler'],
  ]);
  assert.deepStrictEqual(store.rejects.map((r) => [r.question, r.text, r.why]), [
    ['Name something in an aerosol can', 'hairspray', 'repeat'],
  ]);
  assert.strictEqual(pageGot, messages.length, 'the game itself still gets every message');
  assert.deepStrictEqual(sent, [0, 0], 'the recorder never sends anything');
  assert.match(panelText, /2 questions · 3 rounds · 6 answers/);
  assert.match(panelText, /Last: Name a way to cook eggs/);
  assert.strictEqual(csv.trim().split('\n').length, 3, 'CSV: header + 2 distinct questions');
  assert.match(csv, /Name something in an aerosol can,1,.*Hairspray \(plankton x2\)/);
  assert.match(csv, /Name a way to cook eggs,2,/);

  // Survives a page reload (stored in localStorage).
  await page.reload();
  await page.evaluate(() => new WebSocket('wss://party.krillion.io/rooms/TEST/ws?key=k&token=t'));
  await page.waitForTimeout(100);
  assert.match(await page.innerText('#pp-recorder'), /2 questions · 3 rounds · 6 answers/);

  await page.screenshot({ path: path.join(require('os').tmpdir(), 'pp-recorder-panel.png') });
  await browser.close();
  console.log('ok - recorder test passed');
  console.log(csv);
})().catch((e) => { console.error(e); process.exit(1); });
