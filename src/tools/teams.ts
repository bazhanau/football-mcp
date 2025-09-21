import { getTeamInfo } from "../football-api";

export default {
  name: "getTeamInfo",
  title: "Get Team Information",
  description:
    "Get detailed information about a football team (founded, colors, venue, etc.)",
  handler: async (args: { [key: string]: any }) => {
    const teamName = args.teamName;
    console.error(
      `ℹ️ MCP Tool Called: getTeamInfo with teamName="${teamName}"`
    );
    if (!teamName) {
      return {
        content: [
          {
            type: "text",
            text: "Error: Team name must be at least 2 characters long",
          },
        ],
        isError: true,
        _meta: {},
      };
    }

    const trimmedName = teamName.trim();
    if (!trimmedName) {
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

    console.error(`📋 Getting team info for: "${trimmedName}"`);
    const result = await getTeamInfo(trimmedName);
    console.error(`✅ Team Info: ${result}`);

    return {
      content: [
        {
          type: "text",
          text: result,
        },
      ],
    };
  },
};
