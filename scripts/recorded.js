const { createHash } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const config = require("../src/config/config.json");

const fixtures = path.join(__dirname, "../fixtures/40c3");
const addressOf = (url) => url.replace("https://", "");
const engelsystem = addressOf(config.engelsystemUrl);
const recording = addressOf(config.recordingUrl);
const c3nav = `${addressOf(config.c3navUrl)}/api/v2`;

const FILES = {
  [addressOf(config.scheduleUrl)]: "schedule/schedule.v2.json",
  [addressOf(config.profilesUrl)]: "schedule/schedule.json",
  [addressOf(config.streamsUrl)]: "media/streams.json",
  [addressOf(config.recordingsUrl)]: "media/conference.json",
  [addressOf(config.reliveUrl)]: "media/relive.json",
  // Without the tiles, videos and pictures, since c3nav and media.ccc.de keep
  // past events online.
  [`${c3nav}/updates/fetch/`]: "c3nav/updates.json",
  [`${c3nav}/map/settings/`]: "c3nav/settings.json",
  [`${c3nav}/map/bounds/`]: "c3nav/bounds.json",
  [`${c3nav}/mapdata/levels/`]: "c3nav/levels.json",
  [`${c3nav}/map/locations/`]: "c3nav/locations.json",
  [`${engelsystem}/shifts-json-export`]: "private/shifts.json",
  [`${engelsystem}/atom`]: "private/news.atom",
};

/** The recorded file for an address without its "https://", if any. */
function fileFor(address) {
  if (Object.hasOwn(FILES, address)) return FILES[address];
  if (address.startsWith(`${recording}/`)) {
    const [, id] = /^\/([\w-]+)$/.exec(address.slice(recording.length)) ?? [];
    return id && `media/events/${id}.json`;
  }
  const avatar = /^[\w.-]+\/media\/avatars\/([\w%-]+\.\w+)$/.exec(address);
  return avatar && `schedule/avatars/${avatar[1]}`;
}

/**
 * Answers `/recorded/<address>` like the real server did during the event.
 * The Engelsystem accepts any key but "wrong".
 */
module.exports = async function recorded(request, response, next) {
  const [, address] = /^\/recorded\/([^?]+)/.exec(request.url) ?? [];
  // The development server is open to the network, and shifts are personal.
  if (!address || process.env.EXPO_PUBLIC_RECORDED !== "1") return next();

  const answer = (status, headers, body) => {
    response.writeHead(status, headers);
    response.end(body);
  };
  const key = request.headers["x-api-key"];
  if (address.startsWith(engelsystem) && (!key || key === "wrong")) {
    return answer(403);
  }
  const file = fileFor(address);
  if (!file) return answer(404);
  try {
    const body = await readFile(path.join(fixtures, file));
    const etag = `"${createHash("sha1").update(body).digest("hex")}"`;
    if (request.headers["if-none-match"] === etag) return answer(304);
    return answer(200, { ETag: etag, "Cache-Control": "no-cache" }, body);
  } catch {
    return answer(404);
  }
};
