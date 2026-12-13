import test from "node:test";
import assert from "node:assert/strict";
import {
  EPISODE_GUIDE_URL,
  buildPlayDriveUrl,
  getTargetAirDate,
  parseEpisodeGuide,
  verifyPlayDrivePage,
  createStatusService,
  createAppServer
} from "../server.js";

const GUIDE = '<table><tr><td>S20E98</td><td><p>December 12, 2026</p></td></tr><tr><td>S20E99</td><td><p>December 13, 2026</p></td></tr><tr><td>S20E100</td><td><p>December 14, 2026</p></td></tr></table>';

function makePage(number, canonicalNumber = number) {
  const url = buildPlayDriveUrl(canonicalNumber);
  return '<html><head><title>Bigg Boss S20E' + number + ': Episode ' + number + '</title>' +
    '<meta property="og:title" content="Bigg Boss S20E' + number + ': Episode ' + number + '">' +
    '<link rel="canonical" href="' + url + '"></head><body>Season 20</body></html>';
}

function response(url, html, status = 200, finalUrl = url) {
  return { ok: status >= 200 && status < 300, status, url: finalUrl, text: async () => html };
}

test("date changes at exactly 10:45 PM in Asia/Kolkata", () => {
  assert.equal(getTargetAirDate(new Date("2026-12-13T17:14:59.000Z")), "2026-12-12");
  assert.equal(getTargetAirDate(new Date("2026-12-13T17:15:00.000Z")), "2026-12-13");
});

test("before the switch, including early morning, uses the previous air date", () => {
  assert.equal(getTargetAirDate(new Date("2026-12-13T00:30:00.000Z")), "2026-12-12");
});

test("episode guide parser maps air dates to episode numbers", () => {
  const map = parseEpisodeGuide(GUIDE);
  assert.equal(map.get("2026-12-12"), 98);
  assert.equal(map.get("2026-12-13"), 99);
  assert.equal(map.get("2026-12-14"), 100);
});

test("episode guide parser fails on empty or invalid data", () => {
  assert.throws(() => parseEpisodeGuide(""), /empty/i);
  assert.throws(() => parseEpisodeGuide("<table><tr><td>No data</td></tr></table>"), /No episode entries/);
});

test("PlayDrive URL builder accepts only valid episode numbers", () => {
  assert.equal(buildPlayDriveUrl(99), "https://playdrive.vip/e/AQATj7UAAr667g/s-20/ep-99");
  assert.throws(() => buildPlayDriveUrl(0), /Invalid episode/);
  assert.throws(() => buildPlayDriveUrl("99"), /Invalid episode/);
});

test("metadata verifier accepts an exact season, episode, final URL, and canonical URL", () => {
  const requestedUrl = buildPlayDriveUrl(99);
  const result = verifyPlayDrivePage({
    html: makePage(99),
    requestedUrl,
    finalUrl: requestedUrl,
    expectedSeason: 20,
    expectedEpisode: 99
  });
  assert.equal(result.ok, true);
  assert.equal(result.reason, "verified");
});

test("metadata verifier rejects the previous episode and wrong season", () => {
  const requestedUrl = buildPlayDriveUrl(99);
  const oldEpisode = verifyPlayDrivePage({
    html: makePage(98, 99), requestedUrl, finalUrl: requestedUrl, expectedEpisode: 99
  });
  assert.equal(oldEpisode.ok, false);
  assert.equal(oldEpisode.reason, "episode_metadata_mismatch");

  const wrongSeason = verifyPlayDrivePage({
    html: makePage(99).replaceAll("S20E99", "S19E99"),
    requestedUrl, finalUrl: requestedUrl, expectedEpisode: 99
  });
  assert.equal(wrongSeason.ok, false);
});

test("metadata verifier rejects a changed final URL and missing metadata", () => {
  const requestedUrl = buildPlayDriveUrl(99);
  const redirected = verifyPlayDrivePage({
    html: makePage(99), requestedUrl, finalUrl: buildPlayDriveUrl(98), expectedEpisode: 99
  });
  assert.equal(redirected.ok, false);
  assert.equal(redirected.reason, "final_url_mismatch");

  const blocked = verifyPlayDrivePage({
    html: "<html><head><title>Embed domain only</title></head><body>Embed domain only</body></html>",
    requestedUrl, finalUrl: requestedUrl, expectedEpisode: 99
  });
  assert.equal(blocked.ok, false);
});

test("status service marks an exact episode as available", async () => {
  const fetchImpl = async url => url === EPISODE_GUIDE_URL
    ? response(url, GUIDE)
    : response(url, makePage(99));
  const service = createStatusService({
    fetchImpl,
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "available");
  assert.equal(status.episodeNumber, 99);
  assert.equal(status.targetUrl, buildPlayDriveUrl(99));
});

test("status service blocks old episode metadata", async () => {
  const fetchImpl = async url => url === EPISODE_GUIDE_URL
    ? response(url, GUIDE)
    : response(url, makePage(98, 99));
  const service = createStatusService({
    fetchImpl,
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "not_available");
  assert.match(status.message, /Latest episode not available/);
  assert.equal(status.targetUrl, undefined);
});

test("status service fails closed when the schedule source is down", async () => {
  const service = createStatusService({
    fetchImpl: async () => { throw new Error("network down"); },
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "unknown");
  assert.equal(status.targetUrl, undefined);
});

test("status service does not fall back to yesterday when today's episode is absent", async () => {
  const fetchImpl = async url => response(url, GUIDE);
  const service = createStatusService({
    fetchImpl,
    nowProvider: () => new Date("2026-12-14T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "unknown");
  assert.equal(status.episodeNumber, null);
});

async function withServer(statusService, callback) {
  const server = createAppServer({ statusService });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    await callback(base);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test("health endpoint returns HTTP 200", async () => {
  await withServer({ getStatus: async () => ({ state: "unknown" }) }, async base => {
    const result = await fetch(base + "/health");
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { status: "ok" });
  });
});

test("/go redirects only when status is verified", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  await withServer({ getStatus: async () => ({ state: "available", targetUrl }) }, async base => {
    const result = await fetch(base + "/go", { redirect: "manual" });
    assert.equal(result.status, 302);
    assert.equal(result.headers.get("location"), targetUrl);
  });
});

test("/go never redirects for missing or unknown episodes", async () => {
  for (const state of ["not_available", "unknown"]) {
    await withServer({ getStatus: async () => ({ state }) }, async base => {
      const result = await fetch(base + "/go", { redirect: "manual" });
      assert.equal(result.status, 503);
      assert.equal(result.headers.get("location"), null);
    });
  }
});

test("home page is served successfully", async () => {
  await withServer({ getStatus: async () => ({ state: "unknown" }) }, async base => {
    const result = await fetch(base + "/");
    assert.equal(result.status, 200);
    assert.match(await result.text(), /Your episode/);
  });
});
