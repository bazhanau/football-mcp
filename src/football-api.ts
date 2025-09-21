/**
 * Football API Service
 * Contains all functions for interacting with the football-data.org API
 */

import axios from "axios";
import {
  Team,
  Match,
  Competition,
  Standing,
  Player,
  Scorer,
  MatchResult,
} from "./types.js";

const API_KEY = process.env.FOOTBALL_API_KEY;

// Configuration constants
const API_CONFIG = {
  BASE_URL: "https://api.football-data.org/v4",
  DEFAULT_LIMIT: 100,
  MAX_RESULTS_LIMIT: 20,
  MAX_SCORERS_LIMIT: 20,
  MAX_FORM_MATCHES: 10,
  MAX_DATE_MATCHES: 50,
} as const;

// Common competition codes
const COMPETITION_CODES = {
  PREMIER_LEAGUE: "PL",
  BUNDESLIGA: "BL1",
  SERIE_A: "SA",
  LIGUE_1: "FL1",
  LA_LIGA: "PD",
  CHAMPIONS_LEAGUE: "CL",
  EUROPA_LEAGUE: "EL",
  EREDIVISIE: "DED",
} as const;

/**
 * Utility function to search for a team by name (case-insensitive partial match)
 */
function findTeamInList(teams: Team[], teamName: string): Team | null {
  return (
    teams.find((team) =>
      team.name.toLowerCase().includes(teamName.toLowerCase())
    ) || null
  );
}

/**
 * Determine match result for a team
 */
function getMatchResult(match: Match, teamName: string): MatchResult {
  const homeScore = match.score.fullTime.home || 0;
  const awayScore = match.score.fullTime.away || 0;

  const isHomeTeam = teamName
    .toLowerCase()
    .includes(match.homeTeam.name.toLowerCase());

  if (isHomeTeam) {
    if (homeScore > awayScore) return "W";
    if (homeScore < awayScore) return "L";
    return "D";
  } else {
    if (awayScore > homeScore) return "W";
    if (awayScore < homeScore) return "L";
    return "D";
  }
}

/**
 * Format match date for display
 */
function formatMatchDate(utcDate: string): string {
  return new Date(utcDate).toLocaleDateString();
}

/**
 * Get the next scheduled match for a football team
 * @param teamName - Name of the football team to search for
 * @returns Promise<string> - Formatted string with next match information
 */
export async function getTeamNextMatch(teamName: string): Promise<string> {
  try {
    // First, search for teams to get the team ID
    const teamsResp = await axios.get(`${API_CONFIG.BASE_URL}/teams`, {
      headers: { "X-Auth-Token": API_KEY },
      params: { limit: API_CONFIG.DEFAULT_LIMIT },
    });

    const team = findTeamInList(teamsResp.data.teams, teamName);
    if (!team) return `Team '${teamName}' not found`;

    const teamId = team.id;

    // Then get matches for the specific team
    const matchesResp = await axios.get(
      `${API_CONFIG.BASE_URL}/teams/${teamId}/matches?status=SCHEDULED&limit=1`,
      {
        headers: { "X-Auth-Token": API_KEY },
      }
    );

    const nextMatch = matchesResp.data.matches[0];
    if (!nextMatch) return `No upcoming matches found for team '${teamName}'`;

    return `Next match for ${teamName}: ${nextMatch.homeTeam.name} vs ${
      nextMatch.awayTeam.name
    } on ${formatMatchDate(nextMatch.utcDate)}`;
  } catch (err: any) {
    console.error("API Error:", err.message);

    if (err.response?.status === 401) {
      return "Authentication error: Please check your API key";
    } else if (err.response?.status === 429) {
      return "Rate limit exceeded: Please try again later";
    } else if (err.response?.status >= 500) {
      return "Server error: Football API is temporarily unavailable";
    }

    return "Error fetching match data from API";
  }
}

/**
 * Get recent match results for a football team
 * @param teamName - Name of the football team to search for
 * @param limit - Number of recent matches to return (default: 5, max: 20)
 * @returns Promise<string> - Formatted string with recent match results
 */
