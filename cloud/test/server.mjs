// Local stand-in for Cloudflare: runs the worker in Node with fake Yahoo/ESPN servers.
import http from "node:http";
import { yahoo, yahooRoster, espn } from "./fixtures.mjs";
// 30 "taken" players to exercise paging (25 per page); yahoo id 7000 = Fred Free is NOT in the list.
const yahooTaken = [["30123", "Pat Passer", "QB", "KC"], ["31000", "Rex Runner", "RB", "MIN"], ...Array.from({ length: 28 }, (_, i) => [String(90000 + i), "Filler " + i, "WR", "NYJ"])];
const yahooWaivers = [["7100", "Will Waiver", "WR", "BUF"]];
const worker = (await import("../worker.js")).default;
const kv = new Map();
export const env = {
  PASSCODE: "touchdown", YAHOO_CLIENT_ID: "cid", YAHOO_CLIENT_SECRET: "sec",
  ESPN_S2: "s2val", ESPN_SWID: "{ABCD-1234}", ESPN_LEAGUES: "555, 999", ESPN_SEASON: "2026",
  TOKENS: { async get(k, t) { const v = kv.get(k); return v == null ? null : t === "json" ? JSON.parse(v) : v; }, async put(k, v) { kv.set(k, v); } },
};
export const log = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  if (url.host === "api.login.yahoo.com") {
    const body = new URLSearchParams(init.body.toString());
    log.push("token:" + body.get("grant_type"));
    if (init.headers.Authorization !== "Basic " + btoa("cid:sec")) return J({ error: "invalid_client" }, 401);
    return J({ access_token: "at-" + Date.now(), refresh_token: "rt", expires_in: 3600 });
  }
  if (url.host === "fantasysports.yahooapis.com") {
    log.push("yahoo:" + url.pathname);
    if (!String(init.headers.Authorization).startsWith("Bearer at-")) return J({}, 401);
    const p = decodeURIComponent(url.pathname.replace("/fantasy/v2/", ""));
    if (p.endsWith("/leagues")) return J(yahoo.leagues);
    if (p.endsWith("/teams")) return J(yahoo.teams);
    const m = p.match(/^team\/(.+)\/roster\/players$/); if (m) return J(yahooRoster(m[1]));
    let mm;
    if ((mm = p.match(/^league\/([^/]+)\/settings$/))) return J({ fantasy_content: { league: [{ league_key: mm[1] }, { settings: [{ roster_positions: [{ roster_position: { position: "QB", count: 1 } }, { roster_position: { position: "W/R/T", count: 1 } }, { roster_position: { position: "D", count: 2 } }, { roster_position: { position: "BN", count: 5 } }], stat_modifiers: { stats: [{ stat: { stat_id: 4, value: "0.04" } }, { stat: { stat_id: 11, value: "0.5" } }] } }] }] } });
    if ((mm = p.match(/^league\/([^/]+)\/players;status=(\w);start=(\d+);count=25$/))) {
      const list = (mm[2] === "T" ? yahooTaken : yahooWaivers).slice(+mm[3], +mm[3] + 25);
      const players = {}; list.forEach((x, i) => (players[i] = { player: [[{ player_id: x[0] }, { name: { full: x[1] } }, { editorial_team_abbr: x[3] }, { display_position: x[2] }]] })); players.count = list.length;
      return J({ fantasy_content: { league: [{ league_key: mm[1] }, { players }] } });
    }
    return J({}, 404);
  }
  if (url.host === "lm-api-reads.fantasy.espn.com") {
    log.push("espn:" + url.pathname + " cookie=" + init.headers.Cookie);
    const id = url.pathname.split("/").pop();
    if (url.search.includes("kona_player_info")) {
      const f = JSON.parse(init.headers["x-fantasy-filter"]);
      if (f.players.filterStatus.value[0] !== "WAIVERS") return J({}, 400);
      return J({ players: [{ id: 7100, status: "WAIVERS", player: { id: 7100, fullName: "Will Waiver", defaultPositionId: 3, proTeamId: 2 } }] });
    }
    return espn[id] ? J(espn[id]) : J({ messages: ["not found"] }, 404);
  }
  return realFetch(input, init);
};
export function start(port = 8787) {
  return new Promise((res) => {
    const srv = http.createServer(async (req, resp) => {
      const chunks = []; for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const r = await worker.fetch(new Request("http://localhost:" + port + req.url, { method: req.method, headers: req.headers, body: req.method === "GET" ? undefined : body }), env);
      const headers = {}; r.headers.forEach((v, k) => { if (k !== "set-cookie") headers[k] = v; });
      const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
      if (sc.length) headers["set-cookie"] = sc;
      resp.writeHead(r.status, headers); resp.end(Buffer.from(await r.arrayBuffer()));
    }).listen(port, () => res(srv));
  });
}
