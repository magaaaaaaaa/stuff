# Krillion (krillion.io): live-site check of game mechanics, 17 Dec 2026

> **Method (read first).** Everything here was checked directly against krillion.io on **17 Dec 2026** (Dive #155), from a fresh anonymous browser profile using Playwright/Chromium and curl. I read the FAQ, privacy page and robots/sitemap, and the menu routes as served. I played **one** Daily Dive, with deliberate test inputs: an invalid guess, a typo, and one answer typed but never submitted. I also played the **free** Endless Dive #1 once, opened Settings, My Krillion, Friends, Packs, Archive and the "No ads" modal, and watched the site's own network calls at a high level. **Nothing was bought, no exploit was tried, and nothing was automated beyond that single play-through.**
> **Limits of access.** `party.krillion.io`, the Puffer Party realtime host, is **blocked** from this sandbox, and so are Mediavine (ads) and Google Tag Manager. Puffer Party therefore **could not be played or watched live**. The Puffer Party facts below come from the FAQ and from **constants shipped in krillion.io's public client JS bundle**. Facts from the bundle are labelled **[bundle]**. Nothing from the bundle's code is reproduced: only parameter values and UI strings are reported.
> **Labels.** **[observed first-hand]** means seen in the live UI or network traffic during this session. **[official text]** means quoted from krillion.io's own FAQ, privacy or UI copy. **[bundle]** means a value or string read from the site's shipped JS. **[still unverified]** means it could not be confirmed here.
> **Content policy.** Krillion's prompts, answer lists and art are **not** reproduced. Where answer-set structure matters, only **aggregate counts** are given (for example, how many answers sit in each tier).

---

## Q1. Rules: tiers and point values, Too Clever, rank bands, depth, reset, attempts, autocorrect, skip and timeouts

### Takeaway
The live game confirms **six per-answer tiers**: Plankton 10, Too Clever 15, Schooler 30, Rare 60, Deep Cut 85 and One in a Krillion 100. Each tier has its own emoji and blurb. Totals run from 0 to 700, and each point equals 10 m of depth. The game uses five total-score rank bands (0–150, 151–250, 251–350, 351–449, 450+).

The day resets at **midnight America/New_York**, which is 05:00 UTC in December. Dive #1 was **16 Jul 2026**. Each round has a **3-second preview countdown and then 25 seconds** of answering. You can retry **as often as you like** within the 25 s, and wrong guesses cost only time. Autocorrect proposes a correction that you must **submit again to confirm**; this can be switched off in Settings. When the timer runs out, **whatever is in the box is submitted automatically**. There is **no skip or pass button**.

### Cited Findings
- **Tier ladder shown after every answer** (animated): "PLANKTON · 10 / TOO CLEVER · 15 / SCHOOLER · 30 / RARE · 60 / DEEP CUT · 85 / ONE IN A KRILLION · 100". Then comes the result card, for example "RARE · +60 PTS · sink 600m · Genuinely uncommon. Nice pull." **[observed first-hand]** — [krillion.io daily dive](https://krillion.io/)
- **Full tier table:**

  | Tier | Points | Emoji | Blurb |
  |---|---|---|---|
  | Plankton | 10 | 🫧 | "The answer everyone blurts out." |
  | Too Clever | 15 | 🤡 | "A famously "obscure" pick. Everyone reaches for it." |
  | Schooler | 30 | 🐟 | "Solid — swims with the school." |
  | Rare | 60 | 🦑 | "Genuinely uncommon. Nice pull." |
  | Deep Cut | 85 | 🏮 | "True obscurity. Few go this deep." |
  | One in a Krillion | 100 | 🌟 | "The designated gem. Trench floor." |

  A missed round shows the emoji ⬛. **[bundle; the Plankton, Schooler and Rare blurbs and emoji were also observed first-hand]** — [client chunk](https://krillion.io/_next/static/chunks/2a9cp0mc6pe_q.js)
- **Too Clever, official FAQ:** "The go-to "obscure" pick that isn't actually that obscure." **[official text]** — [krillion.io/faq](https://krillion.io/faq). Too Clever is **live**: it appears on the in-game ladder, and one of the seven Endless Dive #1 prompts has exactly one Too Clever answer **[observed first-hand]**. It is rare, though: the daily prompt whose tier filter I opened showed no Too Clever chip at all. This corrects the press line that there are "five categories".
- **Krillion gem rule, FAQ:** the Krillion "isn't chosen on rarity alone… the gem is also picked for fun factor: the answer that's most satisfying to land on… The gem should be something at least a few of you actually get." **[official text]** — [krillion.io/faq](https://krillion.io/faq). In every answer set I looked at there was **exactly one** Krillion answer per prompt, and it carries a one-line "quip" explaining it. **[observed first-hand]**
- **Rank bands** ("THE BEARING" on the results screen):
  - 0–150: "Plankton. Plenty of ocean left down there."
  - 151–250: "Schooler. Swimming with the school."
  - 251–350: "Rare. Below the thermocline. Nice."
  - 351–449: "Deep cut. Seriously deep dive."
  - 450+: "One in a krillion. Trench dweller. Absurd."
  - **[observed first-hand]** — [krillion.io results screen](https://krillion.io/)
- **How-to-play panel, verbatim rules:**
  - "7 PROMPTS A DAY. SAME FOR EVERYONE."
  - "25 SECONDS TO NAME ONE THING."
  - "RARE ANSWERS SCORE BIG. OBVIOUS ONES FLOAT."
  - "THE PICK THAT FEELS CLEVER? THE SCHOOL THOUGHT OF IT TOO."
  - "EVERY POINT SINKS YOU 10 METRES. 700 IS THE TRENCH."
  - "ONE DIVE PER DAY. NO SECOND CHANCES."
  - **[observed first-hand]** — [krillion.io](https://krillion.io/)
- **Depth metaphor:** the home screen is a vertical ocean column. Zone labels run from the sunlight zone through the Midnight, Abyssal and Hadal zones, with real-world depth markers (scuba record, Titanic at 3,800 m) and "the trench floor — a perfect dive ends here" at 7,000 m. Depth fills live as you score (for example, 240 pts = −2,400 m). **[observed first-hand]** — [krillion.io](https://krillion.io/)
- **Reset time:** `GET /api/today` returned `"dayNumber":155` with `"resetsAt":"2026-12-18T05:00:00.000Z"`. The client computes the day in the **America/New_York** timezone, with day 1 = **2026-07-16**. The results screen shows "NEXT DIVE IN hh:mm:ss". **[observed first-hand + bundle]** — [krillion.io/api/today](https://krillion.io/api/today); [client chunk](https://krillion.io/_next/static/chunks/1nw5yllf1ifr0.js). The 16 July date agrees with Yahoo Tech and conflicts with Wikipedia's 15 July.
- **Round timing:**
  - Each round opens with "descending · the clock starts in 3": the prompt is visible for about 3 s before the clock starts.
  - Then a 25-second countdown runs. The stored state has `previewEndsAt` and `answerEndsAt` exactly 25,000 ms apart.
  - After a scored answer, play **waits for the player to press "DESCEND ▼"**. The last round shows "SURFACE ▲" instead. No clock runs between rounds.
  - **[observed first-hand]**
- **Multiple attempts:** an unrecognised guess shows `"qwzxv": no echo. try again`. The round stays open, the clock keeps running, and there is no penalty. **[observed first-hand]**
- **First valid answer locks in:** the first accepted answer ends the round at once. You cannot upgrade it afterwards. **[observed first-hand]**
- **Autocorrect confirm step:** typing a misspelt film title showed `"<typo>" → corrects to "<canonical>" — submit again to confirm · or edit`. **[observed first-hand]**
  - Settings has an **"Answer corrections"** toggle, default ON: "Preview corrected answers before scoring. Off accepts them immediately." **[observed first-hand]** — Settings panel, [krillion.io](https://krillion.io/)
- **Autocorrect tolerance (one data point):**
  - A one-letter deletion in an 8-character title **was** corrected.
  - A two-letter transposition in a short dish name ("Pad Thia") was **rejected** with "no echo". It stayed rejected even when auto-submitted at timeout, although the correct dish is in that prompt's answer set. **[observed first-hand]**
  - This fits the third-party rule (parv.bearblog.dev): spaces are ignored, and guesses of 5–7 letters get 1 edit. A transposition counts as 2 edits. It does **not** prove that autocorrect was tightened after Nov 2026.
- **FAQ on autocorrect:** "Some questions have thousands of accepted answers, and many of those answers have aliases… being a letter or two off one of them can turn your guess into something you weren't expecting… I try to catch and prevent these weird matches." **[official text]** — [krillion.io/faq](https://krillion.io/faq)
- **Timeout behaviour:**
  - I typed a valid answer and did not press Enter. When the clock hit 0 the client sent it (`previewCorrection:false`), and it was **scored normally (+60)**.
  - In the round where a correction was pending and never confirmed, the corrected answer was **accepted at timeout**.
  - **[observed first-hand]**
  - Timing out with an empty box was not tested. The bundle defines a miss emoji ⬛ and 0 points. **[still unverified live]**
- **Skip/pass:** the daily UI has no skip or pass control. The only controls are the text box, Enter, and DESCEND between rounds. **[observed first-hand]**
- **Optional "Clear rejected entries"** setting, default OFF: "Empty the answer box after a failed attempt." **[observed first-hand]**
- **One dive per day, resumable:** the run state (round index, phase, deadlines and per-round results) is kept in localStorage (`krillion:game:v1`). Closing the browser between rounds and reopening it resumed at the same round. Once finished, the page reloads straight into the results screen. **[observed first-hand]**
- **Answer sets and rarity, FAQ:**
  - Answer sets are built "By aggregating datasets (dictionaries, wiki pages, encyclopedias…), then merging and cleaning".
  - On rarity: "Some prompts can be scored entirely mechanically against a familiarity database… Others… get a combination of LLM assistance and a manual pass."
  - On missing answers: "Because I didn't find it, sorry."
  - **[official text]** — [krillion.io/faq](https://krillion.io/faq)
- **Re-charting exists:** the client contains the message "this dive has been re-charted since you played — answer sheet lost at sea". **[bundle]** — [client chunk](https://krillion.io/_next/static/chunks/2a9cp0mc6pe_q.js)

### Inferences
- **Tier mix in answer sets.** The aggregate counts I saw are heavily weighted to Deep Cut. In one daily prompt the "All" filter read 1,343 answers: Krillion 1, Deep Cut 1,027, Rare 265, Schooler 45, Plankton 5. The seven Endless Dive #1 prompts ranged from 82 to 2,465 answers, with 3–12 Plankton, 1 Krillion and 0–1 Too Clever each. This means **Plankton is a short hand-picked list of the "obvious" answers**, and nearly everything else defaults to Deep Cut or Rare. A rebuild can therefore tier by exception: hand-tag the top ~5–15 obvious answers as Plankton, about 10–50 as Schooler, a band as Rare, and let the long tail default to Deep Cut.
- **Confirm-to-correct is the design fix for the "James method".** Corrections are shown rather than silently applied, and auto-accepting at timeout keeps the game forgiving.
- **The re-charting string** means answer sets or tiers are revised after a dive has aired, and old Catch views can then be invalidated. A rebuild should version answer sets. Krillion already sends a `version` hash with each Unlimited and pack game.

### Gaps
- Empty-box timeout was not exercised live.
- The exact edit-distance thresholds were not systematically tested, by design (no probing).
- Whether a daily score already earned is ever changed after re-charting is unknown.

---

## Q2. Results screen: percentile, distribution chart, per-answer counts, The Catch, share text

### Takeaway
The results screen shows, in order:
1. Score and depth.
2. A **score histogram (0–700) with a "YOU" marker** and "BETTER THAN X% OF TODAY'S PLAYERS".
3. A **7-bar "DIVE LOG"** (per-round depth; "DEEPER = RARER").
4. The rank table ("THE BEARING").
5. Share, upsell and cross-promo buttons.
6. **"THE CATCH"**: each round with your answer, "N other players chose this" and your points. Tapping a round expands **every accepted answer for that prompt with its points**, filterable by tier, Krillion first with its quip, 100 at a time.
7. Logbook stats, next-dive countdown, a question-suggestion box and a 1–5 dive rating.

The share text is a header, the score, and **one emoji per round**.

### Cited Findings
- **Header, histogram and chart:** "DIVE #155 COMPLETE · 240 · −2,400m". There is an axis from 0 to 700 with a YOU marker, then "BETTER THAN 17% OF TODAY'S PLAYERS". The DIVE LOG chart has rounds 1–7 on the x-axis and 0 to −100 on the y-axis. **[observed first-hand]** — [krillion.io](https://krillion.io/)
- **Percentile data:** `POST /api/today/complete` returned `{"sample":6185859,"betterThan":17,"dist":[…20 buckets…]}`. That is **20 buckets of 35 points** (0–700), counted from about 6.19 M finished dives by 20:37 UTC on day 155. The sample grew in later reloads. **[observed first-hand]** — [krillion.io](https://krillion.io/)
  - From that distribution: about 50% of players scored under ~280, about 90% under ~385, about 99% under ~490, and only a few hundred reached the top bucket (665–700). **[observed first-hand, my arithmetic]**
- **Unlimited percentile wording:** "BETTER THAN 5% OF PLAYERS' FIRST RUNS ON ENDLESS DIVE #1". The sample was about 16.8 M first runs, so only a player's first run on each Endless dive is compared. **[observed first-hand]** — [krillion.io/unlimited/classic](https://krillion.io/unlimited/classic)
- **Per-answer counts:**
  - Each Catch row shows "N other players chose this", for example "27,877 other players chose this".
  - The counts come from `GET /api/answer-popularity?date=…`, which returns live counts for every answer submitted to each prompt that day, with an `asOf` timestamp. Counts rose between reloads about 30 s apart.
  - Counts include very common answers: hundreds of thousands of players for Plankton answers.
  - **[observed first-hand]**
- **The Catch, tap view:** the header reads "THE CATCH · TAP A ROUND FOR EVERY ANSWER". Tapping a round shows:
  - Tier filter chips with counts (for example "All 1,343 · Krillion 1 · Deep Cut 1,027 · Rare 265 · Schooler 45 · Plankton 5").
  - The **Krillion answer first, with a one-line quip and +100**.
  - Then answers with their point values, sorted by tier and then alphabetically.
  - "100 of 1,343 answers · Scroll for more".
  - **[observed first-hand]**
  - The daily list loads through a Next.js server action (a POST to `/`) on tap. The Unlimited equivalent is `GET /api/unlimited/{n}/reveal`, which returns every round's answers with tier, score and an optional quip. **[observed first-hand]**
- **Share text** ("COPY RESULT"), exact format:
  ```
  Krillion #155 🦐
  240

  🦑🫧🦑🫧🐟🦑🫧
  ```
  - There is no depth and no link unless the **"Share link"** setting is on ("Add a krillion.io link under shared results", default OFF). **[observed first-hand]**
  - Archive results share as "Krillion ⟲ #N 🦐". A separate "Krillion Shuffle ∞ 🦐" format also exists. **[bundle]** — [client chunk](https://krillion.io/_next/static/chunks/1k729w-yd0eyn.js)
- **Other results-screen elements:**
  - Buttons: "COPY RESULT", "KEEP DIVING ∞", "ARCHIVE ⟲", "THEMED PACKS →", "NO ADS ✕".
  - Puffer Party promo ("Basically hot potato but for krillion… 2–16 players · live multiplayer").
  - Instagram card ("@youareoneinakrillion… @krillion.io is an impersonator"), merch link, Chainle cross-promo, "PLAY KRILLION ON ROBLOX".
  - "LOGBOOK: STREAK 1 · PLAYED 1 · AVG 240 · BEST 240" and "NEXT DIVE IN 08:22:18".
  - Footer: "FOUND A BUG? LOST AN UNLOCK? CONTACT US".
  - "GOT AN IDEA FOR A QUESTION? TELL US WHAT TO ASK · SUBMIT", and "HOW WAS THAT DIVE? 1 = MEH · 5 = GREAT".
  - **[observed first-hand]**

### Inferences
- Krillion shows the **entire answer set publicly after you play**. Transparency is part of the fun, because players browse the deep cuts they could have said. The cost is that the answer bank is easy to scrape. A rebuild should serve reveals only after completion, keyed to the run.
- The percentile uses only 20 coarse buckets plus a server-computed "betterThan", which is cheap to compute at scale. Showing it against "today's players" makes the daily social. Comparing Unlimited against first runs only keeps replayers from skewing it.

### Gaps
- The minimum sample before a percentile appears was not observable, because the daily already had millions of plays.
- How the 1–5 rating and suggestions are used beyond storage (the privacy page says they are stored with the player id) is unknown.

---

## Q3. Unlimited, Archive, Themed packs, No ads, unlock recovery

### Takeaway
- **Unlimited ("Endless Dive")**: dive #1 is free. The other 75 of 76 Endless dives need a **$5 one-time** unlock.
- **Archive**: past dailies #1–#154 are **locked behind that same Unlimited unlock**.
- **Themed packs**:
  - **Words & Language** (all 30 chapters) is currently **free** (beta).
  - **At the Movies, Sports and Geography**: chapter 1 is free, and chapters 2–30 are **$5 per pack**.
  - Music is "coming soon".
- **Any single $5 purchase turns ads off site-wide.** Payments go through Stripe checkout. Recovery works through the unlock link, Google account linking, or support looking the purchase up in Stripe by email.

### Cited Findings
- **Unlimited free dive and size:** `GET /api/unlimited/1` returned the prompts with `"lastGame":76,"lastDay":154`. `/api/unlimited/2` and `/api/unlimited/76` return **HTTP 402 `{"error":"locked"}`**. The UI title is "ENDLESS DIVE #1". **[observed first-hand]** — [krillion.io/unlimited/classic](https://krillion.io/unlimited/classic)
- **Archive lock:** `/archive` shows "THE OCEAN CONTINUES · UNLOCK UNLIMITED · $5 · one time. any unlock removes ads across the whole site. Already unlocked on another device? Restore it here." `GET /api/archive/1` returns 402. **[observed first-hand]** — [krillion.io/archive](https://krillion.io/archive)
- **Archive replays and streaks:** "Archive replays don't extend your streak." **[observed first-hand]** — My Krillion page
- **Packs page:**
  - "themed packs · beyond the daily dive · Free for now · BETA · Answers & scoring may have issues".
  - Packs listed: Words & Language (English), "30 chapters"; At the Movies, "30 pictures"; Sports, "30 games"; Geography, "30 expeditions"; Music, "COMING SOON".
  - **[observed first-hand]** — [krillion.io/packs](https://krillion.io/packs)
  - Each pack has its own themed skin. Words & Language opens as "THE LEXICON · rarer answers write more words", at `/lexicon?game=N`.
- **Pack locks:**
  - `GET /api/packs/lexicon/1` and `/lexicon/30` return prompts, so the whole pack is free.
  - `/api/packs/movies/1`, `/sports/1` and `/geography/1` return prompts, but `/movies/30`, `/sports/2` and `/geography/2` return **402 locked**.
  - **[observed first-hand]**
  - Pack configs give `priceLabel:"$5"` and Stripe payment links for Movies, Sports and Geography. Lexicon has `payUrl:null`.
  - Lock CTAs include "UNLOCK AT THE MOVIES · $5", "UNLOCK THE DEEP BENCH · $5" (Sports) and "UNLOCK GEOGRAPHY · $5". **[bundle]**
- **No ads modal:** "ONE PURCHASE · NO ADS, ANYWHERE. Unlock Unlimited or any themed pack for $5 and ads turn off across the whole site. One time, and it follows you when you link your Google account. [UNLIMITED · $5] [THEMED PACKS · $5]". **[observed first-hand]** — [krillion.io](https://krillion.io/) results screen
  - FAQ: "Any unlock, for any pack, turns ads off across the whole site. Link your Google account and it comes with you to other devices." **[official text]** — [krillion.io/faq](https://krillion.io/faq)
- **Ads:** "Advertising on Krillion is managed by Mediavine. Ads may not be showing yet while the site is onboarded." **[official text]** — [krillion.io/privacy](https://krillion.io/privacy). The Mediavine script request was made but was blocked in this sandbox, so ad placement was **not observed**.
- **Purchases and recovery:**
  - "Purchases happen on a checkout page hosted by Stripe… If you write in about a lost unlock, we look your purchase up in Stripe by the email you write from."
  - "Purchases can be restored with your unlock link or linked Google account."
  - The `krillion_session` cookie is set "only after you buy or restore a purchase… expires after a year".
  - **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
  - The UI offers "Unlocked on another device? RESTORE" on Packs and Settings. **[observed first-hand]**
- **Free practice dive data:** "answers to the free practice dive are recorded (with the random player id) so we can tune how answers are scored." **[official text]** — [krillion.io/privacy](https://krillion.io/privacy). This most likely means Endless Dive #1. **[inference]**

### Inferences
- The structure is **two $5 SKUs that both remove ads**: Unlimited+Archive, and per-pack unlocks. Making one pack completely free during beta acts as a funnel. The free Endless #1 doubles as a calibration dataset.
- The "Free for now · BETA" banner on the packs hub is **partly true**: Lexicon is fully free, while the other three packs are free only for chapter 1.

### Gaps
- Regional pricing and currency, and whether checkout is $5 USD everywhere, were not tested (no purchase).
- Whether buying Unlimited also unlocks packs: the copy implies separate products. **[still unverified]**
- Ad placement and frequency could not be seen.

---

## Q4. Puffer Party (/party)

### Takeaway
Puffer Party is "Krillion's multiplayer category game". Players pass a puffer with a **hidden shared fuse of 10–30 s** that carries over between holders, with a **minimum of 8 s per turn**.

Default room settings:
- **2 lives**, heart cap 5, extra heart at **600 meter points**.
- Meter points equal the **same tier values** as the daily (10/15/30/60/85/100).
- 6 seats, public.

Rooms allow 2–16 players. Quick-play tables:
- 1v1
- 3s
- 4–6 (15 s gather window)
- 8–10 (20 s gather window)

Rated play is "near your rating · it moves", with Elo changes. Quick play is "unrated · just for fun". Private rooms use **4-letter codes**.

None of this could be observed in a live match, because the party host is blocked from this sandbox.

### Cited Findings
- **Page copy:** "PUFFER PARTY · pass the puffer · don't let it pop on you · Krillion's multiplayer category game. Name an answer and pass the puffer before it pops. Play with friends or join a public room. Last one floating wins." **[observed first-hand]** — [krillion.io/party](https://krillion.io/party)
- **How-to-play rules:**
  - "Answer the question before the puffer explodes on you."
  - "Rarer answers get you closer to an extra heart."
  - "No reusing answers for the current question."
  - **[bundle UI strings]** — [party chunk](https://krillion.io/_next/static/chunks/0iw3wbdg6fzhf.js)
- **Fuse, FAQ:** "the length of the hidden fuse… is random, between 10 and 30 seconds under the default settings. That timer is shared across the room and keeps counting down as the puffer gets passed around… If there are fewer than 8 seconds left, it goes back to 8. After a pop, a new random fuse starts… I also took inspiration from JKLM's BombParty… the timer's randomness is intentional, not a glitch." **[official text]** — [krillion.io/faq](https://krillion.io/faq)
- **Default room settings:** lives 2, maxLives (heart cap) 5, meterTarget 600, minTurn 8 s, fuse 10–30 s, maxPlayers 6, isPrivate false. **[bundle]** — [chunk](https://krillion.io/_next/static/chunks/1eq8s8zmm90oc.js)
- **Adjustable limits:**
  - Max lives 10.
  - Meter target up to 5,000, in steps of 50.
  - Max players 16, minimum players to start 2.
  - Pre-round countdown 3 s, "pop freeze" 1.5 s, category-swap animation 1.3 s.
  - Chat messages up to 160 characters, names up to 16 characters.
  - Rooms idle out after 30 min.
  - The public room list shows 50 rooms per page.
  - Up to 300 "seen categories" are remembered, apparently so categories don't repeat.
  - **[bundle]**
- **Meter points by tier:** computed with the same tier-score function as the daily (Plankton 10 … Krillion 100). Reaching 600 therefore takes, for example, 10 Rare answers or 6 Krillions. **[bundle]**
- **Quick-play tables:**
  - duel "1V1" (2–2 players)
  - trio "3S" (3–3)
  - party "4–6" (gather 15 s)
  - crowd "8–10" (gather 20 s)
  - **[bundle]**
- **Lobby UI:**
  - "YOUR NAME" (placeholder "what the ring calls you") and a buddy picker.
  - "PLAY NOW" with a table-size selector.
  - "▶ RATED ◀ · near your rating · it moves" vs "QUICK PLAY · unrated · just for fun".
  - "JOIN BY CODE" (placeholder "KRLP").
  - "▼ HOST A ROOM ▼".
  - "WHO'S PLAYING" with "no open rooms right now. host one".
  - "Updating your rating… Your Elo change will appear here."
  - **[bundle UI strings]**
- **Room codes:** 4 characters from A–Z, excluding I and O. **[bundle]**
- **Results-screen promo:** "2–16 players · live multiplayer". **[observed first-hand]**
- **Anti-bot and limits:** "Puffer Party uses Cloudflare Turnstile to check for automated joins… a browser session record to limit simultaneous lobby seats." Post-round ratings and notes are stored with the room's game id. **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)

### Inferences
- **The category appears to change after each pop.** The bundle has a category-swap animation and a seen-categories cache. The bundle's phase names are lobby, countdown, round and over. **[inference]**
- In the live client the puffer visibly "levels up" (swells) the longer one player holds it. This is a pressure cue that doesn't reveal the hidden fuse. **[inference from bundle logic]**
- The winner's buddy is shown in a gold variant. **[inference from bundle]**

### Gaps
- **Not observed live:** turn order, who starts after a pop, the starting Elo value, the K-factor or formula, matchmaking range, whether ratings are kept per table size, and whether answers are visible to everyone as typed. The realtime host was blocked. `GET krillion.io/api/party/rooms` returned 410 "This page is out of date", and the real list is served from party.krillion.io.
- The host-settings UI lives in a room-page chunk that was not loaded, so only defaults and limits are known.

---

## Q5. Friends, My Krillion, Settings, streaks and companion rewards

### Takeaway
- **Friends** needs Google sign-in. It is a **private friends-only leaderboard**, built from invite links. You see friends' scores, and by default their answers, after you finish your own daily.
- **My Krillion** shows on-device stats, completed dives per mode, and **"Earned dive buddies"**: cosmetic companions unlocked at **streaks of 0, 5, 14, 30, 45, 60, 75, 100 and 150 days**.
- **Settings** has five toggles: Low-power, Colorblind, Answer corrections, Clear rejected entries and Share link.
- Streaks count consecutive live dailies by **midnight ET**. Archive replays don't count.

### Cited Findings
- **Friends page:** "BETTER WITH COMPANY · Friends · Bring your friends along. Sign in with Google to add friends and compare daily scores and answers. Your leaderboard is just you and your friends. CONTINUE WITH GOOGLE." **[observed first-hand]** — [krillion.io/friends](https://krillion.io/friends)
- **Friends rules:**
  - "Your leaderboard is visible only to you and includes only your friends. Friends see your username and daily score after finishing their own daily."
  - "'Share my answers with friends' starts on."
  - "Replace the link at any time to stop the old one working."
  - You can remove or block friends.
  - **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
  - UI strings: "Choose your username", "Once every 30 days" (username changes), "Copy invite link", "Replace invite link", "Blocked players", "Today's friends leaderboard". **[bundle]**
- **My Krillion (/account), as seen by a guest:**
  - "Invite your friends and compare daily scores after you finish. FRIENDS LEADERBOARD →".
  - "ON THIS DEVICE: Current streak 1 · Best streak 1 · Daily dives 1 · Best daily score 240".
  - Streak rule: "Streaks count consecutive daily dives, with each new day starting at midnight ET. Archive replays don't extend your streak."
  - "COMPLETED DIVES": "Daily & archive logbook → 1 daily · 0 replays"; "THE ENDLESS DIVE → 0 completed"; At the Movies, Sports, Geography and Words & Language, each "0 completed".
  - "EARNED DIVE BUDDIES":

    | Buddy | Unlock |
    |---|---|
    | The Krill | Earned |
    | Schooler | 5-day streak |
    | Rare Squid | 14-day streak |
    | Deep Cut Angler | 30-day streak |
    | Evil Krill | 45-day streak |
    | Hackmanite | 60-day streak |
    | Fossil Krill | 75-day streak |
    | Mantis Shrimp | 100-day streak |
    | Leviathan | 150-day streak |

  - **[observed first-hand]** — [krillion.io/account](https://krillion.io/account)
  - Each buddy has its own "blub" speech word (e.g. "blub!", "glub!", "chomp!"), a tap animation and a gold variant. Later buddies also get an aura effect. **[bundle]**
- **Buddy shown during play:** the selected buddy appears beside the score and says its word ("blub!", "hm-hm!" in the Lexicon pack). **[observed first-hand]**
- **Settings panel:**

  | Setting | Description | Default |
  |---|---|---|
  | Low-power mode | Lighter graphics and fewer background animations. | OFF |
  | Colorblind mode | Brighter text and more separated tier colors. | OFF |
  | Answer corrections | Preview corrected answers before scoring. | ON |
  | Clear rejected entries | Empty the answer box after a failed attempt. | OFF |
  | Share link | Add a krillion.io link under shared results. | OFF |

  - The panel also has "ACCOUNT & PURCHASES: MY KRILLION → · Unlocked on another device? RESTORE".
  - No sound or language setting was visible. The privacy page mentions a stored "sound" preference.
  - **[observed first-hand]**
- **Sync rules:** "Completed games sync. Games in progress, sound, accessibility settings, and your selected buddy stay on this device." With Google sign-in: "We ask before importing existing guest history. Overlapping games keep the highest score and count once." **[bundle string; official text]** — [krillion.io/privacy](https://krillion.io/privacy)
- **No streak bonus in scoring:** no multiplier appeared at any point in the results, and per-answer scores equalled the plain tier values. **[observed first-hand]**

### Inferences
- The buddy ladder is the **only long-horizon reward**. It is purely cosmetic, with thresholds spaced to nudge players at about a week, two weeks, a month and then roughly every 1.5–2 months.
- Friends shows scores only after **you** finish, which keeps answers spoiler-safe by design.

### Gaps
- The friends leaderboard was not seen signed in, and no Google account was used.
- Whether friends' history beyond today is shown is unknown.

---

## Q6. Tech observations for a rebuild: where scoring happens, endpoint shapes, realtime transport

### Takeaway
**All answer validation and scoring is server-side.** Each guess is a `POST` to the server, which returns accept/reject, the canonical answer, tier, score and a **signed per-round receipt**. When the dive is complete, the client posts the total plus all seven receipts. The stack is:
- Next.js on **Vercel**, with a **Neon** Postgres database.
- **Firebase Auth** (Google) and **Stripe** checkout.
- **Google Analytics** and **Mediavine** ads.
- Puffer Party on a separate **Cloudflare** host (`party.krillion.io`), using a **WebSocket with an SSE/EventSource fallback**, plus Turnstile.

### Cited Findings
- **Privacy text on scoring:** "Every answer you type is sent to our server to be checked — that's how scoring works… website guest daily answers are checked and discarded, not stored." **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
- **Daily flow observed:**
  1. `GET /api/today` returns the date, day number, `resetsAt` and the 7 prompt texts. No answers are sent to the client.
  2. Each guess is `POST /api/submit` with `{date, promptId, answer, previewCorrection, playerId, runId}`. The response is either `{accepted:true, answer:<canonical>, tier, score, receipt}` or, for unlimited, `{accepted:false, receipt}`. The response time was about 100–300 ms.
  3. At the end, `POST /api/today/complete` sends `{date, playerId, score, record:true, runId, receipts:[7]}` and gets back `{sample, betterThan, dist[20]}`.
  4. `GET /api/answer-popularity?date=…` returns the per-answer counts.
  - **[observed first-hand]**
- **Receipt format:** a two-part signed token, base64 JSON plus a signature. The payload holds `v`, `scope` ("daily" or "unlimited:classic"), game, version, round, playerId, runId, score and issuedAt. **Rejected guesses also get receipts** (score 0). **[observed first-hand]**
- **Unlimited and packs:**
  - `GET /api/unlimited/{n}` (and `/api/packs/{pack}/{n}`) returns `{game, version, lastGame, prompts}`, or **402 `{"error":"locked"}`**.
  - `POST /api/unlimited/{n}/submit` sends `{round, answer, previewCorrection, version, playerId, runId}`.
  - `POST /api/unlimited/{n}/complete` is followed by `GET /api/unlimited/{n}/reveal`.
  - **[observed first-hand]**
- **Other endpoints referenced by the client:**
  - `/api/feedback`, `/api/suggest`
  - `/api/restore`, `/api/unlock`, `/api/packs/{id}/unlock`
  - `/api/account/progress`, `/api/account/purchases`
  - `/api/friends`, `/api/shuffle`
  - `/api/announcements/current`, `/api/announcements/vote`
  - `/api/calibration` and `/api/answer-count`: opt-in "Help us test a new game mode" / "Your test rounds help us balance the game" offers. Both returned `eligible:false` for me.
  - **[bundle; partly observed]**
  - `robots.txt` disallows `/api/`. **[observed first-hand]** — [krillion.io/robots.txt](https://krillion.io/robots.txt)
- **Identity:**
  - Guests get a random UUID `krillion:player:v1` in localStorage, plus a per-run `runId`. **[observed first-hand]**
  - The percentile is "a scoreboard of anonymous ids, not people". IP addresses are used for rate limiting and stored only as salted hashes. **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
- **Multiplayer transport:**
  - The client opens `wss://party.krillion.io/rooms/{code}/ws?key=…`.
  - It falls back to `EventSource` on `/api/party/{code}/stream?key=…`, with actions sent as `POST /api/party/{code}/act`.
  - Joining is `/api/party/{code}/join`, and quick play calls a `quickPlay({name, character, size, rated})` request.
  - There is a presence ping every 15 s and a seat-hold refresh every 4 s.
  - **[bundle]**
  - Privacy names Cloudflare for "Puffer Party hosting and bot protection". **[official text]**
- **Hosting and vendors:** "Vercel (hosting), Neon (database), Cloudflare (Puffer Party hosting and bot protection), Google (analytics and optional sign-in), Stripe (payments), and Mediavine." **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
- **Other platforms:**
  - A **Discord Activity** version exists, with channel standings, optional daily recaps showing the "seven-round dive graph", and a group streak. **[official text]** — [krillion.io/privacy](https://krillion.io/privacy)
  - A "PLAY KRILLION ON ROBLOX" link appears on the results screen. **[observed first-hand]**
  - FAQ on an app: "Eventually, yes." **[official text]**

### Inferences
- **Rebuild architecture that matches what was observed:**
  - Send prompts without answers.
  - Validate each guess on the server, against normalised text plus aliases plus edit-distance, with a "propose correction" mode.
  - Return a signed receipt for each round.
  - Have the client hold run state locally, with absolute deadlines, so a refresh resumes.
  - At the end, verify the receipts server-side, record the score under an anonymous id, and return a bucketed histogram and percentile.
  - Serve live per-answer pick counts and the full reveal **only after completion**.
- **Realtime design:** the multiplayer host is server-authoritative, with a hidden fuse. The WebSocket has an SSE fallback for networks that block WebSockets. That matters for some Russian-speaking ISPs and corporate networks too.
- **Russian launch vendors:** Stripe, Firebase/Google, Vercel and Mediavine are hard to use for RU/BY users. Equivalent local services (payments, ads, auth such as VK ID or Yandex ID) would be needed. This is a business inference, not something observed.

### Gaps
- The receipt signature scheme and server-side verification were not, and should not be, probed.
- Server-side handling of a client-reported score that doesn't match the receipts was not tested, by design.
