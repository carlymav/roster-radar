// Roster Radar: Cloudflare Worker
// Serves the Roster Radar page behind a passcode and fetches your Yahoo and ESPN rosters.
// Sleeper is read directly by the page, since Sleeper's API is public.
//
// Settings (Worker > Settings > Variables and Secrets):
//   PASSCODE             secret   required. The passcode you type to open the app.
//   YAHOO_CLIENT_ID      secret   from your Yahoo developer app
//   YAHOO_CLIENT_SECRET  secret   from your Yahoo developer app
//   ESPN_S2              secret   espn_s2 cookie from espn.com
//   ESPN_SWID            secret   SWID cookie from espn.com, including the { } braces
//   ESPN_LEAGUES         text     ESPN league IDs separated by commas, e.g. 12345678,87654321
//   ESPN_SEASON          text     optional, e.g. 2026. Defaults to the current NFL season.
// Binding (Worker > Settings > Bindings):
//   TOKENS               KV namespace that stores your Yahoo sign-in

const APP_HTML = __APP_HTML__;
const ICON_PNG = __ICON_B64__; // 180×180 home-screen icon

const YAHOO_AUTH = "https://api.login.yahoo.com/oauth2/request_auth";
const YAHOO_TOKEN = "https://api.login.yahoo.com/oauth2/get_token";
const YAHOO_API = "https://fantasysports.yahooapis.com/fantasy/v2/";
const ESPN_API = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/";

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (new URL(req.url).pathname.startsWith("/api/")) return json({ status: "error", message: msg }, 500);
      return page("Something went wrong", `<p>${esc(msg)}</p><p><a href="/">Back to Roster Radar</a></p>`, 500);
    }
  },
};

