import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { start, log } from "./server.mjs";
const SHOTS = process.argv[2];
const players = {
  "4046": { full_name: "Pat Passer", position: "QB", team: "KC", yahoo_id: 30123, espn_id: 4000 },
  "6794": { full_name: "Rex Runner", position: "RB", team: "MIN", yahoo_id: "31000" },
  "7564": { full_name: "Wade Wideout", position: "WR", team: "CIN", espn_id: "5000" },
  "100": { full_name: "Fred Free", position: "WR", team: "SEA", yahoo_id: 7000, espn_id: 7000 },
  "101": { full_name: "Will Waiver", position: "WR", team: "BUF", yahoo_id: 7100, espn_id: 7100 },
  "102": { full_name: "Ben Benched", position: "WR", team: "DAL" },
  "103": { full_name: "Ron Rookie", position: "RB", team: "GB" },
  "104": { full_name: "Old Timer", position: "WR", team: null },
  "105": { full_name: "Quincy Backup", position: "QB", team: "NO", injury_status: "Questionable" },
  "200": { full_name: "Larry Linebacker", position: "LB", team: "CHI", fantasy_positions: ["LB"], yahoo_id: 2000, espn_id: 2000 },
  "201": { full_name: "Cory Corner", position: "CB", team: "ATL", fantasy_positions: ["DB"] },
  "202": { full_name: "Ed Edge", position: "DE", team: "PHI", fantasy_positions: ["DL"] },
  "203": { full_name: "Hybrid Harry", position: "OLB", team: "DEN", fantasy_positions: ["LB", "DL"] },
  "204": { full_name: "Dual Dan", position: "LB", team: "LV", fantasy_positions: ["LB", "DL"] },
  "KC": { first_name: "Kansas City", last_name: "Chiefs", position: "DEF", team: "KC" },
};
// Weekly stats: week -> pid -> stats
const W = {
  1: { "100": { gp: 1, pts_std: 10, rec: 4, rec_yd: 60, rec_td: 1 }, "101": { gp: 1, pts_std: 2, rec: 2, rec_yd: 20 }, "102": { gp: 1, pts_std: 20, rec: 8, rec_yd: 140, rec_td: 1 }, "105": { gp: 1, pts_std: 15, pass_yd: 250, pass_td: 1 }, "104": { gp: 1, pts_std: 30, rec: 10 } },
  2: { "100": { gp: 1, pts_std: 6, rec: 6, rec_yd: 60 }, "101": { gp: 1, pts_std: 12, rec: 5, rec_yd: 60, rec_td: 1 }, "103": { gp: 1, pts_std: 8, rush_yd: 80 }, "102": { gp: 0 } },
  3: { "200": { gp: 1, idp_tkl_solo: 8, idp_tkl_ast: 4, idp_sack: 1 }, "201": { gp: 1, idp_tkl_solo: 5, idp_int: 1, idp_pass_def: 2 }, "202": { gp: 1, idp_tkl_solo: 3, idp_sack: 2 }, "203": { gp: 1, idp_tkl_solo: 4 }, "204": { gp: 1, idp_tkl_solo: 6 }, "100": { gp: 1, pts_std: 2, rec: 1, rec_yd: 20 }, "101": { gp: 1, pts_std: 14, rec: 7, rec_yd: 80, rec_td: 1 }, "103": { gp: 1, pts_std: 12, rush_yd: 120 }, "KC": { pts_std: 9, def_td: 1 } },
};
function sleeper(url) {
  const p = new URL(url).pathname.replace("/v1", ""); let m;
  if (p === "/state/nfl") return { season: "2026", week: 3, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) { log.push("stats" + m[1]); return W[m[1]] || {}; }
  if ((m = p.match(/^\/user\/([^/]+)$/))) return m[1] === "carlymav" ? { user_id: "U1" } : null;
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: { waiver_clear_days: 2 }, roster_positions: ["QB", "RB", "WR", "SUPER_FLEX", "DL", "LB", "IDP_FLEX", "BN", "IR"], scoring_settings: { rec: 1, rec_yd: 0.1, rec_td: 6, rush_yd: 0.1, pass_yd: 0.04, pass_td: 4, def_td: 6, idp_tkl_solo: 1.5, idp_tkl_ast: 0.75, idp_sack: 4, idp_int: 5, idp_pass_def: 1.5 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["4046", "6794", "7564", "204"], starters: ["4046", "6794", "7564"] }, { roster_id: 2, owner_id: "U2", players: ["102", "KC"], starters: [] }];
  if (p.match(/\/transactions\/\d+$/)) return p.endsWith("/3") ? [{ status: "complete", type: "free_agent", drops: { "101": 2 }, status_updated: Date.now() - 3600e3 }, { status: "complete", type: "free_agent", drops: { "100": 2 }, status_updated: Date.now() - 5 * 86400e3 }] : [];
  if (p.endsWith("/users") || p.includes("/matchups/")) return [];
  return null;
}
const srv = await start(8789);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
const pg = await ctx.newPage();
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.route("**/yahoo/connect", async (r) => {
  const resp = await r.fetch({ maxRedirects: 0 }); const loc = new URL(resp.headers()["location"]);
  r.fulfill({ status: 302, headers: { location: `${loc.searchParams.get("redirect_uri")}?code=abc&state=${loc.searchParams.get("state")}`, "set-cookie": resp.headers()["set-cookie"] } });
});
const T = (s) => s.replace(/\s+/g, " ").trim();
await pg.goto("http://localhost:8789/");
await pg.fill("#passcode", "touchdown"); await pg.click("button");
await pg.waitForSelector("#accounts .acct");
await pg.click("text=Connect Yahoo"); await pg.waitForSelector("#accounts .acct");
await pg.fill("#username", "carlymav"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1"));
await pg.click("#tab-waivers");
await pg.selectOption("#wwLeague", "*");
await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent), null, { timeout: 15000 });
await pg.check("#wwMine"); await pg.waitForTimeout(300);
const blocks = await pg.$$eval(".ww-league", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
const sections = await pg.$$eval(".ww-league", (ls) => ls.map((l) => l.querySelector("h2").textContent + ": " + [...l.querySelectorAll("details.ww-sec")].map((d) => {
  const head = d.querySelector(".ww-pos").textContent + (d.querySelector(".ww-sub") ? " (" + d.querySelector(".ww-sub").textContent + ")" : "");
  const names = [...d.querySelectorAll("tbody tr:not(.mine) .p-name")].map((n) => n.textContent).join(", ");
  return d.querySelector(".ww-sub") ? head + " [" + names + "]" : head;
}).join(" | ")));
for (const x of sections) console.log("SECTIONS:", x);
for (const bl of blocks) if (0) console.log("BLOCK:", bl.replace(/# PLAYER AVG \(3\) RECENT GAMES, NEWEST FIRST /g, ""), "\n");
console.log("status:", T(await pg.textContent("#wwStatus")));
await pg.fill("#wwN", "1"); await pg.fill("#wwX", "1"); await pg.waitForTimeout(300);
if (0) console.log("N=1 X=1 Work League:", (await pg.$$eval(".ww-league", (els) => els.map((e) => e.innerText.replace(/\s+/g, " "))))[3]);
console.log("mine rows:", await pg.$$eval("tr.mine", (els) => els.length));
await pg.uncheck("#wwMine"); await pg.waitForTimeout(200); console.log("mine rows after uncheck:", await pg.$$eval("tr.mine", (els) => els.length));
await pg.check("#wwMine");
if (SHOTS) { await pg.fill("#wwN", "3"); await pg.fill("#wwX", "3"); await pg.selectOption("#wwLeague", "sleeper:L1"); await pg.waitForTimeout(300); await pg.screenshot({ path: SHOTS + "/waivers.png", fullPage: true }); }
console.log("overflow:", await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth));
// Reload: past weeks should come from the browser cache, only the current week re-downloaded
console.log("yahoo player pages first load:", log.filter((x) => x.includes("players;status")).map((x) => x.split("players;")[1]).join(" ")); log.length = 0; await pg.reload(); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent), null, { timeout: 15000 });
console.log("stats downloads after reload:", log.filter((x) => x.startsWith("stats")).join(","));
console.log("yahoo upstream:", log.filter((x) => x.includes("players;status")).length, "player pages");
console.log("errors:", errs);
await b.close(); srv.close();
