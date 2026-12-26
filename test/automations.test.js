const test = require("node:test");
const assert = require("node:assert/strict");
const { containsDiscordInvite } = require("../src/automations");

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
