# Puffer Party Recorder

A browser userscript that writes down every category that comes up while **you** play
Puffer Party on krillion.io. It also records the answers people give and the rarity tier each one got.

It only listens. It never types an answer, clicks anything or sends anything to the game.
You play the games yourself, the same as always.

## Install (once)

1. Install the **Tampermonkey** or **Violentmonkey** extension in Chrome, Edge or Firefox.
   - In Chrome and Edge, turn on **Allow user scripts** for the extension (Extensions → Tampermonkey → Details).
2. Open the extension's dashboard → **Create a new script**. Delete the template,
   paste in everything from [`puffer-party-recorder.user.js`](puffer-party-recorder.user.js), and save.
3. Reload krillion.io.

## Use

1. Go to Puffer Party and join or host a room the usual way.
2. A small **Recording questions** box appears in the bottom-right corner.
3. Tick the game's own **AUTO-JOIN** box next to the room info. You'll then be put into the
   next game in the same room automatically, and you can keep playing.
4. Once you're out of a game, stay in the room. The recorder keeps writing down new
   categories and answers while you watch.
5. When you're done, click **Export CSV** or **Export JSON**.

Everything is saved in the browser, so it's kept across reloads and across rooms until you click **Clear**.

### What you get

- **CSV**: one row per distinct question, with how many times it came up, when it first
  appeared, and every answer seen (`answer (tier xcount)`).
- **JSON**: the full log: every round, every passed answer with its tier, and every
  rejected answer with the reason (repeat, and so on).

From the browser console you can also run `ppRecorder.exportCsv()`, `ppRecorder.exportJson()`
or `ppRecorder.data()`.

## Test

```bash
node test/recorder.test.js
```

The test runs offline against a fake room and checks that questions, answers and rejects
are recorded without duplicates, that the game still gets every message, and that the
recorder never sends anything.

## Note

Use what you record to study how categories are designed. Don't copy them into another game.
