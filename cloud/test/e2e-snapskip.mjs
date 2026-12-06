// Waivers "Skip games under 10% of snaps": low-snap games drop out of the average and the app looks further back.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const SHOTS = process.argv[2];
const players = { a: { full_name: "Gadget Wr", position: "WR", team: "KC" }, b: { full_name: "Steady Wr", position: "WR", team: "DAL" }, k: { full_name: "Some Kicker", position: "K", team: "SEA" }, m: { full_name: "My Wr", position: "WR", team: "MIA" } };
// Week 4 newest. Gadget: big low-snap fluke in week 4 (5%), real games earlier. Kicker has no snap share.
const W = {
  1: { a: { gp: 1, pts_std: 4, off_snp: 30, tm_off_snp: 60 }, b: { gp: 1, pts_std: 9, off_snp: 50, tm_off_snp: 60 }, k: { gp: 1, pts_std: 7 }, m: { gp: 1, pts_std: 6, off_snp: 40, tm_off_snp: 60 } },
  2: { a: { gp: 1, pts_std: 6, off_snp: 33, tm_off_snp: 60 }, b: { gp: 1, pts_std: 10, off_snp: 52, tm_off_snp: 60 }, k: { gp: 1, pts_std: 8 }, m: { gp: 1, pts_std: 20, off_snp: 3, tm_off_snp: 60 } },
  3: { a: { gp: 1, pts_std: 5, off_snp: 35, tm_off_snp: 60 }, b: { gp: 1, pts_std: 11, off_snp: 55, tm_off_snp: 60 }, k: { gp: 1, pts_std: 9 }, m: { gp: 1, pts_std: 8, off_snp: 45, tm_off_snp: 60 } },
  4: { a: { gp: 1, pts_std: 30, off_snp: 3, tm_off_snp: 60 }, b: { gp: 1, pts_std: 12, off_snp: 54, tm_off_snp: 60 }, k: { gp: 1, pts_std: 10 }, m: { gp: 1, pts_std: 7, off_snp: 42, tm_off_snp: 60 } },
};
function sleeper(url) {
  const u = new URL(url), p = u.pathname.replace("/v1", ""); let m;
  if (u.pathname.startsWith("/schedule/")) return [];
  if (p === "/state/nfl") return { season: "2026", week: 4, season_type: "regular" };
  if (p === "/players/nfl") return players;
  if ((m = p.match(/^\/stats\/nfl\/regular\/2026\/(\d+)$/))) return W[m[1]] || {};
  if (p === "/user/me") return { user_id: "U1" };
  if (p.startsWith("/user/U1/leagues")) return [{ league_id: "L1", name: "Snap League", status: "in_season", settings: { type: 0 }, roster_positions: ["WR", "K", "BN"], scoring_settings: { pts_std: 1 } }];
  if (p.endsWith("/rosters")) return [{ roster_id: 1, owner_id: "U1", players: ["m"], starters: ["m", "0"] }];
  return [];
}
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 900 } });
const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
await pg.route("https://api.sleeper.app/**", (r) => r.fulfill({ json: sleeper(r.request().url()) }));
await pg.route("https://fonts.**", (r) => r.abort());
await pg.goto(new URL("../../index.html", import.meta.url).href);
await pg.fill("#username", "me"); await pg.click("#loadBtn");
await pg.waitForFunction(() => document.querySelector("#accounts").textContent.includes("Sleeper1 team"));
await pg.click("#tab-waivers"); await pg.check("#wwMine"); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent));
const rows = () => pg.$$eval("details.ww-sec tbody tr", (rs) => rs.map((r) => r.querySelector(".p-name").textContent + " avg " + r.querySelector("td.avg").firstChild.textContent + " games [" + [...r.querySelectorAll(".gpts")].map((x) => x.textContent).join(" ") + "] snaps [" + [...r.querySelectorAll(".gsnp")].map((x) => x.textContent).join(" ") + "]").join(" | "));
console.log("off:", await rows());
await pg.check("#wwSnap"); await pg.waitForTimeout(300);
console.log("on: ", await rows());
console.log("note:", /under 10% of snaps/.test(await pg.textContent("#wwStatus")));
await pg.reload(); await pg.waitForFunction(() => /Ranked by/.test(document.querySelector("#wwStatus").textContent));
console.log("after reload checked:", await pg.isChecked("#wwSnap"));
if (SHOTS) await pg.screenshot({ path: SHOTS + "/snapskip.png", fullPage: true });
console.log("errors:", errs);
await b.close();
