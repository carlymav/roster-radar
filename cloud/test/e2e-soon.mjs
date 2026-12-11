// "Plays today / tomorrow / Playing now" labels from Sleeper's schedule dates (US Eastern).
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const et = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ms));
const today = et(Date.now()), tomorrow = et(Date.now() + 86400000), later = et(Date.now() + 4 * 86400000), yesterday = et(Date.now() - 86400000);
const P = (n, pos, team) => ({ full_name: n, position: pos, team, status: "Active" });
const players = { a: P("Today Guy", "WR", "KC"), b: P("Tomorrow Guy", "RB", "BUF"), c: P("Later Guy", "TE", "SEA"), d: P("Live Guy", "QB", "DAL"), e: P("Done Guy", "WR", "MIA"), KC: { first_name: "Kansas City", last_name: "Chiefs", position: "DEF", team: "KC" } };
const schedule = [
  { week: 14, home: "KC", away: "LV", date: today, status: "pre_game" }, { week: 14, home: "BUF", away: "NE", date: tomorrow, status: "pre_game" },
  { week: 14, home: "SEA", away: "SF", date: later, status: "pre_game" }, { week: 14, home: "DAL", away: "NYG", date: today, status: "in_game" },
  { week: 14, home: "MIA", away: "NYJ", date: yesterday, status: "complete" }];
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", "");
  if (u.pathname.startsWith("/schedule/")) return schedule;
  if (p === "/state/nfl") return { season: "2026", week: 14, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: { type: 0 }, roster_positions: ["QB", "RB", "WR", "TE", "DEF", "BN"] }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["a", "b", "c", "d", "e", "KC"], starters: ["d", "b", "a", "c", "KC"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1 team"));
await pg.click("#tab-exposure");
console.log("players tab:", await pg.$$eval("#expTable tbody tr", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + "=" + ([...r.querySelectorAll(".pill.soon")].map((x) => x.textContent).join(",") || "none")).join(" | ")));
await pg.click("#tab-lookup"); await pg.fill("#search", "today guy"); console.log("lookup:", (await pg.textContent("#detail .p-head")).replace(/\s+/g, " "));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/soon.png", fullPage: true });
console.log("errors:", errs);
await b.close();
