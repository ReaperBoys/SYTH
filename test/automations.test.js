const test = require("node:test");
const assert = require("node:assert/strict");
const {
  containsDiscordInvite,
  hasInvitePermission,
  shouldAutoKick,
} = require("../src/automations");
const inviteAllowedRoleIds = [
  "1586464889319461089",
  "1586464896244129938",
  "1586464896810487940",
];

test("detects Discord invite links with or without a protocol", () => {
  for (const text of [
    "discord.gg/example",
    "https://discord.gg/example",
    "discord.com/invite/example",
    "https://discordapp.com/invite/example",
    "discord.gg/",
  ]) {
    assert.equal(containsDiscordInvite(text), true, text);
  }
});

test("does not block unrelated links or a Discord subdomain", () => {
  assert.equal(containsDiscordInvite("https://example.com"), false);
  assert.equal(containsDiscordInvite("https://discord.com/channels/123/456"), false);
  assert.equal(containsDiscordInvite("https://notdiscord.gg/example"), false);
});

test("allows invite links for members with any configured role", () => {
  for (const roleId of inviteAllowedRoleIds) {
    assert.equal(hasInvitePermission(new Set([roleId])), true, roleId);
  }
  assert.equal(hasInvitePermission(new Set(["unrelated-role-id"])), false);
  assert.equal(hasInvitePermission(new Set()), false);
});

test("auto-kicks only the specified user IDs", () => {
  for (const userId of [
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
  ]) {
    assert.equal(shouldAutoKick(userId), true, userId);
  }
  assert.equal(shouldAutoKick("123456789012345678"), false);
});
