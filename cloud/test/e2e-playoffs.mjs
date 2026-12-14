// Playoffs tab: odds from a real league snapshot (12 teams, 6 playoff spots, one week left),
// plus a made-up league with divisions and median games.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, existsSync } from "node:fs";
const SHOTS = process.argv[2], SNAP = process.argv[3];
const real = SNAP && existsSync(SNAP + "/league.json");
const J = (f) => JSON.parse(readFileSync(SNAP + "/" + f, "utf8"));
const realLeague = real ? J("league.json") : null, realRosters = real ? J("rosters.json") : null;
const myRid = 1; // pretend I'm roster 1 in the real league
// Made-up league B: 4 teams, 2 divisions, 2 spots, median games, 2 weeks left.
const bTeams = [[1, 9, 3, 1500, 1], [2, 8, 4, 1400, 1], [3, 3, 9, 1100, 2], [4, 4, 8, 1000, 2]];
const bRosters = bTeams.map(([rid, w, l, pf, div]) => ({ roster_id: rid, owner_id: "B" + rid, players: rid === 3 ? ["p1"] : [], starters: [], settings: { wins: w, losses: l, ties: 0, fpts: pf, fpts_decimal: 0, division: div } }));
bRosters[2].owner_id = "U1";
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", ""); let m;
  if (u.pathname.startsWith("/schedule/")) return real && existsSync(SNAP + "/schedule.json") ? J("schedule.json") : [];
  if (p === "/projections/nfl/regular/2026/14" && real && existsSync(SNAP + "/proj14.json")) return J("proj14.json");
  if (p === "/state/nfl") return { season: "2026", week: 14, season_type: "regular" };
  if (p === "/players/nfl") return { p1: { full_name: "Some Guy", position: "WR", team: "KC" }, ...(real && existsSync(SNAP + "/players.json") ? J("players.json") : {}) };
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [
    ...(real ? [{ ...realLeague, league_id: "REAL", name: "Mercedes-Benz Stadium" }] : []),
    { league_id: "B", name: "Division League", status: "in_season", settings: { type: 0, playoff_week_start: 16, playoff_teams: 2, divisions: 2, league_average_match: 1 }, roster_positions: ["WR", "BN"] }];
  if (p === "/league/REAL/rosters") return realRosters.map((r) => (r.roster_id === myRid ? { ...r, owner_id: "U1" } : r));
  if (p === "/league/REAL/users") return J("users.json");
  if (p === "/league/REAL/matchups/14") return J("m14.json");
  if (p === "/league/B/rosters") return bRosters;
  if ((m = p.match(/^\/league\/B\/matchups\/(\d+)$/))) return +m[1] === 14 ? [{ roster_id: 1, matchup_id: 1 }, { roster_id: 3, matchup_id: 1 }, { roster_id: 2, matchup_id: 2 }, { roster_id: 4, matchup_id: 2 }] : [{ roster_id: 1, matchup_id: 1 }, { roster_id: 4, matchup_id: 1 }, { roster_id: 2, matchup_id: 2 }, { roster_id: 3, matchup_id: 2 }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction((n) => document.querySelector("#accounts").textContent.includes(`Sleeper${n} team`), real ? 2 : 1);
console.log("tabs fit at 375px:", await pg.$eval(".tabs", (e) => e.scrollWidth <= e.clientWidth + 1), "| tabs:", await pg.$$eval(".tab", (t) => t.map((x) => x.textContent).join(" | ")));
await pg.click("#tab-playoffs"); await pg.waitForFunction(() => /simulations/.test(document.querySelector("#poStatus").textContent), null, { timeout: 20000 });
console.log("summary:", await pg.$$eval(".po-league > summary", (s) => s.map((x) => x.innerText.replace(/\s+/g, " "))));
for (const det of await pg.$$("details.po-league")) await det.evaluate((d) => (d.open = true));
const realRows = () => pg.$$eval(".po-league", (ls) => { const l = ls.find((x) => x.querySelector(".lref-name").textContent === "Mercedes-Benz Stadium"); return l ? [...l.querySelectorAll("tbody tr")].map((r) => r.children[0].innerText.replace(/\s+/g, " ").trim() + " " + r.children[1].innerText.trim()).join(" | ") : "n/a"; });
if (real) {
  console.log("REAL off:", await realRows());
  await pg.check("#poLive"); await pg.waitForFunction(() => /games in progress count/.test(document.querySelector("#poStatus").textContent), null, { timeout: 20000 });
  for (const det of await pg.$$("details.po-league")) await det.evaluate((d) => (d.open = true));
  console.log("REAL live:", await realRows());
  console.log("REAL live summary:", await pg.$$eval(".po-league > summary", (s) => s.map((x) => x.innerText.replace(/\s+/g, " ")).filter((t) => /Mercedes/.test(t))));
  await pg.uncheck("#poLive"); await pg.waitForFunction(() => /hadn't started/.test(document.querySelector("#poStatus").textContent));
  for (const det of await pg.$$("details.po-league")) await det.evaluate((d) => (d.open = true));
}
console.log("tables:", await pg.$$eval(".po-league", (ls) => ls.map((l) => l.querySelector(".adv-title .lref-name").textContent + ": " + [...l.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.innerText.replace(/\s+/g, " ").trim()).join(" ")).join(" | "))));
await pg.setViewportSize({ width: 375, height: 900 });
if (SHOTS) await pg.screenshot({ path: SHOTS + "/playoffs.png", fullPage: true });
await pg.setViewportSize({ width: 320, height: 900 }); console.log("tabs fit at 320px:", await pg.$eval(".tabs", (e) => e.scrollWidth <= e.clientWidth + 1));
console.log("errors:", errs);
await b.close();
