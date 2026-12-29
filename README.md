# Sythnzax Discord Bot

Sythnzax is a discord.js v14 moderation bot with administrator-only slash commands.

## Requirements

- Node.js 20 or newer
- A Discord application and bot
- The bot invited to your server with the `applications.commands` scope and the permissions it needs to moderate members and channels

## Setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in:
   - `DISCORD_TOKEN`: the bot token from the Discord Developer Portal
   - `CLIENT_ID`: the application ID
   - `GUILD_ID` (optional): a server ID to register commands there for quicker testing. Leave it blank to register globally.

3. Register the slash commands:

   ```sh
   npm run deploy
   ```

4. Start the bot:

   ```sh
   npm start
   ```

The bot's activity displays **Sythnzax Online!** while it is connected.
Warnings are saved in `data/warnings.json`; keep that file backed up if warning history must survive deployments.

## Server automations

The bot automatically kicks the ten user IDs configured in `src/automations.js` when they join; other new members receive role `1586464900543418398` and a welcome in channel `1586485094905024613`. New boosters are thanked in channel `1586485150932271124`. Discord invite links are removed unless the sender has role `1586464889319461089`, `1586464896244129938`, or `1586464896810487940`. Activity logs are sent to channel `1586466905915654366`, including joins and departures, administrator command use, Discord audit-log actions (such as bans, timeouts, channel and role changes), message edits and deletions, and voice-channel activity.

Enable **Server Members Intent** and **Message Content Intent** under the bot's privileged gateway intents in the Discord Developer Portal. The bot needs permission to kick members, manage roles (with its role above the auto-role), manage messages, view and send messages in the configured channels, and view the audit log. The configured role and channels must belong to the server set in `GUILD_ID`.

## Commands

All commands are server-only and restricted to administrators in both Discord's command permissions and the bot's runtime checks.

| Command | Description |
| --- | --- |
| `/ban user reason` | Ban a member, optionally with a reason |
| `/unban user` | Unban a user by Discord ID |
| `/kick user` | Kick a member |
| `/timeout user duration unit reason` | Timeout a member for 1–3 minutes, hours, days, or weeks |
| `/untimeout user` | Remove a member's timeout |
| `/warn user reason` | Add a persistent warning |
| `/warnings user` | View the latest warnings for a user |
| `/purge amount` | Delete 1–100 recent messages |
| `/lock channel` | Deny everyone permission to send messages |
| `/unlock channel` | Remove the channel's send-message restriction |

The bot's role must be high enough to moderate the target members. Discord prevents bulk deletion of messages older than 14 days.
