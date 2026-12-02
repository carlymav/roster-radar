// The top alert box folds closed, stays closed on reload, and reopens when a new problem appears.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
let extraOut = false;
const players = () => ({ "1": { full_name: "Bye Guy", position: "WR", team: "BAL", status: "Active" }, "2": { full_name: "Hurt Harry", position: "RB", team: "KC", status: "Active", injury_status: extraOut ? "Out" : null } });
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname.startsWith("/schedule/")) return [{ week: 13, home: "KC", away: "DAL", status: "pre_game" }, { week: 12, home: "BAL", away: "DAL", status: "complete" }];
  if (p === "/state/nfl") return { season: "2026", week: 13, season_type: "regular" };
  if (p === "/players/nfl") return players();
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: {}, roster_positions: ["RB", "WR", "BN"] }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["1", "2"], starters: ["2", "1"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 800 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForSelector("details.alert");
const st = async () => `open=${await pg.$eval("details.alert", (d) => d.open)} rows visible=${await pg.isVisible(".alert-row")} heading="${(await pg.textContent("details.alert summary")).replace(/\s+/g, " ").trim()}"`;
console.log("start:", await st());
await pg.click("details.alert > summary"); console.log("after tap:", await st());
if (SHOTS) await pg.screenshot({ path: SHOTS + "/alertfold.png" });
await pg.reload(); await pg.waitForSelector("details.alert"); console.log("after reload:", await st());
extraOut = true; await pg.evaluate(() => localStorage.removeItem("rr.players5"));
await pg.click("#refreshBtn"); await pg.waitForFunction(() => /2/.test(document.querySelector(".alert-num").textContent));
console.log("after a new problem appears:", await st());
await pg.click("details.alert > summary"); await pg.keyboard.press("Enter"); console.log("keyboard toggle:", await st());
console.log("errors:", errs);
await b.close();
