# Rarity Daily (working title) — MVP design

Date: 2026-12-17
Status: approved 2026-12-17
Background research: `reports/Krillion game mechanics teardown.md` and `research_notes/Krillion game mechanics teardown/`

## 1. Intent

Krillion (krillion.io) is a hugely popular English-language daily game in which rarer correct answers score more. Russian speakers can't play it because of the language. We are building an **original Russian-language website game with the same mechanics and game design** for well-read Russian speakers in Russia, Kazakhstan, the rest of the CIS and abroad.

The game is for **well-read people, not a "Russia-only" quiz**. Questions cover world knowledge ("Назовите штат США") as much as Russian and CIS culture ("Назовите персонажа советского мультфильма"). Rarity reflects what a *well-read Russian-speaking adult* knows. That differs from what an American knows, which is why Krillion's rarity levels can't simply be translated.

## 2. Goals, non-goals, anti-goals

**Goals (MVP)**
- A free daily round: 7 questions × 25 seconds, rarity-scored, the same for everyone, resetting at midnight Astana time (UTC+5).
- A results screen that makes the round feel shared: score, percentile, score chart, "N players gave this answer", the full answer reveal after finishing, and share text.
- Local stats: streak, games played, average, best score, and streak-milestone unlock slots.
- One free practice round (Krillion's free "Endless Dive #1" equivalent).
- A content pipeline: **AI drafts questions and answer lists; the team edits and approves them** in an editor tool; approved rounds are scheduled by date.
- Russian-aware answer checking: word forms, ё/е, Latin input and wrong keyboard layout, typos — without the "type a common name, get corrected into a 100-point answer" exploit Krillion suffered.

**Non-goals (later add-ons)**
- Multiplayer (hot-potato mode, ratings, rooms), the next phase.
- Anything Krillion charges for: unlimited rounds beyond the practice round, the archive of past days, paid themed packs, ad removal. No payments in the MVP.
- Sign-in, Friends and cross-device sync. Krillion's Friends is free, but it needs accounts. I'm deferring it because accounts bring the personal-data obligations of 152-FZ and a Russian-hosted user database. This is my call; easy to reverse later.
- Telegram, VK or MAX mini-apps. This is a website only.
- Branding: name, logo, art, colours, tier and rank names, and the score metaphor all come from the team. The MVP ships with neutral placeholders designed to be swapped.

**Anti-goals (would make it a failure even if it works)**
- Looking like Krillion: no ocean, depth, krill or fish, no pixel-art sea, none of their tier names, question texts or answers.
- Answer checking that rejects obvious correct answers or can be gamed into high scores.
- Russia-only trivia that bores well-read players, or political questions and answers.
- Storing personal data abroad. The MVP keeps no names, emails or phone numbers at all.

## 3. Constraints

- **Language:** all player-facing text in Russian. Questions, answers and checking are Russian; foreign names are written the way Russian speakers write them ("Делавэр", "Нью-Гэмпшир"), with common variants as aliases.
- **Law:** 152-FZ (Russian personal data stored in Russia) and Kazakhstan's data-storage rules. The MVP is anonymous: a random device ID in the browser, IP addresses only as salted hashes for rate limiting, and guest answers not stored beyond per-answer counts. Before launch, a Russian lawyer should confirm that a pseudonymous device ID is acceptable.
- **Access:** the site must load in Russia without a VPN. Cloudflare and some foreign hosts are throttled there, so production runs on a Russian or Kazakh VPS (a provider such as Selectel, Timeweb or Yandex Cloud; the team picks). The app has to be portable, packaged as a Docker container with plain Postgres.
- **No politics** in questions, answers, gem notes or anything else shown to players.
- **Content volume:** a year of dailies is 2,555 questions. Launch needs at least **30 days of approved rounds in the buffer** (210 questions) plus the practice round, and the editor tool must make editing one question take minutes, not hours.

## 4. Approaches considered

**A. Next.js on Vercel + Supabase** (both already connected to this account). Fastest to start. But Vercel and Supabase are foreign hosts whose availability from Russia is unreliable, and they put us on vendor-specific features we'd have to unpick to move to Russian hosting.

**B. A Python backend (FastAPI + pymorphy3) with a separate frontend.** It gives the best Russian morphology at runtime, but it means two apps, two deploys and two languages for a small team.

**C. One portable TypeScript app (Next.js, self-hosted in Docker) + Postgres, with Russian morphology done at content-build time.** *(Chosen.)*
- When an answer list is approved, a Python script (pymorphy3) expands every answer into all its word forms and stores them as lookup keys.
- At play time the server normalises the guess and does a lookup plus a careful typo check. No morphology runs at request time, so the game stays a single TypeScript app.
- It runs the same locally, on a dev host and on a Russian VPS.

Refinement after review (my call): the **player-facing path is TypeScript only**. The editor tool needs the word-form expansion live (its "test a guess" box must reflect the list as it's being edited), so production also runs a **small Python sidecar container** (pymorphy3) that the editor calls. Players never touch it.

Why C: it keeps runtime simple and fast, keeps hosting portable for the Russian launch, and puts the language difficulty where we can test it hardest: in the content build, against each question's closed answer list.

## 5. The design

### 5.1 The daily round (player view)

1. **Home:** today's round number, a "Play" button, the countdown to the next round, and the logbook (streak, played, average, best). On a first visit, a one-screen "how to play" explains: 7 questions, 25 seconds each, rarer correct answers score more.
2. **Each question:** the text shows with a **3-second preview**, then a **25-second clock**. There's one free-text box: no autocomplete, no choices.
   - **Unlimited guesses** while the clock runs. A rejected guess shows a short "not on the list, try again" and costs only time.
   - The **first accepted answer locks the question**. No skip.
   - If the guess is close to a listed answer, the game shows **"Did you mean «X»? Press Enter to confirm or edit"**. This setting is on by default.
   - **At timeout, whatever is in the box is submitted** and scored if it matches. An empty box scores 0.
   - After an answer the game shows the matched answer, its rarity level animating up the level ladder, and the points. The player presses "Next" to continue; there's no clock between questions.
3. **Rarity levels and points** (placeholder names; the team renames them):

   | Level | Points | Rule of thumb |
   |---|---|---|
   | Obvious («Очевидно») | 10 | The answers almost everyone gives (3–12 for a closed list; up to ~20% of an open set such as words) |
   | Solid («Крепко») | 30 | Mainstream, a few dozen |
   | Rare («Редко») | 60 | Genuinely uncommon |
   | Deep cut («Глубоко») | 85 | The long tail and the default for everything else listed |
   | Gem («Жемчужина») | 100 | Exactly one per question, rare *and* fun, with a one-line note |

   **Five levels only.** Krillion's 15-point "Too clever" level is deliberately left out (team decision). A well-known "obscure" pick simply gets Solid or Obvious.

   The total is 0–700. Five **rank bands** for the total (0–150, 151–250, 251–350, 351–449, 450+) with placeholder names and one-line verdicts.
4. **One attempt per day.** Run state (current question, absolute deadlines, results) is saved in the browser, so a refresh resumes the same question without extra time, and a finished day reopens on the results.

### 5.2 Results screen

In order:
- score, rank band, round number
- a **0–700 chart** of today's scores (20 buckets of 35 points) with a "you" marker and "better than X% of today's players"
- a 7-bar chart of points per question
- the share button
- **"Answers"**, which per question shows:
  - your answer, its level and points, and "N players gave this answer"
  - tap to see the **full accepted list**: gem first with its note, then by level, then alphabetical, filterable by level, 100 at a time
- logbook, countdown to tomorrow, a 1–5 rating of today's round, and a "suggest a question" box

**Small-audience rule:** percentile and chart appear only once at least **50 players** have finished that day. Before that the screen says something like "You're one of the first N players today." This is my call; Krillion never faced the problem.

**Share text:** game name and round number, the score, then one emoji per question by level (a separate emoji for 0). **The site link is included by default.** Krillion leaves it off, but a new game needs the link more. It's plain text, so it pastes into VK, MAX, Telegram or anywhere else.

### 5.3 Logbook, streaks and settings

- **Logbook (this device only):** streak, best streak, played, average, best score.
  - A streak counts consecutive daily rounds by Astana date (UTC+5). The practice round never counts.
- **Unlock slots:** milestone unlocks at streaks of 5, 14, 30, 60, 100 and 150. Each slot is a cosmetic item whose art comes from the branding team. The MVP ships with placeholder badges and the unlock logic.
- **Settings:**
  - "Did you mean" corrections, on by default
  - reduce motion
  - colour-blind-friendly level colours
  - clear the box after a rejected guess

### 5.4 Practice round

One fixed, free 7-question practice round, using the same flow and scoring. Its percentile compares only players' first attempts. Answers typed here (not just counts) are logged for tuning rarity. That's stated on the privacy page.

### 5.5 Questions: structure and mix

Every question is **"Назовите …" + one class of things + optionally a limit** that keeps the list finite and checkable: a first or last letter, one word, "без еды", "фильм с 1000+ оценками", "столица", and so on.

Question types (a daily set mixes at least four, with at most two of one type):

| Type | Example | Typical answer source |
|---|---|---|
| Things with a filter | Назовите штат США · город на букву «К» · фильм про космос | Datasets: Wikidata, geography, film lists |
| Property of an object | Назовите что-то полосатое · что-то, что бывает в подъезде | AI draft + editor judgement |
| Word game | Слово, которое оканчивается на «-ёнок» | Dictionary (OpenCorpora / Wiktionary) + letter filter |
| Category or classification | Вид искусства · музыкальный инструмент | Encyclopedia categories |
| Specialist topic | Шахматный термин · химический элемент · футбольная позиция | Reference lists |

**Topic balance:** roughly half world knowledge (geography, science, world culture, sport, history without politics), and half Russian-language and CIS culture (Soviet and Russian cinema and cartoons, literature, food, everyday life), plus wordplay. No politics, no war, no current events, no living politicians.

**Rarity calibration** is for "a well-read Russian-speaking adult".
- For named things, **Russian Wikipedia page views** (or the size of the article in Russian) are the main familiarity signal, plus AI judgement, plus the editor.
- For example, among US states Калифорния, Техас and Нью-Йорк are Obvious, Делавэр is Rare and Северная Дакота a Deep cut. The gem is whatever the editor finds most fun.
- Levels are assigned **by exception**: the editor picks the handful of Obvious (a larger band for open sets such as words), the few dozen Solid, and a Rare band, and everything else listed defaults to Deep cut.

### 5.6 Content pipeline and editor tool

**Data per question:**
- id, question text, type, limit, source notes, status (draft → in review → approved → scheduled), version
- answers: canonical form, aliases, level, gem note (gem only)
- generated match keys (see 5.7)

**Drafting.** An editor enters a question idea, or asks for N ideas of a type. The AI (Gemini, already available to this account) drafts:
- the question text and type
- the answer list, as large as the source allows, ideally hundreds to thousands
- aliases and spelling variants
- proposed levels with a short reason
- a gem candidate and note

Where a dataset exists (Wikidata via its public query service, for example), the list is built from the dataset and the AI only proposes levels. That gives fewer invented answers.

**Where drafting runs (my call, after review).** Google doesn't offer the Gemini API in Russia, so the production server can't call it. Drafting is therefore a **separate command-line drafting script** run from any machine where Gemini works (a developer laptop, this dev environment, a Kazakh host). It writes draft question files (JSON), which an editor **uploads in the editor tool** ("Import drafts").
- Everything else (editing, testing guesses, approval, the calendar, the reports inbox) lives in the production app with one database. Editors in Russia never need a VPN.
- The drafting script can later switch to a Russian model (YandexGPT, GigaChat) without touching the app.

**Editor tool** (password-protected pages inside the same app):
- **Question list** with status and filters, plus "new question" and "draft with AI".
- **Question page:**
  - answers grouped by level, with one-click level changes, add/remove answers, alias editing, and gem selection
  - a **"test a guess" box** that shows exactly what the matcher would accept, correct or reject, including near-miss warnings ("«Мэн» is one letter from «Мен»…")
  - "approve"
- **Calendar:** drag approved questions into a day's 7 slots. It warns when the mix rules are broken (fewer than 4 types, more than 2 of one type) or the buffer is under 14 days.
- **Reports inbox:**
  - players' "my answer should have counted" reports with the typed text, which give one-click "add as answer/alias"
  - suggestions from the suggestion box
- **Versioning.** Approving a change to an already-played question creates a new version. Scores already given are never changed.

### 5.7 Answer checking (the matcher)

At approval time, a Python build step (pymorphy3) turns each answer and alias into **match keys**:
- normalise: lowercase, NFC, ё→е, strip punctuation and «», hyphen = space, collapse spaces
- **all inflected forms** of each word (for multi-word answers, the forms of each word combined, capped at a sensible number)
- for people, also the surname alone *only if* the editor ticks "surname alone is enough"

At play time, the server:
1. Normalises the guess the same way. If it's in Latin letters, it also tries **transliteration** and **keyboard-layout swap** (ghbdtn → привет).
2. Looks it up in that question's key set. An exact hit means accept.
3. Otherwise runs a **typo check** against that question's keys only:
   - Damerau-Levenshtein distance: 0 typos allowed for 1–4 letters, 1 for 5–8, and 2 for 9+.
   - **The match must be unique**: two candidates at the same distance means reject.
   - Corrections into **Deep cut or Gem answers allow only 1 typo**, and never on words of 6 letters or fewer.
   - A correction is offered as "Did you mean «X»?" unless the player turned that off.
4. Rejects everything else.

**Anti-exploit test set.** Before launch and on every matcher change, a test suite runs common names, common words and random strings against every scheduled question. Any of them landing on a 60+ point answer fails the build for that question until the editor fixes it.

### 5.8 Server and data

- **All checking happens on the server.** The page receives only question texts, never answer lists.
  - Each guess goes to the server with the date, question, text, device ID and run ID.
  - The server answers with accept/reject, the canonical answer, level, points and a **signed receipt**.
  - At the end, the client sends the seven receipts. The server verifies them and returns the percentile, chart and counts.
  - Answer lists and counts are served **only to runs that have finished** that day.
- **Stored:** questions, answers and keys; scheduled days; per-answer pick counts per day; finished-run scores per day (device ID, score, receipts) for the chart; reports and suggestions; round ratings. No names, emails or phones. IPs are stored only as salted hashes for rate limiting.
- **Rate limiting** per device and per IP hash on guesses.
- **The day** switches at 00:00 Astana time (UTC+5, timezone `Asia/Almaty`, no daylight saving; team decision). That is 22:00 in Moscow and 19:00 UTC.
- **Capacity target (my call):** **50,000 players a day on one VPS**. That means a midnight spike of up to ~500 guesses per second, verified by a load test before launch. To get there:
  - today's questions and answer keys are held in memory
  - pick counts and rate-limit counters go up in memory and are written to Postgres in batches every few seconds
  - the score chart is recomputed at most every 30 seconds

  Growing past that means adding Redis and more app instances. That's not needed for the MVP, but nothing in the design should block it.
- **Enforcement:**
  - the server enforces the 25-second deadline, with a 1.5-second grace period for network lag
  - each device counts once per day toward the chart
  - an unconfirmed correction in the box at timeout is accepted
  - with "Did you mean" turned off, corrections apply silently
- **Stack:**
  - Next.js (TypeScript) app with player pages, API and editor in one
  - Postgres via a portable query layer
  - a Python sidecar (pymorphy3) for match keys, used by the editor
  - a Python drafting script (Gemini) and dataset imports, run outside production
  - Docker Compose: app + sidecar + Postgres
- **Deploy:** Docker Compose on a Russian/Kazakh VPS for production; anything convenient for development.

### 5.9 Branding hooks

Everything brand-specific sits in one theme file and one text file:
- colours, fonts and logo
- level names, emoji and colours
- rank band names and verdicts
- the score metaphor: plain points by default; the team can add one, as long as it isn't depth
- unlock-slot art
- share-text template

The MVP ships with a deliberately plain look so the brand can be dropped in without rework.

## 6. Left to the builder

- Exact page layouts and animations, within the flow above.
- The database schema and API shapes, within 5.8.
- The cap on multi-word inflection combinations; the signing method for receipts.
- The Gemini prompt wording for drafting, as long as it outputs the per-question data in 5.6.
- Which dataset imports to build first. Suggested: US states, world countries and capitals, Russian cities, chemical elements, Soviet cartoons from Wikidata.

## 7. Open items for the team (not blocking the build)

- Name, brand, art, level and rank names.
- Production host choice and a domain (a .ru or neutral domain).
- A legal check of the anonymous-ID approach under 152-FZ and Kazakhstan's law.
- Who the editors are, and the target of 30 approved days before launch.