export async function getTeamResults(
  teamName: string,
  limit: number = 5
): Promise<string> {
  try {
    // Validate limit
    const validLimit = Math.min(
      Math.max(1, limit),
      API_CONFIG.MAX_RESULTS_LIMIT
    );

    // First, search for teams to get the team ID
    const teamsResp = await axios.get(`${API_CONFIG.BASE_URL}/teams`, {
      headers: { "X-Auth-Token": API_KEY },
      params: { limit: API_CONFIG.DEFAULT_LIMIT },
    });

    const team = findTeamInList(teamsResp.data.teams, teamName);
    if (!team) return `Team '${teamName}' not found`;

    const teamId = team.id;

    // Get recent finished matches for the team
    const matchesResp = await axios.get(
      `${API_CONFIG.BASE_URL}/teams/${teamId}/matches?status=FINISHED&limit=${validLimit}`,
      {
        headers: { "X-Auth-Token": API_KEY },
      }
    );

    const matches = matchesResp.data.matches;
    if (!matches || matches.length === 0) {
      return `No recent results found for team '${teamName}'`;
    }

    // Format the results
    let results = `Recent results for ${teamName}:\n\n`;

    matches.forEach((match: any, index: number) => {
      const homeTeam = match.homeTeam.name;
      const awayTeam = match.awayTeam.name;
      const homeScore = match.score.fullTime.home;
      const awayScore = match.score.fullTime.away;
      const matchDate = new Date(match.utcDate).toLocaleDateString();

      // Determine if the team won, lost, or drew
      let result = "";
      if (teamName.toLowerCase().includes(homeTeam.toLowerCase())) {
        // Team was home
        if (homeScore > awayScore) result = "W";
        else if (homeScore < awayScore) result = "L";
        else result = "D";
      } else {
        // Team was away
        if (awayScore > homeScore) result = "W";
        else if (awayScore < homeScore) result = "L";
        else result = "D";
      }

      results += `${
        index + 1
      }. ${homeTeam} ${homeScore}-${awayScore} ${awayTeam} (${result}) - ${matchDate}\n`;
    });

    return results.trim();
  } catch (err: any) {
    console.error("API Error:", err.message);

    if (err.response?.status === 401) {
      return "Authentication error: Please check your API key";
    } else if (err.response?.status === 429) {
      return "Rate limit exceeded: Please try again later";
    } else if (err.response?.status >= 500) {
      return "Server error: Football API is temporarily unavailable";
    }

    return "Error fetching match results from API";
  }
}

/**
 * Search for a team by name and return team information
 * @param teamName - Name of the football team to search for
 * @returns Promise<Team | null> - Team object or null if not found
 */
export async function findTeam(teamName: string): Promise<Team | null> {
  try {
    const teamsResp = await axios.get(`${API_CONFIG.BASE_URL}/teams`, {
      headers: { "X-Auth-Token": API_KEY },
      params: { limit: API_CONFIG.DEFAULT_LIMIT },
    });

    const team = findTeamInList(teamsResp.data.teams, teamName);
    return team || null;
  } catch (err: any) {
    console.error("Error finding team:", err.message);
    return null;
  }
}

/**
 * Get team statistics and information
 * @param teamName - Name of the football team
 * @returns Promise<string> - Formatted string with team information
 */
export async function getTeamInfo(teamName: string): Promise<string> {
  try {
    const team = await findTeam(teamName);
    if (!team) return `Team '${teamName}' not found`;

    return `Team Information for ${teamName}:
- Full Name: ${team.name}
- Short Name: ${team.shortName}
- Founded: ${team.founded || "Unknown"}
- Colors: ${team.clubColors || "Unknown"}
- Venue: ${team.venue || "Unknown"}
- Website: ${team.website || "Not available"}`;
  } catch (err: any) {
    console.error("Error getting team info:", err.message);
    return "Error fetching team information from API";
  }
}

/**
 * Get all available competitions
 * @returns Promise<string> - Formatted string with list of competitions
 */
export async function getCompetitions(): Promise<string> {
  try {
    const response = await axios.get(`${API_CONFIG.BASE_URL}/competitions`, {
      headers: { "X-Auth-Token": API_KEY },
    });

    const competitions = response.data.competitions;
    if (!competitions || competitions.length === 0) {
      return "No competitions found";
    }

    let result = "Available Competitions:\n\n";
    competitions.forEach((comp: Competition, index: number) => {
      result += `${index + 1}. ${comp.name} (${comp.code})\n`;
      result += `   Type: ${comp.type}\n`;
      result += `   ID: ${comp.id}\n\n`;
    });

    return result.trim();
  } catch (err: any) {
    console.error("Error getting competitions:", err.message);
    return "Error fetching competitions from API";
  }
}

