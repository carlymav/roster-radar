// Waiver wire: fold positions open/closed, sync across leagues, remember after reload, collapse/expand all.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const players = { "1": { full_name: "Free Qb", position: "QB", team: "KC" }, "2": { full_name: "Free Rb", position: "RB", team: "DAL" }, "3": { full_name: "My Qb", position: "QB", team: "SEA" } };
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", ""); let m;
  if (u.pathname.startsWith("/schedule/")) return [];
  if (p === "/state/nfl") return { season: "2026", week: 2, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) return { "1": { gp: 1, pts_std: 12 }, "2": { gp: 1, pts_std: 8 }, "3": { gp: 1, pts_std: 20 } };
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return ["A", "B"].map((id) => ({ league_id: id, name: "League " + id, status: "in_season", settings: {}, roster_positions: ["QB", "RB", "BN"], scoring_settings: { pass_yd: 0.04 } }));
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["3"], starters: ["3", "0"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 400, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForSelector("#accounts .acct");
await pg.click("#tab-waivers"); await pg.selectOption("#wwLeague", "*"); await pg.check("#wwMine");
await pg.waitForSelector("details.ww-sec");
const state = () => pg.$$eval("details.ww-sec", (ds) => ds.map((d) => d.dataset.pos + (d.open ? "+" : "-")).join(" "));
console.log("summaries:", await pg.$$eval("details.ww-sec > summary", (s) => s.slice(0, 2).map((x) => x.innerText.replace(/\s+/g, " "))));
console.log("start:", await state());
await pg.click("details.ww-sec[data-pos=QB] > summary >> nth=0"); await pg.waitForTimeout(100);
console.log("after tapping QB in first league:", await state(), "| QB table visible:", await pg.isVisible("details.ww-sec[data-pos=QB] table >> nth=0"));
await pg.reload(); await pg.waitForSelector("details.ww-sec");
console.log("after reload:", await state());
await pg.click("#wwCollapse"); await pg.waitForTimeout(100); console.log("collapse all:", await state());
if (SHOTS) await pg.screenshot({ path: SHOTS + "/fold.png" });
await pg.click("#wwExpand"); await pg.waitForTimeout(100); console.log("expand all:", await state());
await pg.focus("details.ww-sec[data-pos=RB] > summary >> nth=1"); await pg.keyboard.press("Enter"); await pg.waitForTimeout(100);
console.log("keyboard Enter on RB:", await state());
console.log("errors:", errs);
await b.close();
