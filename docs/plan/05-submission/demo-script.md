# Demo video (target 2:50, hard cap 3:00)

Shape borrowed from the OurSpaces launch video (two friends, a hook, one real scenario, then the nerd part), with
our own lines and our own features. Record on a laptop and a real phone side by side. Music: our own chiptune
(`public/music/`), low under the voice. Speakers: **A** (Abraham) and **B** (a friend; if solo, A reads both).

Before recording: run the demo reset (`docs/plan/03-architecture/env-and-deploy.md`), open every URL with `?take=1`
(no demo strip, no hints), and log in on the phone once so the join gate is done.

| Time | Shot | Voice |
|---|---|---|
| 0:00-0:08 | Our own myspace-era art (glitter cursor, a "top 8" row, a profile song), drawn by us. No real MySpace screenshots or logo. Hard cut to a phone buried in group-chat notifications. | **A:** remember myspace? we spent whole nights making our pages perfect. **B:** and your top 8? now they're forty unread group chats. |
| 0:08-0:14 | The two of us on camera, then the wordmark rising out of fog. | **A:** i'm abraham. **B:** and i'm [name]. **A:** myspace died. your friends' space shouldn't have. so we dug it back up. this is afterspace. |
| 0:14-0:24 | The coven's page: header with the Top 8, visitor counter, the pet, buddy list with away messages. On "over twenty cards", cut to `design/video/v08-all-cards.png` for 2 s. | **B:** one live page for your group. your top 8, a buddy list, a little ghost that lives on your page. **A:** and over twenty cards to fill it with. |
| 0:24-0:36 | Laptop: tap the crystal ball, say "poll for friday movie night". The card lands on the laptop and the phone at the same moment. | **A:** you just say what you want. the card shows up for everyone, instantly. **B:** nothing here refreshes. ever. |
| 0:36-0:46 | Phone joins via the invite link: door creak, "priya is here" in the buddy list, her cursor drifts across the laptop. | **B:** no signup. a name and a look, and you're in. you can see who's here and where they're pointing. |
| 0:46-1:00 | Switch the tab to **across the water**: two clocks (lagos, lisbon), the countdown to the visit. B colors the moon on the phone, A sees each stroke land on the laptop. | **A:** nia's in lagos, jonah's in lisbon. they color the same page from two windows. **B:** and every space looks like its people. this one's ours. |
| 1:00-1:10 | A sealed letter in that space. Show the "opens in 21 days" envelope, then (prepared earlier) a letter sent "in 1 minute" that unseals and opens on the phone. | **A:** you can write a letter that opens later. i sent one this morning. it just arrived. |
| 1:10-1:18 | Phone: the "while you were away" sheet slides up on return. | **B:** gone for a week? it tells you what you missed, in two lines. |
| 1:18-1:42 | **flat 4b**. B holds up a real paper receipt, taps "scan a receipt", snaps it. The split card fills; both screens show who owes what. | **B:** okay, real one. i paid for the groceries, dropped the receipt in the chat, and nobody paid me back. **A:** so snap it here. **B:** it read the total, split it four ways, and now everyone sees it. no more "i'll get you later". |
| 1:42-1:56 | Same space: the spirit board, "who's buying the toilet paper?". Two hands on the planchette (laptop + phone), it drifts and locks on a name. | **A:** and for the fights, there's the spirit board. it only moves when two people hold it, so nobody can rig it alone. **B:** it's always sol. |
| 1:56-2:10 | **the night shift**: the reading club. The discussion question card, the pinned "one takeaway" quote, the next-read poll. Then cut to **the crypt**: the dead pet, the graveyard stone and its epitaph, then a revive. | **A:** my engineer friends use theirs to argue about what they read. one question a day, and the takeaway gets pinned. **B:** and this is what happens when a group stops showing up. the pet waits, and then it doesn't. |
| 2:08-2:30 | Under the hood. Visuals `design/video/v00`-`v07` in order (crystal ball, presence, aggregate, sharded counters, rate limiter, workpool, scheduled jobs, right of way), about 2.5 s each, titles are drawn in. | **A:** here's what makes it work. **presence** knows who's on the page and where their cursor is, so the buddy list and the door creak are live. **B:** every vote goes into an **aggregate**, so the tally stays right even when everyone taps at once. **sharded counters** run the visitor counter and the ai's daily spend cap, and a **rate limiter** gives each person their own ai budget. **A:** a **workpool** writes the "while you were away" catch-ups a few at a time, and **scheduled jobs** feed the pet and deliver every sealed letter on time. **B:** and when someone's holding a card, the ai's change waits in line and lands the moment they let go. |
| 2:30-2:48 | Kiro. Visuals `v10`-`v13` (specs, steering, hooks, property tests), then: a feature idea becoming requirements, design and tasks; steering cards keeping every screen on-brand; a hook running tests on save; the property test catching `1990-02-29`. Quick real cuts of `.kiro/specs` and a hook firing. | **A:** and we built every bit of it with kiro. each feature started as a spec: requirements, design, tasks, then code. **B:** steering kept the look and the rules the same on every screen, and hooks ran the tests every time we saved. **A:** kiro even wrote property tests that caught a bug we'd never have found: a birthday on february 29th, 1990. |
| 2:48-2:56 | The two of us again, end card with the URL. | **A:** we made it for our friends first. **B:** it's live and there's no signup, so go haunt your friends. **both:** afterspace.  |

## Notes
- Every number said aloud must be true on recording day: "over twenty cards" (22 the crystal ball can make,
  `src/lib/deck/catalog.ts`). Re-check it the morning you record.
- The OurSpaces disclosure lives in the README "Built on" section and the Devpost form, not in the video.
- Saying "myspace" out loud is fine: it names what we're reviving. Don't show its logo or real screenshots, and don't imply
  it's affiliated. Feature names stay ours: spirit board, pet, buddy list, y2k player (not ouija, tamagotchi, aim, winamp).
- No real people's faces or names other than ours. The casts (wren, theo, ade, sol, nia, jonah, ivy...) are made up.
- The receipt shot needs a real model call: confirm `OPENROUTER_API_KEY` on prod and spend under the ceiling. If it
  fails on the day, use the "try the sample receipt" button; the canned path still splits.
- If over time, cut the night shift line first, then the "while you were away" beat.
- Components named in the video are the ones actually running (`convex/convex.config.ts`): presence, aggregate (poll
  tallies, member counts), sharded-counter (visitors, spend guard), rate-limiter, workpool (catch-up recaps), crons +
  scheduler (pet, letters). RAG, the agent and text streaming were cut in the strip, and workflow and action-retrier are
  installed but unused, so none of those are mentioned.
- If over time, trim the under-the-hood beat to presence, aggregate and workpool.
