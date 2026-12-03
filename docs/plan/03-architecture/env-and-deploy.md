# Env and deploy

## Convex env vars (set with `npx convex env set NAME value`)
| Var | Required | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | no (canned AI without it) | All model calls |
| `SITE_URL` | yes | Auth redirects, OpenRouter `HTTP-Referer` |
| `JWT_PRIVATE_KEY`, `JWKS` | yes | Convex Auth (generate per Convex Auth docs) |
| `ADMIN_KEY` | yes | Demo reset / fast-forward |
| `SPEND_CEILING_USD` | no (default 1.00) | Daily AI budget |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Optional Google sign-in |
Removed: `AGENTMAIL_API_KEY`, `AGENTMAIL_WEBHOOK_SECRET`, `FIRECRAWL_API_KEY`, `FIRECRAWL_WEBHOOK_SECRET`,
`TAVILY_API_KEY`, `NEBIUS_API_KEY`, `AI_GATEWAY_DISABLED`.

## Frontend `.env.local`
`CONVEX_DEPLOYMENT`, `VITE_CONVEX_URL` (written by `npx convex dev`). Nothing secret.

## Deploy
- Backend: `npx convex deploy` to a production deployment.
- Frontend: **Vercel** (`vercel.json`), project `abraham12611s-projects/afterspace`, connected to GitHub so every push to `main` deploys. Live: https://afterspace-phi.vercel.app. `/api/*` is rewritten to the prod Convex HTTP actions.
- Convex: dev `wry-rhinoceros-386` (local `npx convex dev`), prod `joyous-mosquito-58` (`npx convex deploy -y`, then `npx convex run seed:demo --prod`).
- Public demo URL goes in the README and Devpost.

## Demo data
- `#/admin` with `ADMIN_KEY`: reset the demo spaces to their seeded state; fast-forward a space's pet to
  hungry / fading / dead; mark a member away for 2 days (for the séance).
- Seeded spaces: **the coven** (6 friends, main demo), **the crypt** (pet already dead, for revive),
  **long distance** (2 people, paint + letters).
- The tour now has five spaces (`SPACES_BY_ID` in `src/data/spaces.ts`; the three newer ones live in
  `src/data/tourSpaces.ts`). Each shows how a different group uses the page:
  **the coven** (planning, polls, a cabin trip), **flat 4b** (housemates: a split receipt, chore wheel, spirit board,
  chore streak), **across the water** (long distance: two clocks, a half-coloured shared postcard, a sealed letter),
  **the night shift** (a reading club: poll, discussion q, standings, one takeaway), **the crypt** (pet already dead).
- `seed:demo` seeds any missing tour space additively, with its skin, profile song, pet (flat 4b okay, across the
  water fading, the night shift thriving), and for across the water the postcard marks and the sealed letter. It never
  touches a space that exists, so prod can get the new spaces without a wipe.
- Demo reset sequence (dev, or prod only when the user says so):
  `seed:resetDemo`, `seed:demo`, `visits:seedDemo` (visits, away messages and online buddies for all four tour
  spaces), `spaces:seedSong '{"slug":"coven"}'` (the coven's song; the others get theirs from `seed:demo`),
  `familiar:fastForward '{"slug":"coven","to":"hungry"}'`.
