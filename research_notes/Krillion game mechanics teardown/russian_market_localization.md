# Launching a rarity-scored daily word/trivia game for Russian-speaking countries: localization and market fit

Research date: 2026-12-17. Method: web search (many Russian news sites such as vc.ru, lenta.ru, meduza.io, themoscowtimes.com and yandex.ru could NOT be fetched from this research sandbox, so a lot of findings rest on search-result snippets and summaries rather than full-page reads; these are marked "snippet-level"). "Verified" = stated in a cited source; "Inferred" = my reasoning, listed under Inferences.

**Most important finding (affects everything else):** the distribution landscape in Russia changed sharply in 2025-2026. WhatsApp was blocked (Feb 2026), Telegram was throttled and then largely blocked for users without a VPN (Feb-Apr 2026, still unresolved as of late 2026), and the state-backed messenger MAX (made by VK) became the largest messenger in Russia by monthly reach (June 2026). Any plan written around "Telegram Mini App + WhatsApp sharing" for Russia is out of date. Outside Russia (Kazakhstan, Uzbekistan, Kyrgyzstan, Belarus, diaspora), Telegram remains a viable channel as far as these sources show, but this was not researched country by country.

---

## 1. Competitors and analogues in Russian

### Takeaway
I found no Russian-language rarity-scored ("Pointless"/Krillion-style) daily game. The nearest analogues are many small Wordle clones and many unofficial "100 к 1" (Family Feud) apps. None appears to have a big audience. That suggests an open niche, but also that word and trivia clones alone do not grow big here.