async function route(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  if (!env.PASSCODE) {
    return page("Almost there", "<p>Add a secret named <b>PASSCODE</b> to this Worker (Settings, then Variables and Secrets), then reload this page.</p>", 500);
  }
  if (path === "/apple-touch-icon.png") {
    const bytes = Uint8Array.from(atob(ICON_PNG), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800" } });
  }
  if (path === "/login" && req.method === "POST") return login(req, env);
  if (!(await isSignedIn(req, env))) {
    if (path.startsWith("/api/")) return json({ status: "error", message: "Not signed in" }, 401);
    return loginPage("");
  }
  if (path === "/" || path === "/index.html") return new Response(APP_HTML, { headers: htmlHeaders() });
  if (path === "/logout") return redirect("/", clearCookie("rr_session", "/"));
  if (path === "/yahoo/connect") return yahooConnect(env, url);
  if (path === "/yahoo/callback") return yahooCallback(req, env, url);
  if (path === "/api/yahoo") return json(await yahooRosters(env));
  if (path === "/api/espn") return json(await espnRosters(env));
  if (path === "/api/yahoo/league") return json(await yahooLeague(env, url.searchParams.get("key") || ""));
  if (path === "/api/espn/league") return json(await espnLeague(env, url.searchParams.get("id") || ""));
  return new Response("Not found", { status: 404 });
}

// ---------- passcode ----------
const enc = new TextEncoder();
async function sessionToken(env) {
  const key = await crypto.subtle.importKey("raw", enc.encode(env.PASSCODE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("roster-radar-session-v1"));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function cookies(req) {
  const out = {};
  for (const part of (req.headers.get("Cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
async function isSignedIn(req, env) {
  const c = cookies(req).rr_session;
  return !!c && c === (await sessionToken(env));
}
async function login(req, env) {
  const form = await req.formData();
  if (String(form.get("passcode") || "") !== env.PASSCODE) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    return loginPage("That passcode doesn't match. Try again.", 401);
  }
  const tok = await sessionToken(env);
  return redirect("/", `rr_session=${tok}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
}

// ---------- Yahoo ----------
function yahooReady(env) { return !!(env.YAHOO_CLIENT_ID && env.YAHOO_CLIENT_SECRET); }
function basicAuth(env) { return "Basic " + btoa(`${env.YAHOO_CLIENT_ID}:${env.YAHOO_CLIENT_SECRET}`); }

function yahooConnect(env, url) {
  if (!yahooReady(env)) return page("Yahoo isn't set up yet", "<p>Add the <b>YAHOO_CLIENT_ID</b> and <b>YAHOO_CLIENT_SECRET</b> secrets to this Worker first.</p><p><a href=\"/\">Back</a></p>", 400);
  if (!env.TOKENS) return page("One more step", "<p>Connect a KV namespace to this Worker with the variable name <b>TOKENS</b> (Settings, then Bindings). Roster Radar stores your Yahoo sign-in there.</p><p><a href=\"/\">Back</a></p>", 400);
  const state = crypto.randomUUID();
  const q = new URLSearchParams({ client_id: env.YAHOO_CLIENT_ID, redirect_uri: url.origin + "/yahoo/callback", response_type: "code", state });
  return redirect(`${YAHOO_AUTH}?${q}`, `rr_ystate=${state}; Path=/yahoo; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
}

async function yahooCallback(req, env, url) {
  const back = '<p><a href="/">Back to Roster Radar</a></p>';
  if (url.searchParams.get("error")) return page("Yahoo sign-in was cancelled", `<p>Yahoo said: ${esc(url.searchParams.get("error_description") || url.searchParams.get("error"))}</p>${back}`, 400);
  const state = url.searchParams.get("state");
  if (!state || state !== cookies(req).rr_ystate) return page("Yahoo sign-in expired", `<p>Start again from the Connect Yahoo link.</p>${back}`, 400);
  const redirectUri = url.origin + "/yahoo/callback";
  const r = await fetch(YAHOO_TOKEN, {
    method: "POST",
    headers: { Authorization: basicAuth(env), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: url.searchParams.get("code") || "", redirect_uri: redirectUri }),
  });
  if (!r.ok) {
    const detail = await r.text();
    return page("Yahoo didn't accept the sign-in", `<p>Check that the Redirect URI in your Yahoo app is exactly <b>${esc(redirectUri)}</b> and that the client ID and secret were pasted correctly.</p><p class="small">Yahoo said: ${esc(detail.slice(0, 300))}</p>${back}`, 400);
  }
  const j = await r.json();
  await env.TOKENS.put("yahoo", JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, redirect_uri: redirectUri }));
  return redirect("/", clearCookie("rr_ystate", "/yahoo"));
}

function yahooClient(env, tok) {
  let refreshing = null;
  async function refresh() {
    const r = await fetch(YAHOO_TOKEN, {
      method: "POST",
      headers: { Authorization: basicAuth(env), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: tok.refresh_token, redirect_uri: tok.redirect_uri }),
    });
    if (!r.ok) { const e = new Error("Yahoo sign-in expired."); e.auth = true; throw e; }
    const j = await r.json();
    tok = { access_token: j.access_token, refresh_token: j.refresh_token || tok.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, redirect_uri: tok.redirect_uri };
    await env.TOKENS.put("yahoo", JSON.stringify(tok));
  }
  function ensureFresh(force) {
    if (force || Date.now() > tok.expires_at - 60000) refreshing = refreshing || refresh().finally(() => { refreshing = null; });
    return refreshing;
  }
  return async function call(path, retried) {
    await ensureFresh(false);
    const r = await fetch(YAHOO_API + path + "?format=json", { headers: { Authorization: "Bearer " + tok.access_token, Accept: "application/json" } });
    if (r.status === 401 && !retried) { await ensureFresh(true); return call(path, true); }
    if (!r.ok) throw new Error(`Yahoo returned an error (${r.status}).`);
    return r.json();
  };
}

// Yahoo's JSON wraps everything in arrays of one-key objects and {"0":…, "1":…, "count":n} maps.
function ymerge(x, out = {}) {
  if (Array.isArray(x)) for (const v of x) ymerge(v, out);
  else if (x && typeof x === "object") Object.assign(out, x);
  return out;
}
function ylist(obj, key) {
  if (!obj || typeof obj !== "object") return [];
  return Object.keys(obj).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b).map((k) => obj[k] && obj[k][key]).filter(Boolean);
}
function ygames(data) {
  const users = data && data.fantasy_content && data.fantasy_content.users;
  const user = ymerge(users && users["0"] && users["0"].user);
  return ylist(user.games, "game").map((g) => ymerge(g));
}
const Y_STATUS = { Q: "Questionable", D: "Doubtful", O: "Out", IR: "IR", "IR-R": "IR", "IR-LT": "IR", "PUP-P": "PUP", "PUP-R": "PUP", "NFI-R": "IR", "NFI-A": "IR", SUSP: "Sus", NA: "NA", "COVID-19": "COV" };

async function yahooRosters(env) {
  if (!yahooReady(env)) return { status: "not_configured", leagues: [] };
  if (!env.TOKENS) return { status: "error", message: "The TOKENS storage isn't connected to this Worker.", leagues: [] };
  const tok = await env.TOKENS.get("yahoo", "json");
  if (!tok) return { status: "not_connected", leagues: [] };
  const call = yahooClient(env, tok);
  try {
    const [lg, tm] = await Promise.all([
      call("users;use_login=1/games;game_keys=nfl/leagues"),
      call("users;use_login=1/games;game_keys=nfl/teams"),
    ]);
    const leagueByKey = {};
    for (const g of ygames(lg)) for (const l of ylist(g.leagues, "league").map((x) => ymerge(x))) leagueByKey[l.league_key] = l;
    const teams = [];
    for (const g of ygames(tm)) for (const t of ylist(g.teams, "team").map((x) => ymerge(x))) teams.push(t);

    const leagues = await Promise.all(teams.map(async (t) => {
      const data = await call(`team/${t.team_key}/roster/players`);
      const team = ymerge(data.fantasy_content && data.fantasy_content.team);
      const roster = team.roster || {};
      const players = ylist(roster["0"] && roster["0"].players, "player").map((pl) => {
        const m = ymerge(pl);
        const slot = ymerge(m.selected_position || []).position || "BN";
        return {
          ref: { yahoo: String(m.player_id || "") },
          name: (m.name && m.name.full) || "",
          pos: String(m.display_position || m.primary_position || "").split(",")[0],
          team: String(m.editorial_team_abbr || "").toUpperCase(),
          status: Y_STATUS[m.status] || "",
          note: m.injury_note || "",
          role: slot === "BN" ? "bench" : slot === "IR" ? "ir" : "start",
          slot: slot === "BN" || slot === "IR" ? "" : slot,
        };
      });
      const leagueKey = String(t.team_key).split(".t.")[0];
      const L = leagueByKey[leagueKey] || {};
      return { key: leagueKey, name: L.name || t.name || "Yahoo league", teamName: t.name || "", url: t.url || L.url || "https://football.fantasysports.yahoo.com/", players };
    }));
    return { status: "ok", leagues };
  } catch (e) {
    if (e.auth) return { status: "not_connected", message: "Yahoo sign-in expired.", leagues: [] };
    return { status: "error", message: e.message, leagues: [] };
  }
}

// Positions (as the waiver wire groups them) that can fill each lineup slot.
const POS_ORDER = ["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB"];
const Y_SLOT_POS = { QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"], DL: ["DL"], LB: ["LB"], DB: ["DB"], DE: ["DL"], DT: ["DL"], CB: ["DB"], S: ["DB"],
  "W/R/T": ["RB", "WR", "TE"], "W/R": ["RB", "WR"], "W/T": ["WR", "TE"], "R/T": ["RB", "TE"], "Q/W/R/T": ["QB", "RB", "WR", "TE"], D: ["DL", "LB", "DB"] };
const E_SLOT_POS = { 0: ["QB"], 1: ["QB"], 2: ["RB"], 3: ["RB", "WR"], 4: ["WR"], 5: ["WR", "TE"], 6: ["TE"], 7: ["QB", "RB", "WR", "TE"], 8: ["DL"], 9: ["DL"], 10: ["LB"], 11: ["DL"],
  12: ["DB"], 13: ["DB"], 14: ["DB"], 15: ["DL", "LB", "DB"], 16: ["DEF"], 17: ["K"], 23: ["RB", "WR", "TE"], 24: ["DL"] };
function orderPositions(set) { return POS_ORDER.filter((p) => set.has(p)); }

// Everyone rostered in one league, who is on waivers, the league's lineup positions and points per reception.
function yplayerRef(pl) {
  const m = ymerge(pl);
  return { ref: { yahoo: String(m.player_id || "") }, name: (m.name && m.name.full) || "", pos: String(m.display_position || "").split(",")[0], team: String(m.editorial_team_abbr || "").toUpperCase() };
}
async function yahooLeague(env, key) {
  if (!/^\d+\.l\.\d+$/.test(key)) return { status: "error", message: "Unknown Yahoo league." };
  if (!yahooReady(env) || !env.TOKENS) return { status: "not_configured" };
  const tok = await env.TOKENS.get("yahoo", "json");
  if (!tok) return { status: "not_connected" };
  const call = yahooClient(env, tok);
  async function paged(status) {
    const out = [];
    for (let start = 0; start < 500; start += 25) {
      const d = await call(`league/${key}/players;status=${status};start=${start};count=25`);
      const lg = ymerge(d.fantasy_content && d.fantasy_content.league);
      const page = ylist(lg.players, "player").map(yplayerRef);
      out.push(...page);
      if (page.length < 25) break;
    }
    return out;
  }
  try {
    const [settings, rostered, waivers] = await Promise.all([call(`league/${key}/settings`), paged("T"), paged("W")]);
    const st = ymerge(ymerge(settings.fantasy_content && settings.fantasy_content.league).settings);
    const mods = (st.stat_modifiers && st.stat_modifiers.stats) || [];
    const recMod = mods.map((x) => x.stat || x).find((x) => String(x.stat_id) === "11");
    const pos = new Set(), slots = [];
    for (const x of st.roster_positions || []) {
      const rp = (x && (x.roster_position || x)) || {};
      if (rp.position && rp.position !== "BN" && rp.position !== "IR") slots.push(rp.position);
      for (const p of Y_SLOT_POS[rp.position] || []) pos.add(p);
    }
    return { status: "ok", rec: recMod ? parseFloat(recMod.value) || 0 : 0, positions: orderPositions(pos), slots, rostered, waivers };
  } catch (e) {
    if (e.auth) return { status: "not_connected", message: "Yahoo sign-in expired." };
    return { status: "error", message: e.message };
  }
}

// ---------- ESPN (unofficial API) ----------
const E_SLOT = { 0: "QB", 1: "TQB", 2: "RB", 3: "RB/WR", 4: "WR", 5: "WR/TE", 6: "TE", 7: "OP", 8: "DT", 9: "DE", 10: "LB", 11: "DL", 12: "CB", 13: "S", 14: "DB", 15: "DP", 16: "D/ST", 17: "K", 18: "P", 19: "HC", 20: "BE", 21: "IR", 23: "FLEX", 24: "EDR", 25: "RDP", 26: "RDP" };
const E_POS = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 7: "P", 9: "DT", 10: "DE", 11: "LB", 12: "CB", 13: "S", 14: "HC", 16: "DEF" };
const E_TEAM = { 0: "FA", 1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET", 9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LAR", 15: "MIA", 16: "MIN", 17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC", 25: "SF", 26: "SEA", 27: "TB", 28: "WAS", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU" };
const E_STATUS = { OUT: "Out", DOUBTFUL: "Doubtful", QUESTIONABLE: "Questionable", INJURY_RESERVE: "IR", SUSPENSION: "Sus", DAY_TO_DAY: "Questionable" };

function defaultSeason() { const d = new Date(); return d.getUTCMonth() < 2 ? d.getUTCFullYear() - 1 : d.getUTCFullYear(); }
function swidKey(s) { return String(s || "").replace(/[{}\s]/g, "").toUpperCase(); }

async function espnRosters(env) {
  const ids = String(env.ESPN_LEAGUES || "").split(/[\s,]+/).filter(Boolean);
  if (!ids.length) return { status: "not_configured", leagues: [] };
  const season = String(env.ESPN_SEASON || defaultSeason()).trim();
  const swid = String(env.ESPN_SWID || "").trim();
  const headers = { Accept: "application/json" };
  if (env.ESPN_S2 && swid) headers.Cookie = `espn_s2=${String(env.ESPN_S2).trim()}; SWID=${swid.startsWith("{") ? swid : "{" + swid + "}"}`;
  const errors = [];
  const leagues = (await Promise.all(ids.map(async (id) => {
    try {
      const r = await fetch(`${ESPN_API}${season}/segments/0/leagues/${encodeURIComponent(id)}?view=mTeam&view=mRoster&view=mSettings`, { headers });
      if (r.status === 401 || r.status === 403) { errors.push(`league ${id}: ESPN login codes missing or expired`); return null; }
      if (r.status === 404) { errors.push(`league ${id} not found for ${season}`); return null; }
      if (!(r.headers.get("content-type") || "").includes("json")) { errors.push(`league ${id}: ESPN login codes missing or expired`); return null; }
      if (!r.ok) { errors.push(`league ${id}: ESPN error ${r.status}`); return null; }
      const d = await r.json();
      const teams = d.teams || [];
      const me = teams.find((t) => (t.owners || []).some((o) => swidKey(o) === swidKey(swid)) || swidKey(t.primaryOwner) === swidKey(swid));
      if (!me) { errors.push(`league ${id}: couldn't find your team (check ESPN_SWID)`); return null; }
      const players = ((me.roster && me.roster.entries) || []).map((e) => {
        const p = (e.playerPoolEntry && e.playerPoolEntry.player) || {};
        const slotId = e.lineupSlotId;
        const slot = E_SLOT[slotId] || "";
        return {
          ref: { espn: String(p.id || e.playerId || "") },
          name: p.fullName || "",
          pos: E_POS[p.defaultPositionId] || "",
          team: E_TEAM[p.proTeamId] || "",
          status: E_STATUS[p.injuryStatus || e.injuryStatus] || "",
          note: "",
          role: slotId === 20 ? "bench" : slotId === 21 ? "ir" : "start",
          slot: slotId === 20 || slotId === 21 ? "" : slot,
        };
      });
      const teamName = me.name || [me.location, me.nickname].filter(Boolean).join(" ") || me.abbrev || "";
      // ESPN reports how many keepers a league allows; it doesn't separate dynasty from keeper.
      const keepers = d.settings && d.settings.draftSettings && d.settings.draftSettings.keeperCount;
      const kind = keepers > 0 ? "Keeper" : keepers === 0 ? "Redraft" : "";
      return { key: id, name: (d.settings && d.settings.name) || `ESPN league ${id}`, kind, teamName, url: `https://fantasy.espn.com/football/team?leagueId=${id}&teamId=${me.id}&seasonId=${season}`, players };
    } catch (e) {
      errors.push(`league ${id}: ${e.message}`);
      return null;
    }
  }))).filter(Boolean);
  if (errors.length && !leagues.length) return { status: "error", message: errors.join("; "), leagues };
  return { status: "ok", message: errors.join("; ") || undefined, leagues };
}

function espnHeaders(env) {
  const swid = String(env.ESPN_SWID || "").trim();
  const headers = { Accept: "application/json" };
  if (env.ESPN_S2 && swid) headers.Cookie = `espn_s2=${String(env.ESPN_S2).trim()}; SWID=${swid.startsWith("{") ? swid : "{" + swid + "}"}`;
  return headers;
}
function espnRef(p) {
  return { ref: { espn: String(p.id || "") }, name: p.fullName || "", pos: E_POS[p.defaultPositionId] || "", team: E_TEAM[p.proTeamId] || "" };
}
async function espnLeague(env, id) {
  if (!/^\d+$/.test(id)) return { status: "error", message: "Unknown ESPN league." };
  const season = String(env.ESPN_SEASON || defaultSeason()).trim();
  const base = `${ESPN_API}${season}/segments/0/leagues/${id}`;
  const headers = espnHeaders(env);
  const filter = JSON.stringify({ players: { filterStatus: { value: ["WAIVERS"] }, limit: 200 } });
  const [r1, r2] = await Promise.all([
    fetch(`${base}?view=mRoster&view=mSettings`, { headers }),
    fetch(`${base}?view=kona_player_info`, { headers: Object.assign({ "x-fantasy-filter": filter }, headers) }),
  ]);
  if (!r1.ok || !(r1.headers.get("content-type") || "").includes("json")) return { status: "error", message: "ESPN login codes missing or expired" };
  const d = await r1.json();
  const rostered = [];
  for (const t of d.teams || []) for (const e of (t.roster && t.roster.entries) || []) rostered.push(espnRef((e.playerPoolEntry && e.playerPoolEntry.player) || { id: e.playerId }));
  const items = (d.settings && d.settings.scoringSettings && d.settings.scoringSettings.scoringItems) || [];
  const recItem = items.find((x) => x.statId === 53);
  let waivers = [];
  if (r2.ok && (r2.headers.get("content-type") || "").includes("json")) {
    const w = await r2.json();
    waivers = (w.players || []).filter((x) => !x.status || x.status === "WAIVERS").map((x) => espnRef(x.player || {}));
  }
  const counts = (d.settings && d.settings.rosterSettings && d.settings.rosterSettings.lineupSlotCounts) || {};
  const pos = new Set(), slots = [];
  for (const [slot, n] of Object.entries(counts)) if (n > 0) {
    if (E_SLOT[slot] && slot !== "20" && slot !== "21") slots.push(E_SLOT[slot]);
    for (const p of E_SLOT_POS[slot] || []) pos.add(p);
  }
  return { status: "ok", rec: recItem ? Number(recItem.points) || 0 : 0, positions: orderPositions(pos), slots, rostered, waivers };
}

// ---------- helpers ----------
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
function htmlHeaders() { return { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" }; }
function redirect(location, setCookie) {
  const h = new Headers({ Location: location, "Cache-Control": "no-store" });
  if (setCookie) h.append("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers: h });
}
function clearCookie(name, path) { return `${name}=; Path=${path}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`; }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function page(title, body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Roster Radar</title>
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Roster Radar">
<style>
:root{--bg:#eef2ef;--surface:#fff;--ink:#16201a;--muted:#5a6a61;--line:#d6ddd8;--accent:#1d7a4c;--accent-ink:#fff;--danger:#b8392a;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#0e1411;--surface:#162019;--ink:#e4ebe6;--muted:#92a299;--line:#283430;--accent:#47c084;--accent-ink:#08130d;--danger:#ff7e6b;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:max(48px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 40px max(16px,env(safe-area-inset-left))}
main{max-width:420px;margin:0 auto;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:14px}
h1{margin:0;font:700 26px/1.1 "Arial Narrow",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.02em}h1 span{color:var(--accent)}
p{margin:0}a{color:var(--accent)}.small{font-size:13px;color:var(--muted);overflow-wrap:anywhere}.err{color:var(--danger)}
form{display:flex;flex-direction:column;gap:10px}label{font-size:13px;color:var(--muted)}
input{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px 12px}
button{font:600 15px/1 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;border:0;border-radius:8px;padding:12px 16px;background:var(--accent);color:var(--accent-ink);cursor:pointer}
input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
</style></head><body><main><h1>Roster <span>Radar</span></h1><h2 style="margin:0;font-size:17px">${esc(title)}</h2>${body}</main></body></html>`, { status, headers: htmlHeaders() });
}
function loginPage(msg, status = 200) {
  return page("Enter your passcode", `<form method="post" action="/login">
<label for="passcode">Passcode</label>
<input id="passcode" name="passcode" type="password" autocomplete="current-password" required autofocus>
${msg ? `<p class="err">${esc(msg)}</p>` : ""}
<button type="submit">Open Roster Radar</button></form>
<p class="small">This device stays signed in for a year.</p>`, status);
}
