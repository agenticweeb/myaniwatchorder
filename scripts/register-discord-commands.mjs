#!/usr/bin/env node
/**
 * Register MyAniWatchOrder Discord slash commands (global).
 *
 * Usage:
 *   DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... \
 *     node scripts/register-discord-commands.mjs [--dry-run]
 *
 * Env vars only — never hardcode the bot token. --dry-run prints the
 * payload and endpoint without calling Discord. Global commands can
 * take up to an hour to propagate; re-running is idempotent (PUT
 * replaces the full command set).
 */

const COMMANDS = [
  {
    name: "watchorder",
    description: "Get a spoiler-safe watch order for an anime franchise",
    options: [
      {
        name: "anime",
        description: "Anime or franchise name, e.g. Fate, Monogatari, One Piece",
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: "recommend",
    description: "Recommendations based on an anime you liked",
    options: [
      {
        name: "anime",
        description: "Anime you watched, e.g. Steins;Gate",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "airing",
    description: "Top anime airing right now, live from AniList",
    options: [],
  },
];

function usage() {
  console.log(
    "Usage: DISCORD_APPLICATION_ID=<id> DISCORD_BOT_TOKEN=<token> node scripts/register-discord-commands.mjs [--dry-run]"
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    usage();
    console.log("\nCommands that would be registered:");
    console.log(JSON.stringify(COMMANDS, null, 2));
    return;
  }
  const dryRun = args.includes("--dry-run");
  const appId = process.env.DISCORD_APPLICATION_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const endpoint = `https://discord.com/api/v10/applications/${appId || "<DISCORD_APPLICATION_ID>"}/commands`;

  if (dryRun) {
    console.log(`[dry-run] PUT ${endpoint}`);
    console.log(JSON.stringify(COMMANDS, null, 2));
    return;
  }
  if (!appId || !botToken) {
    usage();
    console.error(
      "\nMissing DISCORD_APPLICATION_ID and/or DISCORD_BOT_TOKEN in the environment."
    );
    process.exit(1);
  }

  const response = await fetch(endpoint, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bot ${botToken}`,
    },
    body: JSON.stringify(COMMANDS),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`Discord API error: HTTP ${response.status} ${detail.slice(0, 500)}`);
    process.exit(1);
  }
  const registered = await response.json();
  console.log(
    `Registered ${registered.length} global commands: ${registered.map((c) => `/${c.name}`).join(", ")}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
