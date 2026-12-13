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
  "KC": { first_name: "Kansas City", last_name: "Chiefs", position: "DEF", team: "KC" },
  SEA: { first_name: "Seattle", last_name: "Seahawks", position: "DEF", team: "SEA" }, DAL: { first_name: "Dallas", last_name: "Cowboys", position: "DEF", team: "DAL" }, BUF: { first_name: "Buffalo", last_name: "Bills", position: "DEF", team: "BUF" },
};
// Weekly stats: week -> pid -> stats
const W = {
  1: { "100": { gp: 1, pts_std: 10, rec: 4, rec_yd: 60, rec_td: 1, off_snp: 41, tm_off_snp: 62 }, "101": { gp: 1, pts_std: 2, rec: 2, rec_yd: 20, off_snp: 12, tm_off_snp: 70 }, "102": { gp: 1, pts_std: 20, rec: 8, rec_yd: 140, rec_td: 1 }, "105": { gp: 1, pts_std: 15, pass_yd: 250, pass_td: 1 }, "104": { gp: 1, pts_std: 30, rec: 10 } },
  2: { SEA: { pts_std: 5, fan_pts_allow_wr: 45, fan_pts_allow_qb: 10 }, DAL: { pts_std: 4, fan_pts_allow_rb: 30 }, BUF: { pts_std: 8, fan_pts_allow_wr: 8 }, KC: { pts_std: 6, fan_pts_allow_rb: 5, fan_pts_allow_qb: 30 }, "100": { gp: 1, pts_std: 6, rec: 6, rec_yd: 60, off_snp: 55, tm_off_snp: 60 }, "101": { gp: 1, pts_std: 12, rec: 5, rec_yd: 60, rec_td: 1, off_snp: 44, tm_off_snp: 66 }, "103": { gp: 1, pts_std: 8, rush_yd: 80 }, "102": { gp: 0 } },
  3: { "100": { gp: 1, pts_std: 2, rec: 1, rec_yd: 20, off_snp: 20, tm_off_snp: 64 }, "101": { gp: 1, pts_std: 14, rec: 7, rec_yd: 80, rec_td: 1, off_snp: 61, tm_off_snp: 63 }, "103": { gp: 1, pts_std: 12, rush_yd: 120 }, "KC": { pts_std: 9, def_td: 1 } },
};
function sleeper(url) {
  const p = new URL(url).pathname.replace("/v1", ""); let m;
  if (new URL(url).pathname === "/schedule/nfl/regular/2026") return [{ week: 3, home: "SEA", away: "BUF", date: "2026-09-27", status: "pre_game" }, { week: 3, home: "DAL", away: "GB", date: "2026-09-27", status: "pre_game" }, { week: 3, home: "KC", away: "MIN", date: "2026-09-27", status: "pre_game" }, { week: 2, home: "NO", away: "CIN", date: "2026-09-20", status: "complete" }];
  if (p === "/players/nfl/trending/add") return [{ player_id: "101", count: 522920 }, { player_id: "103", count: 1200 }];
  if (p === "/players/nfl/trending/drop") return [{ player_id: "100", count: 2480 }, { player_id: "103", count: 5100 }];
  if (p === "/state/nfl") return { season: "2026", week: 3, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) { log.push("stats" + m[1]); return W[m[1]] || {}; }
  if ((m = p.match(/^\/user\/([^/]+)$/))) return m[1] === "carlymav" ? { user_id: "U1" } : null;
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: { waiver_clear_days: 2, type: 2 }, roster_positions: ["QB", "RB", "WR", "BN"], scoring_settings: { rec: 1, rec_yd: 0.1, rec_td: 6, rush_yd: 0.1, pass_yd: 0.04, pass_td: 4, def_td: 6 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["4046", "6794", "7564"], starters: ["4046", "6794", "7564"] }, { roster_id: 2, owner_id: "U2", players: ["102", "KC"], starters: [] }];
  if (p.match(/\/transactions\/\d+$/)) return p.endsWith("/3") ? [{ status: "complete", type: "free_agent", drops: { "101": 2 }, status_updated: Date.now() - 3600e3 }, { status: "complete", type: "free_agent", drops: { "100": 2 }, status_updated: Date.now() - 5 * 86400e3 }] : [];
  if (p.endsWith("/users") || p.includes("/matchups/")) return [];
  return null;
}
const srv = await start(8788);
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
await pg.goto("http://localhost:8788/");
await pg.fill("#passcode", "touchdown"); await pg.click("button");
await pg.waitForSelector("#accounts .acct");
await pg.click("text=Connect Yahoo"); await pg.waitForSelector("#accounts .acct");
await pg.fill("#username", "carlymav"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1"));
await pg.click("#tab-waivers");
await pg.selectOption("#wwLeague", "*");
await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent), null, { timeout: 15000 });
const blocks = await pg.$$eval(".ww-league", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
for (const bl of blocks) console.log("BLOCK:", bl, "\n");
console.log("status:", T(await pg.textContent("#wwStatus")));
await pg.fill("#wwN", "1"); await pg.fill("#wwX", "1"); await pg.waitForTimeout(300);
console.log("N=1 X=1 Work League:", (await pg.$$eval(".ww-league", (els) => els.map((e) => e.innerText.replace(/\s+/g, " "))))[3]);
if (SHOTS) { await pg.fill("#wwN", "3"); await pg.fill("#wwX", "3"); await pg.selectOption("#wwLeague", "sleeper:L1"); await pg.waitForTimeout(300); await pg.screenshot({ path: SHOTS + "/waivers.png", fullPage: true }); }
console.log("overflow:", await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth));
// Reload: past weeks should come from the browser cache, only the current week re-downloaded
console.log("yahoo player pages first load:", log.filter((x) => x.includes("players;status")).map((x) => x.split("players;")[1]).join(" ")); log.length = 0; await pg.reload(); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent), null, { timeout: 15000 });
console.log("stats downloads after reload:", log.filter((x) => x.startsWith("stats")).join(","));
console.log("yahoo upstream:", log.filter((x) => x.includes("players;status")).length, "player pages");
// League type labels, and hiding a waiver player in one league only
await pg.selectOption("#wwLeague", "*"); await pg.waitForTimeout(500);
console.log("labels:", await pg.$$eval(".ww-league .ww-head", (h) => h.map((x) => x.innerText.replace(/\s+/g, " ")).join(" | ")));
console.log("dropdown:", await pg.$$eval("#wwLeague option", (o) => o.map((x) => x.textContent).join(" | ")));
const wr = (league) => pg.$$eval(".ww-league", (els, l) => { const e = els.find((x) => x.querySelector("h2").textContent === l); const sec = e && e.querySelector("details[data-pos=WR]"); return sec ? [...sec.querySelectorAll("tbody tr")].map((r) => r.querySelector(".p-name").textContent).join(", ") : "none"; }, league);
await pg.fill("#wwN", "1"); await pg.waitForTimeout(300);
console.log("top WR before -> Work:", await wr("Work League"), "| ESPN:", await wr("ESPN Family"));
await pg.click(".ww-league:has(h2:text-is('Work League')) details[data-pos=WR] tr:has-text('Will Waiver') .ignore"); await pg.waitForTimeout(300);
console.log("after hiding Will in Work -> Work:", await wr("Work League"), "| ESPN:", await wr("ESPN Family"));
console.log("hidden chips:", await pg.$$eval(".ww-hidden", (h) => h.map((x) => x.innerText.replace(/\s+/g, " "))));
await pg.reload(); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent), null, { timeout: 15000 });
console.log("after reload -> Work:", await wr("Work League"));
await pg.click(".ww-hidden .unhide"); await pg.waitForTimeout(300);
console.log("after unhide -> Work:", await wr("Work League"), "| chips left:", await pg.$$eval(".ww-hidden", (h) => h.length));
await pg.fill("#wwN", "3"); await pg.selectOption("#wwLeague", "sleeper:L1"); await pg.waitForTimeout(400);
console.log("opp+trend:", await pg.$$eval(".ww-league tbody tr:not(.mine)", (rs) => [...new Set(rs.map((r) => r.querySelector(".p-name").textContent + " [" + r.querySelector("td.who .p-sub").textContent + " / " + ((r.querySelector(".ww-opp") || {}).textContent || "") + "] " + ([...r.querySelectorAll(".pill.trend")].map((x) => x.textContent).join(" + ") || "no trend")))].join(" | ")));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/trend.png", fullPage: true });
console.log("errors:", errs);
await b.close(); srv.close();
