import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const TIME_ZONE = "Asia/Kolkata";
export const SWITCH_HOUR = 22;
export const SWITCH_MINUTE = 45;
export const SEASON_NUMBER = 20;
export const EPISODE_GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";
export const PLAYDRIVE_PREFIX = "https://playdrive.vip/e/AQATj7UAAr667g/s-20/ep-";

const MONTHS = "January February March April May June July August September October November December".split(" ");
const GUIDE_CACHE_MS = 15 * 60 * 1000;
const STATUS_CACHE_MS = 30 * 1000;
const UNKNOWN_CACHE_MS = 8 * 1000;
const FETCH_TIMEOUT_MS = 9000;

function timeZoneParts(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

function shiftDate(isoDate, days) {
  const parts = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

export function getTargetAirDate(now = new Date()) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError("now must be a valid Date");
  const part = timeZoneParts(now);
  const today = part.year + "-" + part.month + "-" + part.day;
  const minutes = Number(part.hour) * 60 + Number(part.minute);
  return minutes < SWITCH_HOUR * 60 + SWITCH_MINUTE ? shiftDate(today, -1) : today;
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
  return decodeHtml(html.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ").trim();
}

export function parseEpisodeGuide(html, seasonNumber = SEASON_NUMBER) {
  if (typeof html !== "string" || !html.trim()) throw new Error("Episode guide is empty");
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
    if (episodes.has(airDate) && episodes.get(airDate) !== number) throw new Error("Conflicting episode entries for " + airDate);
    episodes.set(airDate, number);
  }
  if (episodes.size === 0) throw new Error("No episode entries found in the episode guide");
  return episodes;
}

export function buildPlayDriveUrl(number) {
  if (!Number.isInteger(number) || number < 1 || number > 999) throw new RangeError("Invalid episode number");
  return PLAYDRIVE_PREFIX + number;
}

function getMeta(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const name = /\b(?:name|property)\s*=\s*(["'])(.*?)\1/i.exec(tag);
    const content = /\bcontent\s*=\s*(["'])(.*?)\1/i.exec(tag);
    if (name && content && name[2].toLowerCase() === key.toLowerCase()) return decodeHtml(content[2]);
  }
  return "";
}

function getTitle(html) {
  return decodeHtml((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || "").replace(/<[^>]+>/g, " ").trim();
}

function getCanonical(html) {
  const tag = (/<link\b(?=[^>]*\brel\s*=\s*(["'])canonical\1)[^>]*>/i.exec(html) || [])[0] || "";
  return decodeHtml((/\bhref\s*=\s*(["'])(.*?)\1/i.exec(tag) || [])[2] || "");
}

function normaliseUrl(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function verifyPlayDrivePage({ html, requestedUrl, finalUrl, expectedSeason = SEASON_NUMBER, expectedEpisode }) {
  if (typeof html !== "string" || !html.trim()) return { ok: false, reason: "empty_page" };
  const title = getTitle(html);
  const ogTitle = getMeta(html, "og:title") || getMeta(html, "twitter:title");
  const canonicalUrl = getCanonical(html) || getMeta(html, "og:url");
  const expectedUrl = normaliseUrl(requestedUrl);
  const actualFinalUrl = finalUrl || requestedUrl;
  const titleText = title + " " + ogTitle;
  const pairs = [...titleText.matchAll(/\bS(\d{1,2})E(\d{1,3})\b/gi)].map(match => ({
    season: Number(match[1]), episode: Number(match[2])
  }));
  const uniquePairs = [...new Map(pairs.map(pair => [pair.season + ":" + pair.episode, pair])).values()];
  const finalMatches = Boolean(expectedUrl) && normaliseUrl(actualFinalUrl) === expectedUrl;
  const canonicalMatches = Boolean(expectedUrl) && normaliseUrl(canonicalUrl) === expectedUrl;
  const metadataMatches = uniquePairs.length === 1 && uniquePairs[0].season === expectedSeason && uniquePairs[0].episode === expectedEpisode;

  let reason = "verified";
  if (!finalMatches) reason = "final_url_mismatch";
  else if (!canonicalMatches) reason = "canonical_url_mismatch";
  else if (!metadataMatches) reason = uniquePairs.length ? "episode_metadata_mismatch" : "episode_metadata_missing";

  return {
    ok: finalMatches && canonicalMatches && metadataMatches,
    reason,
    title,
    canonicalUrl,
    finalUrl: actualFinalUrl,
    actualSeason: uniquePairs.length === 1 ? uniquePairs[0].season : null,
    actualEpisode: uniquePairs.length === 1 ? uniquePairs[0].episode : null
  };
}

async function fetchHtml(fetchImpl, url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      headers: { accept: "text/html,application/xhtml+xml", "user-agent": "BB20Viewer/1.0" },
      signal: controller.signal
    });
    return { ok: response.ok, status: response.status, finalUrl: response.url || url, html: await response.text() };
  } finally {
    clearTimeout(timeout);
  }
}

export function createStatusService({ fetchImpl = globalThis.fetch, nowProvider = () => new Date(), useCache = true } = {}) {
  const guideCache = { value: null, expiresAt: 0 };
  const statusCache = new Map();
  let guidePromise = null;

  async function getEpisodeMap() {
    if (useCache && guideCache.value && guideCache.expiresAt > Date.now()) return guideCache.value;
    if (guidePromise) return guidePromise;
    guidePromise = (async () => {
      const page = await fetchHtml(fetchImpl, EPISODE_GUIDE_URL);
      if (!page.ok) throw new Error("Episode guide returned HTTP " + page.status);
      const map = parseEpisodeGuide(page.html);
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
    if (useCache && cached && cached.expiresAt > Date.now()) return cached.value;

    const save = (value, ttl) => {
      if (useCache) statusCache.set(airDate, { value, expiresAt: Date.now() + ttl });
      return value;
    };

    let episodeNumber;
    try {
      episodeNumber = (await getEpisodeMap()).get(airDate);
    } catch {
      return save({ state: "unknown", airDate, episodeNumber: null, message: "We cannot check the episode schedule right now. Please try again." }, UNKNOWN_CACHE_MS);
    }

    if (!episodeNumber) {
      return save({ state: "unknown", airDate, episodeNumber: null, message: "We cannot confirm an episode for this date yet. Please try again." }, UNKNOWN_CACHE_MS);
    }

    const targetUrl = buildPlayDriveUrl(episodeNumber);
    let page;
    try {
      page = await fetchHtml(fetchImpl, targetUrl);
    } catch {
      return save({ state: "unknown", airDate, episodeNumber, message: "We cannot verify the latest episode right now. Please try again." }, UNKNOWN_CACHE_MS);
    }

    if (page.status === 404 || page.status === 410) {
      return save({ state: "not_available", airDate, episodeNumber, message: "Latest episode not available rn. Please check back later." }, STATUS_CACHE_MS);
    }
    if (!page.ok) {
      return save({ state: "unknown", airDate, episodeNumber, message: "We cannot verify the latest episode right now. Please try again." }, UNKNOWN_CACHE_MS);
    }

    const check = verifyPlayDrivePage({
      html: page.html, requestedUrl: targetUrl, finalUrl: page.finalUrl,
      expectedSeason: SEASON_NUMBER, expectedEpisode: episodeNumber
    });

    if (check.ok) {
      return save({ state: "available", airDate, episodeNumber, targetUrl, message: "Season 20, Episode " + episodeNumber + " is verified." }, STATUS_CACHE_MS);
    }

    if (["final_url_mismatch", "canonical_url_mismatch", "episode_metadata_mismatch"].includes(check.reason)) {
      return save({ state: "not_available", airDate, episodeNumber, message: "Latest episode not available rn. Please check back later." }, STATUS_CACHE_MS);
    }

    return save({ state: "unknown", airDate, episodeNumber, message: "We cannot verify the latest episode right now. Please try again." }, UNKNOWN_CACHE_MS);
  }

  return { getStatus };
}

const PUBLIC_ROOT = new URL("./public/", import.meta.url);
const securityHeaders = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'"
};

function send(res, code, type, body, extra = {}) {
  res.writeHead(code, { ...securityHeaders, "content-type": type, ...extra });
  res.end(body);
}

export function createAppServer({ statusService = createStatusService() } = {}) {
  return createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    if (req.method !== "GET") return send(res, 405, "application/json; charset=utf-8", JSON.stringify({ error: "Method not allowed" }), { allow: "GET" });

    if (url.pathname === "/health") return send(res, 200, "application/json; charset=utf-8", JSON.stringify({ status: "ok" }));

    if (url.pathname === "/" || url.pathname === "/favicon.svg") {
      try {
        const name = url.pathname === "/" ? "index.html" : "favicon.svg";
        const file = await readFile(new URL(name, PUBLIC_ROOT));
        return send(res, 200, name.endsWith(".svg") ? "image/svg+xml" : "text/html; charset=utf-8", file);
      } catch {
        return send(res, 404, "text/plain; charset=utf-8", "Not found");
      }
    }

    if (url.pathname === "/api/status") {
      try {
        return send(res, 200, "application/json; charset=utf-8", JSON.stringify(await statusService.getStatus()));
      } catch {
        return send(res, 200, "application/json; charset=utf-8", JSON.stringify({ state: "unknown", message: "We cannot verify the latest episode right now. Please try again." }));
      }
    }

    if (url.pathname === "/go") {
      try {
        const status = await statusService.getStatus();
        if (status.state === "available" && status.targetUrl) {
          return send(res, 302, "text/plain; charset=utf-8", "Redirecting to verified episode.", { location: status.targetUrl });
        }
        const message = status.state === "not_available"
          ? "Latest episode not available rn. Please check back later."
          : "We cannot verify the latest episode right now. Please try again.";
        return send(res, 503, "text/html; charset=utf-8", "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Episode unavailable · BB20</title><body style=\"margin:0;background:#0c0d10;color:#f5f3ef;font:16px system-ui;display:grid;min-height:100vh;place-items:center\"><main style=\"max-width:520px;padding:32px;text-align:center\"><p style=\"color:#c7a66b\">BIGG BOSS 20</p><h1>Episode not ready</h1><p>" + message + "</p><a style=\"color:#f5f3ef\" href=\"/\">Check again</a></main></body></html>");
      } catch {
        return send(res, 503, "text/plain; charset=utf-8", "We cannot verify the latest episode right now. Please try again.");
      }
    }

    return send(res, 404, "text/plain; charset=utf-8", "Not found");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT || 10000);
  createAppServer().listen(port, "0.0.0.0", () => console.log("BB20 Viewer listening on port " + port));
}
