# Kiro evidence log

Running log for the Kiro write-up. Newest entries last. Only things that actually happened.

## 2026-10-14: property tests on the upstream pure modules

Installed `vitest` and `fast-check` (dev deps), `npm test` = `vitest --run`, `vitest.config.ts` (node env, `src/**/*.test.ts`, `convex/**/*.test.ts`).
Result: 4 test files, 132 tests, all passing; `npx tsc -b --noEmit` clean.

| File | Tests | Properties |
|---|---|---|
| `src/lib/rightOfWay.test.ts` | 36 | the 31 CASES rows as examples; a write to a card held by another person never returns `go`; adding a lease on an untouched thing never changes the verdict; pure/deterministic and inputs unmutated; a choice naming someone other than the writer is always `ask` with exactly those people; verdict kind is one of four |
| `src/lib/deck/place.test.ts` | 6 | spots are finite integers, one per card; no overlap with each other or any widget at GAP 24 (HELD_GAP 64 for held widgets); at or past origin + PAD; deterministic; a small card on an empty board lands inside the view |
| `src/lib/deck/schema.test.ts` | 85 | for each of 19 catalog schemas + a synthetic one: `checkSettings` never throws on arbitrary JSON / shaped junk, ok output satisfies an independent validator (text length, list min/max and item length, enum membership, number range, rows), idempotent on its own output, generator reaches the ok branch; plus field rules (clip, clamp, enum, JSON-string input, real calendar dates) |
| `src/lib/deck/prompt.test.ts` | 5 | `parseDeal` never throws; a stream cut at arbitrary points and committed incrementally equals the whole parse; a longer prefix only appends items; prose between objects is skipped; `none` semantics |

Note: a first version of the schema generator used fully arbitrary values and almost never reached the ok branch (fast-check aborted with "too many pre-condition failures", 0 runs). Fixed with per-field shaped generators and a coverage test that asserts the ok branch is hit.

### Bug caught by a property: impossible dates accepted

- Property: a `date` field only accepts real calendar dates.
- Counterexample (fast-check, shrunk): `{"y":1990,"m":2,"d":29}`, i.e. `"1990-02-29"` came back `ok`.
- Cause: `checkSettings` validated dates with `new Date("YYYY-MM-DDT00:00:00")`, which rolls Feb 29/30 over into March instead of returning Invalid Date, so a model answer like `2026-02-30` passed and later read as Mar 2.
- Fix (`src/lib/deck/schema.ts`, date case): also require the year/month/day parsed back from `Date.UTC` to equal the input. Regression covered by the property (1000 runs).

### Observations, not changed
- `num` fields coerce non-numeric strings to 0 then clamp: `"abc"` becomes the field's min instead of failing, because `"abc".replace(/[^0-9.-]/g, "")` is `""` and `Number("")` is 0. Not covered by a failing property (output is still in range); worth a decision later.

## 2026-11-27 · Hooks and file-match steering
- Added 4 hooks in `.kiro/hooks/`, each a small Node script in `scripts/hooks/` (inline `node -e` commands broke under
  the Windows shell because of `|` and quotes, so logic moved to files):
  - `test-pure-lib` (PostFileSave `src/lib/**/*.ts`): runs `vitest related` for the saved file, so property tests run on every rule change.
  - `no-removed-services` (PostFileSave `.ts/.tsx/.css`): warns if a file mentions AgentMail, Nebius/Nemotron, Tavily or Firecrawl.
  - `guard-reference` (PreToolUse on write tools): blocks edits inside `reference/ourspaces-app` (exit 2).
  - `provenance-check` (Stop): keeps the agent working if `LICENSE` lost the upstream MIT line.
- Each hook tested with simulated payloads before committing (guard blocked a reference path with exit 2; removed-service
  warning fired on a scratch file; vitest related ran 36 tests for `src/lib/rightOfWay.ts`).
- Added `inclusion: fileMatch` steering: `design.md` (UI files) and `convex.md` (backend files).
- Convex: project `afterspace` created from the CLI (`npx convex dev --once --configure new --team ... --project afterspace`);
  real codegen replaced the strip agent's hand-edited `_generated` types and added two modules the hand edit missed
  (`openrouter`, `tables/after`). Auth keys generated with `jose` and set without printing them. `seed:demo` seeded the coven (13 cards).