/**
 * Get standings/league table for a competition
 * @param competitionCode - Competition code (e.g., 'PL', 'BL1', 'SA')
 * @returns Promise<string> - Formatted string with league standings
 */
export async function getStandings(competitionCode: string): Promise<string> {
  try {
    const response = await axios.get(
      `${API_CONFIG.BASE_URL}/competitions/${competitionCode}/standings`,
      {
        headers: { "X-Auth-Token": API_KEY },
      }
    );

    const standings = response.data.standings;
    if (!standings || standings.length === 0) {
      return `No standings found for competition '${competitionCode}'`;
    }

    // Get the main table (usually the first one)
    const mainTable = standings[0]?.table;
    if (!mainTable || mainTable.length === 0) {
      return `No table data found for competition '${competitionCode}'`;
    }

    let result = `League Table for ${competitionCode.toUpperCase()}:\n\n`;
    result +=
      "Pos | Team                    | P | W | D | L | GF | GA | GD | Pts | Form\n";
    result +=
      "----|-------------------------|---|----|---|----|----|---|----|-----|-----\n";

    mainTable.forEach((standing: Standing) => {
      const pos = standing.position.toString().padStart(3);
      const team = standing.team.shortName.padEnd(24);
      const played = standing.playedGames.toString().padStart(1);
      const won = standing.won.toString().padStart(2);
      const draw = standing.draw.toString().padStart(1);
      const lost = standing.lost.toString().padStart(2);
      const goalsFor = standing.goalsFor.toString().padStart(2);
      const goalsAgainst = standing.goalsAgainst.toString().padStart(2);
      const goalDiff =
        (standing.goalDifference >= 0 ? "+" : "") +
        standing.goalDifference.toString();
      const goalDiffPadded = goalDiff.padStart(3);
      const points = standing.points.toString().padStart(3);
      const form = standing.form.padStart(5);

      result += `${pos} | ${team} | ${played} | ${won} | ${draw} | ${lost} | ${goalsFor} | ${goalsAgainst} | ${goalDiffPadded} | ${points} | ${form}\n`;
    });

    return result;
  } catch (err: any) {
    console.error("Error getting standings:", err.message);

    if (err.response?.status === 404) {
      return `Competition '${competitionCode}' not found. Try: PL, BL1, SA, FL1, CL, EL`;
    }

    return "Error fetching standings from API";
  }
}

/**
 * Get currently live matches
 * @returns Promise<string> - Formatted string with live matches
 */
export async function getLiveMatches(): Promise<string> {
  try {
    const response = await axios.get(`${API_CONFIG.BASE_URL}/matches`, {
      headers: { "X-Auth-Token": API_KEY },
      params: { status: "LIVE" },
    });

    const matches = response.data.matches;
    if (!matches || matches.length === 0) {
      return "No live matches currently playing";
    }

    let result = "Live Matches:\n\n";
    matches.forEach((match: any, index: number) => {
      const homeTeam = match.homeTeam.name;
      const awayTeam = match.awayTeam.name;
      const homeScore =
        match.score.fullTime.home || match.score.halfTime.home || 0;
      const awayScore =
        match.score.fullTime.away || match.score.halfTime.away || 0;
      const minute = match.minute || "HT";
      const competition = match.competition.name;

      result += `${
        index + 1
      }. ${homeTeam} ${homeScore}-${awayScore} ${awayTeam}\n`;
      result += `   ${competition} - ${minute}'\n`;
      result += `   Status: ${match.status}\n\n`;
    });

    return result.trim();
  } catch (err: any) {
    console.error("Error getting live matches:", err.message);
    return "Error fetching live matches from API";
  }
}

/**
 * Get team squad/roster
 * @param teamName - Name of the football team
 * @returns Promise<string> - Formatted string with team squad
 */
