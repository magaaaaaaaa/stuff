# Krillion ("The Daily Dive"): core loop and scoring teardown

> **How this was researched (read first).** In this session krillion.io and every other site failed to resolve for WebFetch (beebom.com, mobilesyrup.com, aiidelist.com and similarlabs.com were tried; each gave a DNS/allowlist failure). Everything below comes from **web-search result summaries** (about 14 searches) checked against the user's own screenshots. I could not open the site, its FAQ or its JS bundle, so **no scoring code was inspected**.
> The search results are full of **unofficial SEO "guide", "wiki" and "unlimited" clone sites** (krillionguide.com, krillionwiki.com, krillionunlimited.org, divekrillion.com, krillion.game, playdaily.org and others). They often disagree with each other, and some describe their own clone rules. I give more weight to (a) the user's screenshots, (b) press coverage (Dexerto, Yahoo, Euronews, TechRadar, GameRant) and (c) the one independent technical write-up (parv.bearblog.dev). Labels used: **VERIFIED** means the screenshots plus at least one independent source agree, or several reputable sources agree. **REPORTED** means one or a few secondary sources say it. **INFERRED** is my own reasoning.
> Before building on this, allow krillion.io in the network settings and re-check krillion.io/faq and the network calls on the results screen.

## Q1. How are per-answer points computed, and how do totals map to 0–700?

### Takeaway
Points are **not** a continuous function of how many players gave the answer (no share, log or rank formula). Every accepted answer in a prompt's answer bank carries a **preset rarity tier**, and each tier has a fixed point value: Plankton 10, Too Clever 15, Schooler 30, Rare 60, Deep Cut 85, One in a Krillion 100. An invalid answer or a timeout scores 0. A dive is the sum of 7 answers, so it runs from 0 to 700. Depth is points × 10 m (320 pts = −3,200 m; a perfect dive = 7,000 m). The 0–150 / 151–250 / 251–350 / 351–449 / 450+ bands are **total-score ranks** that reuse the tier names. They are not per-answer tiers.

