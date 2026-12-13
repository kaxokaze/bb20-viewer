import test from "node:test";
import assert from "node:assert/strict";
import {
  EPISODE_GUIDE_URL,
  buildPlayDriveUrl,
  getTargetAirDate,
  parseEpisodeGuide,
  createStatusService,
  createAppServer
} from "../server.js";

const GUIDE = '<table>' +
  '<tr><td>S20E98</td><td><p>December 12, 2026</p></td></tr>' +
  '<tr><td>S20E99</td><td><p>December 13, 2026</p></td></tr>' +
  '<tr><td>S20E100</td><td><p>December 14, 2026</p></td></tr>' +
  '</table>';

function response(url, html, status = 200) {
  return { ok: status >= 200 && status < 300, status, url, text: async () => html };
}

test("target air date always uses the current calendar date in Asia/Kolkata", () => {
  assert.equal(getTargetAirDate(new Date("2026-12-13T00:30:00.000Z")), "2026-12-13");
  assert.equal(getTargetAirDate(new Date("2026-12-13T17:14:59.000Z")), "2026-12-13");
  assert.equal(getTargetAirDate(new Date("2026-12-13T17:15:00.000Z")), "2026-12-13");
  assert.equal(getTargetAirDate(new Date("2026-12-13T20:00:00.000Z")), "2026-12-14");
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

test("episode guide parser rejects conflicting entries for one date", () => {
  const conflict = '<table><tr><td>S20E99</td><td>December 13, 2026</td></tr>' +
    '<tr><td>S20E100</td><td>December 13, 2026</td></tr></table>';
  assert.throws(() => parseEpisodeGuide(conflict), /Conflicting episode entries/);
});

test("PlayDrive URL builder accepts only valid episode numbers", () => {
  assert.equal(buildPlayDriveUrl(99), "https://playdrive.vip/e/AQATj7UAAr667g/s-20/ep-99");
  assert.throws(() => buildPlayDriveUrl(0), /Invalid episode/);
  assert.throws(() => buildPlayDriveUrl("99"), /Invalid episode/);
});

test("status selects the scheduled episode even when PlayDrive is unavailable", async () => {
  let calls = 0;
  const fetchImpl = async url => {
    calls++;
    if (url !== EPISODE_GUIDE_URL) throw new Error("PlayDrive must not be checked");
    return response(url, GUIDE);
  };
  const service = createStatusService({
    fetchImpl,
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "ready");
  assert.equal(status.episodeNumber, 99);
  assert.equal(status.targetUrl, buildPlayDriveUrl(99));
  assert.equal(status.uploadChecked, false);
  assert.equal(calls, 1);
});

test("status selects today's scheduled episode before the old 10:45 PM boundary", async () => {
  const service = createStatusService({
    fetchImpl: async url => response(url, GUIDE),
    nowProvider: () => new Date("2026-12-13T17:14:59.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "ready");
  assert.equal(status.airDate, "2026-12-13");
  assert.equal(status.episodeNumber, 99);
});

test("status also selects today's scheduled episode after 10:45 PM", async () => {
  const service = createStatusService({
    fetchImpl: async url => response(url, GUIDE),
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.airDate, "2026-12-13");
  assert.equal(status.episodeNumber, 99);
});

test("no episode on the selected air date does not fall back to yesterday", async () => {
  const service = createStatusService({
    fetchImpl: async url => response(url, GUIDE),
    nowProvider: () => new Date("2026-12-15T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "unknown");
  assert.equal(status.episodeNumber, null);
  assert.equal(status.targetUrl, null);
});

test("schedule source failure returns an unknown state", async () => {
  const service = createStatusService({
    fetchImpl: async () => { throw new Error("network down"); },
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const status = await service.getStatus();
  assert.equal(status.state, "unknown");
  assert.equal(status.targetUrl, null);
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

test("loading the home page does not call the redirect route or select upload state", async () => {
  let statusCalls = 0;
  await withServer({ getStatus: async () => { statusCalls++; return { state: "ready" }; } }, async base => {
    const result = await fetch(base + "/");
    const html = await result.text();
    assert.equal(result.status, 200);
    assert.match(html, /WATCH EPISODE/);
    assert.match(html, /checkStatus\(\)/);
    assert.doesNotMatch(html, /window\.location\.assign/);
    assert.doesNotMatch(html, /redirectTimer/);
    assert.equal(statusCalls, 0);
  });
});

test("/api/status selects the episode but does not redirect", async () => {
  await withServer({
    getStatus: async () => ({
      state: "ready",
      airDate: "2026-12-13",
      episodeNumber: 99,
      targetUrl: buildPlayDriveUrl(99),
      uploadChecked: false
    })
  }, async base => {
    const result = await fetch(base + "/api/status");
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.state, "ready");
    assert.equal(data.episodeNumber, 99);
    assert.equal(data.uploadChecked, false);
    assert.equal(result.status, 200);
  });
});

test("/go redirects to the selected episode when explicitly requested, even if it is not uploaded", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  await withServer({
    getStatus: async () => ({ state: "ready", episodeNumber: 99, targetUrl, uploadChecked: false })
  }, async base => {
    const result = await fetch(base + "/go", { redirect: "manual" });
    assert.equal(result.status, 302);
    assert.equal(result.headers.get("location"), targetUrl);
  });
});

test("/go never redirects when the schedule has no episode", async () => {
  await withServer({
    getStatus: async () => ({ state: "unknown", targetUrl: null })
  }, async base => {
    const result = await fetch(base + "/go", { redirect: "manual" });
    assert.equal(result.status, 503);
    assert.equal(result.headers.get("location"), null);
  });
});

test("non-GET requests are rejected", async () => {
  await withServer({ getStatus: async () => ({ state: "unknown" }) }, async base => {
    const result = await fetch(base + "/go", { method: "POST" });
    assert.equal(result.status, 405);
  });
});
