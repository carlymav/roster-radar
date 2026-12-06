// Waivers "Rookies only": available lists show only rookies; all of my players still appear.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const P = (n, pos, team, yrs) => ({ full_name: n, position: pos, team, years_exp: yrs, status: "Active" });
const players = { v1: P("Vet Wr", "WR", "KC", 6), r1: P("Rookie Wr", "WR", "DAL", 0), r2: P("Rookie Rb", "RB", "SEA", 0), v2: P("Vet Rb", "RB", "MIA", 4), m1: P("My Vet Wr", "WR", "BUF", 8), m2: P("My Rookie Rb", "RB", "DET", 0), l1: { ...P("Rookie Lb", "LB", "NYG", 0), fantasy_positions: ["LB"] }, k1: P("Rookie K", "K", "TB", 0) };
const stats = { l1: { gp: 1, idp_tkl_solo: 5, def_snp: 30, tm_def_snp: 60 }, k1: { gp: 1, pts_std: 8, st_snp: 9, tm_st_snp: 25 }, v1: { gp: 1, pts_std: 20, off_snp: 50, tm_off_snp: 65 }, r1: { gp: 1, pts_std: 9, st_snp: 12, tm_off_snp: 60 }, r2: { gp: 1, pts_std: 7 }, v2: { gp: 1, pts_std: 15 }, m1: { gp: 1, pts_std: 11 }, m2: { gp: 1, pts_std: 5 } };
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname.startsWith("/schedule/")) return [];
  if (p === "/state/nfl") return { season: "2026", week: 2, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p.startsWith("/stats/nfl/regular/2026/")) return stats;
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Dynasty", status: "in_season", settings: { type: 2, taxi_slots: 6, taxi_years: 2, taxi_allow_vets: 0, taxi_deadline: 0 }, roster_positions: ["RB", "WR", "LB", "K", "BN"], scoring_settings: { pts_std: 1 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["m1", "m2"], starters: ["m2", "m1"] }];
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
const lists = () => pg.$$eval("details.ww-sec", (ds) => ds.map((d) => d.dataset.pos + ": " + [...d.querySelectorAll("tbody tr")].map((r) => r.querySelector(".p-name").textContent + (r.classList.contains("mine") ? " (mine)" : "") + (r.querySelector(".pill.rookie") ? " [R]" : "")).join(", ")).join(" | "));
console.log("normal:", await lists());
await pg.check("#wwRook"); await pg.waitForTimeout(300);
console.log("rookies only:", await lists());
console.log("status:", (await pg.textContent("#wwStatus")).slice(0, 90));
await pg.reload(); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent));
console.log("after reload checked:", await pg.isChecked("#wwRook"), "|", await lists());
if (SHOTS) await pg.screenshot({ path: SHOTS + "/rookies.png", fullPage: true });
await pg.uncheck("#wwRook"); await pg.waitForTimeout(300); console.log("unchecked:", await lists());
console.log("heading:", (await pg.textContent(".ww-league .ww-head")).replace(/\s+/g, " "));
console.log("snaps:", await pg.$$eval("details.ww-sec tbody tr", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + " avg" + (r.querySelector("td.avg .snap")?.textContent || "[none]") + " games" + ([...r.querySelectorAll("td.games .gsnp")].map((x) => x.textContent).join(",") || "[none]")).join(" | ")));
console.log("who:", await pg.$$eval("details.ww-sec[data-pos=WR] td.who, details.ww-sec[data-pos=LB] td.who", (ts) => ts.map((t) => t.querySelector(".p-sub").textContent).join(" | ")));
console.log("errors:", errs);
await b.close();