## 2026-11-29: F1 buddy list and F2 profile header data (Kiro)
- F1: `BuddyList.tsx` (floating window, bottom sheet on phones, away popover with presets, door sounds). Online comes from a per-space room in the presence component (`roomPresence.buddyBeat`, person taken from the session), so the list flips on its own timer without writing the `members` row every few seconds (that would re-run every `seatOf` query of that person). New `members` fields: `awayMessage`, `awaySince`, `idleSince`, `lastVisitAt`. Pure rules in `src/lib/buddy.ts` (+ tests). Door sounds are synthesized with Web Audio (no files to license).
- F2: pure `src/lib/top8.ts` with fast-check properties (length min(8, members-1), no viewer, deterministic, adding shared activity never lowers rank). `convex/top8.ts` gathers polls (vote time), rsvps and splits (card creation time, the data has no stamp), and card threads. `convex/visits.ts`: `recordVisit` (one per member per 30 min), `counter`, `seedDemo`. Guestbook is the space chat opened with the title "guestbook" from a header button, no new card type.
- Verified by build, tests and `npx convex run` against dev. Not verified visually (no dev server here).
## 2026-11-29: F4 pet + graveyard, F5 spirit board (Kiro)
- F4: pure src/lib/familiar.ts (health = weighted events, linear 72 h decay, clamp 0-100; `stateOf`, `hint`, revive count, 20 canned epitaphs) with 21 tests, 6 of them fast-check properties (0-100, adding an event never lowers it, no new events means it never rises with time, order-independent, presence counts once per member, revive progress capped at 3). `convex/activity.ts recordEvent` is called from the card, vote, claim, check-in, thread-reply, rsvp-edit and split-edit writes; only a person's session counts, so AI writes never feed the pet. `convex/familiar.ts`: `forSpace`, `ensure`, `graveyardFor`, internal `tick` (cron every 30 min, pages through spaces), death -> graveyard row with a canned line, then an `epitaph` action (job "epitaph", skipped when the day's spend ceiling is hit), revive ("wisp ii") when 3 distinct members act within 24 h, plan tombstones for polls and countdowns ended 14+ days ago, `fastForward` for the demo. `seed:demo` adds a hungry wisp to the coven and "the crypt" (mara, oz, ines) with a dead wisp and an epitaph.
- F5: pure `src/lib/spiritBoard.ts` (mean of pointers, arc layout, `answerUnder`, dwell `step`) with 21 tests. The holders are Right of Way leases (kind "drag", thing = card id), so the AI waits while a hand is on the board. `convex/spiritBoard.ts lock` re-reads leases and presence rows on the server (zone `board:<card>:<member>`, fresh within 2 s) and runs the same dwell rule; one member in two tabs is still one lease, so one person can't lock. The lock state lives in the card's data (`dwell`, `locked`) plus a `spiritLocks` row.
- Property tests caught no bug in the pure code. The only red runs were my own: two properties written as expression-bodied arrows (`(es) => expect(...)`) made fast-check read the return value as a failed property (counterexample `[[]]`); wrapping them in a block fixed it.
- Design call worth a look: presence rows are per tab and carry no member id, so the pointer's zone string names the member; the server only believes a name that matches a live lease made from a session.
- Verified by build, tests, `seed:demo` and `npx convex run familiar:inspect` on dev. The two-tab spirit board and every visual still need a human check.

