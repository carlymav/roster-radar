// Alert box when nothing is wrong: still shown, foldable, lists Questionable starters to watch.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const scenario = process.argv[3] || "questionable";
const players = {
  "1": { full_name: "Healthy Hank", position: "WR", team: "KC", status: "Active", birth_date: "1998-02-10", years_exp: 5 },
  "2": { full_name: "Iffy Ike", position: "RB", team: "DAL", status: "Active", birth_date: "2003-08-20", years_exp: 1, injury_status: scenario === "questionable" || scenario === "both" ? "Questionable" : null, injury_body_part: "Ankle" },
  "3": { full_name: "Out Otto", position: "TE", team: "KC", status: "Active", birth_date: "2004-01-05", years_exp: 0, injury_status: scenario === "both" ? "Out" : null },
};
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname.startsWith("/schedule/")) return [{ week: 13, home: "KC", away: "DAL", status: "pre_game" }];
  if (p === "/state/nfl") return { season: "2026", week: 13, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: { type: 0 }, roster_positions: ["RB", "WR", "TE", "BN"] }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["1", "2", "3"], starters: ["2", "1", "3"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 800 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1 team"));
const T = (s) => s.replace(/\s+/g, " ").trim();
console.log(`[${scenario}] heading:`, T(await pg.textContent("details.alert > summary")), "| green:", await pg.$eval("details.alert", (d) => d.classList.contains("clear")), "| open:", await pg.$eval("details.alert", (d) => d.open));
console.log(`[${scenario}] inside:`, T(await pg.$eval("details.alert", (d) => [...d.children].slice(1).map((c) => c.innerText).join(" / "))));
await pg.click("details.alert > summary"); console.log(`[${scenario}] after tap open:`, await pg.$eval("details.alert", (d) => d.open));
await pg.reload(); await pg.waitForSelector("details.alert"); console.log(`[${scenario}] after reload open:`, await pg.$eval("details.alert", (d) => d.open));
await pg.click("details.alert > summary");
if (SHOTS) await pg.screenshot({ path: `${SHOTS}/alertok-${scenario}.png` });
console.log("errors:", errs);
await b.close();
