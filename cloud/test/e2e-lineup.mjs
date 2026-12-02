// Lineup problems: bye week, suspended, IR status, inactive, no NFL team, empty spot (Sleeper-only build).
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const players = {
  "1": { full_name: "Bye Guy", position: "WR", team: "BAL", status: "Active" },
  "2": { full_name: "Sus Sam", position: "RB", team: "DAL", status: "Active", injury_status: "Sus" },
  "3": { full_name: "Reserve Rick", position: "TE", team: "DET", status: "Injured Reserve" },
  "4": { full_name: "Inactive Ian", position: "WR", team: "SEA", status: "Inactive" },
  "5": { full_name: "Cut Carl", position: "RB", team: null, status: "Inactive" },
  "6": { full_name: "Healthy Hal", position: "QB", team: "KC", status: "Active" },
  "7": { full_name: "Bench Bye", position: "WR", team: "NYJ", status: "Active" },
  "8": { full_name: "Questionable Quinn", position: "WR", team: "MIA", status: "Active", injury_status: "Questionable" },
  "BAL": { first_name: "Baltimore", last_name: "Ravens", position: "DEF", team: "BAL" },
};
const schedule = [
  { week: 13, home: "KC", away: "DAL", status: "pre_game" }, { week: 13, home: "DET", away: "SEA", status: "pre_game" }, { week: 13, home: "MIA", away: "BUF", status: "pre_game" },
  { week: 12, home: "BAL", away: "NYJ", status: "complete" }, { week: 12, home: "KC", away: "DAL", status: "complete" }, { week: 12, home: "DET", away: "SEA", status: "complete" }, { week: 12, home: "MIA", away: "BUF", status: "complete" },
];
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname === "/schedule/nfl/regular/2026") return schedule;
  if (p === "/state/nfl") return { season: "2026", league_season: "2026", week: 13, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [
    { league_id: "L1", name: "Work League", status: "in_season", settings: {}, roster_positions: ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "DEF", "BN", "BN"] },
    { league_id: "L2", name: "Best Ball", status: "in_season", settings: { best_ball: 1 }, roster_positions: ["QB", "WR", "BN"] }];
  if (p === "/league/L1/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["1", "2", "3", "4", "5", "6", "7", "8", "BAL"], starters: ["6", "2", "5", "1", "4", "3", "0", "BAL"] }];
  if (p === "/league/L2/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["1", "6"], starters: ["6", "0"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 400, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForSelector(".alert-row");
const T = (s) => s.replace(/\s+/g, " ").trim();
console.log("alert:", T(await pg.textContent("#alert")));
for (const q of ["bench bye", "healthy hal"]) { await pg.fill("#search", q); console.log(`lookup ${q}:`, T(await pg.textContent("#detail"))); }
await pg.click("#tab-injuries"); console.log("injury report:", T(await pg.textContent("#panel-injuries")));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/lineup.png", fullPage: false });
console.log("errors:", errs);
await b.close();
