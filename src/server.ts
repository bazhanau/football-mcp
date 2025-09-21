import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  getTeamNextMatch,
  getTeamResults,
  getTeamInfo,
  getLiveMatches,
} from "./football-api.js";

const API_KEY = process.env.FOOTBALL_API_KEY;

const server = new McpServer({
  name: "MatchDay MCP",
  version: "1.0.0",
});

server.registerTool(
  "getTeamNextMatch",
  {
    title: "Get Team Next Match",
    description: "Get the next scheduled match for a football team",
    inputSchema: {
      teamName: z
        .string({
          required_error: "teamName is required",
          invalid_type_error: "teamName must be a string",
        })
        .min(2, "Team name must be at least 2 characters long"),
    },
  },
  async ({ teamName }) => {
    console.error(
      `🔍 MCP Tool Called: getTeamNextMatch with teamName="${teamName}"`
    );

    if (
      !teamName ||
      typeof teamName !== "string" ||
      teamName.trim().length < 2
    ) {
      console.error(`❌ Invalid input: teamName="${teamName}"`);
      return {
        content: [
          {
            type: "text",
            text: "Error: Team name must be at least 2 characters long",
          },
        ],
        isError: true,
      };
    }

    console.error(`🏈 Searching for team: "${teamName.trim()}"`);
    const result = await getTeamNextMatch(teamName.trim());
    console.error(`✅ Result: ${result}`);

    return {
      content: [
        {
          type: "text",
          text: result,
        },
      ],
    };
  }
);

server.registerTool(
  "getTeamResults",
  {
    title: "Get Team Recent Results",
    description:
      "Get recent match results for a football team (shows last 5 matches by default)",
    inputSchema: {
      teamName: z
        .string({
          required_error: "teamName is required",
          invalid_type_error: "teamName must be a string",
        })
        .min(2, "Team name must be at least 2 characters long"),
        limit: z.number()
    },
  },
  async ({ teamName, limit = 5 }) => {
    console.error(
      `🏆 MCP Tool Called: getTeamResults with teamName="${teamName}", limit="${limit}"`
    );

    // Input validation
    if (
      !teamName ||
      typeof teamName !== "string" ||
      teamName.trim().length < 2
    ) {
      console.error(`❌ Invalid input: teamName="${teamName}"`);
      return {
        content: [
          {
            type: "text",
            text: "Error: Team name must be at least 2 characters long",
          },
        ],
        isError: true,
      };
    }

    // Validate limit parameter
    const resultLimit =
      limit && typeof limit === "number" && limit > 0 && limit <= 20
        ? limit
        : 5; // Default to 5, max 20

    console.error(
      `📊 Getting results for team: "${teamName.trim()}", limit: ${resultLimit}`
    );
    const result = await getTeamResults(teamName.trim(), resultLimit);
    console.error(`✅ Results: ${result}`);

    return {
      content: [
        {
          type: "text",
          text: result,
        },
      ],
    };
  }
);

server.registerTool(
  "getTeamInfo",
  {
    title: "Get Team Information",
    description:
      "Get information about a specific football team by name. Provide details like founding date, stadium, colors, and notable achievements.)",
    inputSchema: {
      teamName: z
        .string({
          required_error: "teamName is required",
          invalid_type_error: "teamName must be a string",
        })
        .min(2, "Team name must be at least 2 characters long"),
    },
  },
  async ({ teamName }) => {
    console.error(
      `ℹ️ MCP Tool Called: getTeamInfo with teamName="${teamName}"`
    );

    // Input validation
    if (
      !teamName ||
      typeof teamName !== "string" ||
      teamName.trim().length < 2
    ) {
      console.error(`❌ Invalid input: teamName="${teamName}"`);
      return {
        content: [
          {
            type: "text",
            text: "Error: Team name must be at least 2 characters long",
          },
        ],
        isError: true,
      };
    }

    console.error(`📋 Getting team info for: "${teamName.trim()}"`);
    const result = await getTeamInfo(teamName.trim());
    console.error(`✅ Team Info: ${result}`);

    return {
      content: [
        {
          type: "text",
          text: result,
        },
      ],
    };
  }
);

server.registerTool(
  "getLiveResults",
  {
    title: "Get live results",
  },
  async () => {
    const result = await getLiveMatches();

    return {
      content: [
        {
          type: "text",
          text: result,
        },
      ],
    };
  }
);

const main = async () => {
  try {
    // Validate API key
    if (!API_KEY) {
      console.error("Error: FOOTBALL_API_KEY environment variable is required");
      process.exit(1);
    }

    console.error("Starting Football MCP Server...");
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Football MCP Server connected successfully");
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

main().catch((error) => {
  console.error("Unhandled server error:", error);
  process.exit(1);
});
