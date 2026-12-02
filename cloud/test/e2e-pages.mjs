import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const players = { "100": { full_name: "Fred Free", position: "WR", team: "SEA" }, "4046": { full_name: "Pat Passer", position: "QB", team: "KC", injury_status: "Out" } };
function sleeper(url) {
  const p = new URL(url).pathname.replace("/v1", ""); let m;
  if (p === "/state/nfl") return { season: "2026", week: 2, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) return { "100": { gp: 1, pts_std: 5, rec: 3 }, "4046": { gp: 1, pts_std: 20 } };
  if (p.match(/^\/user\/carlymav$/)) return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: { type: 0 }, roster_positions: ["QB", "WR", "BN"], scoring_settings: { rec: 1 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["4046"], starters: ["4046"] }, { roster_id: 2, owner_id: "U2", players: [], starters: [] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 400, height: 900 } });
const errs = [], other = []; pg.on("pageerror", (e) => errs.push(e.message));
pg.on("request", (r) => { const u = r.url(); if (!u.startsWith("https://api.sleeper.app") && !u.startsWith("file:") && !u.includes("fonts.")) other.push(u); });
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "carlymav"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1"));
console.log("accounts:", await pg.textContent("#accounts"), "| alert:", (await pg.textContent("#alert")).replace(/\s+/g, " "));
await pg.click("#tab-waivers");
await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent));
console.log("waivers:", (await pg.textContent("#wwOut")).replace(/\s+/g, " "));
console.log("lookup label:", await pg.$eval(".src", (e) => e.textContent));
console.log("requests to anything but Sleeper:", other, "errors:", errs);
await b.close();
