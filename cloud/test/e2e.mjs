import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { start, log, env } from "./server.mjs";
const SHOTS = process.argv[2];
const players = {
  "4046": { full_name: "Pat Passer", position: "QB", team: "KC", yahoo_id: 30123, espn_id: 4000 },
  "6794": { full_name: "Rex Runner", position: "RB", team: "MIN", injury_status: "Questionable", injury_body_part: "Ankle", yahoo_id: "31000" },
  "7564": { full_name: "Wade Wideout", position: "WR", team: "CIN", espn_id: "5000" },
  "8000": { full_name: "Tom Tightend Jr.", position: "TE", team: "DET" },
  "KC": { first_name: "Kansas City", last_name: "Chiefs", position: "DEF", team: "KC" },
};
function sleeper(url) {
  const p = new URL(url).pathname.replace("/v1", ""); let m;
  if (p === "/state/nfl") return { season: "2026", week: 13, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if (p === "/projections/nfl/regular/2026/13") return { "4046": { pts_half_ppr: 20, pts_std: 20 }, "6794": {}, "8000": { pts_half_ppr: 12, pts_std: 10, rec: 4 }, "7564": { pts_half_ppr: 9 } };
  if ((m = p.match(/^\/user\/([^/]+)$/))) return m[1] === "carlymav" ? { user_id: "U1" } : null;
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Work League", status: "in_season", settings: {}, roster_positions: ["QB", "RB", "WR", "TE", "BN"] }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["4046", "6794", "7564"], starters: ["4046", "6794", "7564", "0"] }];
  if (p.endsWith("/users")) return [];
  if (p.includes("/matchups/")) return [];
  return null;
}
const srv = await start(8787);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
const pg = await ctx.newPage();
const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.route("**/yahoo/connect", async (r) => {
  const resp = await r.fetch({ maxRedirects: 0 });
  const loc = new URL(resp.headers()["location"]);
  console.log("  yahoo auth url ok:", loc.host, loc.searchParams.get("redirect_uri"));
  r.fulfill({ status: 302, headers: { location: `${loc.searchParams.get("redirect_uri")}?code=abc&state=${loc.searchParams.get("state")}`, "set-cookie": resp.headers()["set-cookie"] } });
});
const T = (s) => s.replace(/\s+/g, " ").trim();

let r = await pg.goto("http://localhost:8787/");
console.log("1 login page:", T(await pg.textContent("main")).slice(0, 60));
console.log("  api without passcode:", (await (await ctx.request.get("http://localhost:8787/api/espn")).status()));
await pg.fill("#passcode", "wrong"); await pg.click("button");
console.log("2 wrong passcode:", T(await pg.textContent(".err")));
await pg.fill("#passcode", "touchdown"); await pg.click("button");
await pg.waitForSelector("#accounts .acct");
console.log("3 accounts before Yahoo:", T(await pg.textContent("#accounts")));
await pg.click("text=Connect Yahoo");
await pg.waitForSelector("#accounts .acct");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Yahoo2"));
await pg.fill("#username", "carlymav"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1"));
console.log("4 accounts:", T(await pg.textContent("#accounts")), "|", await pg.textContent("#meta"));
console.log("5b advice:", T(await pg.textContent("#advice")));
console.log("5 alert:", T(await pg.textContent("#alert")));
for (const q of ["rex", "pat passer", "tom", "quinn", "chiefs"]) {
  await pg.fill("#search", q);
  console.log(`6 search ${q}:`, T(await pg.textContent("#detail")) || T(await pg.textContent("#results")));
}
if (SHOTS) { await pg.fill("#search", "rex runner"); await pg.screenshot({ path: SHOTS + "/cloud-lookup.png", fullPage: true }); }
console.log("7 overflow:", await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth));
console.log("8 upstream calls:", log.join(" | "));
// Token refresh path: expire the stored token and reload
const t = JSON.parse(await env.TOKENS.get("yahoo")); t.expires_at = 0; await env.TOKENS.put("yahoo", JSON.stringify(t));
log.length = 0; await pg.click("#refreshBtn"); await pg.waitForTimeout(800);
console.log("9 after expiry:", log.filter((x) => x.startsWith("token")).join(","), "|", T(await pg.textContent("#accounts")));
console.log("errors:", errs);
await b.close(); srv.close();
