# Krillion (krillion.io): Meta-game, Retention Systems, Secondary Modes and Business Model

Research date: 2026-12-17. Scope: the systems around the core round. No question bank, art or code is reproduced here.

**Method and reliability:**
- krillion.io, play.google.com, listdle.com and web.archive.org could not be fetched from this research session (DNS/network block or fetch refusal). All findings come from web-search result summaries of the pages cited. I did not read those pages in full.
- **Source tiers used below:**
  - **[PRESS]**: news outlets and Wikipedia (Yahoo Tech, Fast Company, Wikipedia, Queen's Journal, MRR Ideas).
  - **[FAN]**: unofficial guide sites. Dozens of SEO clone or companion sites exist (krillion.run, krillion.cc, krillionaire.app, krilliontoday.com and others). Many sell themselves as "Krillion". Some run their own clone games with different rules.
  - **[USER]**: the user's screenshots, as described in the assignment.
- **Verification labels:**
  - "Verified" means at least one press source plus agreement across fan sources, or the user's screenshot.
  - "Fan-reported" means only unofficial sites say it.
  - "Inferred" means it is my reasoning.
- **Important:** a Google Play app "Krillion: Daily Trivia Quiz" (com.inowios.krillion, developer Inowios) and several iOS "Krillion" apps exist. None is confirmed as kp's official app. Treat them as third-party apps or clones.

---

## 1. Daily cadence: reset time, one attempt per day, dive numbering, launch date

### Takeaway
- There is one free Daily Dive per day. Everyone gets the same 7 prompts.
- It resets at midnight US Eastern Time, so the reset shifts against UTC with US daylight saving. It is 05:00 UTC in winter and 04:00 UTC in summer.
- Dives are numbered in sequence from launch on about 15 July 2026, so #155 falls around mid-December 2026.

### Cited Findings
- Launch date: Wikipedia gives 15 July 2026, by an American CS graduate using the pseudonym "kp" — [Wikipedia](https://en.wikipedia.org/wiki/Krillion). Yahoo Tech says it "launched on July 16" at krillion.io — [Yahoo Tech](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html). An outlier, Arts & Voices, says July 2025, which conflicts with every other source — [Arts & Voices](https://artsandvoices.com/articles/six-million-players-a-day-how-krillion-cracked-the-rare-answer-quiz).
- Daily format: 7 open-ended prompts a day, typed answers, and rarer accepted answers score more — [Yahoo Tech](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html); [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game).
- Timer per prompt: most sources say 25 seconds. Some fan sites say about 20 s, and one listing says 40 s — [Particle summary / Wikipedia search results](https://en.wikipedia.org/wiki/Krillion); [connectionssolver](https://connectionssolver.com/what-is-krillion).
- If the timer runs out you are "out of air" and the prompt scores 0 — [divekrillion how-to-play, FAN](https://divekrillion.com/how-to-play).
- Reset time:
  - Fan sources consistently say midnight US Eastern, which is 05:00 UTC in winter and 04:00 UTC under DST. One guide says it shifts with US daylight saving — [mokigame, FAN](https://mokigame.com/guides/krillion); [krillionioanswers FAQ, FAN](https://krillionioanswers.com/faq); [webgameden, FAN](https://webgameden.com/krillion).
  - One fan source states a fixed "05:00 UTC". This conflicts with the Eastern-midnight description in summer — [krillionaire streak, FAN](https://krillionaire.app/krillion-streak).
- The countdown "Next dive in HH:MM:SS" appears on the results screen — [USER].
- Dive numbering:
  - The screenshot shows "#155" — [USER].
  - A fan "archive" site maps dive numbers to dates ("Dive # by Date"), which implies one number per calendar day — [krillion.run archive, FAN](https://krillion.run/archive/).
- One attempt per day: fan guides describe the Daily as one run per day, with replays only through the paid Archive or Unlimited — [krillion.run FAQ, FAN](https://krillion.run/faq/); [arcadebean, FAN](https://arcadebean.com/krillion/unlimited/).
- Depth metaphor: every point is 10 meters of descent, so a perfect 700-point game reaches 7,000 m — [Yahoo Tech](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html); [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game).

### Inferences
- Dive numbering arithmetic:
  - If 15 July 2026 = #1, then 16 Dec 2026 = #155 and 17 Dec = #156. If 16 July = #1, then 17 Dec = #155.
  - So the user's #155 screenshot fits either launch date. The numbering is a plain day counter starting from launch.
- Anchoring the reset to a single civil timezone (US Eastern) rather than local midnight keeps one global "dive of the day" for sharing and comparing with friends. The downside is that non-US players reset at odd hours.
  - For a Russian-speaking market, the natural analogue is midnight Moscow time (UTC+3, no DST). It is stable all year.
- "One attempt" is almost certainly enforced client-side (local storage), plus server-side for signed-in users. This is inferred, not verified.

### Gaps
- I could not confirm the exact official FAQ wording on reset time, or whether a dive can be resumed mid-run after a refresh.
- I could not confirm whether the Daily score is locked once submitted, or whether a dive can be restarted by clearing storage.

---

## 2. Unlimited mode

### Takeaway
- Unlimited ("Endless Dive") is a solo mode with a separate sequence of prompts, distinct from the Daily.
- It is the main paid product. Free players get a taste (reportedly one Unlimited dive), then hit a $5 one-time unlock. That unlock also opens the Archive and removes ads site-wide.

### Cited Findings
- Price: Unlimited is a $5 one-time unlock, not a subscription. Fan sources quote the unlock screen as "one-time payment, not a recurring subscription" — [krillionforever, FAN](https://krillionforever.com/krillion-unlimited-price); [tabgamehub, FAN](https://tabgamehub.com/games/krillion-unlimited); [dailyrareanswers, FAN](https://dailyrareanswers.com/krillion-unlimited).
- Free taste: "a free player could play one Endless Dive, and the next one asked for a one-time payment of $5" — [search summary of Unlimited guides, FAN](https://krillionwiki.com/modes/unlimited-dive-guide).
- What the unlock includes: endless dives, the Archive, and no ads — [krillion.run FAQ, FAN](https://krillion.run/faq/); [arcadebean, FAN](https://arcadebean.com/krillion/unlimited/).
- Official unlock URL is reportedly krillion.io/unlimited/classic. The "classic" suffix hints at multiple Unlimited variants or packs sharing one route structure — [search summary, FAN](https://dailygamesindex.com/games/krillion/unlimited/).
- Format: "read a category and enter one correct answer in 25 seconds; a less familiar answer earns more points". This is a separate puzzle sequence from the Daily — [pufferparty.org, FAN](https://pufferparty.org/krillion/).
- Wikidata has a separate item, "Krillion Unlimited", suggesting the mode is notable on its own — [Wikidata Q141609310](https://www.wikidata.org/wiki/Q141609310).

### Inferences
- Unlimited exists to absorb "I want more" demand right after the daily, which is the peak-engagement moment, and turn it into a one-off purchase.
- Unlimited scores are almost certainly not part of the streak or the friends comparison. Fan sources state that streaks count only live Daily Dives (see section 7).
- I found no evidence of a separate Unlimited leaderboard or of "percentile vs daily players". Rarity scores in Unlimited likely use the same tier table (10/…/100).

### Gaps
- No evidence on whether Unlimited prompts are new, recycled Daily prompts or pack content.
- No evidence on whether there is a per-day cap after unlocking.
- No evidence on regional pricing or currency (only "$5" is reported).

---

## 3. Archive (past dives)

### Takeaway
The Archive replays past Daily Dives by number or date. It is locked behind the same $5 Unlimited unlock. Archive plays reportedly do not extend the streak.

### Cited Findings
- The Archive is "the official replay of dailies that have already aired", locked behind the Unlimited unlock — [krillion.run FAQ / archive, FAN](https://krillion.run/archive/); [search summary of FAQ guides, FAN](https://krillionioanswers.com/faq).
- "Archive" is a button on the main screen next to "Themed packs" and "No ads" — [USER].
- Archive or Unlimited replays do not extend a streak. Fan sites quote the "official rules in My Krillion": streaks count only consecutive live Daily Dives completed before midnight ET — [krillionaire streak, FAN](https://krillionaire.app/krillion-streak); [divekrillion glossary, FAN](https://divekrillion.com/glossary).

### Inferences
- The Archive is a good back-catalog monetization lever for a daily game. Every day the game adds one more item to the paid library for free. By December 2026 there are about 155 dives (about 1,085 prompts).
- Archive scores are probably shown as personal-only. There is no evidence they enter the stats (average/best).

### Gaps
- No evidence on whether Archive results enter the logbook average/best, or how they are labeled.
- No evidence on whether free users can play, say, yesterday's dive.

---

## 4. Themed packs

### Takeaway
- Themed packs are curated, topic-specific dive series. The reported examples are Words & Language, Movies ("At the Movies"), Sports and Geography, with Music "coming soon".
- Packs are organized as chapters/levels of 7 prompts.
- Pricing is contested. Some sources say the packs hub was labeled "FREE FOR NOW · BETA". Others say each pack is a separate $5 one-time unlock.
- The FAQ reportedly says unlocking any pack disables ads across the whole site.

### Cited Findings
- Pack structure: "30 levels/chapters of seven prompts each" in Words & Language, At the Movies, Sports and Geography, with Music listed as coming soon — [krillionstrategy, FAN](https://krillionstrategy.org/krillion-packs/); [krillion-game.org packs, FAN](https://krillion-game.org/packs/).
  - Other clone sites list 8, 9 or 20 packs. These are their own clone content, not krillion.io — [krillion.game topics, FAN/clone](https://krillion.game/topics); [divekrillion packs, FAN/clone](https://divekrillion.com/packs).
- Pricing conflict:
  - "Packs hub said FREE FOR NOW · BETA, while Unlimited and Archive unlock labels showed $5 one-time" — [search summary of krillion.run FAQ / mokigame, FAN](https://krillion.run/faq/).
  - Versus: "paid options are Unlimited and the Geography, Movies and Sports packs, each a one-time $5 unlock" — [search summary of Unlimited price guides, FAN](https://krilliondaily.com/blog/is-krillion-free).
- Ad removal: the FAQ is quoted as "unlocking content in any themed pack disables ads across the whole site" and "any unlock, for any pack, turns ads off across the whole site" — [Yahoo/FAQ search summary](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html); [krillionwiki, FAN](https://krillionwiki.com/modes/unlimited-dive-guide).
- An entitlement model with "first chapter free, rest unlocked with Pearls (in-app currency)" belongs to a separate iOS app called "Krillion Trivia". It is not shown to be krillion.io's model — [App Store "Krillion Trivia"](https://apps.apple.com/ye/app/krillion-trivia/id6810249834).

### Inferences
- The most consistent reading is a timeline:
  1. Packs launched as a free beta.
  2. They were then monetized as $5 one-time unlocks per pack, mirroring the Unlimited price point.
- Every purchase also removes ads site-wide, so the cheapest purchase is effectively a "No ads" purchase. This explains why the menu shows a separate "No ads" button: it probably routes to the unlock screen.
- In the reported pack structure, chapter 1 or 2 is free and acts as a sampler. That is a standard pattern but it is not verified for krillion.io.

### Gaps
- Current pack list, count and pricing on krillion.io as of December 2026 are unverified.
- Not established whether a bundle exists, or whether one unlock covers all packs.

---

## 5. Monetization: "No ads", purchases, ad-supported surfaces

### Takeaway
- The business model is ad-supported free play plus small one-time unlocks.
  - Ads: a reported Mediavine ad stack.
  - Unlocks: about $5 each for Unlimited+Archive and for themed packs. Any purchase removes ads everywhere.
- I found no subscription.
- Ad revenue is estimated, by a third party, to be far larger than unlock revenue.

### Cited Findings
- The Daily Dive is free with no sign-up. Unlimited, themed packs and the archive need paid unlocks — [Yahoo/beebom search summary](https://beebom.com/puzzle/krillion/).
- $5 one-time, not a subscription; any unlock removes ads site-wide — [krillion.run FAQ, FAN](https://krillion.run/faq/); [krillionforever, FAN](https://krillionforever.com/krillion-unlimited-price).
- Ads:
  - MRR Ideas lists a "four-unit Mediavine ad stack" and a $5 unlock.
  - It estimates $900K–$3.6M per month in ad revenue. This is MRR Ideas' own model, labeled low-confidence, not a creator figure — [MRR Ideas](https://mrrideas.com/notes/how-krillion-grew-to-6-million-daily-players).
- Entitlement storage:
  - Unlocks can be restored on another device "with your unlock link or a linked Google account" — [search summary, FAN](https://krillionwiki.com/modes/unlimited-dive-guide).
  - Another source says it is a "one-time $5 lifetime entitlement tied to the purchasing Google account" — [search summary, FAN](https://www.playhypegames.com/guides/krillion-unlimited).
- The "Lost an unlock?" support link appears in the UI — [USER]. Its existence matches the "unlock link" recovery model above, where a purchase gives a link or token, so local-storage loss needs a support flow.
- Investor commentary: Patron's Jason Oliver argued a suite of games is venture-fundable, but solo hits like Krillion "could still be hugely lucrative for their creators" — [etn. on X](https://x.com/etnshow/status/2131434867594350646).

### Inferences
- Purchase flow (inferred):
  1. A web checkout (likely Stripe or similar) returns an unlock token or link.
  2. The token is stored locally.
  3. Optionally it is bound to a Google account.
  4. A support path handles lost tokens.
- For a Russian-speaking launch this needs local payment rails. Choosing them is a business decision outside this research.
- Ad surfaces likely sit on the menu and results screens rather than inside the 25-second round. This is not verified.

### Gaps
- Exact current prices per pack, regional pricing, and whether there is a single "No ads" SKU separate from the content unlocks.
- Ad placement, and the payment processor.

---

## 6. Accounts, "My Krillion", Friends

### Takeaway
- Play is anonymous by default, with stats in browser local storage.
- Optional Google sign-in syncs streak/history and unlocks across devices. It also enables Friends, a private friends-only comparison of Daily Dive scores, and optionally answers. Friends are added by invite link.
- "My Krillion" is the account/profile page.

### Cited Findings
- Local storage: the logbook keeps streak, dives played, average and best "in this browser" — [krillion.cc, FAN/clone](https://krillion.cc/). The user's screenshot shows "sign in to keep rating across devices" — [USER].
- Sign-in:
  - Google sign-in is reported. It "keeps your history and streak across devices and lets you add friends" — [krillion.mom/krilliontoday multiplayer guides, FAN](https://krilliontoday.com/multiplayer).
  - Linking a Google account carries unlocks to other devices — [search summary, FAN](https://thinkrarer.com/multiplayer).
- "My Krillion" is described as the account page in the menu. Fan sites also cite "official rules in My Krillion" for streak rules — [krillionaire streak, FAN](https://krillionaire.app/krillion-streak).
- Friends:
  - The page is at krillion.io/friends.
  - Friends are added by invite link, not a friend code. An invite link can be replaced, and friends can be removed or blocked.
  - After finishing, you see friends' usernames and Daily scores, plus their answers if they share them.
  - The comparison is "private to you and your friends".
  - A setting, "Share my answers with friends", defaults to on. Turning it off hides answers but keeps the score visible.
  - Source: [thinkrarer, FAN](https://thinkrarer.com/multiplayer); [krilliontoday multiplayer, FAN](https://krilliontoday.com/multiplayer).
- Global leaderboard: one guide says there is no traditional global leaderboard — [KrillionGuide scoring, FAN](https://krillionguide.com/en/scoring). A clone's Google Play listing claims a daily leaderboard, which likely applies to that clone only — [Google Play "Rarest Krill"](https://play.google.com/store/apps/details?id=to.krillion.app&hl=en_US).

### Inferences
- The design choice is friends-only comparison with no global ranking. This avoids cheating pressure on an LLM-graded, easily-googled game. It also keeps the social loop intimate, like Wordle group chats but built in.
- The privacy toggle, which hides answers and shows only the score, exists because answers are spoilers and also a source of bragging.

### Gaps
- No direct confirmation of other sign-in providers (Apple, email).
- No direct confirmation of exactly what "My Krillion" displays beyond account, unlock and rules info.
- No confirmation of whether Friends compares only the current day or keeps history.

---

## 7. Stats, streaks and sharing

### Takeaway
- The logbook has four counters: streak, played, average and best.
- The streak counts consecutive live Daily Dives completed on their Eastern-Time day. Missing a full ET day resets it, and the best streak is kept.
- Fan sources report cosmetic streak rewards ("dive buddies"/sea creatures).
- Sharing copies a spoiler-free row of colored squares (one per prompt, by rarity tier), plus the dive number and score.

### Cited Findings
- Logbook fields (streak, played, average, best) — [USER]; [krillion.cc, FAN](https://krillion.cc/).
- Streak rules: "alive if the most recent dive was today or yesterday in Eastern Time; miss one whole Eastern day and the count restarts"; "best streak is kept"; only live Daily Dives count — [krillionaire streak, FAN](https://krillionaire.app/krillion-streak).
- Streak rewards: "dive buddies" or sea-buddy unlocks at streak milestones. Sources disagree on thresholds:
  - One lists "Schooler" at 5 days and "Leviathan" at 150 days.
  - Another lists "Evil Krill" at 45 days.
  - Sources: [krillion-wiki streak rewards, FAN](https://krillion-wiki.wiki/krillion-streak-rewards); [minutecryptic dive buddies, FAN](https://minutecryptic.today/krillion-wiki/dive-buddies).
- No streak multiplier in the Daily ("no multiplier, no combo and no streak bonus"). A conflicting source describes combo bonuses, likely a clone variant — [mokigame, FAN](https://mokigame.com/guides/krillion).
- Rarity tiers used in results and sharing (fan-reported values): plankton 10, too clever 15, schooler 30, rare 60, deep cut 85, One in a Krillion 100 — [mokigame / divekrillion glossary, FAN](https://divekrillion.com/glossary).
  - "Plankton" (the basic answer) became playground slang; Teen Vogue reported high schoolers using it as an insult — [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game).
- Share format:
  - Colored squares, one per prompt, without spoiling answers — [krillion.cc, FAN](https://krillion.cc/).
  - A third-party Firefox extension "Krillion Share" exists because the native copy button "only gives you the emoji row" — [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/krillion-share/).
  - Sharing is a button on the results screen — [USER].

### Inferences
- The share text likely contains: game name, dive number (#N), total score or depth in meters, and 7 tier-colored squares.
  - Depth in meters is a strong, comparable "brag number": 700 points equals 7,000 m.
- No histogram is confirmed. The user's screenshot lists only four stats. A score-distribution histogram may not exist (Gap).
- Streak cosmetics give long-horizon goals (5/45/150 days) without changing competitive scoring.

### Gaps
- No exact official share string or emoji palette could be verified because krillion.io was unreachable.
- Official streak-reward milestone table is unverified.

---

## 8. Feedback loops and settings

### Takeaway
- The results screen collects two kinds of player feedback: a 1–5 rating of the dive, and a question-suggestion box. Both feed content curation.
- Settings reportedly include a high-contrast color mode and the "Share my answers with friends" toggle.
- Answer-validation complaints are the main community pain point, so feedback on missed valid answers is critical.

### Cited Findings
- 1–5 dive rating and question-suggestion box — [USER].
- Settings: high-contrast colour mode — [krilliontoday/thinkrarer search summary, FAN](https://thinkrarer.com/multiplayer). Friends answer-sharing toggle — see section 6.
- Answer validation:
  - Valid answers are sometimes unrecognized, because high-cardinality prompts are "not fully hand-checked and rather compiled via LLM assistance" — [Wikipedia](https://en.wikipedia.org/wiki/Krillion).
  - One report says answers are graded by an LLM using a familiarity database, with ambiguous items flagged for manual review — [Particle](https://particle.news/story/krillion-ai-scored-daily-trivia-game-draws-millions).
- Cultural bias: LLM scoring "tend[s] to reproduce Western cultural biases", so ordinary non-Western answers become "deep cuts" — [Queen's Journal](https://www.queensjournal.ca/somethings-fishy-about-krillion/).
  - This is directly relevant to a Russian-language version, where rarity must be calibrated on Russian-speaking familiarity, not English.

### Inferences
- The rating widget is cheap, per-dive quality telemetry that helps the solo developer choose which prompt types to repeat.
- The suggestion box crowdsources a prompt pipeline.
- A rebuild should add a "my answer should have counted" report button. Missed valid answers are the top complaint.

### Gaps
- Not confirmed: whether suggestions are credited publicly, the full settings list (sound, timer, language), or a "report answer" feature.

---

## 9. Secondary modes: Puffer Party (multiplayer)

### Takeaway
- Puffer Party is a live multiplayer "hot potato" category game, reported at krillion.io/party.
- Players take turns naming a valid answer to a shared category before a hidden fuse (10–30 s) pops. Pops cost hearts, and the last player alive wins.
- Rarity points accumulate toward an extra heart. There are reported room sizes, public matchmaking, private room codes and ranked Elo.

### Cited Findings
- Official description is quoted as "name an answer and pass the puffer before it pops, with friends or in a public room; the last one floating wins" — [search summary citing krillion.io/party, FAN](https://krillion.run/puffer-party/).
- Fuse: hidden random 10–30 s.
  - The remaining time passes to the next player.
  - If under 8 s remain, it is bumped back up to 8 s.
  - After a pop, a new random 10–30 s fuse is rolled.
  - Sources: [krilliontoday puffer-party, FAN](https://krilliontoday.com/puffer-party); [krillionanswerkey, FAN](https://krillionanswerkey.com/puffer-party).
- Hearts: rarity points earn an Extra Heart at 600 points. Ranked Elo exists — [krilliongame.org, FAN](https://krilliongame.org/krillion-puffer-party/).
- Room sizes: 1v1, threes, 4–6 and 8–10 — [rabyss, FAN](https://rabyss.com/puffer-party).
- Private rooms: "Join by Code". This is separate from the Friends invite link — [krillion.mom puffer party, FAN](https://krillion.mom/guides/puffer-party/).
- Reported as free ("Free With Friends") — [rabyss, FAN](https://rabyss.com/puffer-party).

### Inferences
- Puffer Party turns the solo rarity mechanic into a social, streamable format, which fits the TikTok/streamer-driven growth.
- Rarity matters less here than speed and validity, but the extra-heart threshold keeps rarity relevant.

### Gaps
- Not confirmed: whether ranked Elo is officially present, whether answers can repeat within a round, or whether hearts default to 3.

---

## 10. Scale, growth, platforms, creator, press

### Takeaway
- Krillion is a solo-developer, web-only browser game launched in mid-July 2026.
- It reached about 6 million daily players by November 2026, by the creator's own figure. Growth was driven by TikTok and streamers.
- There is no confirmed official mobile app. Many clones and SEO sites ride its name.

### Cited Findings
- Creator:
  - "kp", a 22/23-year-old American CS graduate and former software engineer working as a one-person team — [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game); [Yahoo Tech](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html).
  - kp says others have falsely claimed to have made the game — [Yahoo search summary](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html).
- Inspiration: the mechanic comes from the UK quiz show *Pointless*. The look comes from the "one in a krillion" meme — [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game).
- Players and traffic:
  - About 6M daily players (creator-stated) as of November 2026 — [Wikipedia](https://en.wikipedia.org/wiki/Krillion); [Fast Company](https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game).
  - 154.5M monthly visits — [MRR Ideas](https://mrrideas.com/notes/how-krillion-grew-to-6-million-daily-players).
- Social spread:
  - More than 1.4M TikTok clips — [Wikipedia](https://en.wikipedia.org/wiki/Krillion).
  - Another report cites 1.5M TikTok posts and 30M Google searches in a month — [MRR Ideas search summary](https://mrrideas.com/notes/how-krillion-grew-to-6-million-daily-players).
  - Also YouTube videos, subreddits and spinoffs, such as the Seattle-themed "Seattillion" — [GeekWire](https://www.geekwire.com/2026/tech-bro-or-fremont-troll-new-krillion-inspired-trivia-game-rewards-obscure-seattle-knowledge/).
- Awards: 2026 Playlin Awards Game of the Year, per Wikipedia — [Wikipedia](https://en.wikipedia.org/wiki/Krillion).
- Press coverage:
  - Fast Company (about 24 Nov 2026)
  - Yahoo Tech
  - Euronews (5 Dec 2026, "who's playing the online trivia game that's blowing up the internet") — [Euronews](https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet)
  - CBC Radio The Current — [CBC](https://www.cbc.ca/listen/live-radio/1-63-the-current/clip/16255551-is-knowledge-niche-enough-krillion)
  - Queen's Journal (critique)
  - McGill Bull & Bear (social psychology) — [Bull & Bear](https://bullandbearmcgill.com/the-social-psychology-behind-krillion/)
  - GeekWire
- Criticism:
  - Missed valid answers (from LLM-compiled answer lists).
  - SynthID watermarks found in its images, suggesting AI-generated art.
  - Speculation that parts were "vibe-coded".
  - Sources: [Wikipedia](https://en.wikipedia.org/wiki/Krillion); [Yahoo Tech](https://tech.yahoo.com/gaming/articles/krillion-daily-trivia-game-where-100000280.html).
- Platforms:
  - The official game is browser-only. One guide says the creator says an official app is planned — [search summary, FAN](https://krillionaire.app/).
  - Android "Krillion: Daily Trivia Quiz" (Inowios) and iOS "Krillion Trivia", "Krillionaire" and others are unconfirmed or explicitly unofficial — [soft112 Inowios listing](https://krillion-daily-trivia-quiz.soft112.com/); [Krillionaire](https://krillionaire.app/).

### Inferences
- Viral loop (inferred):
  1. A funny or rare answer makes a clip-able moment.
  2. Streamers and TikTok post clips.
  3. Viewers search for the game.
  4. The game converts them for free on the web with zero install.
- That viral loop is the main growth engine. A rebuild targeting Russian-speaking markets should plan for VK, Telegram and YouTube or VK Video sharing in place of TikTok-first. This is a recommendation, not a finding.
- The clone and SEO ecosystem shows the domain/brand is the moat, not the mechanics. Expect clones of a Russian version too.

### Gaps
- No independently audited DAU. 6M is creator-stated.
- No creator interview giving revenue or unlock conversion rates.
- No Reddit threads surfaced in search.
