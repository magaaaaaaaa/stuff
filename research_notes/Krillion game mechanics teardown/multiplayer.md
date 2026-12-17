# Krillion multiplayer: Puffer Party (beta), rated matchmaking and rooms

**Method and reliability, read first.** The research sandbox's network policy blocked direct fetches of krillion.io, Wikipedia, GameRant and every fan site (DNS refused). All findings below come from web-search result snippets and summaries (Dec 2026), plus the user's own screenshots. Nothing was checked against the live client, its network traffic or its JS. Reliability tiers used below:
- **[OFFICIAL]**: text attributed to krillion.io itself (the /party page description, the /faq, the in-game "How to play" panel), as surfaced by search. Close to verified, but seen second-hand.
- **[SCREENSHOT]**: what the user saw in the live client (the caller's brief). Verified by the user.
- **[PRESS]**: GameRant, Euronews, Wikipedia. Secondary, but editorial.
- **[FAN]**: one of the dozens of unofficial SEO "guide" sites (krilliontoday, mokigame, nisu.io, krillion.mom, pufferparty.wiki, etc.). Many look auto-generated, and they often contradict each other. Treat them as hints only.
- **Caution:** krillion.org, krilldaily.com and unlimitedkrilliongame.com describe a "7-prompt duel" that appears to belong to **clone sites, not krillion.io**. That duel is NOT the krillion.io 1v1, which (per the screenshot) is a table size inside Puffer Party's Play Now panel.

To verify anything here, allow krillion.io in the session's network settings and observe /party directly.

---

## 1. Puffer Party core rules (the hot-potato loop)

### Takeaway
Players at a table share one category prompt. The player holding the "puffer" must type a valid answer for that prompt that hasn't been used yet; doing so passes the puffer on. A hidden, random, room-wide fuse (default 10–30 s, never under 8 s for the new holder after a pass) pops on whoever holds it. That player loses a heart. Points from answers fill a meter that grants extra hearts, and rarer answers fill it faster. The last player with hearts left wins.

### Cited Findings
- Official page description: Puffer Party is Krillion's "multiplayer category game": you name an answer and pass the puffer before it pops, rarer answers move you closer to an extra heart, and an answer can't be reused for the current question. **[OFFICIAL]** (/party page as summarised by search) — [krillion.io/party](https://krillion.io/party)
- The in-game How to Play panel lists three rules: (1) answer before the puffer explodes; (2) pick rarer answers to work toward an extra heart; (3) don't reuse answers for the current question. **[FAN relaying OFFICIAL panel]** — [dailyplay.org](https://dailyplay.org/krillion/puffer-party/); [krillionanswerkey.com](https://krillionanswerkey.com/puffer-party)
- User screenshot: "basically hot potato but for krillion", 2–16 players, live multiplayer, ~14,000 playing, beta label. **[SCREENSHOT]** (caller brief)
- Wikipedia: Puffer Party "is designed to play similarly to hot potato"; lobbies run 2–10 players, or up to 16 in some custom lobbies. **[PRESS]** — [Wikipedia: Krillion](https://en.wikipedia.org/wiki/Krillion) (via search summary)
- **Fuse:** under default settings each puffer gets a hidden fuse of random length, **10–30 seconds**. **[FAN, attributed to the official FAQ]** — [krilliongame.dev](https://krilliongame.dev/puffer-party); [mokigame.com](https://mokigame.com/guides/krillion-puffer-party); [oneinakrilliongame.com](https://oneinakrilliongame.com/krillion-puffer-party)
- **Fuse carries over:** the fuse belongs to the whole room. The time left when you pass carries over to the next holder, and the fuse keeps running during passes. **[FAN, attributed to FAQ]** — [krilliongame.dev](https://krilliongame.dev/puffer-party); [krilliondaily.com](https://krilliondaily.com/krillion-puffer-party)
- **Minimum turn floor:** if fewer than **8 s** remain at a pass, the timer is raised back to 8 s so the next player has a fair chance to type. Private rooms show a "Min. turn 8s" setting. **[FAN, attributed to FAQ; setting observed in rooms]** — [krilliongame.dev](https://krilliongame.dev/puffer-party); [nisu.io](https://nisu.io/guides/krillion-multiplayer/)
- **After a pop**, a new random fuse begins. **[FAN]** — [krilliongame.dev](https://krilliongame.dev/puffer-party)
- The official FAQ reportedly calls the fuse randomness "intentional, not a glitch". It also says server or Wi-Fi lag can make the puffer look still active on your screen after the turn has passed or the puffer has popped. The creator asks anyone who thinks this needs a redesign to "make a post on the subreddit referencing this FAQ section". **[OFFICIAL FAQ via search snippets]** — [krillion.io/faq](https://krillion.io/faq)
- **Hearts:** the fuse running out in your hands costs you a heart. Players start with **2 hearts** and are out after losing both. **[PRESS]** — [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/). One low-quality site says 3, which conflicts — per search summary of [GameRant results](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/)
- **Extra heart meter:** you need **600 Krillion points** to gain a life. **[PRESS]** — [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/). Fans give the default meter as 600 points, adjustable in steps of 50, with a heart cap of **5** by default — [nisu.io](https://nisu.io/guides/krillion-multiplayer/); [pufferparty.wiki](https://pufferparty.wiki/how-to-play/). Conflicting: one fan site says 150 points per heart, capped at 3 extra — search summary of [krillion-game.org/party](https://krillion-game.org/party/)
- **Rarity:** rarer answers are worth more points toward the meter, so they earn hearts faster, "but finding it takes time while the fuse burns". **[OFFICIAL rule + FAN elaboration]** — [krillion.io/party](https://krillion.io/party); [krillionhub.app](https://krillionhub.app/puffer-party/)
- **Answer validity:** each accepted answer must be a valid (recognised) answer to the prompt and not already used for the current prompt. "Anything already said in that round is out." **[OFFICIAL rule + FAN]** — [krillion.io/party](https://krillion.io/party); [pufferparty.org](https://pufferparty.org/)
- **Winner:** the last player with a heart left wins. **[FAN, consistent with GameRant's elimination description]** — [pufferparty.org](https://pufferparty.org/); [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/)
- **Prompt source:** prompts are reused from the single-player content, so GameRant advises playing more daily dives or themed packs to prepare. **[PRESS]** — [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/)
- Conflicting fan claim: a "shared 20-second clock with points for rarer answers" variant, which doesn't match the hidden-fuse description. Probably wrong or a clone. — search summary of [krillion.io/party results](https://krillion.io/party)

### Inferences
- **Wrong answers seem to cost nothing except time.** No source describes a penalty for an invalid or repeated guess, so the inferred loop is: type, get rejected, retype while the fuse burns. The fuse is the only "pop" condition. None of the sources lists "too common an answer" or "repeat" as a pop cause; repeats are simply rejected. (Inferred)
- **Turn order** is described only as "pass", never as "choose a target". The likely design is clockwise seat order, skipping eliminated players. (Inferred; no source specifies targeting)
- **Does the timer shrink?** Not progressively, as far as any source says. Each puffer gets one random fuse, and passes drain it until the 8 s floor kicks in. The effective per-turn time therefore shrinks within a single puffer's life, then resets on pop. (Inferred from carry-over + floor)
- **Prompt changes:** unclear whether a pop changes the prompt. "Current question" and "in that round" suggest the used-answer list is per prompt or round, and fans say "after a pop a new random fuse begins". A plausible design (unverified) is that each pop ends a round, then a new prompt and a clean used-answer list follow.
- **Rarity as risk/reward:** common answers are fast and safe, so the puffer passes quickly. Rare answers take longer to recall but earn hearts. The hidden fuse turns this into a bluff-free push-your-luck. (Design inference)
- **Rebuild spec (designer's reconstruction, not a copy):** state = {prompt, usedAnswers set, holderSeat, fuseRemaining (hidden), players[hearts, meterPoints]}. On a valid unused answer: add points based on that answer's rarity to the player's meter; if meter ≥ threshold and hearts < cap, grant +1 heart and subtract the threshold; holder = next alive seat; fuseRemaining = max(fuseRemaining, minTurn). On fuse ≤ 0: holder loses 1 heart (eliminated at 0); roll a new fuse in [min, max]; probably a new prompt. Win when one player is still alive. Server-authoritative timer, so clients never see the fuse value.

### Gaps
- Whether the prompt changes after each pop, and whether the used-answer list resets: not confirmed.
- Who holds the puffer first and who gets it after a pop (the popped player, the next seat, random?): no source.
- Exact rarity-to-points formula: not published. A search for Krillion's scoring formula returned nothing relevant.
- Whether answers are revealed to all players as they're typed (shared feed) or only once accepted: not stated, though "can't reuse" implies the used answers are visible to everyone.
- Typo tolerance or fuzzy matching of answers in multiplayer: no source.

---

## 2. Table sizes, player counts and match structure

### Takeaway
Play Now offers table sizes 1v1, 3s, 4–6 and 8–10. Hosted custom rooms can go up to 16 seats. A match is a single elimination game, not a fixed number of rounds. No source says the rules differ by table size beyond the number of players.

### Cited Findings
- Matchmaking options are 1v1, 3s, 4–6 and 8–10. **[SCREENSHOT; FAN corroborates]** — caller brief; [krillion.run](https://krillion.run/puffer-party/); [dailyplay.org](https://dailyplay.org/krillion/puffer-party/)
- GameRant: Puffer Party can be played 1 vs 1, or in lobbies of 3, 4–6 or 8–10 players. **[PRESS]** — [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/)
- Wikipedia: lobbies 2–10, or up to 16 in some custom lobbies. **[PRESS]** — [Wikipedia](https://en.wikipedia.org/wiki/Krillion)
- A hosted room defaults to 6 seats ("lives 2, minimum turn 8s, seats 6, heart cap 5, 600 points per heart"). Another fan site says the client caps a room at 16 seats. "Seats" is a configurable setting. **[FAN]** — [nisu.io](https://nisu.io/guides/krillion-multiplayer/); search summary of [pufferpartykrillion.com/rooms](https://pufferpartykrillion.com/rooms)

### Inferences
- **The match ends** at last-player-standing. There's no fixed round count; match length scales with player count × hearts × fuse length. A rough estimate (inferred): an 8-player table with 2 hearts each needs at least 15 pops to finish, and more if extra hearts are earned. At about 20 s average per fuse, that's roughly 5–7 minutes or more.
- **The 1v1 table** is the same hot-potato game with only two seats, so the puffer alternates between the two players. The 7-prompt simultaneous "duel" described on krillion.org and krilldaily.com appears to belong to clone sites. (Inferred from source mismatch)
- **Table-size buckets** are probably there to keep queues healthy (ranges rather than exact counts). The match probably starts when the bucket's minimum fills, after a countdown. (Inferred; no source on queue logic)

### Gaps
- Whether hearts, fuse range or meter threshold differ by table size in matchmade games: no source.
- Lobby countdown, minimum players to start, and whether matches start below max capacity: no source.
- Draw handling (for example, a simultaneous final pop): no source.

---

## 3. Rating system and matchmaking

### Takeaway
"Rated" queues you with players near your rating and changes your rating after the match. "Quick play" is unrated. The rating is Elo-style (sources say "Elo"; no formula published) and is stored in the browser unless you sign in with Google. Starting rating, K-factor and the multiplayer update method are all unverified.

### Cited Findings
- Rated = "near your rating, it moves". Quick play = unrated. **[SCREENSHOT]** — caller brief; corroborated by [nisu.io 1v1 guide](https://nisu.io/guides/krillion-1v1/) and [krillion.mom](https://krillion.mom/guides/rated-vs-quick-play/)
- Rating is saved in your browser, or to your Google account if you sign in on krillion.io. **[FAN, matches SCREENSHOT "saved in browser unless signed in"]** — search summary of [krilliongame.net](https://krilliongame.net/puffer-party/) and related guides
- "Rated games change it with an Elo update after each game", with a "+/- rating delta after matches". **[FAN]** — [krilliontoday.com](https://krilliontoday.com/puffer-party); [krilliongame.net](https://krilliongame.net/puffer-party/)
- Observed lobby ratings: the user saw **1147**. Fan sites report seeing **1200** and stress that this is one lobby observation, "not a verified starting rating". **[SCREENSHOT; FAN]** — caller brief; search summary of [krillion.mom](https://krillion.mom/guides/rated-vs-quick-play/)
- Claims of a starting rating of 1000, "±16 vs equal opponent, max 32 per match", and "six Elo leaderboards" come from everythingle.com pages about a "Krillion Ranked/City" variant. A Krillion companion site says the 1v1 K-factor formula "is not published". **[FAN, likely clone or variant; UNVERIFIED]** — [everythingle Krillion Ranked](https://everythingle.com/games/krillion-ranked/); [krillion-unlimited.io](https://krillion-unlimited.io/)
- nisu.io's guide says it did not test rating calculations, so the formula is unverified. **[FAN]** — [nisu.io](https://nisu.io/guides/krillion-1v1/)
- Background for multiplayer (FFA) rating: the common approach splits a free-for-all into pairwise matchups and sums expected scores, giving a zero-sum update ([arXiv 2008.06787](https://arxiv.org/pdf/2008.06787)). A simpler placement method has players lose rating to those placed above and gain from those placed below ([teslo](https://www.npmjs.com/package/teslo)). TrueSkill uses the full finishing order, whereas Elo looks only at win or loss ([Microsoft Research](https://microsoft.com/en-us/research/wp-content/uploads/2006/10/Game-Developer-Feature-Article-Graepel-Herbrich.pdf)). OpenSkill's Plackett-Luce model is recommended for most multiplayer cases ([arXiv 2401.05451](https://arxiv.org/html/2401.05451v1)). Pairwise outcomes within one many-player event are not independent ([arXiv 2101.00400](https://pdf.arxiv.org/pdf/2101.00400)).

### Inferences
- **Starting rating:** the observed values (1147, 1200) suggest a start of about 1000–1200 that drifts from there. A 1200 start is common in casual Elo implementations, but this is unconfirmed. (Inferred)
- **Rating update:** for tables of 3 or more, Krillion most likely ranks players by elimination order (first out = last place) and applies pairwise Elo. For a rebuild, use pairwise Elo with K scaled by 1/(N−1), or OpenSkill/Plackett-Luce. (Design recommendation, not verified behaviour)
- **Anonymous ratings:** keeping ratings in localStorage when not signed in makes ratings easy to reset or farm. The Google sign-in moves the rating server-side. (Inferred)
- **Separate ratings per bucket:** unknown whether each table size has its own rating. The screenshot shows a single number, which suggests one rating. (Inferred)
- **Bots:** no source mentions bots. With about 14k concurrent players, bots may not be needed. (Inferred)

### Gaps
- Rating formula, K-factor, provisional period, rating floor: not published, and unverified.
- Matchmaking window (±rating range, how it widens over time) and typical queue times: no source.
- Whether there are leaderboards for Puffer Party rating: no reliable source.
- Bots or backfill: no source.

---

## 4. Rooms (host, join, settings)

### Takeaway
Any player can host a room without an account. Visibility is "Public · Listed" (appears in a public room list) or "Private · Code Only". Rooms have a four-letter code and a URL of the form /party/CODE. The host's Room Settings expose starting lives, max lives (heart cap), minimum turn length, max players (seats) and points per extra heart. No source confirms kick, spectating or category selection.

### Cited Findings
- Hosting flow: enter a nickname, switch "Public · Listed" to "Private · Code Only", press Host a Room, then share the four-letter code or the address krillion.io/party/CODE. Hosting while Public is selected gives a listed room. **[FAN relaying in-client labels; matches SCREENSHOT]** — [nisu.io](https://nisu.io/guides/krillion-multiplayer/); search summary of [krillion.mom host-room](https://krillion.mom/guides/host-room/)
- Join: type the code in the "Room code" field under "Join by Code". **[FAN; matches SCREENSHOT]** — [krillion.mom](https://krillion.mom/guides/puffer-party/); [krillion.quest](https://krillion.quest/krillion-puffer-party/)
- You can create and enter a private room without signing in. **[FAN]** — [nisu.io](https://nisu.io/guides/krillion-multiplayer/)
- The Room Settings button lets the host adjust starting lives, max lives, minimum turn length, max number of players, and the score points needed to gain a life. **[FAN]** — search summary of [krillioncheats.com](https://krillioncheats.com/puffer-party/) / [nisu.io](https://nisu.io/guides/krillion-multiplayer/)
- Observed defaults: lives 2, min turn 8 s, seats 6, heart cap 5, 600 points per heart, meter step 50. One site claims an absolute heart cap of 10 and custom lives up to 10. Another claims hosts can pick lives 1/2/3, but that is a separate fan project. **[FAN]** — [nisu.io](https://nisu.io/guides/krillion-multiplayer/); search summary of [pufferparty.wiki](https://pufferparty.wiki/how-to-play/) and [pufferpartykrillion.com](https://pufferpartykrillion.com/rooms)
- One outlier claims a 6-digit invite code. The others all say four letters. **[FAN conflict]** — search summary of room-code guides

### Inferences
- **The fuse range is probably not host-adjustable**, since only "min turn" shows up in observed settings. Fans say "10–30 s under default settings", which hints it might be adjustable, but this is unconfirmed. (Inferred)
- **Category or prompt selection by the host** is not mentioned anywhere, so the server probably picks prompts from the shared prompt pool. (Inferred)
- **Four-letter codes** give about 457k combinations (26^4), enough for concurrent rooms when short-lived codes are recycled. (Design note)

### Gaps
- Kick or ban, host migration, spectating, mid-game join or rejoin, rematch or play-again button: none of these is documented. One search noted explicitly that nothing describes a kick control.
- Public room list contents (shown fields, sorting, whether in-progress rooms are listed): no source.

---

## 5. Realtime tech, anti-cheat, chat, reconnect

### Takeaway
There is little public information. The FAQ admits that server or Wi-Fi lag can desync the puffer display, which implies a server-authoritative timer with client-side rendering. Fans mention a "Reconnecting" state but no documented grace period. No chat or emotes are documented.

### Cited Findings
- Lag can make the puffer look like it's still going after the turn passed or it popped. **[OFFICIAL FAQ via snippet]** — [krillion.io/faq](https://krillion.io/faq)
- If the screen says "Reconnecting", use the room reconnect checks. Official pages don't specify a reconnect allowance, a pause or a restored heart. **[FAN]** — [krillion.mom](https://krillion.mom/guides/puffer-party/); [krilliongame.net](https://krilliongame.net/puffer-party/)
- Wi-Fi hiccups hurt more here than in the Daily Dive, because a lagging player can end up with a short turn. **[FAN]** — [krilliondaily.com](https://krilliondaily.com/krillion-puffer-party); [GameRant](https://gamerant.com/krillion-puffer-party-tips-rules-how-play/)
- Searches for spectate, chat or emotes returned nothing for Puffer Party. **[absence]**
- Fan "cheat sheet" or answer-list sites exist for Puffer Party prompts (for example, minutecryptic.today's "Puffer Party answers"). nisu.io says its tool "does not read multiplayer rooms or their used answers". **[FAN]** — [minutecryptic.today](https://minutecryptic.today/krillion-puffer-party-answers); [nisu.io](https://nisu.io/guides/krillion-multiplayer/)

### Inferences
- **Transport** is almost certainly WebSockets (or a similar persistent connection), because the game has a live shared timer and a "Reconnecting" state. Not verified: network inspection was blocked.
- **The hidden fuse doubles as anti-cheat:** keeping fuse length server-side stops clients from timing passes. The second-tab answer lookups shown by cheat-sheet sites are the main cheating vector. In a rebuild, short turns (8 s floor) limit how much lookup helps. (Inferred)

### Gaps
- Protocol, server stack, tick or latency compensation: unknown, since direct observation was blocked.
- Any profanity filter for nicknames, report tools or rate limiting: no source.

---

## 6. Context: creator, launch, status, community

### Takeaway
Krillion launched July 2026 from a pseudonymous solo developer ("kp"). Puffer Party is live but labelled beta. The official FAQ lagged behind and still described multiplayer as "planned" as late as October 2026. Feedback goes through the official subreddit.

### Cited Findings
- Creator is pseudonymous "kp", a 23-year-old American CS grad, who warns about impersonators. **[OFFICIAL FAQ via search]** — [krillion.io/faq](https://krillion.io/faq)
- The FAQ answers "are you going to make krillion multiplayer?" with "Eventually, yes… a party game based on Krillion in the planning stages". As of 20 Oct 2026 that wording still didn't match the live lobby. **[OFFICIAL FAQ + FAN observation]** — [krillion.io/faq](https://krillion.io/faq); [nisu.io](https://nisu.io/guides/krillion-multiplayer/)
- Released 15 July 2026 (Wikipedia). Euronews reports about 6 million daily active users, per the creator's comments to Fast Company. **[PRESS]** — [Wikipedia](https://en.wikipedia.org/wiki/Krillion); [Euronews, 5 Dec 2026](https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet)
- Puffer Party is free with no unlock prompt. One site says it has been free "during a beta window". **[FAN]** — search summary of [krillion.io/party results](https://krillion.io/party)

### Inferences
- The /faq timer section and its "post on the subreddit" line suggest the fuse randomness drew complaints, which the creator defended as intentional. For a rebuild, consider showing a vague danger cue (for example, the puffer swelling) instead of a fully hidden timer, to reduce perceived unfairness. (Design inference)

### Gaps
- No Reddit threads, Discord announcements, patch notes or video breakdowns could be read (search returned none, and fetches were blocked). The launch date of Puffer Party specifically is unknown.
