# Roster Radar

A personal fantasy football helper. Look up a player and see every one of your teams that has them, whether you're starting them, and which free agents are worth picking up.

**Live (Sleeper only):** https://carlymav.github.io/roster-radar/

## Tabs
- **Player lookup:** every team you have a player on, starting / bench / IR, with links to open that league.
- **Injury report:** your injured players, worst first, with the leagues where they're starting highlighted.
- **All my players:** how many of your teams each player is on.
- **Waiver wire:** top N available players at each lineup position, ranked by the average of their last X games played, marked Waivers or Free agent. Optionally includes your own players for comparison.

## Two versions
| | Where it runs | Apps |
|---|---|---|
| `index.html` | GitHub Pages (this repo) | Sleeper |
| `cloud/worker.js` | Cloudflare Workers | Sleeper, Yahoo, ESPN |

Both are built from the same page, `cloud/app.html`. Setup steps for the Cloudflare version are in [`cloud/SETUP.md`](cloud/SETUP.md).

## Making changes
1. Edit `cloud/app.html` (the page) or `cloud/worker.src.js` (the Cloudflare server).
2. Run `node cloud/build.mjs`. It writes `index.html` and `cloud/worker.js`.
3. Run the tests in `cloud/test/` (they use made-up Sleeper, Yahoo and ESPN data).
4. Commit `index.html` along with the source. GitHub Pages republishes in a minute or two.

The old `index-*.html` and `roster-radar-idp.html` files are earlier versions, kept for reference.
