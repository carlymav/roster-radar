// Fake Yahoo + ESPN responses shaped like their real JSON.
const yPlayer = (id, full, pos, team, slot, status, note) => ({ player: [[
  { player_key: `461.p.${id}` }, { player_id: String(id) }, { name: { full, first: full.split(" ")[0], last: full.split(" ")[1] } },
  ...(status ? [{ status }, { status_full: status }] : []), ...(note ? [{ injury_note: note }] : []),
  { editorial_team_abbr: team }, { display_position: pos }, [], { eligible_positions: [{ position: pos }] }],
  { selected_position: [{ coverage_type: "week", week: "13" }, { position: slot }, { is_flex: 0 }] }] });
export const yahoo = {
  leagues: { fantasy_content: { users: { "0": { user: [{ guid: "ABC" }, { games: { "0": { game: [{ game_key: "461", code: "nfl", season: "2026" },
    { leagues: { "0": { league: [{ league_key: "461.l.111", name: "Office Yahoo", url: "https://football.fantasysports.yahoo.com/f1/111", current_week: 13 }] },
                 "1": { league: [{ league_key: "461.l.222", name: "College Buddies", url: "https://football.fantasysports.yahoo.com/f1/222" }] }, count: 2 } }] }, count: 1 } }] }, count: 1 } } },
  teams: { fantasy_content: { users: { "0": { user: [{ guid: "ABC" }, { games: { "0": { game: [{ game_key: "461" },
    { teams: { "0": { team: [[{ team_key: "461.l.111.t.4" }, { team_id: "4" }, { name: "Carly's Crushers" }, [], { url: "https://football.fantasysports.yahoo.com/f1/111/4" }]] },
               "1": { team: [[{ team_key: "461.l.222.t.2" }, { team_id: "2" }, { name: "Mav Attack" }, { url: "https://football.fantasysports.yahoo.com/f1/222/2" }]] }, count: 2 } }] }, count: 1 } }] }, count: 1 } } },
  roster: {
    "461.l.111.t.4": [yPlayer(30123, "Pat Passer", "QB", "KC", "QB"), yPlayer(31000, "Rex Runner", "RB", "MIN", "W/R/T", "O", "Ankle"), yPlayer(32000, "Quinn Unmatched", "WR", "NYJ", "BN", "Q", "Knee"), yPlayer(33000, "Tom Tightend", "TE", "DET", "BN")],
    "461.l.222.t.2": [yPlayer(31000, "Rex Runner", "RB", "MIN", "IR", "O", "Ankle"), yPlayer(100012, "Kansas City", "DEF", "KC", "DEF")],
  },
};
export function yahooRoster(key) {
  const players = {}; yahoo.roster[key].forEach((p, i) => (players[i] = p)); players.count = yahoo.roster[key].length;
  return { fantasy_content: { team: [[{ team_key: key }, { name: "x" }], { roster: { coverage_type: "week", week: "13", "0": { players } } }] } };
}
export const espn = {
  "555": { settings: { name: "ESPN Family", draftSettings: { keeperCount: 2 }, rosterSettings: { lineupSlotCounts: { 0: 1, 4: 2, 10: 1, 14: 1, 20: 5, 21: 1, 16: 0 } } }, teams: [
    { id: 1, name: "Someone Else", owners: ["{11111111-AAAA}"], roster: { entries: [] } },
    { id: 3, location: "Carly", nickname: "Mavericks", owners: ["{ABCD-1234}"], roster: { entries: [
      { playerId: 4000, lineupSlotId: 0, playerPoolEntry: { player: { id: 4000, fullName: "Pat Passer", defaultPositionId: 1, proTeamId: 12, injuryStatus: "ACTIVE" } } },
      { playerId: 5000, lineupSlotId: 4, playerPoolEntry: { player: { id: 5000, fullName: "Wade Wideout", defaultPositionId: 3, proTeamId: 4, injuryStatus: "DOUBTFUL" } } },
      { playerId: 6000, lineupSlotId: 20, playerPoolEntry: { player: { id: 6000, fullName: "Tom Tightend", defaultPositionId: 4, proTeamId: 8, injuryStatus: "ACTIVE" } } },
      { playerId: -16012, lineupSlotId: 16, playerPoolEntry: { player: { id: -16012, fullName: "Chiefs D/ST", defaultPositionId: 16, proTeamId: 12 } } },
    ] } }] },
};
