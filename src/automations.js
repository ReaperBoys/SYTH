const {
  ApplicationCommandOptionType,
  AuditLogEvent,
  EmbedBuilder,
  Events,
  PermissionFlagsBits,
} = require("discord.js");

const AUTO_ROLE_ID = "1586464900543418398";
const WELCOME_CHANNEL_ID = "1586485094905024613";
const BOOST_CHANNEL_ID = "1586485150932271124";
const LOG_CHANNEL_ID = "1586466905915654366";
const AUTO_KICK_USER_IDS = new Set([
  "1251832533188874279",
  "1468717863962677441",
  "1331652813071319183",
  "758352590970552361",
  "1185578034556850246",
  "1521696747787649196",
  "1580297649913991249",
  "1057743301907845221",
  "1042604146618028063",
  "1190053626861846528",
  "1391798843779186719",
]);
const INVITE_ALLOWED_ROLE_IDS = new Set([
  "1586464889319461089",
  "1586464896244129938",
  "1586464896810487940",
]);
const DISCORD_INVITE_PATTERN =
  /(?:^|[^a-z\d.-])(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)(?:\/[^\s<>()]*)?/i;
const COLORS = {
  info: 0x5865f2,
  warning: 0xfee75c,
  error: 0xed4245,
  success: 0x57f287,
};

function containsDiscordInvite(text) {
  return DISCORD_INVITE_PATTERN.test(text);
}

function hasInvitePermission(roleIds) {
  return [...INVITE_ALLOWED_ROLE_IDS].some((roleId) => roleIds.has(roleId));
}

function shouldAutoKick(userId) {
  return AUTO_KICK_USER_IDS.has(userId);
}

function truncate(text, limit = 3900) {
  if (!text) return "(empty)";
  return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
}

function formatAuditValue(value) {
  if (value === undefined) return "(unset)";
  if (typeof value === "bigint") return value.toString();
  return truncate(JSON.stringify(value) ?? String(value), 200);
}

function reportFailure(event, error) {
  console.error(`Automation ${event} failed:`, error);
}

function safelyHandle(client, event, handler) {
  client.on(event, (...args) => {
    void Promise.resolve()
      .then(() => handler(...args))
      .catch((error) => reportFailure(event, error));
  });
}

async function getGuildTextChannel(client, guildId, channelId) {
  const channel = await client.channels.fetch(channelId);
  if (!channel || !channel.isTextBased() || channel.guildId !== guildId) {
    throw new Error(`Configured channel ${channelId} is missing or is not a text channel in guild ${guildId}.`);
  }
  return channel;
}

function createEmbed(title, description, color = COLORS.info, user) {
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(truncate(description))
    .setColor(color)
    .setTimestamp();
  if (user) {
    embed.setAuthor({ name: `${user.tag} (${user.id})`, iconURL: user.displayAvatarURL() });
  }
  return embed;
}

async function sendLog(client, guildId, title, description, color, user) {
  const channel = await getGuildTextChannel(client, guildId, LOG_CHANNEL_ID);
  await channel.send({
    embeds: [createEmbed(title, description, color, user)],
    allowedMentions: { parse: [] },
  });
}

async function sendConfiguredMessage(client, guildId, channelId, content, allowedMentions = { parse: [] }) {
  const channel = await getGuildTextChannel(client, guildId, channelId);
  await channel.send({ content, allowedMentions });
}

