// Matchup averages: last 4 games actually played, byes skipped, unfinished games this week left out,
// fewer games early on (denominator = games played).
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const D = (t) => ({ first_name: t, last_name: "D/ST", position: "DEF", team: t });
const players = { MIN: D("MIN"), KC: D("KC"), DAL: D("DAL"), q1: { full_name: "Chicago Qb", position: "QB", team: "CHI" }, q2: { full_name: "Denver Qb", position: "QB", team: "DEN" }, q3: { full_name: "Giants Qb", position: "QB", team: "NYG" }, q4: { full_name: "Visitor Qb", position: "QB", team: "XB7" }, r9: { full_name: "Bears Rb", position: "RB", team: "CHI" }, me: { full_name: "My Wr", position: "WR", team: "SEA" } };
// QB points each defense allowed, by week. MIN: bye wk 3; wk 6 still in progress (must not count).
// KC: only two games so far (wks 5, 6 finished). DAL: steady.
const allow = { MIN: { 1: 10, 2: 20, 4: 30, 5: 40, 6: 99 }, KC: { 5: 12, 6: 18 }, DAL: { 1: 15, 2: 15, 3: 15, 4: 15, 5: 15, 6: 15 } };
const sched = [];
for (let w = 1; w <= 7; w++) {
  if (w !== 3) sched.push({ week: w, home: "MIN", away: w === 6 ? "CHI" : "XA" + w, status: w === 6 ? "in_game" : w < 6 ? "complete" : "pre_game" });
  if (w >= 5) sched.push({ week: w, home: "KC", away: w === 6 ? "DEN" : "XB" + w, status: w < 7 ? "complete" : "pre_game" });
  sched.push({ week: w, home: "DAL", away: w === 6 ? "NYG" : "XC" + w, status: w < 7 ? "complete" : "pre_game" });
}
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", ""); let m;
  if (u.pathname.startsWith("/schedule/")) return sched;
  if (p === "/state/nfl") return { season: "2026", week: 6, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) {
    const w = +m[1], out = { q1: { gp: 1, pts_std: 20 }, q2: { gp: 1, pts_std: 18 }, q3: { gp: 1, pts_std: 16 } };
    for (const [t, by] of Object.entries(allow)) if (by[w] != null) out[t] = { pts_std: 5, fan_pts_allow_qb: by[w] };
    return out;
  }
  // Chicago's game (vs MIN) is still going in week 6 → week 6 projection. Denver and the Giants already played → week 7.
  if (p === "/projections/nfl/regular/2026/6") return { q1: { pts_std: 21.5 }, q2: { pts_std: 99 }, q3: { pts_std: 99 }, r9: { pts_half_ppr: 12 } };
  if (p === "/projections/nfl/regular/2026/7") return { q1: { pts_std: 99 }, q2: { pts_std: 17.25 }, q4: { pts_half_ppr: 14 } };
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Matchup League", status: "in_season", settings: { type: 0 }, roster_positions: ["QB", "WR", "BN"], scoring_settings: { pts_std: 1 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["me"], starters: ["0", "me"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1 team"));
await pg.click("#tab-waivers"); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent));
console.log(await pg.$$eval("details.ww-sec[data-pos=QB] tbody tr", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + " → " + r.querySelector(".ww-opp").textContent).join("\n")));
console.log("proj:", await pg.$$eval("details.ww-sec[data-pos=QB] tbody tr", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + "=" + r.querySelector("td.nproj").innerText.replace(/\s+/g, " ")).join(" | ")));
console.log("fits (no sideways scroll needed for 3 games):", await pg.$eval("details.ww-sec[data-pos=QB] .tbl-wrap", (e) => e.scrollWidth <= e.clientWidth + 1), "| overflow px:", await pg.$eval("details.ww-sec[data-pos=QB] .tbl-wrap", (e) => e.scrollWidth - e.clientWidth), "| column widths:", await pg.$$eval("details.ww-sec[data-pos=QB] thead th", (ths) => ths.map((t) => t.textContent + ":" + Math.round(t.getBoundingClientRect().width)).join(" ")));
console.log("tooltip:", await pg.$eval("details.ww-sec[data-pos=QB] .ww-opp", (e) => e.title));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/dvp.png", fullPage: true });
await pg.click("#tab-opponents"); await pg.waitForSelector(".opp-table");
const opp = () => pg.$$eval(".opp-table tbody tr", (rs) => rs.map((r) => [...r.children].map((c) => c.innerText.replace(/\s+/g, " ").trim()).join(" ")).join(" | "));
console.log("opponents QB:", await opp());
await pg.fill("#oppN", "2"); await pg.waitForTimeout(300);
console.log("opponents QB, last 2:", await opp());
await pg.fill("#oppN", "4"); await pg.waitForTimeout(300);
console.log("league options:", await pg.$$eval("#oppLeague option", (o) => o.map((x) => x.textContent).join(" | ")));
await pg.selectOption("#oppLeague", "sleeper:L1"); await pg.waitForFunction(() => /settings/.test(document.querySelector("#oppStatus").textContent));
console.log("league positions:", await pg.$$eval("#oppPos .seg-btn", (b) => b.map((x) => x.textContent).join(" ")));
console.log("league-scored QB (real teams):", (await opp()).split(" | ").filter((r) => /MIN|KC|DAL/.test(r)).join(" | "));
console.log("note:", (await pg.textContent("#oppStatus")).match(/Scored with[^.]*\./)[0]);
await pg.selectOption("#oppLeague", ""); await pg.waitForFunction(() => /Standard scoring/.test(document.querySelector("#oppStatus").textContent));
console.log("positions:", await pg.$$eval("#oppPos .seg-btn", (b) => b.map((x) => x.textContent + (x.getAttribute("aria-pressed") === "true" ? "*" : "")).join(" ")));
console.log("tabs fit 375:", await pg.$eval(".tabs", (e) => e.scrollWidth <= e.clientWidth + 1), "| opp table overflow 375:", await pg.$eval(".opp-table", (e) => e.parentElement.scrollWidth - e.parentElement.clientWidth), "| tabs:", await pg.$$eval(".tab", (t) => t.map((x) => x.textContent).join(" | ")));
await pg.setViewportSize({ width: 320, height: 900 }); console.log("tabs fit 320:", await pg.$eval(".tabs", (e) => e.scrollWidth <= e.clientWidth + 1), "| table overflow at 320:", await pg.$eval(".opp-table", (e) => e.parentElement.scrollWidth - e.parentElement.clientWidth));
await pg.setViewportSize({ width: 375, height: 900 });
if (SHOTS) await pg.screenshot({ path: SHOTS + "/opponents.png", fullPage: true });
console.log("errors:", errs);
await b.close();
