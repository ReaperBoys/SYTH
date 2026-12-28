const {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require("discord.js");

const CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.GuildForum,
  ChannelType.GuildMedia,
];

function adminCommand(name, description) {
  return new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);
}

const commands = [
  adminCommand("ban", "Ban a member from this server.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member to ban").setRequired(true))
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason for the ban").setMaxLength(512)),
  adminCommand("unban", "Unban a user by their Discord ID.")
    .addStringOption((option) =>
      option.setName("user").setDescription("The user's Discord ID").setRequired(true)),
  adminCommand("kick", "Kick a member from this server.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member to kick").setRequired(true)),
  adminCommand("timeout", "Timeout a member for up to three weeks.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member to timeout").setRequired(true))
    .addIntegerOption((option) =>
      option.setName("duration")
        .setDescription("Duration amount")
        .setRequired(true)
        .addChoices(
          { name: "1", value: 1 },
          { name: "2", value: 2 },
          { name: "3", value: 3 },
        ))
    .addStringOption((option) =>
      option.setName("unit")
        .setDescription("Duration unit")
        .setRequired(true)
        .addChoices(
          { name: "Minutes", value: "m" },
          { name: "Hours", value: "h" },
          { name: "Days", value: "d" },
          { name: "Weeks", value: "w" },
        ))
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason for the timeout").setMaxLength(512)),
  adminCommand("untimeout", "Remove a member's timeout.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member to untimeout").setRequired(true)),
  adminCommand("warn", "Add a warning to a member's record.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member to warn").setRequired(true))
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason for the warning").setMaxLength(512)),
  adminCommand("warnings", "View a member's warning history.")
    .addUserOption((option) =>
      option.setName("user").setDescription("The member whose warnings to view").setRequired(true)),
  adminCommand("purge", "Delete between 1 and 100 recent messages.")
    .addIntegerOption((option) =>
      option.setName("amount")
        .setDescription("Number of messages to delete")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)),
  adminCommand("lock", "Prevent everyone from sending messages in a channel.")
    .addChannelOption((option) =>
      option.setName("channel")
        .setDescription("The channel to lock")
        .setRequired(true)
        .addChannelTypes(...CHANNEL_TYPES)),
  adminCommand("unlock", "Allow everyone to send messages in a channel.")
    .addChannelOption((option) =>
      option.setName("channel")
        .setDescription("The channel to unlock")
        .setRequired(true)
        .addChannelTypes(...CHANNEL_TYPES)),
];

module.exports = { commands };
