require("dotenv").config();

const { REST, Routes } = require("discord.js");
const { commands } = require("./src/commands");

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID) {
  console.error("DISCORD_TOKEN and CLIENT_ID must be set before deploying commands.");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
const route = GUILD_ID
  ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
  : Routes.applicationCommands(CLIENT_ID);

rest.put(route, { body: commands.map((command) => command.toJSON()) })
  .then(() => {
    const scope = GUILD_ID ? `guild ${GUILD_ID}` : "all guilds";
    console.log(`Registered ${commands.length} slash commands for ${scope}.`);
  })
  .catch((error) => {
    console.error("Failed to register slash commands:", error);
    process.exitCode = 1;
  });