### Cited Findings
- Tier point values are listed by most guides as Plankton 10, Schooler 30, Rare 60, Deep Cut 85, One in a Krillion 100. Several also add a **Too Clever = 15** tier between Plankton and Schooler. — [krillioncheats.com](https://krillioncheats.com/scoring/); [playkrilliongame.com](https://playkrilliongame.com/krillion-scoring); [krillionunlimited.org](https://krillionunlimited.org/scoring/) lists only the five tiers, without Too Clever
- The user's screenshots show per-answer scores of 30, 60, 85 and 0. These match the Schooler, Rare and Deep Cut values and the invalid case exactly, which supports discrete tier scoring (VERIFIED by agreement between screenshots and sources).
- Press describe the scale as "one of five categories, from common 'plankton' answers worth 10 points up to the rarest 'one in a krillion' answers worth 100." — [Yahoo / Fast Company-derived coverage](https://www.yahoo.com/lifestyle/family-relationships/articles/krillion-gen-z-favorite-trivia-140000360.html). The press count of 5 categories conflicts with the 6-tier count on guide sites. Too Clever may be a later addition or may be rarely used: one companion site says the full reveal for 13 Oct 2026 contains no Too Clever entries. — [krillionwiki.com](https://krillionwiki.com/scoring/krillion-rarity-tiers)
- Too Clever is described (attributed to the official FAQ) as "the go-to 'obscure' pick that isn't actually that obscure". In other words, an answer that players reach for because they think it is rare gets demoted below Schooler. — [krilliontoday.com](https://krilliontoday.com/too-clever); [raritygame.com](https://raritygame.com/guides/too-clever-answers/)
- Depth is 10 m per point, so 100 pts = 1,000 m and a perfect 7-prompt dive = 7,000 m. — [minecraft.how guide](https://minecraft.how/blog/post/minecraft-krillion-guide); [aiidelist guide title "Reach 7,000 Meters"](https://aiidelist.com/blog/krillion-game-guide-how-to-play-rare-answers). This is consistent with the screenshot: 320 pts = −3,200 m (VERIFIED).
- Total-score bands are 0–150 Plankton, 151–250 Schooler, 251–350 Rare, 351–449 Deep Cut, 450+ One in a Krillion. — [thekrillion.com](https://thekrillion.com/scoring), which matches the user's screenshot. A conflicting version, [krillionwiki.com](https://krillionwiki.com/scoring/krillion-rarity-tiers), gives 351–450. The screenshot settles it at 351–449.
- Points depend on rarity, not speed. The timer is only a deadline and gives no speed bonus. — [search summary of two-minute-drill / divekrillion guides](https://two-minute-drill.com/daily-games/krillion/how-to-play)
- Reported strong scores: a TikTok player scored 595, and Ludwig scored 545 blindfolded, which "beat 99% of players". — [Dexerto](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/); [newsminimalist](https://www.newsminimalist.com/articles/krillions-autocorrect-flaw-lets-blindfolded-player-score-545-points-679cfdf2)
- A clone variant ("Krillion Unlimited" on a third-party site) reportedly uses 4/8/16/32/64/100. **This is not the official daily game.** — [krillionverse.com](http://krillionverse.com/guides/krillion-scoring-tiers)

### Inferences
- Per-answer minimum is 0 (invalid or timeout) and the lowest valid score is 10. The maximum is 100. Each total is the sum of 7 values from {0,10,15,30,60,85,100}, so the theoretical range is 0–700. If ~545 beats 99% of players, typical scores sit far below the cap (likely ~200–350, which fits the example of 320). The **tier gaps are deliberately convex**: +20, +30, +25, +15 above Schooler. The big jump is Schooler to Rare, so the design rewards leaving the obvious-answer zone more than hair-splitting at the top.
- The total-rank thresholds (150/250/350/450) are roughly "an average of about 21/36/50/64 per answer". So "Deep cut" as a total means averaging about Rare.
- To rebuild: store `tier` per (prompt, canonical answer), map tier to points in a table, sum 7 rounds, depth = 10 × points, then map the total to a rank band.

### Gaps
- I could not confirm the official FAQ wording, whether Too Clever is still live as of Dec 2026, or whether tiers are ever re-tiered after launch day. The site was unreachable.

## Q2. How are answers validated (answer lists, fuzzy matching, aliases, plurals, external-DB constraints)?

### Takeaway
Each prompt has a large **curated answer bank** (thousands of accepted answers per prompt, each with up to about 10 aliases), built with LLM help plus word-frequency/familiarity data and a manual review. Free-text input is normalised: spaces are ignored, a leading "The" is dropped and a final "s" is dropped. It is then fuzzy-matched with a length-scaled edit-distance tolerance. The game shows the corrected answer before scoring it. Anything not in the bank scores 0, even when it is factually valid. This lenient autocorrect became a famous exploit in Nov 2026.

### Cited Findings
- Matching rules inferred by an independent reverse-engineering post (summarised): the autocorrect "ignores spaces and a leading 'The,' drops a final 's,' and allows no typos for guesses up to four letters, one for five to seven, and two for longer guesses." The author built an archive of 818 prompts and about 293,000 tiered answers. — [parv.bearblog.dev](https://parv.bearblog.dev/krillion/) (via [HN blogs newsletter](https://hnblogs.substack.com/p/hn-blogs-271126))
- "A single prompt can contain thousands of accepted answers, each with up to 10 aliases, so forgiving edit-distance autocorrect creates bizarre hash collisions." — [search summary citing write-ups on the James method](https://parv.bearblog.dev/krillion/)
- "James method": players type a common first name and autocorrect upgrades it to some obscure "James …" answer. Krillion's Instagram reported **1,275,309 "James" entries in two days**. — [Dexerto on X](https://x.com/Dexerto/status/2126775638342164969)
- Ludwig typed nonsense like "Sonos" and "Bonos" blindfolded and scored 545. "sonos" was autocorrected to "sailing dinghy". The creator said autocorrect is "getting way out of hand" and is considering **removing autocorrect for some rare answers**. No change had been confirmed at the time of reporting (about 28 Nov 2026). — [Dexerto](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/); [GameRant](https://gamerant.com/krillion-flaw-ludwig-clues/)
- When the input looks like a misspelling of a known answer, the game can show the corrected version before scoring it. Common alternative names are accepted (examples given: Kyiv/Kiev, Courgette/Zucchini, Clue/Cluedo). An answer not on the list is a miss however it is spelled. — [search summary of divekrillion / two-minute-drill guides](https://divekrillion.com/faq)
- The FAQ (as reported) says some prompts are scored entirely mechanically against a word-frequency/familiarity database, while others get "a combination of LLM assistance and a manual pass". — [Yahoo coverage](https://tech.yahoo.com/puzzles/connections/articles/krillion-hooking-gen-z-gen-100000942.html); [krillionguide.com](https://krillionguide.com/en/rarity)
- Press credit "AI-generated answer lists of thousands of entries" as central to the game. — [Euronews](https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet); [Particle: "AI-Scored Daily Trivia"](https://particle.news/story/krillion-ai-scored-daily-trivia-game-draws-millions)
- Edit-distance thresholds from other guides vary ("one slip for 5–8 letters, two for longer"; "one in short words, two or three in long ones"). These are less reliable than the bearblog analysis. — [search summary](https://two-minute-drill.com/daily-games/krillion/how-to-play)
- A third-party remix repo describes a fuzzy rule in which the match must share the first letter and be the unique best candidate. **This is a fan remix, not confirmed official.** — [github.com/btyagi-code/krillion-update](https://github.com/btyagi-code/krillion-update)

### Inferences
- Constraints like "(1,000+ IMDb votes)", "starts with B", "one-word … ends in I" show that answer banks are **generated from structured external datasets** (film databases filtered by vote count, gazetteers of cities/towns, food lexicons). The constraint keeps the bank finite and auditable, and the vote count gives a familiarity signal for tiering. Rarity probably mixes dataset popularity (IMDb votes, page views, word frequency) with LLM/human judgement.
- Valid-but-unlisted answers get 0. That is the main fairness complaint risk, and the reason for broad alias lists and lenient autocorrect.
- **Design lesson for a rebuild:** fuzzy tolerance has to be weighed against bank density. Recommended: require the corrected match to be unique and to share the first letter, make the tolerance stricter for high-tier answers, show the correction to the player, and add a confirm step or forbid correction into Deep Cut/One-in-a-Krillion tiers. For Russian, normalisation must also handle ё/е, case/declension endings (instead of the English "drop final s"), Latin/Cyrillic look-alikes and transliteration variants as aliases.

### Gaps
- I could not read the full bearblog post or the site JS. The exact normalisation order, tie-breaking between equally close candidates, and whether autocorrect was later tightened (after 28 Nov 2026) are unconfirmed.

## Q3. Timer behaviour: timeout, skip, attempts, autocomplete vs free text

### Takeaway
There are 7 prompts with **25 s each** and **free-text** entry (no multiple choice or answer list). A timeout scores 0 and the game moves on. Rejected (unrecognised) guesses most likely **do not** end the round, so you can keep typing until something valid is accepted or the clock runs out. An accepted answer locks in. Speed earns nothing.

### Cited Findings
- 7 prompts, 25 seconds each, same 7 prompts for everyone each day; free; no account needed. — [Yahoo](https://www.yahoo.com/lifestyle/family-relationships/articles/krillion-gen-z-favorite-trivia-140000360.html); [beebom (search summary)](https://beebom.com/puzzle/krillion/). VERIFIED by the screenshots.
- "There is no list of answers to choose from." — [Yahoo coverage](https://tech.yahoo.com/puzzles/connections/articles/krillion-hooking-gen-z-gen-100000942.html)
- When the timer reaches zero the prompt ends with 0 points and the next prompt begins. — [search summary of guides](https://krillion-unlimited.io/how-to-play/)
- Sources conflict on attempts. One says "one locked-in submission per prompt". Others say unrecognised guesses carry no penalty and you can retype before time expires. — [search summary: divekrillion.com/how-to-play, krillion-unlimited.io](https://divekrillion.com/how-to-play)
- One guide describes a Pass button where "your third pass ends the dive". That source is probably a clone, so treat it as unverified for the official game. — [search summary](https://krillionunlimitedplay.com/how-to-play/)

### Inferences
- The screenshot shows invalid answers in quotes with 0 points. A plausible reading is that the results list your **last submitted or typed text** for a round that ended without a match, either on timeout or because a non-matching guess was locked in. Which of these happens could not be confirmed. The autocorrect exploit, where gibberish always resolves to *something*, fits a model where a submission is resolved immediately against the bank.
- Suggested rebuild: free text plus Enter to submit. On no match, shake/flash and keep the round open. On a match, show the canonical answer and its tier, then auto-advance. On timeout, record the typed text as invalid with 0. Do not offer autocomplete, because it would leak the answer bank.

### Gaps
- Official behaviour for: multiple attempts vs one submission, whether a skip/pass button exists in the official daily, and whether the timer pauses between prompts.

## Q4. Cold start, rarity source, and score finality

### Takeaway
There is no cold-start problem because rarity is **not crowd-sourced live**. Tiers are assigned in advance by editors (LLM plus familiarity data plus manual review). This is Krillion's stated departure from *Pointless*, which used survey data. Scores are therefore final as soon as you play. The "N other players chose this" counts are live social context and do not feed the score.

### Cited Findings
- "The game mechanic was inspired by Pointless … Unlike Pointless, which used survey data…" Krillion assigns a set rarity per accepted answer. — creator kp quoted via [Yahoo / Fast Company coverage](https://tech.yahoo.com/puzzles/connections/articles/krillion-hooking-gen-z-gen-100000942.html)
- Per guides citing the official FAQ, tiers "are not computed live from that day's player vote percentages" but are preset via frequency/familiarity databases plus LLM-assisted human curation. — [krillionguide.com](https://krillionguide.com/en/rarity); "tiers are our own estimates, not live counts of what other players typed" — [search summary quoting a guide/FAQ text](https://divekrillion.com/faq)
- Conflicting claim: "the fewer players who typed your answer, the deeper you sink". This comes from unofficial guides and contradicts the FAQ-attributed statements. — [search summary](https://krillion-game.com/tiers/)
- The game logs what players type, as the published count of 1,275,309 "James" entries shows. — [Dexerto on X](https://x.com/Dexerto/status/2126775638342164969)

### Inferences
- "N other players chose this" (from the screenshot) is computed from live submission logs, shown per answer for social proof. Those logs probably also feed **re-tiering of future or archived prompts** and the Too Clever demotion (answers that many players choose because they *think* they are rare). That last part is unconfirmed.
- For a rebuild in a new market, preset tiers solve day-one fairness and keep the score final at once. A hybrid is possible: preset tiers, then a nightly job that re-tiers using real pick rates once the sample is large enough. Changing scores players have already received should be avoided.

### Gaps
- No confirmation of whether pick counts are global or per-day, whether they include autocorrected entries, or whether tiers have ever been changed after the fact.

## Q5. Results screen: percentile, distribution, depth log, per-round breakdown, sharing

### Takeaway
The end screen shows the total score with depth, a total-score rank band, a percentile against the day's real players ("beat 99% of players"), and a per-round breakdown with the prompt, your answer (canonical form, or quoted invalid text), tier icon, points and "N other players chose this". There is also a copyable share text with **one rarity emoji per answer**. Paid extras: an Archive of past dailies and an Unlimited mode.

### Cited Findings
- Daily score sharing lets players copy results, "including an emoji pictograph showing the rarity of each answer". — [Euronews / search summary](https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet)
- Percentile against players: Ludwig's 545 "beat 99% of players". — [Dexerto](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/)
- One unofficial guide says the percentile appears only after at least 5 other players have finished. A fan tribute site simulates 4,000 divers for its own percentile, which is irrelevant to the official game. — [search summary](https://github.com/Shayur12/krill-cl)
- Archive (replay past dailies) and Unlimited mode are paid. One source reports a one-time $5 Archive unlock; the developer says any unlock removes ads across the site. — [beebom (search summary)](https://beebom.com/puzzle/krillion/); [similarlabs Unlimited guide title](https://similarlabs.com/blog/krillion-unlimited-guide)
- Daily dives are numbered (e.g., Dive #154 = 16 Dec 2026, #155 = 17 Dec 2026). Answer-guide sites publish post-day reveals. — [GameRant](https://gamerant.com/krillion-answers-today-december-17-dive-155/)

### Inferences
- The numbering puts Dive #1 at about mid-July 2026, which matches the reported July 2026 launch.
- The "depth" visualisation is a cosmetic, linear transform of score (×10 m) with ocean-zone theming. Rank names reuse the answer-tier names, which keeps the vocabulary small.
- A rebuild needs: a server-side tally of each day's scores for the percentile and histogram, per-answer pick counts, and a share string (header with day number and score/depth, then 7 tier emoji).

### Gaps
- I could not see the official histogram/chart, the "dive log" visualisation, or the exact layout of "The Catch". These are described from the user's screenshots and guide summaries only.

## Q6. Background, FAQ, creator, press

### Takeaway
Krillion was made by a pseudonymous 23-year-old US CS graduate known as "kp". It launched in July 2026, was inspired by *Pointless*, reportedly reached about 6M daily players by late Nov 2026, and grew mainly through TikTok and share text. The official FAQ is at krillion.io/faq but was unreachable here.

### Cited Findings
- Creator "kp", 23, American CS graduate; about 6M daily players per kp's comments to Fast Company; inspired by Pointless TikTok slideshows. — [Euronews](https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet); [Yahoo](https://www.yahoo.com/lifestyle/family-relationships/articles/krillion-gen-z-favorite-trivia-140000360.html)
- Launched July 2026 (one source says July 2025; most say 2026). — [Dexerto](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/)
- TechRadar feature on the phenomenon. — [TechRadar](https://www.techradar.com/phones/krillion-has-taken-the-internet-by-storm-i-spoke-to-gamers-and-publishers-about-what-the-browser-based-trivia-phenomenon-could-mean-for-the-future-of-mobile-gaming-i-play-it-every-day-when-i-wake-up)
- I found no Show HN or Product Hunt launch thread. The bearblog autocorrect post circulated on HN around 27 Nov 2026. — [hn.today](https://hn.today/s/reverse-engineering-krillions-autocorrect)

### Inferences
- Things may have changed recently: autocorrect leniency (under review since late Nov 2026) and possibly the Too Clever tier.

### Gaps
- Primary FAQ text, any developer interview beyond the quotes above, and Reddit discussion were not reachable or indexed here.
