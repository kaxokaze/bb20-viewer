import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";

export const TIME_ZONE = "Asia/Kolkata";
export const SEASON_NUMBER = 20;
export const EPISODE_GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";
export const PLAYDRIVE_PREFIX = "https://playdrive.vip/e/AQATj7UAAr667g/s-20/ep-";

const MONTHS = "January February March April May June July August September October November December".split(" ");
const GUIDE_CACHE_MS = 15 * 60 * 1000;
const STATUS_CACHE_MS = 30 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const PLAYDRIVE_TIMEOUT_MS = 10000;

function timeZoneParts(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

export function getTargetAirDate(now = new Date()) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError("now must be a valid Date");
  }
  const part = timeZoneParts(now);
  return part.year + "-" + part.month + "-" + part.day;
}

function decodeHtml(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function plainText(html) {
  return decodeHtml(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).replace(/\s+/g, " ").trim();
}

export function parseEpisodeGuide(html, seasonNumber = SEASON_NUMBER) {
  if (typeof html !== "string" || !html.trim()) {
    throw new Error("Episode guide is empty");
  }

  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
  const episodes = new Map();

  for (const row of rows) {
    const text = plainText(row);
    const episode = text.match(new RegExp("\\bS" + seasonNumber + "E(\\d{1,3})\\b", "i"));
    const date = text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/i);
    if (!episode || !date) continue;

    const month = MONTHS.findIndex(item => item.toLowerCase() === date[1].toLowerCase()) + 1;
    const airDate = date[3] + "-" + String(month).padStart(2, "0") + "-" + String(Number(date[2])).padStart(2, "0");
    const number = Number(episode[1]);

    if (!Number.isInteger(number) || number < 1) continue;
    if (episodes.has(airDate) && episodes.get(airDate) !== number) {
      throw new Error("Conflicting episode entries for " + airDate);
    }
    episodes.set(airDate, number);
  }

  if (episodes.size === 0) {
    throw new Error("No episode entries found in the episode guide");
  }
  return episodes;
}

export function buildPlayDriveUrl(number) {
  if (!Number.isInteger(number) || number < 1 || number > 999) {
    throw new RangeError("Invalid episode number");
  }
  return PLAYDRIVE_PREFIX + number;
}

export function parsePlayDriveEpisodeNumber(html) {
  if (typeof html !== "string" || !html.trim()) return null;

  const sources = [];
  for (const match of html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)) {
    sources.push(match[1]);
  }
  for (const match of html.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
    sources.push(match[1]);
  }
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/(?:property|name)\s*=\s*["'](?:og:title|twitter:title)["']/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i);
    if (content) sources.push(content[2]);
  }

  const numbers = new Set();
  for (const source of sources) {
    const text = plainText(source);
    const match = text.match(/\bS20E(\d{1,3})\b/i) || text.match(/\bEpisode\s+#?(\d{1,3})\b/i);
    if (match) numbers.add(Number(match[1]));
  }
  return numbers.size === 1 ? [...numbers][0] : null;
}