function registerAutomations(client) {
  safelyHandle(client, Events.GuildMemberAdd, async (member) => {
    if (shouldAutoKick(member.id)) {
      await member.kick("Automatic kick: user ID is restricted from this server.");
      await sendLog(
        client,
        member.guild.id,
        "Restricted user auto-kicked",
        `${member.user.tag} (${member.id}) joined and was automatically kicked.`,
        COLORS.warning,
        member.user,
      );
      return;
    }

    try {
      await member.roles.add(AUTO_ROLE_ID, "Automatic member role");
      console.log(`Assigned automatic role to ${member.user.tag}.`);
    } catch (error) {
      reportFailure("automatic member role", error);
    }

    try {
      await sendConfiguredMessage(
        client,
        member.guild.id,
        WELCOME_CHANNEL_ID,
        `Welcome <@${member.id}> to **${member.guild.name}**! You are member **${member.guild.memberCount}**.`,
        { users: [member.id] },
      );
    } catch (error) {
      reportFailure("member welcome", error);
    }

    try {
      await sendLog(
        client,
        member.guild.id,
        "Member joined",
        `${member.user.tag} joined the server.`,
        COLORS.success,
        member.user,
      );
    } catch (error) {
      reportFailure("member join log", error);
    }
  });

  safelyHandle(client, Events.GuildMemberRemove, (member) =>
    sendLog(client, member.guild.id, "Member left or was removed", `${member.user.tag} (${member.id}) left the server.`, COLORS.warning, member.user));

  safelyHandle(client, Events.GuildMemberUpdate, async (oldMember, newMember) => {
    const startedBoosting = !oldMember.premiumSinceTimestamp && newMember.premiumSinceTimestamp;
    const stoppedBoosting = oldMember.premiumSinceTimestamp && !newMember.premiumSinceTimestamp;
    if (!startedBoosting && !stoppedBoosting) return;
    await sendLog(
      client,
      newMember.guild.id,
      startedBoosting ? "Server boost started" : "Server boost ended",
      `${newMember.user.tag} ${startedBoosting ? "started" : "stopped"} boosting the server.`,
      startedBoosting ? COLORS.success : COLORS.warning,
      newMember.user,
    );
    if (!startedBoosting) return;
    await sendConfiguredMessage(
      client,
      newMember.guild.id,
      BOOST_CHANNEL_ID,
      `Thank you <@${newMember.id}> for boosting **${newMember.guild.name}**!`,
      { users: [newMember.id] },
    );
  });

  safelyHandle(client, Events.MessageCreate, async (message) => {
    if (!message.inGuild() || message.author.bot || !containsDiscordInvite(message.content)) return;

    let member = message.member;
    if (!member) {
      try {
        member = await message.guild.members.fetch(message.author.id);
      } catch (error) {
        reportFailure("invite role check", error);
      }
    }
    if (member && hasInvitePermission(member.roles.cache)) return;

    await message.delete();
    await message.channel.send({
      content: `<@${message.author.id}>, Discord invite links are not allowed here.`,
      allowedMentions: { users: [message.author.id] },
    });
    await sendLog(
      client,
      message.guildId,
      "Discord invite blocked",
      `Removed an invite link posted in <#${message.channelId}>.`,
      COLORS.warning,
      message.author,
    );
  });

  safelyHandle(client, Events.MessageDelete, async (message) => {
    if (!message.guildId) return;
    await sendLog(
      client,
      message.guildId,
      "Message deleted",
      `Channel: <#${message.channelId}>\nContent: ${truncate(message.content || "(unavailable)", 3000)}`,
      COLORS.warning,
      message.author,
    );
  });

  safelyHandle(client, Events.MessageBulkDelete, async (messages) => {
    const firstMessage = messages.first();
    if (!firstMessage?.guildId) return;
    await sendLog(
      client,
      firstMessage.guildId,
      "Messages purged",
      `${messages.size} messages were bulk deleted in <#${firstMessage.channelId}>.`,
      COLORS.warning,
    );
  });

  safelyHandle(client, Events.MessageUpdate, async (oldMessage, newMessage) => {
    if (!newMessage.guildId || oldMessage.content === newMessage.content) return;
    await sendLog(
      client,
      newMessage.guildId,
      "Message edited",
      `Channel: <#${newMessage.channelId}>\nBefore: ${truncate(oldMessage.content || "(unavailable)", 1700)}\nAfter: ${truncate(newMessage.content || "(empty)", 1700)}`,
      COLORS.info,
      newMessage.author,
    );
  });

  safelyHandle(client, Events.VoiceStateUpdate, (oldState, newState) => {
    const member = newState.member || oldState.member;
    const guild = newState.guild || oldState.guild;
    if (!member || !guild) return;

    let action;
    if (!oldState.channelId && newState.channelId) action = `Joined <#${newState.channelId}>`;
    else if (oldState.channelId && !newState.channelId) action = `Left <#${oldState.channelId}>`;
    else if (oldState.channelId !== newState.channelId) action = `Moved from <#${oldState.channelId}> to <#${newState.channelId}>`;
    else if (oldState.serverMute !== newState.serverMute) action = newState.serverMute ? "Server muted" : "Server unmuted";
    else if (oldState.serverDeaf !== newState.serverDeaf) action = newState.serverDeaf ? "Server deafened" : "Server undeafened";
    else return;

    return sendLog(client, guild.id, "Voice activity", action, COLORS.info, member.user);
  });

  safelyHandle(client, Events.GuildAuditLogEntryCreate, (entry, guild) => {
    const action = AuditLogEvent[entry.action] || `Action ${entry.action}`;
    const target = entry.target;
    const targetName = target?.tag || target?.name || entry.targetId || "Unknown target";
    const changes = (entry.changes || []).slice(0, 10).map(({ key, old: oldValue, new: newValue }) => {
      return `${key}: ${formatAuditValue(oldValue)} → ${formatAuditValue(newValue)}`;
    });
    const details = [
      `Target: ${targetName}`,
      `Executor: ${entry.executor?.tag || "Unknown"}`,
      entry.reason ? `Reason: ${entry.reason}` : null,
      ...changes,
    ].filter(Boolean).join("\n");
    const destructiveActions = new Set([
      AuditLogEvent.MemberBanAdd,
      AuditLogEvent.MemberKick,
      AuditLogEvent.ChannelDelete,
      AuditLogEvent.RoleDelete,
      AuditLogEvent.MessageDelete,
    ]);
    const color = destructiveActions.has(entry.action) ? COLORS.warning : COLORS.info;
    return sendLog(client, guild.id, `Server audit: ${action}`, details, color, entry.executor || undefined);
  });

  safelyHandle(client, Events.InteractionCreate, (interaction) => {
    if (
      !interaction.isChatInputCommand()
      || !interaction.inGuild()
      || !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    ) {
      return;
    }

    const optionDetails = interaction.options.data.map((option) => {
      let value = option.value;
      if (option.type === ApplicationCommandOptionType.User) value = `<@${value}>`;
      if (option.type === ApplicationCommandOptionType.Channel) value = `<#${value}>`;
      return `${option.name}: ${value}`;
    });
    const details = [
      `Command: /${interaction.commandName}`,
      `Channel: <#${interaction.channelId}>`,
      ...optionDetails,
    ].join("\n");
    return sendLog(client, interaction.guildId, "Administrator command", details, COLORS.info, interaction.user);
  });
}

module.exports = {
  containsDiscordInvite,
  hasInvitePermission,
  registerAutomations,
  shouldAutoKick,
};
