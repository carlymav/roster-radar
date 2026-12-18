// Start/sit suggestions from projections (Sleeper-only build), plus the tab bar fitting on small phones.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const P = (name, position, team, extra = {}) => ({ full_name: name, position, team, status: "Active", ...extra });
const players = {
  q1: P("Starting Qb", "QB", "KC"), q2: P("Bench Qb", "QB", "BUF"), w1: P("Starting Wr", "WR", "MIA", { injury_status: "Questionable", injury_body_part: "Hamstring" }), w3: P("Superflex Wr", "WR", "SEA"),
  r1: P("Locked Rb", "RB", "LCK"), r2: P("Bench Rb", "RB", "DET"), t1: P("Flex Te", "TE", "CHI"), w4: P("Ir Wr", "WR", "GB", { injury_status: "IR", injury_body_part: "Knee" }),
  l1: P("Starting Lb", "LB", "PHI", { fantasy_positions: ["LB"] }), l2: P("Taxi Lb", "LB", "DAL", { fantasy_positions: ["LB"] }), d1: P("Flex Dl", "DE", "NYG", { fantasy_positions: ["DL"] }),
  ...Object.fromEntries(["KC", "BUF", "MIA", "SEA", "DET", "CHI", "GB", "PHI", "DAL", "NYG", "TB", "NO"].map((t) => [t, { first_name: t, last_name: "D/ST", position: "DEF", team: t }])),
  x1: P("Locked Bench Wr", "WR", "LCK"), k1: P("Weak Kicker", "K", "KC"), k2: P("Strong Kicker", "K", "BUF"), z1: P("Tiny Edge Wr", "WR", "TB"), z2: P("Tiny Edge Starter", "WR", "NO"),
};
const proj = {
  q1: { pass_yd: 450 }, q2: { pass_yd: 550 }, w1: { rec_yd: 90 }, w3: { rec_yd: 50 }, r1: { rush_yd: 30 }, r2: { rush_yd: 150 }, t1: { rec_yd: 40 },
  w4: { rec_yd: 160 }, l1: { idp_tkl_solo: 5 }, l2: { idp_tkl_solo: 12 }, d1: { idp_tkl_solo: 7 }, x1: { rec_yd: 300 }, z1: { rec_yd: 105 }, z2: { rec_yd: 100 }, k1: { fgm: 1 }, k2: { fgm: 3 },
};
const scoring = { pass_yd: 0.04, rec_yd: 0.1, rush_yd: 0.1, idp_tkl_solo: 1, fgm: 3 };
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname.startsWith("/schedule/")) return [{ week: 12, home: "DAL", away: "NYG", status: "complete" }, { week: 12, home: "PHI", away: "GB", status: "complete" }, { week: 13, home: "LCK", away: "OPP", status: "in_game" }, ...["KC BUF", "MIA SEA", "DET CHI", "GB PHI", "DAL NYG", "TB NO"].map((x) => ({ week: 13, home: x.split(" ")[0], away: x.split(" ")[1], status: "pre_game" }))];
  if (p === "/state/nfl") return { season: "2026", week: 13, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p === "/projections/nfl/regular/2026/13") return proj;
  // Week 12 results: defenses' points allowed by position, plus linebacker stats for IDP matchups.
  // Starting Wr: wk 12 = 8, wk 11 = 6, wk 10 missed, wk 9 = 10, wk 8 (outside the window) = 30 → avg 8.0 over 3 games.
  const wr = { 12: 80, 11: 60, 9: 100, 8: 300 }, wkm = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/);
  const extra = wkm && wr[+wkm[1]] ? { w1: { gp: 1, rec_yd: wr[+wkm[1]] } } : {};
  if (wkm && +wkm[1] !== 12) return extra;
  if (p === "/stats/nfl/regular/2026/12") return { ...extra,
    CHI: { pts_std: 3, fan_pts_allow_rb: 35, fan_pts_allow_qb: 20 }, KC: { pts_std: 9, fan_pts_allow_rb: 12, fan_pts_allow_qb: 5 }, GB: { pts_std: 4, fan_pts_allow_rb: 20, fan_pts_allow_qb: 18 },
    NYG: { pts_std: 2, fan_pts_allow_rb: 25, fan_pts_allow_qb: 25 }, SEA: { pts_std: 6, fan_pts_allow_rb: 8, fan_pts_allow_wr: 40 }, MIA: { pts_std: 7, fan_pts_allow_wr: 10 },
    l2: { gp: 1, idp_tkl_solo: 10 }, l1: { gp: 1, idp_tkl_solo: 2 } };
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [
    { league_id: "A", name: "Big League", status: "in_season", settings: { type: 2, taxi_slots: 4, taxi_years: 3, taxi_allow_vets: 0, taxi_deadline: 0 }, scoring_settings: scoring, roster_positions: ["QB", "RB", "WR", "FLEX", "SUPER_FLEX", "LB", "IDP_FLEX", "BN", "BN", "BN", "IR", "TAXI"] },
    { league_id: "B", name: "Best Ball League", status: "in_season", settings: { best_ball: 1 }, scoring_settings: scoring, roster_positions: ["QB", "BN"] },
    { league_id: "D", name: "Kicker League", status: "in_season", settings: { type: 1 }, scoring_settings: scoring, roster_positions: ["K", "BN"] },
    { league_id: "C", name: "Already Optimal", status: "in_season", settings: {}, scoring_settings: scoring, roster_positions: ["WR", "BN"] }];
  if (p === "/league/A/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["q1", "q2", "w1", "w3", "r1", "r2", "t1", "w4", "l1", "l2", "d1", "x1"], starters: ["q1", "r1", "w1", "t1", "w3", "l1", "d1"], reserve: ["w4"], taxi: ["l2"] }];
  if (p === "/league/B/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["q1", "q2"], starters: ["q1"] }];
  if (p === "/league/D/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["k1", "k2"], starters: ["k1"] }];
  if (p === "/league/C/rosters") return [{ roster_id: 1, owner_id: "U1", players: ["z1", "z2"], starters: ["z2"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 1000 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper4 teams"));
const T = (s) => s.replace(/\s+/g, " ").trim();
console.log("health in suggestions:", await pg.$$eval(".adv-player", (ps) => ps.filter((p) => p.querySelector(".sev-high,.sev-mid")).map((p) => p.querySelector(".p-name").textContent + " = " + [...p.querySelectorAll(".sev-high,.sev-mid")].map((x) => x.textContent).join(", "))));
console.log("advice:", T(await pg.textContent("#advice")));
console.log("tabs:", await pg.$$eval(".tab", (ts) => ts.map((t) => t.textContent).join(" | ")), "| tab bar overflows at 375px:", await pg.$eval(".tabs", (e) => e.scrollWidth > e.clientWidth + 1));
await pg.setViewportSize({ width: 320, height: 1000 });
console.log("tab bar overflows at 320px:", await pg.$eval(".tabs", (e) => e.scrollWidth > e.clientWidth + 1), "| page overflows:", await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth));
await pg.setViewportSize({ width: 375, height: 1000 });
if (SHOTS) await pg.screenshot({ path: SHOTS + "/advice.png", fullPage: true });
const sec = async (label, league = "Big League") => T(await pg.$$eval(".adv-league", (ls, [l, lg]) => { const L = ls.find((x) => x.querySelector(".adv-lname b").textContent === lg); if (!L) return "none"; const g = [...L.querySelectorAll(".adv-group")].find((x) => x.querySelector(".adv-ghead b").textContent === l); return g ? [...g.querySelectorAll(".adv-player")].map((r) => r.querySelector(".p-name").textContent + " " + r.querySelector(".adv-proj").textContent).join(", ") : "none"; }, [label, league]));
const open = () => pg.$$eval("details.adv-league", (d) => d.map((x) => x.querySelector(".adv-lname b").textContent + (x.open ? "+" : "-")).join(" "));
console.log("taxi lines:", await pg.$$eval(".adv-league > summary", (s) => s.map((x) => (x.querySelector(".adv-taxi") || {}).textContent || "(none)")));
await pg.waitForFunction(() => document.querySelector(".adv-match .match-rank"), null, { timeout: 15000 });
console.log("matchups:", await pg.$$eval(".adv-league:first-of-type .adv-stack .adv-player", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + " → " + ((r.querySelector(".adv-match") || {}).textContent || "none") + ((r.querySelector(".match-rank.good") && " [green]") || (r.querySelector(".match-rank.bad") && " [red]") || ""))));
await pg.waitForFunction(() => [...document.querySelectorAll(".adv-l4")].every((e) => e.textContent !== "…"), null, { timeout: 15000 });
console.log("avg L4:", await pg.$$eval(".adv-league:first-of-type .adv-stack .adv-player", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + "=" + r.querySelector(".adv-l4").textContent).join(" | ")));
console.log("L4 header:", await pg.$$eval(".adv-league:first-of-type .adv-stack .adv-ghead", (hs) => hs.map((h) => h.innerText.replace(/\s+/g, " ")).join(" / ")));
console.log("summaries:", await pg.$$eval(".adv-league > summary", (s) => s.map((x) => x.innerText.replace(/\s+/g, " "))));
console.log("Big League -> Starting:", await sec("Starting"), "| Bench:", await sec("Bench"));
console.log("ignore buttons only on bench:", await pg.$$eval(".adv-group", (gs) => gs.map((g) => g.querySelector(".adv-ghead b").textContent + "=" + g.querySelectorAll(".ignore").length).join(" ")));
console.log("open:", await open());
await pg.click(".adv-league:has(b:text-is('Big League')) > summary"); await pg.waitForTimeout(100);
console.log("after tapping Big League:", await open());
await pg.reload(); await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper4 teams")); await pg.waitForSelector(".adv-league");
console.log("after reload:", await open());
await pg.click("#advExpand"); console.log("expand all:", await open());
await pg.click("#advCollapse"); console.log("collapse all:", await open());
await pg.click("#advExpand");
await pg.click(".adv-player:has-text('Bench Qb') .ignore");
console.log("after ignoring Bench Qb -> Bench:", await sec("Bench"), "| open:", await open());
await pg.click(".advice .linkish"); await pg.waitForTimeout(100);
console.log("after restore -> Bench:", await sec("Bench"));
if (SHOTS) { await pg.setViewportSize({ width: 375, height: 1000 }); await pg.screenshot({ path: SHOTS + "/advice3.png", fullPage: true }); }
// Same order in both lists, and side-by-side pairs on a laptop-width screen
const pos = (sel) => pg.$$eval(sel, (rows) => rows.map((r) => r.querySelector(".p-sub").textContent.split(" · ")[0]).join(","));
console.log("phone: Starting positions:", await pos(".adv-league:first-of-type .adv-stack .adv-group:nth-child(1) .adv-player"), "| Bench positions:", await pos(".adv-league:first-of-type .adv-stack .adv-group:nth-child(2) .adv-player"));
console.log("phone shows stacked lists:", await pg.isVisible(".adv-stack"), "| pairs visible:", await pg.isVisible(".adv-pairs"));
await pg.setViewportSize({ width: 1100, height: 900 });
console.log("laptop shows pairs:", await pg.isVisible(".adv-pairs"), "| stacked visible:", await pg.isVisible(".adv-stack"));
console.log("laptop pairs:", await pg.$$eval(".adv-league:first-of-type .adv-pairs", (ps) => { const kids = [...ps[0].children].slice(3); const out = []; for (let i = 0; i < kids.length; i += 3) out.push(kids[i].innerText.split("\n")[0] + " -> " + kids[i + 2].innerText.split("\n")[0]); return out; }));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/advice-laptop.png", fullPage: true });
console.log("errors:", errs);
await b.close();
