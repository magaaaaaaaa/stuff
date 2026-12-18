# Round Feel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make each answered question feel like an event (a staged rarity reveal with sound), without changing scoring or server code.

**Architecture:** Client-only changes in `game/app/src`. A pure timing helper drives a staged reveal in the "scored" phase; a tiny Web Audio synth (no audio files) plays cues; one new boolean setting turns sound off. Server, API, matcher and DB are untouched.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Vitest (jsdom available), Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-17-rarity-daily-mvp-design.md` (game rules) plus the user-requested "what makes it pleasant" analysis, summarised in Global Constraints below. Five levels stay (user decision); no copying of any other game's look, names or copy.

## Global Constraints

- Levels stay exactly five: obvious/solid/rare/deep/gem = 10/30/60/85/100. No scoring, API, DB or server change.
- All player-facing copy lives in `src/brand/brand.ts` (placeholders the branding team will replace). Russian.
- Reveal duration by reached level (total, before the result card settles): miss 0 ms (instant soft card), obvious 900 ms, solid 1500 ms, rare 2200 ms, deep 3000 ms, gem 4000 ms. Steps: one rung per level passed, evenly spaced, gem gets an extra 600 ms hold before its rung lights.
- Any click/tap on the scored section, or Enter/Space, skips straight to the final state. The Next/Finish button is present and usable from the start (pressing it during the reveal just moves on).
- With reduce motion (setting `reduceMotion` or `prefers-reduced-motion: reduce`) the final state shows instantly; sounds still play only the final cue.
- The level colour of the player's answer is visible from the first frame (answer chip in level colour); the level name, characterful line and final points appear when the climb ends. Points count up visually during the climb.
- Accessibility: the element with `data-testid="scored-points"` always contains the final points text from the first render (it may be visually hidden); the animated counter is `aria-hidden`. `aria-live` announces only the final result once, not every frame.
- Miss ("Время вышло" / no answer): grey, calm, never red; copy `brand.t.timeUp` plus `brand.t.points(0)` and a gentle line `brand.missLine`.
- Timer: in the answer phase, when remaining time ≤ 5000 ms, `.countdown` gets `data-urgent="1"`; CSS turns text and bar red (`--danger`, add if absent, colourblind-safe value under `html[data-colorblind="1"]`) and adds a soft inset vignette on `.page`/round container. No red in preview.
- Sound: on by default, new setting `sound: boolean` (default `true`) in `Settings`, label `brand.t.settingSound` «Звук». A visible mute toggle button in the round header (aria-pressed, labels `brand.t.soundOn`/`brand.t.soundOff`). Synth via Web Audio created lazily on first user gesture; if `AudioContext` is unavailable, all calls are silent no-ops. Cues: `submit` (short click), `rung(i)` (rising tone, pitch up per rung), `tick` (each of the last 5 seconds), `gem` (major chord), `miss` (soft low tone). No audio files, no new dependencies.

## Review Focus

1. Player presses Next mid-reveal → next question opens normally, no stray timers/sounds firing on the next question (cleanup on unmount/slot change).
2. Reload during the scored phase → shows the final state instantly (no replay of the climb from a restored run), and nothing crashes.
3. Browser without Web Audio or with autoplay blocked → game fully works, silent.
4. Last question → Finish during reveal still finishes once (no double finish).
5. Existing e2e (`e2e/play.spec.ts`) keeps passing without forcing reduce motion.

---

### Task 1: Staged reveal, level lines, soft miss, urgent timer

**Files:**
- Create: `src/lib/revealTiming.ts`, `src/lib/revealTiming.test.ts`
- Create: `src/components/ScoredReveal.tsx`
- Modify: `src/components/QuestionRound.tsx` (scored branch renders `<ScoredReveal …/>`), `src/components/Countdown.tsx`, `src/components/LevelLadder.tsx` (accept `litCount` so the parent controls how many rungs are lit; default = all up to reached), `src/brand/brand.ts`, `src/app/globals.css`, `src/brand/brand.test.ts` if it checks key sets.

**Interfaces:**
- Produces: `revealSchedule(level: Level | null): { steps: number[]; totalMs: number }` — `steps[k]` is the ms offset at which rung k (0 = obvious) lights; length = index of level + 1; `[]`/0 for null.
- Produces: `brand.levelLines: Record<Level, string>` (one short characterful placeholder line per level, e.g. gem «Такое вспомнит один из многих»), `brand.missLine: string`.
- Produces: `ScoredReveal` props `{ result: QResult | undefined; animate: boolean; onDone?: () => void; onRung?: (i: number) => void; children: ReactNode }` (children = Next/Finish button). `animate` is false when reduce motion is on or the run was restored from storage already in "scored" (QuestionRound decides; track "scored in this mount" with a ref set when the submit/timeout handler moves the run to scored).

- [ ] Step 1: tests in `revealTiming.test.ts`: `revealSchedule(null)` → `{steps:[],totalMs:0}`; obvious → 1 step, totalMs 900; gem → 5 steps, totalMs 4000, last step ≥ previous + 600; steps strictly increasing and ≤ totalMs for every level.
- [ ] Step 2: run `npx vitest run src/lib/revealTiming.test.ts` → FAIL. Implement. → PASS.
- [ ] Step 3: build `ScoredReveal` + wire into QuestionRound; skip on click/Enter/Space; timers cleared on unmount.
- [ ] Step 4: Countdown `data-urgent`; CSS for urgent, miss card, answer chip colour, counter.
- [ ] Step 5: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, then e2e (`pg_ctlcluster 16 main start` first if needed; `npm run test:e2e`). All pass.
- [ ] Step 6: commit.

### Task 2: Sound and mute

**Files:**
- Create: `src/client/sound.ts`, `src/client/sound.test.ts`
- Modify: `src/client/settings.ts` (+`sound`), `src/components/SettingsPanel.tsx` (row), `src/components/QuestionRound.tsx` (mute button in header; cues on submit, rung, last-5-s ticks once per second, gem/miss at end), `src/brand/brand.ts`, `src/app/globals.css`.

**Interfaces:**
- Consumes: `ScoredReveal`'s `onRung`/`onDone`, Countdown's urgent threshold (5000 ms).
- Produces: `createSound(getCtx?: () => AudioContext | null): { play(cue: Cue, i?: number): void; unlock(): void }`, `type Cue = "submit" | "rung" | "tick" | "gem" | "miss"`, and a pure `cueNotes(cue: Cue, i?: number): { freq: number; startMs: number; durMs: number }[]` used by `play`.

- [ ] Step 1: tests: `cueNotes("rung", i)` frequency strictly increases with i; `cueNotes("gem")` has ≥ 3 notes; `createSound(() => null).play("gem")` does not throw; `parseSettings(null).sound === true`; stored `{"sound":false}` parses to false.
- [ ] Step 2: run → FAIL. Implement → PASS.
- [ ] Step 3: wire cues and mute button; `play` is a no-op when `settings.sound` is false; ticks don't double-fire on re-render (track last ticked second in a ref).
- [ ] Step 4: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run test:e2e`. All pass.
- [ ] Step 5: commit.