export async function checkPlayDriveEpisode({
  fetchImpl = globalThis.fetch,
  episodeNumber,
  targetUrl = buildPlayDriveUrl(episodeNumber)
} = {}) {
  const expectedUrl = buildPlayDriveUrl(episodeNumber);
  if (targetUrl !== expectedUrl) {
    return { available: false, reason: "target-mismatch" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PLAYDRIVE_TIMEOUT_MS);

  try {
    const response = await fetchImpl(expectedUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": "BB20Viewer/1.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      return { available: false, reason: "http-error" };
    }

    const finalUrl = new URL(response.url || expectedUrl);
    const requestedUrl = new URL(expectedUrl);
    if (finalUrl.origin !== requestedUrl.origin || finalUrl.pathname !== requestedUrl.pathname) {
      return { available: false, reason: "redirected-to-different-episode" };
    }

    const pageEpisodeNumber = parsePlayDriveEpisodeNumber(await response.text());
    if (pageEpisodeNumber !== episodeNumber) {
      return { available: false, reason: "episode-not-confirmed" };
    }

    return { available: true, episodeNumber, targetUrl: expectedUrl };
  } catch {
    return { available: false, reason: "verification-failed" };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchEpisodeGuide(fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetchImpl(EPISODE_GUIDE_URL, {
      method: "GET",
      redirect: "follow",
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": "BB20Viewer/1.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("Episode guide returned HTTP " + response.status);
    }
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

export function createStatusService({
  fetchImpl = globalThis.fetch,
  nowProvider = () => new Date(),
  useCache = true
} = {}) {
  const guideCache = { value: null, expiresAt: 0 };
  const statusCache = new Map();
  let guidePromise = null;

  async function getEpisodeMap() {
    if (useCache && guideCache.value && guideCache.expiresAt > Date.now()) {
      return guideCache.value;
    }
    if (guidePromise) return guidePromise;

    guidePromise = (async () => {
      const html = await fetchEpisodeGuide(fetchImpl);
      const map = parseEpisodeGuide(html);
      if (useCache) {
        guideCache.value = map;
        guideCache.expiresAt = Date.now() + GUIDE_CACHE_MS;
      }
      return map;
    })();

    try {
      return await guidePromise;
    } finally {
      guidePromise = null;
    }
  }

  async function getStatus() {
    const airDate = getTargetAirDate(nowProvider());
    const cached = statusCache.get(airDate);

    if (useCache && cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const save = value => {
      if (useCache) {
        statusCache.set(airDate, {
          value,
          expiresAt: Date.now() + (value.state === "ready" ? STATUS_CACHE_MS : 8000)
        });
      }
      return value;
    };

    let episodeNumber;
    try {
      episodeNumber = (await getEpisodeMap()).get(airDate);
    } catch {
      return save({
        state: "unknown",
        airDate,
        episodeNumber: null,
        targetUrl: null,
        message: "We cannot load the episode schedule right now. Please try again."
      });
    }

    if (!episodeNumber) {
      return save({
        state: "unknown",
        airDate,
        episodeNumber: null,
        targetUrl: null,
        message: "No episode is listed for this date yet. Please check again."
      });
    }

    return save({
      state: "ready",
      airDate,
      episodeNumber,
      targetUrl: buildPlayDriveUrl(episodeNumber),
      uploadChecked: false,
      message: "Episode selected from its scheduled air date. Press WATCH EPISODE to check availability."
    });
  }

  async function getEpisodes() {
    const map = await getEpisodeMap();
    return [...map.entries()]
      .map(([airDate, episodeNumber]) => ({
        episodeNumber,
        airDate,
        targetUrl: buildPlayDriveUrl(episodeNumber)
      }))
      .sort((a, b) => a.episodeNumber - b.episodeNumber);
  }

  async function verifyEpisode(episodeNumber) {
    if (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 999) {
      return {
        state: "invalid",
        available: false,
        episodeNumber: null,
        airDate: null,
        targetUrl: null,
        message: "Choose a valid episode number."
      };
    }

    let episodes;
    try {
      episodes = await getEpisodes();
    } catch {
      return {
        state: "unknown",
        available: false,
        episodeNumber,
        airDate: null,
        targetUrl: null,
        message: "We cannot load the season archive right now. Please try again."
      };
    }

    const selected = episodes.find(item => item.episodeNumber === episodeNumber);
    if (!selected) {
      return {
        state: "not-found",
        available: false,
        episodeNumber,
        airDate: null,
        targetUrl: null,
        message: "EP" + String(episodeNumber).padStart(3, "0") + " is not listed in the Season 20 guide."
      };
    }

    const check = await checkPlayDriveEpisode({
      fetchImpl,
      episodeNumber: selected.episodeNumber,
      targetUrl: selected.targetUrl
    });

    if (!check.available) {
      return {
        state: "unavailable",
        available: false,
        episodeNumber: selected.episodeNumber,
        airDate: selected.airDate,
        targetUrl: null,
        message: "EP" + String(selected.episodeNumber).padStart(3, "0") + " is not available right now. Please try again later."
      };
    }

    return {
      state: "ready",
      available: true,
      episodeNumber: selected.episodeNumber,
      airDate: selected.airDate,
      targetUrl: selected.targetUrl,
      message: "EP" + String(selected.episodeNumber).padStart(3, "0") + " is available. Opening episode."
    };
  }

  async function verifyCurrentEpisode() {
    const status = await getStatus();
    if (status.state !== "ready" || !status.episodeNumber) {
      return {
        state: "unknown",
        available: false,
        episodeNumber: status.episodeNumber || null,
        airDate: status.airDate || null,
        targetUrl: null,
        message: status.message || "The scheduled episode is not listed right now."
      };
    }
    return verifyEpisode(status.episodeNumber);
  }

  return { getStatus, getEpisodes, verifyEpisode, verifyCurrentEpisode };
}

const DIST_ROOT = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};
const securityHeaders = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src 'self' https://assets-v2.lottiefiles.com https://cdn.jsdelivr.net; worker-src 'self' blob:; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'"
};

async function readRequestJson(req, maxBytes = 4096) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString("utf8");
    if (Buffer.byteLength(raw, "utf8") > maxBytes) {
      throw new Error("Request body is too large");
    }
  }
  if (!raw.trim()) return {};
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  return value;
}

function send(res, code, type, body, extra = {}) {
  res.writeHead(code, { ...securityHeaders, "content-type": type, ...extra });
  res.end(body);
}

function unavailablePage(episodeNumber, message) {
  const episode = Number.isInteger(episodeNumber) ? "EP" + String(episodeNumber).padStart(3, "0") : "EPISODE";
  const safeMessage = message || episode + " is not available right now. Please try again later.";
  return "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Episode unavailable · BB20</title><body style=\"margin:0;background:#0c0d10;color:#f5f3ef;font:16px system-ui;display:grid;min-height:100vh;place-items:center\"><main style=\"max-width:520px;padding:32px;text-align:center\"><p style=\"color:#c7a66b\">BIGG BOSS 20</p><h1>Episode not available right now</h1><p>" + safeMessage + "</p><a style=\"color:#f5f3ef\" href=\"/\">Go back</a></main></body></html>";
}

export function createAppServer({ statusService = createStatusService() } = {}) {
  return createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost");

    if (url.pathname === "/api/watch" && req.method === "POST") {
      let body;
      try {
        body = await readRequestJson(req);
      } catch {
        return send(
          res,
          400,
          "application/json; charset=utf-8",
          JSON.stringify({ state: "invalid", available: false, message: "Send a valid JSON object with an episode number." })
        );
      }

      try {
        let result;
        if (body.episodeNumber === undefined) {
          result = await statusService.verifyCurrentEpisode();
        } else if (Number.isInteger(body.episodeNumber)) {
          result = await statusService.verifyEpisode(body.episodeNumber);
        } else {
          return send(
            res,
            400,
            "application/json; charset=utf-8",
            JSON.stringify({ state: "invalid", available: false, message: "Episode number must be a whole number." })
          );
        }

        const statusCode = result.available ? 200 : result.state === "not-found" ? 404 : 409;
        return send(
          res,
          statusCode,
          "application/json; charset=utf-8",
          JSON.stringify(result)
        );
      } catch {
        return send(
          res,
          503,
          "application/json; charset=utf-8",
          JSON.stringify({
            state: "unavailable",
            available: false,
            message: "We could not verify the episode right now. Please try again."
          })
        );
      }
    }

    if (req.method !== "GET") {
      return send(
        res,
        405,
        "application/json; charset=utf-8",
        JSON.stringify({ error: "Method not allowed" }),
        { allow: "GET, POST" }
      );
    }

    if (url.pathname === "/health") {
      return send(res, 200, "application/json; charset=utf-8", JSON.stringify({ status: "ok" }));
    }

    if (url.pathname === "/api/episodes") {
      try {
        const episodes = await statusService.getEpisodes();
        return send(
          res,
          200,
          "application/json; charset=utf-8",
          JSON.stringify({
            state: "ready",
            seasonNumber: SEASON_NUMBER,
            count: episodes.length,
            firstEpisode: episodes[0]?.episodeNumber ?? null,
            lastEpisode: episodes.at(-1)?.episodeNumber ?? null,
            episodes: episodes.map(({ episodeNumber, airDate }) => ({ episodeNumber, airDate }))
          })
        );
      } catch {
        return send(
          res,
          503,
          "application/json; charset=utf-8",
          JSON.stringify({
            state: "unknown",
            seasonNumber: SEASON_NUMBER,
            count: 0,
            episodes: [],
            message: "We cannot load the season archive right now. Please try again."
          })
        );
      }
    }

    if (url.pathname === "/api/status") {
      try {
        return send(
          res,
          200,
          "application/json; charset=utf-8",
          JSON.stringify(await statusService.getStatus())
        );
      } catch {
        return send(
          res,
          200,
          "application/json; charset=utf-8",
          JSON.stringify({
            state: "unknown",
            message: "We cannot load the episode schedule right now. Please try again."
          })
        );
      }
    }

    if (url.pathname === "/go") {
      try {
        const result = await statusService.verifyCurrentEpisode();
        if (result.available && result.targetUrl) {
          return send(
            res,
            302,
            "text/plain; charset=utf-8",
            "Opening the verified episode.",
            { location: result.targetUrl }
          );
        }
        return send(
          res,
          409,
          "text/html; charset=utf-8",
          unavailablePage(result.episodeNumber, result.message)
        );
      } catch {
        return send(
          res,
          503,
          "text/html; charset=utf-8",
          unavailablePage(null, "We could not verify the episode right now. Please try again.")
        );
      }
    }


    try {
      const requestedPath = decodeURIComponent(url.pathname);
      const relativePath = requestedPath === "/" ? "index.html" : requestedPath.startsWith("/") ? requestedPath.slice(1) : requestedPath;
      const filePath = resolve(DIST_ROOT, relativePath);
      if (filePath !== DIST_ROOT && !filePath.startsWith(DIST_ROOT + sep)) {
        return send(res, 404, "text/plain; charset=utf-8", "Not found");
      }
      const file = await readFile(filePath);
      const contentType = MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream";
      const cacheControl = relativePath === "index.html"
        ? "no-cache"
        : "public, max-age=31536000, immutable";
      return send(res, 200, contentType, file, { "cache-control": cacheControl });
    } catch {
      return send(res, 404, "text/plain; charset=utf-8", "Not found");
    }

    return send(res, 404, "text/plain; charset=utf-8", "Not found");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT || 10000);
  createAppServer().listen(port, "0.0.0.0", () => {
    console.log("BB20 Viewer listening on port " + port);
  });
}
