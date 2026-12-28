const fs = require("node:fs/promises");
const path = require("node:path");

const dataDirectory = path.join(process.cwd(), "data");
const warningsFile = path.join(dataDirectory, "warnings.json");
let warningsByGuild = {};
let initialized = false;
let writeQueue = Promise.resolve();

async function initializeWarnings() {
  await fs.mkdir(dataDirectory, { recursive: true });

  try {
    const data = await fs.readFile(warningsFile, "utf8");
    warningsByGuild = JSON.parse(data);
    if (!warningsByGuild || Array.isArray(warningsByGuild) || typeof warningsByGuild !== "object") {
      throw new Error("Warning data must be a JSON object.");
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw new Error(`Could not load warning data from ${warningsFile}.`, { cause: error });
    }
    await fs.writeFile(warningsFile, "{}\n", "utf8");
    warningsByGuild = {};
  }

  initialized = true;
}

async function persistWarnings() {
  const temporaryFile = `${warningsFile}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(warningsByGuild, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, warningsFile);
}

function assertInitialized() {
  if (!initialized) {
    throw new Error("Warning storage has not been initialized.");
  }
}

async function addWarning(guildId, userId, warning) {
  assertInitialized();
  const guildWarnings = warningsByGuild[guildId] ?? (warningsByGuild[guildId] = {});
  const userWarnings = guildWarnings[userId] ?? (guildWarnings[userId] = []);
  userWarnings.push(warning);

  const write = writeQueue.then(persistWarnings);
  writeQueue = write.catch(() => {});
  await write;
  return userWarnings.length;
}

function getWarnings(guildId, userId) {
  assertInitialized();
  return [...(warningsByGuild[guildId]?.[userId] ?? [])];
}

module.exports = { addWarning, getWarnings, initializeWarnings };