export async function getTeamSquad(teamName: string): Promise<string> {
  try {
    const team = await findTeam(teamName);
    if (!team) return `Team '${teamName}' not found`;

    const response = await axios.get(
      `${API_CONFIG.BASE_URL}/teams/${team.id}`,
      {
        headers: { "X-Auth-Token": API_KEY },
      }
    );

    const squad = response.data.squad;
    if (!squad || squad.length === 0) {
      return `No squad information available for team '${teamName}'`;
    }

    // Group players by position
    const playersByPosition: { [key: string]: Player[] } = {};
    squad.forEach((player: Player) => {
      if (!playersByPosition[player.position]) {
        playersByPosition[player.position] = [];
      }
      playersByPosition[player.position].push(player);
    });

    let result = `Squad for ${teamName}:\n\n`;

    // Define position order
    const positionOrder = ["Goalkeeper", "Defence", "Midfield", "Offence"];

    positionOrder.forEach((position) => {
      if (playersByPosition[position]) {
        result += `${position}s:\n`;
        playersByPosition[position].forEach((player) => {
          const age =
            new Date().getFullYear() -
            new Date(player.dateOfBirth).getFullYear();
          const shirtNum = player.shirtNumber ? ` #${player.shirtNumber}` : "";
          result += `  • ${player.name}${shirtNum} (${player.nationality}, ${age} years old)\n`;
        });
        result += "\n";
      }
    });

    // Add any other positions not in the standard order
    Object.keys(playersByPosition).forEach((position) => {
      if (!positionOrder.includes(position)) {
        result += `${position}s:\n`;
        playersByPosition[position].forEach((player) => {
          const age =
            new Date().getFullYear() -
            new Date(player.dateOfBirth).getFullYear();
          const shirtNum = player.shirtNumber ? ` #${player.shirtNumber}` : "";
          result += `  • ${player.name}${shirtNum} (${player.nationality}, ${age} years old)\n`;
        });
        result += "\n";
      }
    });

    return result.trim();
  } catch (err: any) {
    console.error("Error getting team squad:", err.message);
    return "Error fetching team squad from API";
  }
}

/**
 * Get top scorers in a competition (FREE FEATURE)
 * @param competitionCode - Competition code (e.g., 'PL', 'BL1', 'SA')
 * @param limit - Number of top scorers to return (default: 10)
 * @returns Promise<string> - Formatted string with top scorers
 */
export async function getTopScorers(
  competitionCode: string,
  limit: number = 10
): Promise<string> {
  try {
    const validLimit = Math.min(
      Math.max(1, limit),
      API_CONFIG.MAX_SCORERS_LIMIT
    );

    const response = await axios.get(
      `${API_CONFIG.BASE_URL}/competitions/${competitionCode}/scorers`,
      {
        headers: { "X-Auth-Token": API_KEY },
        params: { limit: validLimit },
      }
    );

    const scorers = response.data.scorers;
    if (!scorers || scorers.length === 0) {
      return `No scorer data found for competition '${competitionCode}'`;
    }

    let result = `Top Scorers in ${competitionCode.toUpperCase()}:\n\n`;
    result +=
      "Pos | Player                    | Team                    | Goals\n";
    result +=
      "----|---------------------------|-------------------------|------\n";

    scorers.forEach((scorer: Scorer, index: number) => {
      const pos = (index + 1).toString().padStart(3);
      const player = scorer.player.name.padEnd(26);
      const team = scorer.team.name.padEnd(23);
      const goals = scorer.goals.toString().padStart(5);

      result += `${pos} | ${player} | ${team} | ${goals}\n`;
    });

    return result;
  } catch (err: any) {
    console.error("Error getting top scorers:", err.message);

    if (err.response?.status === 404) {
      return `Competition '${competitionCode}' not found. Try: PL, BL1, SA, FL1, CL, EL`;
    }

    return "Error fetching top scorers from API";
  }
}

/**
 * Get matches by date range (FREE FEATURE)
 * @param dateFrom - Start date in YYYY-MM-DD format
 * @param dateTo - End date in YYYY-MM-DD format
 * @returns Promise<string> - Formatted string with matches
 */