### Cited Findings
- "Вордли" (Alexander Belousov) is the most visible Russian Wordle clone: 100k+ downloads in RuStore, rating 3.3 from about 90 ratings — [RuStore](https://www.rustore.ru/catalog/app/one.belousov.wordgame) (snippet-level)
- In 2022 Lifehacker reported that a Russian Wordle variant reached more than 10,000 players within two days of launch (dated 2022) — [Lifehacker.ru](https://lifehacker.ru/wordle-5-alternativ/)
- KL:WORDLE is a browser daily game: a new 5-letter word at 00:00 Moscow time, 6 attempts, a dictionary of about 40,000 Russian 5-letter words. This shows that daily games reset on Moscow time — [klauncher.gg](https://klauncher.gg/en/wordle)
- More Wordle clones are on Yandex Games ([app 503336](https://yandex.ru/games/app/503336), [app 204330](https://yandex.ru/games/app/204330)), VK ([app8061543](https://vk.ru/app8061543), [app8054328](https://vk.ru/app8054328)), CrazyGames ([Wordler](https://www.crazygames.com/ru/game/wordler)) and RuStore ([wordlium](https://www.rustore.ru/catalog/app/com.quasigames.wordlium), [pirozhok.wordle](https://www.rustore.ru/catalog/app/com.pirozhok.wordle)). Most RuStore versions have under 1,000 downloads (snippet-level).
- "100 к 1" (Family Feud, a long-running Russian TV show) has many unofficial clones. In RuStore, "Сто к одному (100 к 1): Викторина" has up to 1k downloads and "Ответы 100 к 1" up to 10k — [RuStore pyxgames](https://www.rustore.ru/catalog/app/com.pyxgames.stokodnomu); [RuStore answers app](https://www.rustore.ru/catalog/app/com.sbitsoft.dhanswers100to1). The iOS "Сто к одному" is free, with coins per level and hints unlocked by watching ads — [App Store](https://apps.apple.com/app/id1523611034). There are also VK versions — [vk.ru/app51489951](https://vk.ru/app51489951), [vk.ru/games/app3980843](https://vk.ru/games/app3980843)
- VK's own first mini-game reached 5 million players on VK and Odnoklassniki in three days. This shows how much reach platform-native distribution has — [VK press](https://vk.ru/press/research-games-mini-apps)
- Telegram "bot games" and mini-games are discussed on Habr as a business, with a 2025 monetisation guide — [Habr 911622](https://habr.com/ru/amp/publications/911622)

### Inferences
- "100 к 1" is a culturally familiar format: guessing "what most people said". A rarity game flips it ("say what nobody else says"). That inversion is an easy marketing hook ("Анти-100к1"). This is inferred and was not tested.
- The clones that exist are low quality with weak ratings, so a polished product with a social, shareable result card would stand out. That share card is what made Wordle grow.
- Daily resets should use Moscow time (UTC+3) for Russia, but Kazakhstan (UTC+5 since 2024; not verified here) and Uzbekistan (UTC+5) differ. Choose either a single global reset or per-region resets.

### Gaps
- No reliable DAU/MAU figures for any Russian word game. Download counts come only from RuStore snippets.
- Not checked: Telegram mini-app trivia successes such as Hamster/Notcoin-style "tap" games (they are not trivia) or any Russian Krillion-like game. I found no evidence that one exists.
- No data on Kazakh-, Uzbek- or Belarusian-language word games.

---

## 2. Distribution channels and sharing habits

### Takeaway
In Russia the 2026 channel picture is: VK (the largest social platform, ~95M monthly reach) plus VK Mini Apps, MAX (the state messenger, ~86M monthly reach, supports web mini-apps), Yandex Games (a big HTML5 portal, 60% of traffic from Russia/CIS), and RuStore. Telegram's reach in Russia is collapsing because of blocking. WhatsApp is blocked. Telegram is still important for other CIS countries and the diaspora (inferred).

### Cited Findings
**Messenger and social audiences in Russia (Mediascope, via news reports)**
- January 2026: Telegram 95.978M monthly reach, WhatsApp 89.418M, MAX 73.728M. Telegram became the #1 messenger after WhatsApp's restriction — [Rozetked](https://rozetked.me/news/44765-mediascope-telegram-oboshel-whatsapp-po-populyarnosti-v-rossii); [Hi-Tech Mail](https://hi-tech.mail.ru/news/143717-telegram-vpervye-stal-populyarnee-whatsapp-v-rossii/) (snippet-level)
- June 2026: MAX became the largest messenger by monthly reach at 86.3M (another report says 86.2M). Telegram was second with 75.7M, down about 5.2M in one month. VK had 94.8M monthly reach among Russians 12+ and remained the largest social platform — [Verstka](https://verstka.media/messendzher-max-vpervye-operedil-telegram-po-mesyachnoj-auditorii-v-rossii-mediascope); [Rozetked](https://rozetked.me/index.php/news/47309-mediascope-max-stal-liderom-sredi-messendzherov-v-rossii-po-mesyachnomu-ohvatu); [SecurityLab](https://www.securitylab.ru/news/575217.php); [Vedomosti](https://vedomosti.ru/media/articles/2026/05/19/1198292-max-v-aprele-stal) (snippet-level). In the first half of 2026 MAX grew 38% and VK 5% (same reports).
- In 2025, VK monthly audience was 92.5M — [Habr](https://habr.com/ru/articles/961286) (snippet-level)

**Telegram blocking in Russia**
- Restrictions began in summer 2025 (calls limited, then media slowed). On 13 August 2025 Roskomnadzor announced blocking of Telegram and WhatsApp calls — [e1.ru](https://www.e1.ru/text/world/2025/11/28/76146335/); [Moscow Times RU](https://ru.themoscowtimes.com/2026/01/16/roskomnadzor-nachal-chastichno-blokirovat-telegram-a184705)
- A nationwide slowdown began on 10 Feb 2026. OSW reports that availability to users without a VPN fell to a record low of about 5% in early April 2026, alongside a crackdown on VPNs — [OSW](https://www.osw.waw.pl/en/publikacje/analyses/2026-04-17/russia-blocks-telegram-and-cracks-down-vpns); [Wikipedia: Blocking of Telegram in Russia](https://en.wikipedia.org/wiki/Blocking_of_Telegram_in_Russia)
- Rostelecom reported per-user Telegram traffic falling from 500 MB/month (February) to 50 MB/week-level (single industry claim) — [RBC](https://www.rbc.ru/rbcfreenews/69ce434c9a79473b392b31af); March 2026 inbound mobile Telegram traffic fell 18% — [Hi-Tech Mail](https://hi-tech.mail.ru/news/146700-trafik-telegram-v-rossii-za-mart-sokratilsya-na-18/)
- Roskomnadzor calls these "restrictions" and has not announced a formal ban. VPN-vendor monitors in autumn 2026 say Telegram is mostly unreachable without a VPN. One source says that since July 2026 a foreign eSIM or roaming no longer bypasses the block. **No primary December 2026 status was found** — [VPNAlert](https://vpnalert.com/tools/censorship-monitor/russia/telegram/); [russiable](https://russiable.com/telegram-russia/) (low-quality, commercial sources)
- In July 2026 Russia charged Pavel Durov in absentia with aiding terrorism — reported in the search summary of the [Wikipedia article](https://en.wikipedia.org/wiki/Blocking_of_Telegram_in_Russia) (snippet-level; verify)
- In June 2026 the MAX app reportedly disappeared from the App Store (4 June 2026) — [vc.ru](https://vc.ru/telegram/2974687-blokirovka-telegram-i-ischeznoveniye-max) (snippet-level, could not open)

**WhatsApp**
- In February 2026 Roskomnadzor removed whatsapp.com and web.whatsapp.com from the national DNS system (NSDI). WhatsApp said Russia had tried to block it fully — [Moscow Times RU](https://ru.themoscowtimes.com/2026/02/12/whatsapp-poobeschal-prinyat-meri-dlya-sohraneniya-dostupa-kmessendzheru-vrossii-posle-blokirovki-a187041); [Meduza](https://meduza.io/news/2026/02/12/eto-shag-nazad-kotoryy-mozhet-privesti-tolko-k-snizheniyu-bezopasnosti-lyudey-whatsapp-zayavil-chto-v-rossii-popytalis-polnostyu-zablokirovat-messendzher)

**MAX (VK) mini-apps**
- MAX mini-apps are web pages (HTML/CSS/JS) opened inside the messenger. They come with MAX Bot API, MAX Bridge (a JS bridge) and the React library MAX UI. Users reach mini-apps through a chatbot, and there is no separate storefront. Developers complain about weak debugging tools — [umnico](https://umnico.com/ru/blog/webapps-max/); [Habr 1039030](https://habr.com/ru/articles/1039030/); [vc.ru](https://vc.ru/services/2121074-rossijskij-messendzher-max-sravnenie-s-telegram); [Sber developers](https://developers.sber.ru/help/business-development/max-messenger)
- No source found on games in MAX, or on payments and monetisation for third-party mini-apps.

**VK Mini Apps / VK Play**
- VK Mini Apps monthly audience is about 45-48M (figures vary by source). Games are mostly HTML5 from independent studios — [Habr](https://habr.com/ru/articles/961286); [hi-tech.mail.ru](https://hi-tech.mail.ru/news/139419-vk-vruchila-5-millionov-rublej-avtoram-luchshih-mini-prilozhenij-i-igr/)
- VK Dev Grants 2025 gave out a 5M RUB fund to 3 winners — [hi-tech.mail.ru](https://hi-tech.mail.ru/news/139419-vk-vruchila-5-millionov-rublej-avtoram-luchshih-mini-prilozhenij-i-igr/)
- VK Play supports premium or F2P with IAP via VK Play Market — [vc.ru](https://vc.ru/dev/2276618-vk-play-dlya-razrabotchikov-igr)

**Yandex Games**
- Player geography is 60% Russia/CIS and 40% other countries. The average player spends 55 minutes on the platform. 24,000 games were published and 29,000 removed in 2025. Yandex promotes a hybrid "ads + IAP" model — [wnhub (KII Minsk 2025 talk)](https://wnhub.io/ru/news/monetization/item-47819); [Yandex Games for developers](https://yandex.ru/project/games/for-developers)
- Requirements: the Yandex Games SDK is mandatory, and payments must go only through the SDK. Moderation takes about 3-5 business days. Games whose mechanics and setting copy another game are rejected as duplicates. The most common rejection reason is audio that keeps playing during ads or after switching tabs — [Yandex Games requirements](https://yandex.ru/dev/games/doc/ru/concepts/requirements); [moderation](https://yandex.ru/dev/games/doc/ru/concepts/moderation)

### Inferences
- **Russia:** a plain web app (PWA) on a Russian domain and host, plus a VK Mini App and a MAX mini-app wrapper, plus Yandex Games, is the most resilient mix. A Telegram Mini App should not be the main Russian channel in 2026.
- **Kazakhstan, Uzbekistan, Kyrgyzstan and diaspora:** Telegram is likely still the main messenger and sharing channel. A Telegram Mini App is worth doing for these markets (inferred; no per-country data collected).
- **Sharing:** the text/emoji share card that made Wordle spread works in any messenger. Make it render well in VK, MAX and Telegram, and use the VK share API and deep links. Do not rely on WhatsApp in Russia.
- **The "duplicate" rule on Yandex Games** means the game needs clearly original mechanics and setting there. A rarity-scoring twist probably qualifies, but a near-copy of Krillion's presentation could be at risk.
- **Google/Apple:** RuStore is the Russian Android store alternative. Apple's App Store has removed Russian apps under pressure (e.g. MAX), and Apple in-app payments with Russian cards have been broken since 2022 (general knowledge, not re-verified here). Web-first is safer than native.

### Gaps
- No primary-source December 2026 Telegram status in Russia.
- No Telegram usage stats for KZ/UZ/KG/BY.
- No data on game monetisation inside MAX mini-apps, or whether MAX supports payments for third parties.
- No VK Mini Apps revenue share figures.
- Not researched: RuStore and Google Play availability for paid apps (Google Play billing for Russian users has been suspended since 2022 — general knowledge, not verified in this session).

---

## 3. Matching Russian answers (morphology, normalisation, fuzzy matching)

### Takeaway
For short single- or few-word answers, a dictionary-based lemmatiser (pymorphy3) plus deterministic normalisation (lowercase, ё→е, punctuation and hyphen cleanup, Latin→Cyrillic transliteration) plus a fuzzy/typo layer (SymSpell or rapidfuzz against the canonical answer list) is the standard and practical stack. Context-based tools (Mystem's statistical disambiguation, Natasha/Slovnet) add little for one-word answers. Published accuracy comparisons are old and inconclusive (both pymorphy2 and Mystem have <1% errors on corpus tests).

### Cited Findings
- **pymorphy3** v2.0.6 was released 9 Oct 2025 and supports Python 3.9-3.13/3.14. It is listed as "Beta", has a single maintainer, and is the continuation of the unmaintained pymorphy2. It has an optional `fast` extra — [PyPI](https://pypi.org/project/pymorphy3/)
- A Habr article (2025) says pymorphy2 has not been updated since 2015 and that pymorphy3 "was abandoned in 2022". The authors forked a memory-optimised "mawo-pymorphy3" (claims about −90% memory). This conflicts with PyPI showing a 2025 release — [Habr 963748](https://habr.com/ru/articles/963748/) vs [PyPI](https://pypi.org/project/pymorphy3/)
- In a pymorphy2 vs Mystem 3.0 test on 100 OpenCorpora and 100 RusCorpora sentences, both had <1% errors without disambiguation, and the author called it "hard to draw a conclusion" — [Habr 503420 comments / pymorphy2 slides](https://www.slideshare.net/aistconf/slides-47240159)
- Mystem has more reliable statistical contextual disambiguation, while pymorphy2's disambiguation is non-contextual — [arXiv 1503.07283](https://www.arxiv.org/pdf/1503.07283)
- pymystem3 runs the mystem binary on each call. It is fast on one large text but slow when called many times on small strings, so batch the input — [Habr comments](https://habr.com/en/articles/503420/comments). Mystem has known verb-form lemmatisation errors (GramEval2020) — [pymystem3 issue #39](https://www.github.com/nlpub/pymystem3/issues/39)
- **Natasha**: its morphology comes from Slovnet (POS and feature tagging). Lemmatisation is done by pymorphy internally. Components are Razdel, Navec, Slovnet, Yargy. The project claims "similar or better than SOTA on news" with no numbers on the README and warns that the "API may change" — [GitHub natasha](https://github.com/natasha/natasha)
- The 2025 BSNLP workshop has a paper benchmarking lemmatisation across domains — [ACL Anthology BSNLP 2025](https://preview.aclanthology.org/acl25-workshop-ingestion/2025.bsnlp-1.18.pdf) (not read in full). A paper on paradigm retrieval from OpenCorpora for full-text search lemmatisation — [arXiv 2305.10848](https://arxiv.org/pdf/2305.10848)
- **SymSpell** (Symmetric Delete): about 0.033 ms/word at edit distance 2 (author's benchmark). It needs a frequency dictionary you supply — [GitHub SymSpell](https://github.com/wolfgarbe/symspell). Habr compared Yandex.Speller, DeepPavlov and SymSpell for Russian typo correction — [Habr 673614](https://habr.com/ru/post/673614)
- **rapidfuzz** is a C++ implementation of fuzzywuzzy-style scorers and is used on Habr to pick the best candidate among corrections — [Habr 733492](https://habr.com/en/articles/733492)

### Inferences (design recommendations for the answer matcher)
1. **Normalise:** lowercase, Unicode NFC, ё→е (Russian text usually omits ё, so always fold it), strip punctuation, quotes and «», collapse hyphens and spaces ("санкт петербург" = "санкт-петербург"), remove leading "это"/"ну" filler.
2. **Script detection and transliteration:** if the input is Latin (players on phones without a Cyrillic keyboard, diaspora), transliterate with a GOST-7.79/ICAO-style map and also try "keyboard layout swap" (typing "ghbdtn" for "привет" on the wrong layout is a very common Russian error). Layout swap is cheap and high-value.
3. **Lemmatise each token with pymorphy3** and keep all lemma candidates (ambiguity: "стали" is both a form of сталь and of стать). Compare sets of lemmas instead of choosing one. Nominative singular is the canonical key, but keep plurals for *pluralia tantum* (ножницы, брюки) and collective answers.
4. **Multi-word answers:** lemmatise each word, but for adjective+noun pairs ("красная площадь") a key built from lemmas in word order works. Keep a hand-curated alias table for proper nouns, which do not decline predictably (Пугачёва / Пугачева / Алла Борисовна), and use Wikidata labels and aliases as the seed (inferred source).
5. **Typos:** SymSpell or rapidfuzz against the **prompt's own valid-answer list** (a small closed vocabulary per prompt), with a distance threshold that scales with length (e.g. ≤1 for ≤5 letters, ≤2 for longer). Never fuzzy-match against the whole dictionary, or rare "creative" answers will collapse into common ones and break rarity scoring.
6. **Synonyms and diminutives:** Russian uses diminutives heavily (котик/кошка/кот, машинка/машина). Decide per prompt whether they merge. This is a core design decision for rarity scoring, because merging changes the counts. Use a curated synonym/alias table. Optionally use embedding similarity (Navec or a multilingual model) only to *suggest* merges to editors, not to auto-merge.
7. **Moderation:** Russian obscenity (мат) has rich morphology, so filter by lemma or regex roots, not by exact strings.

### Gaps
- No modern head-to-head benchmark of pymorphy3 vs Mystem vs Natasha/Slovnet vs Stanza/spaCy-ru on short, out-of-context words (the exact use case). The BSNLP 2025 paper may contain one but was not read.
- No source on how often ё/е mismatches or keyboard-layout errors occur in user input (both are widely known in practice, but unquantified here).
- Licence check not done (Mystem is Yandex freeware with licence restrictions on commercial use, per general knowledge — verify).

---

## 4. Content: culturally resonant categories and canonical answer sources

### Takeaway
I found little sourced evidence on which prompt categories resonate culturally. Recommendations here are mostly inferred. Canonical answer lists can be built from open data (Wikidata labels in Russian, OSM/GeoNames for places, Russian Wiktionary for vocabulary). Kinopoisk is a commercial source and should not be scraped without permission.

### Cited Findings
- The long-running popularity of the "100 к 1" TV format and its many clones (section 1) shows demand for "guess what people say" prompts on everyday topics — [App Store "Сто к одному"](https://apps.apple.com/app/id1523611034); [RuStore](https://www.rustore.ru/catalog/app/com.pyxgames.stokodnomu)
- Yandex Games has 40% non-CIS traffic, so a Russian-language game there also reaches the diaspora and other countries — [wnhub](https://wnhub.io/ru/news/monetization/item-47819)

### Inferences
- Strong category candidates (inferred, untested): Soviet and Russian films and quotes (Ирония судьбы, Бриллиантовая рука), New Year traditions (оливье, мандарины), dacha life, Russian/Soviet pop and rock bands, cartoon characters (Ну, погоди!, Чебурашка, Смешарики, Маша и Медведь), foods (борщ, пельмени, плов — shared across CIS), cities and metro stations, school literature (Пушкин, Толстой), brands from everyday life, sports.
- **Country differences (inferred):** Kazakhstan and Uzbekistan players share Soviet-era references and Russian-language pop culture, but local foods (бешбармак, плов, баурсаки), cities and celebrities differ. Avoid prompts tied to Russian politics and the war, and avoid Russia-only brands when targeting all of the CIS. Consider per-country "daily" pools, or at least country-tagged answer statistics, so that "rare in Russia" is not mis-scored for Kazakh players.
- **Answer-list sources (inferred, no fetched source):** Wikidata (Russian labels and aliases, CC0) for people, films, cities and animals; OpenStreetMap (ODbL, share-alike obligations) and GeoNames (CC-BY) for places; Russian Wiktionary (CC-BY-SA) for common nouns and synonyms; OpenCorpora dictionary (used by pymorphy) for word forms. Kinopoisk has no open data licence, so use Wikidata film IDs instead.
- Politically sensitive answers (Crimea, place names, historical figures) carry legal risk in Russia (laws on "discrediting" and "LGBT propaganda"). Prompts and user-answer display need moderation. User answers are publicly displayed in a Krillion-style results screen.

### Gaps
- No survey or analytics source on preferred trivia categories among Russian-speaking players.
- Country-specific cultural references (KZ, UZ, BY, KG) were not researched with sources.
- Wikidata/OSM/GeoNames licences are from general knowledge and were not re-verified in this session.

---

## 5. Monetization and payments

### Takeaway
Stripe, Apple and Google payments do not work for Russian users. In Russia, money flows through Russian processors (YooKassa, CloudPayments; both need a Russian legal entity, sole proprietor or "self-employed" status as far as found) or through platform-native currencies (Yandex Games SDK payments, VK Play, Telegram Stars). Telegram now requires Stars for all digital goods in bots and mini-apps (reaffirmed Nov 2026), and Russian users struggle to buy Stars. Ads (Yandex Advertising Network via the Yandex Games SDK, VK Ads) plus cheap IAP (hints, extra plays, cosmetics, ad-free) is the realistic model.

### Cited Findings
- **Telegram Stars:** digital goods in bots and mini-apps must be paid in Stars (currency "XTR", empty provider token). This has been the rule since 2024 — [Telegram blog](https://telegram.org/blog/telegram-stars/ru?setln=en); [Apple developer forum](https://developer.apple.com/forums/thread/755947). In November 2026 Telegram warned developers that card payments for digital goods and services (subscriptions, AI access, credits/tokens) are barred and that only Stars are allowed, citing Apple and Google rules, with a reported exemption for VPN bots in "authoritarian countries" — [Meduza EN, 18 Nov 2026](https://meduza.io/en/news/2026/11/18/telegram-to-bar-in-app-card-payments-for-digital-services-exempting-vpn-bots-in-authoritarian-countries) (snippet-level, page could not be opened)
- Stars sales are final, but developers can refund. Telegram may stop Stars at any time — [Stars ToS](https://telegram.org/tos/stars/botman)
- **Buying Stars from Russia:** the official @PremiumBot is reportedly unavailable to most Russians in 2026. The main routes are Fragment with TON (crypto, and Fragment reportedly introduced KYC in late November) or third-party resellers accepting rubles via SBP, which kod.ru warns are risky — [DTF](https://dtf.ru/howto/5086579-kak-kupit-telegram-stars-iz-rossii); [kod.ru](https://kod.ru/kak-kupit-stars-i-premium-za-ton-bez-kyc); [vc.ru guide](https://vc.ru/services/2941461-kak-kupit-zvyozdy-telegram-v-rossii) (snippet-level)
- **Apple:** a March 2026 Lenta brief headline mentions a "ban on paying Apple from phone balance" (запрет оплаты Apple с телефона) — [Lenta.ru](https://lenta.ru/brief/2026/03/31/ozhidanie-blokirovki-telegram-limit-na-vpn-i-zapret-oplaty-apple-s-telefona/) (headline only, could not open)
- **YooKassa:** fees from 0.4% + VAT, charged only on successful payments, no monthly fee. Available to sole proprietors (ИП), legal entities and self-employed — [YooKassa fees](https://yookassa.ru/en/fees); [cleverence](https://www.cleverence.ru/articles/elektronnaya-kommertsiya/-priem-inostrannyh-platezhey-dlya-biznesa-chto-mogut-robokassa-i-yukassa/). Turnover of gaming companies on YooKassa grew 11% YoY in H1 2024 — [App2Top PDF](https://app2top.ru/wp-content/uploads/2024/07/Kak_izmenilas-_igrovaya_industriya_za_polgoda.pdf)
- **CloudPayments:** rates are set individually by turnover and MCC. Foreign-card acceptance, SBP and instalments are each enabled separately through a manager — [Yandex Kit / CloudPayments](https://yandex.ru/support/kit/ru/integration/acquiring/cloudpayments); [toolfox](https://toolfox.ru/services/s/cloudpayments/alternatives)
- **Non-residents:** only historical data was found (in 2021 YooMoney resumed payments with 45 non-resident companies). There is no confirmation that a foreign company can onboard today — [ComNews 2021](https://www.comnews.ru/content/213427/2021-03-09/2021-w10/yumoney-vozobnovil-rabotu-45-inostrannymi-kompaniyami)
- **Yandex Games:** in-game purchases must go through the Yandex Games SDK, and Yandex recommends contacting partner support before enabling IAP. Payments docs mention a progressive personal income tax (НДФЛ) scale from 2025 for payouts — [Yandex Games payments](https://yandex.ru/dev/games/doc/ru/payments); [requirements](https://yandex.ru/dev/games/doc/ru/concepts/requirements). Yandex promotes a hybrid "ads + IAP" model — [wnhub](https://wnhub.io/ru/news/monetization/item-47819)
- **VK Play:** paid (fixed price) or F2P with IAP through VK Play Market. The developer sets the model and pricing — [vc.ru](https://vc.ru/dev/2276618-vk-play-dlya-razrabotchikov-igr)
- Russian "100 к 1" clones monetise with coins plus hints unlocked by rewarded ads — [App Store](https://apps.apple.com/app/id1523611034)

### Inferences
- **For a non-Russian founder:** the easiest legal route to Russian revenue is through platforms that pay out (Yandex Games and VK). Check payout eligibility for foreign entities: not found, so it is a gap. A direct-web route needs a Russian entity, a sole proprietor or a partner for YooKassa or CloudPayments.
- **Model:** a daily game suits free play with rewarded ads (extra hint, "see top answers", replay archive) plus small IAP or a cheap monthly "supporter" tier. Russian users generally prefer one-time purchases and small amounts (general market knowledge, not sourced here). Telegram Stars are viable for KZ/UZ/diaspora users, but are a poor fit for Russian users in 2026.
- **Ads:** Yandex Advertising Network (РСЯ) is built into the Yandex Games SDK. VK Ads is available for VK Mini Apps. Google AdSense/AdMob payouts to Russia are not workable (general knowledge since 2022; not re-verified).

### Gaps
- Yandex Games and VK revenue-share percentages, and their payout rules for non-residents, were not found (the yandex.ru docs could not be fetched).
- No data on payment methods in Kazakhstan or Uzbekistan (e.g. Kaspi, Payme/Click) — not researched.
- I could not confirm whether Russian users can still buy Stars inside the iOS/Android Telegram app.
- No benchmarks on ARPU or eCPM for casual web games in the CIS.

---

## 6. Legal and compliance (Russia 152-FZ, 436-FZ, Kazakhstan) and hosting

### Takeaway
Russia: personal data of Russian citizens must be *first* collected and stored in databases located in Russia. Since 1 July 2025 the rules explicitly ban primary collection through foreign databases and services, and since 30 May 2025 fines are much higher (turnover-based fines for repeat leaks). A game that stores accounts, emails, Telegram/VK IDs or analytics tied to users on Supabase or Vercel in the EU/US is non-compliant for Russian users. Kazakhstan also requires in-country storage and amended its law in 2026 (in force 25 Aug 2026). Its reach to foreign websites is unclear.

### Cited Findings
- **152-FZ art. 18(5), amended:** since 1 July 2025, recording, systematising, accumulating, storing, clarifying and retrieving personal data of Russian citizens must not be done in foreign databases at the primary collection stage. Sources give examples such as a ban on using foreign cloud services (Gmail, iCloud, Google Forms) for collection — [RBC Companies 2026 guide](https://companies.rbc.ru/news/SZRjtRsMIn/novyie-trebovaniya-k-obrabotke-personalnyih-dannyih-polnyij-gajd-na-2026-god/); [Habr 925642](https://habr.com/ru/articles/925642/); [Unisender](https://www.unisender.com/ru/blog/otvetstvennost-za-personalnye-dannye-trebovaniya-k-lokalizacii/) (secondary sources; verify on pravo.gov.ru / consultant.ru)
- **Fines:** sources disagree. Since 30 May 2025 (law 420-FZ, Administrative Code art. 13.11), fines rose sharply. Localisation breaches are quoted at up to 18M RUB for legal entities, with turnover-based fines for repeat data leaks. One blog cites a 3.2M RUB fine for collecting leads via Google Forms without notifying Roskomnadzor — [techora](https://techora.ru/news/v-rossii-shtraf-do-18-mln-2026-08-31); [Klerk/Roskom24](https://www.klerk.ru/blogs/roskom24/674017/); [Unisender](https://www.unisender.com/ru/blog/chto-nuzhno-znat-o-shtrafah-za-obrabotku-dannyh/)
- **Operator notification:** sending a notification to Roskomnadzor before processing personal data is part of the regime (implied by the Google Forms fine case) — [Klerk/Roskom24](https://www.klerk.ru/blogs/roskom24/652336/)
- **VPN and "foreign service" pressure:** the April 2026 crackdown on VPNs alongside the Telegram block — [OSW](https://www.osw.waw.pl/en/publikacje/analyses/2026-04-17/russia-blocks-telegram-and-cracks-down-vpns); [Fontanka](https://www.fontanka.ru/2026/04/01/76343284/)
- **Kazakhstan:** the Law on Personal Data No. 94-V (2013) requires storage on Kazakh territory. As of January 2025, amendments require Kazakh citizens' data to be stored and initially processed in-country — [US Commercial Service](https://www.trade.gov/country-commercial-guides/kazakhstan-digital-economy). New 2026 amendments (signed about 24 June 2026; most provisions in force 25 Aug 2026) add a registry of personal data processors and higher fines — [Baker McKenzie](https://www.bakermckenzie.com/en/insight/publications/2026/07/kazakhstan-new-amendments-to-personal-data-legislation); [Morgan Lewis](https://www.morganlewis.com/pubs/2026/07/republic-of-kazakhstan-data-protection-law-amendments-in-2026); [Rödl](https://www.roedl.com/en/insights/kazakhstan-personal-data-regulation/); [EY KZ](https://www.ey.com/en_kz/technical/tax-alerts/2026/07/personal-data-protection-rules-updated-kazakhstan-2026). It is unclear whether the law applies to foreign websites merely accessible from Kazakhstan — [DataGuidance](https://www.DataGuidance.com/notes/kazakhstan-data-protection-overview). AmCham (May 2026) warns that further tightening and an Online Platforms Bill are under discussion — [AmCham KZ](https://amcham.kz/wp-content/uploads/2026/05/2026-05-15_AmCham_DataLocalization_Issue-Brief_ENG_v5.pdf)

### Inferences
- **Architecture:** to be safe for Russian users, put the primary user database (accounts, IDs, emails, answers linked to a user ID) on Russian hosting (Yandex Cloud, Selectel and VK Cloud are the usual choices; none were researched in this session). Anonymous play with only a random device ID and no PII cuts exposure a lot. Verify with a Russian lawyer whether pseudonymous IDs count as personal data.
- **Supabase/Vercel/Cloudflare** for Russian users: there are two separate risks. (1) Legal: primary collection abroad breaches 152-FZ. (2) Availability: Russian authorities throttle or block foreign infrastructure. Cloudflare-fronted sites have had access problems in Russia (general knowledge, not verified here). A static front-end on a CDN with a Russian origin for data is a middle ground (inferred).
- **Multi-region:** a sensible structure is an RU data region for Russian users, a KZ region (or explicit legal advice) for Kazakhstan, and an EU/other region for diaspora users under GDPR. Use separate databases with no cross-border replication of raw PII.
- **436-FZ (children's information protection):** a content age-rating label (0+/6+/12+/16+/18+) must be shown on information products. A trivia game with user-generated answers is probably 12+ or 16+ unless answers are moderated (inferred; the law text was not fetched). Requirements for the Yandex Games and VK catalogs also include an age rating.
- **User-generated answers displayed publicly** create content-liability risk under Russian law (extremism, "LGBT propaganda", "discrediting the army"). Pre-moderate or hide rare answers until approved, or show only aggregated or anonymised counts.

### Gaps
- Exact current fine amounts under КоАП 13.11 are disputed across sources. Primary law text was not fetched.
- 436-FZ specifics were not researched with sources.
- No sourced comparison of Yandex Cloud, Selectel and VK Cloud (pricing, managed Postgres, free tiers).
- Not researched: data-localisation laws in Belarus and Uzbekistan (Uzbekistan has had a localisation requirement since 2021 — general knowledge, verify).
- No sourced evidence on Supabase/Vercel availability from Russia in 2026.

---

## 7. Market size: player numbers and platform audiences

### Takeaway
The addressable Russian online audience is large: VK ~95M monthly reach (June 2026), MAX ~86M, Telegram ~76M (falling), VK Mini Apps ~45-48M. Yandex Games has a large CIS audience (exact MAU not found). Specific numbers for the casual word game segment were not found.

### Cited Findings
- VK 94.8M, MAX 86.3M, Telegram 75.7M monthly reach (Mediascope, June 2026) — [Verstka](https://verstka.media/messendzher-max-vpervye-operedil-telegram-po-mesyachnoj-auditorii-v-rossii-mediascope); [Rozetked](https://rozetked.me/index.php/news/47309-mediascope-max-stal-liderom-sredi-messendzherov-v-rossii-po-mesyachnomu-ohvatu)
- MAX daily audience was about 61.5M (earlier 2026) and 69M per day by mid-2026 (one headline says it was the most popular social service by daily reach) — [Moscow Times RU](https://ru.themoscowtimes.com/2026/04/27/telegram-sohranil-liderstvo-poauditorii-vrossii-nesmotrya-nablokirovku-a193792); [SecurityLab](https://www.securitylab.ru/news/575217.php) (snippet-level)
- VK Mini Apps is about 45-48M monthly — [Habr](https://habr.com/ru/articles/961286)
- Yandex Games: 60% of traffic is Russia/CIS and 40% other countries; 55 minutes average time on platform — [wnhub](https://wnhub.io/ru/news/monetization/item-47819)
- VK Q1 2026 results (not read in detail) — [VK press](https://vk.ru/press/q1-2026-results)
- The Russian Wordle clone "Вордли" has 100k+ RuStore downloads — [RuStore](https://www.rustore.ru/catalog/app/one.belousov.wordgame)

### Inferences
- Even 0.1% of VK plus MAX reach (about 100k DAU) would be a strong outcome for a daily word game. Wordle-style games have historically peaked in the hundreds of thousands to low millions of players per locale (inferred from the general Wordle phenomenon).
- Telegram figures for Russia are no longer a reliable sizing basis because of blocking. For KZ/UZ, Telegram is probably the dominant messenger (not sourced).

### Gaps
- No Yandex Games MAU for 2025-2026 found.
- No market sizing for casual or word games in CIS.
- No per-country (KZ/UZ/BY/KG) internet or messenger audience numbers.
- No Telegram global MAU or Telegram Mini Apps audience figures for 2026 were collected.
- Autumn 2026 (Sept-Dec) Mediascope figures were not found; latest seen is June-August 2026.
