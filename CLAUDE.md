# Roster Radar: notes for Claude

- The owner isn't a programmer. Explain changes in plain language, and give step-by-step instructions for anything they have to do themselves.
- **Never edit `index.html` or `cloud/worker.js` by hand.** They're generated. Edit `cloud/app.html` / `cloud/worker.src.js`, then run `node cloud/build.mjs`.
- `index.html` is the live GitHub Pages site (Sleeper only, `SERVER_ENABLED = false`). Pushing to `main` publishes it.
- `cloud/worker.js` is pasted into Cloudflare by the owner by hand, so tell them when it has changed.
- Tests: `node cloud/test/e2e.mjs`, `e2e-waivers.mjs`, `e2e-idp.mjs`, `e2e-pages.mjs`, `e2e-lineup.mjs`, `e2e-fold.mjs`, `e2e-advice.mjs`, `e2e-alertfold.mjs`, `e2e-alertok.mjs`, `e2e-rookies.mjs`, `e2e-snapskip.mjs`, `e2e-playoffs.mjs`, `e2e-soon.mjs` (Playwright, with fake APIs). Run all of them after a change. In `e2e.mjs`, one 401 console error is expected (the wrong-passcode check).
- Sleeper data: public API at api.sleeper.app. Bye weeks and "Plays today/tomorrow" labels come from the undocumented `/schedule/nfl/regular/{season}` (no `/v1`), which has game dates (US Eastern) and status but no kickoff times. Weekly stats come from the undocumented `/v1/stats/nfl/regular/{season}/{week}`, and start/sit suggestions from `/v1/projections/nfl/regular/{season}/{week}`. Waiver trend labels use `/v1/players/nfl/trending/{add|drop}?lookback_hours=24&limit=100` (Sleeper caps it at 100). Sleeper asks apps to fetch `/v1/players/nfl` at most about once a day, so the page caches it for 6 hours.
- Start/sit and Waivers matchup ranks ("KC 3rd toughest vs RB") use each team defense's `fan_pts_allow_{qb,rb,wr,te,k,def}` from the weekly stats; DL/LB/DB ranks add up IDP points against each offense using the schedule.
- Playoff odds (Playoffs tab, Sleeper only) simulate the remaining regular-season weeks from `/v1/league/{id}/matchups/{week}`, using each roster's record and points (`rosters[].settings`). `e2e-playoffs.mjs` can take a saved real-league snapshot folder as its second argument.
- If a change alters what's saved in the browser (the player list or weekly stats), bump the cache key (`PLAYERS_KEY` or the `stats2:` prefix).
- The home-screen icon is `apple-touch-icon.png` (180×180), drawn from `cloud/icon/icon.html` with `cloud/icon/render.js`.