## 2026-11-30: F6 sealed letters and F7 receipt photo to split (Kiro)
- F6: pure `src/lib/letters.ts` (text rules, quick picks, open-on date, "opens in 3 hours" wording, free-slot search for the new card) and `src/lib/upload.ts` (jpg/png/webp, 5 MB, fit within 1600 px), both with fast-check tests. `convex/letters.ts`: `send` (seat from the session, recipients must be members of the space, image re-checked in storage, 10/min limit, inserts the row, the envelope card and the scheduled `unlock`), `unlock` (internal, idempotent), `open` (addressees only, only when unlocked, clock as backstop), `forCard` / `forSpace` (text and photo only for the sender and for an addressee who has opened it; others get names and `sealed: true`; only the sender sees `readBy`). The envelope card carries no private data (from, "to theo . opens tomorrow"). `LetterWidget` in live spaces renders from `forCard`; old emailed cards keep the shared-open behavior. `MailArrival` is now fed by `LettersLayer` (new letter for you -> envelope flies onto its card); the sender gets a "theo read your letter" toast.
- F7: pure `src/lib/receipt.ts` (`parseReceiptJson` never throws, `splitEvenly` sums exactly and differs by at most 1 cent, money parsing and formatting). `convex/receipts.ts`: `begin` (seat, image check, 4/min per person, 20/day per space), `read` action (spend ceiling, one "receipt" vision call through `openrouter.ts`, spend noted), `confirm` (payer re-validates the values, shares by `splitEvenly`, members resolved from ids, writes a line into the chosen or first `expenseSplit` card or creates one). No key, a limit or an unreadable photo gives empty boxes for manual entry. Sample image: `scripts/make-sample-receipt.mjs` (SVG -> sharp) writes `public/demo/receipt-sample.jpg`.
- Property tests caught no bug in the pure code. Two red runs were my own test mistakes: `fitWithin` counterexample `[1603, 1]` (a 1600x1 result is integer rounding, not a defect; the aspect-ratio assertion was wrong), and `[1, 1]` (the expected size forgot the never-upscale rule).
- Verified on dev with two guest sessions in the coven (`scripts/verify-f6-f7.mjs`): a letter with openAt +60 s was sealed for the other member and for a third member, `open` early gave "locked", the scheduled unlock fired, `open` recorded the reader and the sender then saw `readBy`. The sample receipt read as `{merchant: PIZZA PALACE, total: 84, currency: USD, date: 2026-10-12}` in 1.9 s -> 8400 cents; confirm split it .00 each among three. Not verified visually (no dev server here).

## 2026-12-01: F8 seance, F3 y2k player, header pet, F9 skins (Kiro)
- F8: pure `src/lib/seance.ts` (`buildDiff`, `validateLines`, `cannedLines`, `previousVisitAt`, `needsSeance`) with 14 tests, five of them fast-check properties (at most 6 lines, every kept line cites a card in the space, lowercase, canned lines cite a card from the diff). `convex/seance.ts`: `status` (the member's two newest visits), `dismiss`, internal `gather` (cards added, votes, card-thread replies, spirit locks, letters counted never read, plans that died, rsvp/split/claim/check-in from the pet's event log attached to the newest card of that type, pet state as a footnote), public action `summon` (guard.voice first: seat, per-person and per-room limits, spend ceiling; job "recap"; noteSpend; canned lines on any refusal, no key or unusable answer), internal `summonAs`, `markAway` for the demo. Visit rows are written by `recordVisit` at entry, so "previous visit" is the second-newest row, or the newest one when it is 24 h+ old and this return is not counted yet. `members.seanceSeenAt` (new optional field) keeps one return from offering the candle twice.
- F3: `spaces.songUrl/songTitle` (any member sets it, https or a bundled `/music/` track only), `spaces.song` query, `y2kPlayer` card (VT323 track name, EQ bars, scrubber, never autoplays, state per tab in `src/live/profileSong.ts`), picker category "together", old radio card hidden from the picker (its code stays for old boards), header ♪ button plays the same song. No CC0 files could be fetched reliably, so `scripts/make-chiptune.mjs` synthesizes three original loops into `public/music/*.wav` (documented in `public/music/LICENSE.md`).
- Header pet: `ProfileHeader` renders `<FamiliarPet compact />` in live spaces; the floating pet stays on desktop and is hidden at 640 px and below, where the header already shows the pet.
- F9: `src/lib/skins.ts` (coven, crypt, seance, hollow moth), `spaces.skin` + `setSkin`, picker in the space editor, applied live through `data-skin` and an inline wall colour. Cursor trail was not built.
- Red runs were mine: the same expression-bodied `expect` arrow in a fast-check property as on 2026-11-29 (skins test), and a `Get-Content -Raw` rewrite that turned the em-dashes in `convex/spaces.ts` into mojibake. I rebuilt the file from `git show HEAD` and re-applied my edits.
- Real run on dev (`seance:markAway` then `seance:summonAs` for wren in the coven): the model returned lines citing the letter card and the cabin deposit split card. Not verified visually (no dev server here).