export async function getMatchesByDate(
  dateFrom: string,
  dateTo: string
): Promise<string> {
  try {
    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateFrom) || !dateRegex.test(dateTo)) {
      return "Error: Dates must be in YYYY-MM-DD format (e.g., 2024-01-15)";
    }

    const response = await axios.get(`${API_CONFIG.BASE_URL}/matches`, {
      headers: { "X-Auth-Token": API_KEY },
      params: {
        dateFrom,
        dateTo,
        limit: API_CONFIG.MAX_DATE_MATCHES,
      },
    });

    const matches = response.data.matches;
    if (!matches || matches.length === 0) {
      return `No matches found between ${dateFrom} and ${dateTo}`;
    }

    // Group matches by date
    const matchesByDate: { [key: string]: Match[] } = {};
    matches.forEach((match: Match) => {
      const date = match.utcDate.split("T")[0];
      if (!matchesByDate[date]) {
        matchesByDate[date] = [];
      }
      matchesByDate[date].push(match);
    });

    let result = `Matches from ${dateFrom} to ${dateTo}:\n\n`;

    Object.keys(matchesByDate)
      .sort()
      .forEach((date) => {
        const formattedDate = new Date(date).toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });

        result += `📅 ${formattedDate}\n`;
        result += "─".repeat(50) + "\n";

        matchesByDate[date].forEach((match) => {
          const homeTeam = match.homeTeam.shortName;
          const awayTeam = match.awayTeam.shortName;
          const homeScore = match.score.fullTime.home ?? "-";
          const awayScore = match.score.fullTime.away ?? "-";
          const status = match.status;
          const competition = match.competition.name;
          const time = new Date(match.utcDate).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          });

          result += `${time} | ${homeTeam} ${homeScore}-${awayScore} ${awayTeam}\n`;
          result += `     ${competition} - ${status}\n\n`;
        });
      });

    return result.trim();
  } catch (err: any) {
    console.error("Error getting matches by date:", err.message);
    return "Error fetching matches from API";
  }
}

/**
 * Get team form from recent matches (FREE FEATURE)
 * @param teamName - Name of the football team
 * @param limit - Number of recent matches to analyze (default: 5)
 * @returns Promise<string> - Formatted string with team form
 */
export async function getTeamForm(
  teamName: string,
  limit: number = 5
): Promise<string> {
  try {
    const validLimit = Math.min(
      Math.max(1, limit),
      API_CONFIG.MAX_FORM_MATCHES
    );

    const team = await findTeam(teamName);
    if (!team) {
      return `Team '${teamName}' not found`;
    }

    const response = await axios.get(
      `${API_CONFIG.BASE_URL}/teams/${team.id}/matches`,
      {
        headers: { "X-Auth-Token": API_KEY },
        params: {
          status: "FINISHED",
          limit: validLimit,
        },
      }
    );

    const matches = response.data.matches;
    if (!matches || matches.length === 0) {
      return `No recent matches found for team '${teamName}'`;
    }

    // Calculate form
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let formString = "";

    matches.reverse().forEach((match: any) => {
      const homeScore = match.score.fullTime.home || 0;
      const awayScore = match.score.fullTime.away || 0;

      let result: "W" | "D" | "L";
      if (teamName.toLowerCase().includes(match.homeTeam.name.toLowerCase())) {
        // Team was home
        if (homeScore > awayScore) result = "W";
        else if (homeScore < awayScore) result = "L";
        else result = "D";
      } else {
        // Team was away
        if (awayScore > homeScore) result = "W";
        else if (awayScore < homeScore) result = "L";
        else result = "D";
      }

      if (result === "W") wins++;
      else if (result === "D") draws++;
      else losses++;

      formString += result;
    });

    const winRate = ((wins / matches.length) * 100).toFixed(1);
    const points = wins * 3 + draws;

    let result = `Team Form for ${teamName} (Last ${matches.length} matches):\n\n`;
    result += `Form: ${formString}\n`;
    result += `Wins: ${wins} | Draws: ${draws} | Losses: ${losses}\n`;
    result += `Points: ${points}/${matches.length * 3}\n`;
    result += `Win Rate: ${winRate}%\n\n`;

    result += "Recent Results:\n";
    matches.forEach((match: any, index: number) => {
      const homeTeam = match.homeTeam.shortName;
      const awayTeam = match.awayTeam.shortName;
      const homeScore = match.score.fullTime.home;
      const awayScore = match.score.fullTime.away;
      const date = new Date(match.utcDate).toLocaleDateString();

      let matchResult: "W" | "D" | "L";
      if (teamName.toLowerCase().includes(match.homeTeam.name.toLowerCase())) {
        if (homeScore > awayScore) matchResult = "W";
        else if (homeScore < awayScore) matchResult = "L";
        else matchResult = "D";
      } else {
        if (awayScore > homeScore) matchResult = "W";
        else if (awayScore < homeScore) matchResult = "L";
        else matchResult = "D";
      }

      result += `${
        index + 1
      }. ${homeTeam} ${homeScore}-${awayScore} ${awayTeam} (${matchResult}) - ${date}\n`;
    });

    return result;
  } catch (err: any) {
    console.error("Error getting team form:", err.message);
    return "Error fetching team form from API";
  }
}
