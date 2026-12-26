require("dotenv").config();

const {
  ActivityType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
} = require("discord.js");
const { registerAutomations } = require("./automations");
const { addWarning, getWarnings, initializeWarnings } = require("./warnings");

const { DISCORD_TOKEN } = process.env;
if (!DISCORD_TOKEN) {
  console.error("DISCORD_TOKEN must be set before starting the bot.");
  process.exit(1);
}

const commandHandlers = new Map([
  ["ban", banMember],
  ["unban", unbanMember],
  ["kick", kickMember],
  ["timeout", timeoutMember],
  ["untimeout", untimeoutMember],
  ["warn", warnMember],
  ["warnings", showWarnings],
  ["purge", purgeMessages],
  ["lock", (interaction) => setChannelLock(interaction, true)],
  ["unlock", (interaction) => setChannelLock(interaction, false)],
]);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildWebhooks,
  ],
});

registerAutomations(client);

client.once(Events.ClientReady, (readyClient) => {
  readyClient.user.setPresence({
    status: "online",
    activities: [{ name: "Custom Status", state: "Sythnzax Online!", type: ActivityType.Custom }],
  });
  console.log(`Logged in as ${readyClient.user.tag}.`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const handler = commandHandlers.get(interaction.commandName);
  if (!handler) return;

  if (!interaction.inGuild()) {
    await interaction.reply({ content: "These commands can only be used in a server.", ephemeral: true });
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    await interaction.reply({ content: "Only server administrators can use these commands.", ephemeral: true });
    return;
  }

  try {
    await handler(interaction);
  } catch (error) {
    console.error(`/${interaction.commandName} failed:`, error);
    const response = {
      content: "The command failed. Check the bot logs for details.",
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response);
    } else {
      await interaction.reply(response);
    }
  }
});

async function banMember(interaction) {
  const user = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("reason") || "No reason provided";
  await interaction.guild.members.ban(user.id, { reason });
  await interaction.reply({ content: `Banned **${user.tag}**.`, ephemeral: true });
}

async function unbanMember(interaction) {
  const userId = interaction.options.getString("user", true).trim();
  if (!/^\d{17,20}$/.test(userId)) {
    await interaction.reply({ content: "Enter a valid Discord user ID.", ephemeral: true });
    return;
  }

  const user = await interaction.client.users.fetch(userId);
  await interaction.guild.members.unban(userId);
  await interaction.reply({ content: `Unbanned **${user.tag}**.`, ephemeral: true });
}

async function kickMember(interaction) {
  const user = interaction.options.getUser("user", true);
  await interaction.guild.members.kick(user.id);
  await interaction.reply({ content: `Kicked **${user.tag}**.`, ephemeral: true });
}

async function timeoutMember(interaction) {
  const user = interaction.options.getUser("user", true);
  const amount = interaction.options.getInteger("duration", true);
  const unit = interaction.options.getString("unit", true);
  const reason = interaction.options.getString("reason") || "No reason provided";
  const unitMilliseconds = { m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
  const duration = amount * unitMilliseconds[unit];
  const member = await interaction.guild.members.fetch(user.id);

  await member.timeout(duration, reason);
  await interaction.reply({ content: `Timed out **${user.tag}** for ${amount}${unit}.`, ephemeral: true });
}

async function untimeoutMember(interaction) {
  const user = interaction.options.getUser("user", true);
  const member = await interaction.guild.members.fetch(user.id);
  await member.timeout(null);
  await interaction.reply({ content: `Removed **${user.tag}**'s timeout.`, ephemeral: true });
}

async function warnMember(interaction) {
  const user = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("reason") || "No reason provided";
  const count = await addWarning(interaction.guildId, user.id, {
    reason,
    moderatorId: interaction.user.id,
    timestamp: new Date().toISOString(),
  });

  await interaction.reply({
    content: `Warned **${user.tag}**. They now have ${count} warning${count === 1 ? "" : "s"}.`,
    ephemeral: true,
  });
}

async function showWarnings(interaction) {
  const user = interaction.options.getUser("user", true);
  const warnings = getWarnings(interaction.guildId, user.id);
  if (warnings.length === 0) {
    await interaction.reply({ content: `**${user.tag}** has no recorded warnings.`, ephemeral: true });
    return;
  }

  const recentWarnings = warnings.slice(-10).reverse();
  const description = recentWarnings.map((warning, index) => {
    const reason = warning.reason.replace(/[\r\n]+/g, " ").slice(0, 160);
    const date = Math.floor(new Date(warning.timestamp).getTime() / 1000);
    return `**${warnings.length - index}.** <t:${date}:d> — ${reason} (by <@${warning.moderatorId}>)`;
  }).join("\n");
  const embed = new EmbedBuilder()
    .setTitle(`Warnings for ${user.tag}`)
    .setDescription(description)
    .setFooter({ text: `${warnings.length} total warning${warnings.length === 1 ? "" : "s"}; showing the latest ${recentWarnings.length}` });

  await interaction.reply({ embeds: [embed], ephemeral: true, allowedMentions: { parse: [] } });
}

async function purgeMessages(interaction) {
  const amount = interaction.options.getInteger("amount", true);
  const deleted = await interaction.channel.bulkDelete(amount, true);
  await interaction.reply({
    content: `Deleted ${deleted.size} message${deleted.size === 1 ? "" : "s"}. Messages older than 14 days cannot be bulk deleted.`,
    ephemeral: true,
  });
}

async function setChannelLock(interaction, locked) {
  const channel = interaction.options.getChannel("channel", true);
  const everyone = interaction.guild.roles.everyone;
  const permissions = {
    SendMessages: locked ? false : null,
    SendMessagesInThreads: locked ? false : null,
  };

  await channel.permissionOverwrites.edit(everyone, permissions, {
    reason: `${locked ? "Locked" : "Unlocked"} by ${interaction.user.tag}`,
  });
  await interaction.reply({
    content: `${locked ? "Locked" : "Unlocked"} <#${channel.id}>.`,
    ephemeral: true,
  });
}

async function start() {
  await initializeWarnings();
  await client.login(DISCORD_TOKEN);
}

start().catch((error) => {
  console.error("Could not start Sythnzax:", error);
  process.exitCode = 1;
});
