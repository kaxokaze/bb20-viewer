import test from "node:test";
import assert from "node:assert/strict";
import {
  EPISODE_GUIDE_URL,
  buildPlayDriveUrl,
  getTargetAirDate,
  parseEpisodeGuide,
  parsePlayDriveEpisodeNumber,
  checkPlayDriveEpisode,
  createStatusService,
  createAppServer
} from "../server.js";

const GUIDE = '<table>' +
  '<tr><td>S20E01</td><td><p>September 6, 2026</p></td></tr>' +
  '<tr><td>S20E02</td><td><p>September 7, 2026</p></td></tr>' +
  '<tr><td>S20E98</td><td><p>December 12, 2026</p></td></tr>' +
  '<tr><td>S20E99</td><td><p>December 13, 2026</p></td></tr>' +
  '<tr><td>S20E100</td><td><p>December 14, 2026</p></td></tr>' +
  '</table>';

function response(url, html, status = 200, finalUrl = url) {
  return { ok: status >= 200 && status < 300, status, url: finalUrl, text: async () => html };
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

test("episode guide includes the season archive from EP001", () => {
  const map = parseEpisodeGuide(GUIDE);
  assert.equal(map.get("2026-09-06"), 1);
  assert.equal(map.get("2026-09-07"), 2);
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

test("PlayDrive page parser reads the exact season episode from its title", () => {
  assert.equal(parsePlayDriveEpisodeNumber("<title>Bigg Boss S20E99: Episode 99 - HDHub4u</title>"), 99);
  assert.equal(parsePlayDriveEpisodeNumber("<title>Bigg Boss S20E98: Episode 98 - HDHub4u</title>"), 98);
  assert.equal(parsePlayDriveEpisodeNumber("<title>Embed domain only</title>"), null);
});

test("PlayDrive availability check accepts the exact requested episode", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  const result = await checkPlayDriveEpisode({
    episodeNumber: 99,
    targetUrl,
    fetchImpl: async (url, options) => {
      assert.equal(url, targetUrl);
      assert.equal(options.redirect, "follow");
      return response(url, "<title>Bigg Boss S20E99: Episode 99 - HDHub4u</title>");
    }
  });
  assert.equal(result.available, true);
  assert.equal(result.episodeNumber, 99);
  assert.equal(result.targetUrl, targetUrl);
});

test("PlayDrive availability check rejects EP99 when PlayDrive redirects to EP98", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  const result = await checkPlayDriveEpisode({
    episodeNumber: 99,
    targetUrl,
    fetchImpl: async url => response(
      url,
      "<title>Bigg Boss S20E98: Episode 98 - HDHub4u</title>",
      200,
      buildPlayDriveUrl(98)
    )
  });
  assert.equal(result.available, false);
  assert.equal(result.reason, "redirected-to-different-episode");
});

test("PlayDrive availability check rejects pages without clear episode identity", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  const result = await checkPlayDriveEpisode({
    episodeNumber: 99,
    targetUrl,
    fetchImpl: async url => response(url, "<title>Embed domain only</title>")
  });
  assert.equal(result.available, false);
  assert.equal(result.reason, "episode-not-confirmed");
});

test("status loading does not check PlayDrive before the Watch button is pressed", async () => {
  let calls = 0;
  const fetchImpl = async url => {
    calls++;
    if (url !== EPISODE_GUIDE_URL) throw new Error("PlayDrive must not be checked on page load");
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
  assert.equal(calls, 1);
});

test("season archive returns episodes in ascending order from EP001", async () => {
  const service = createStatusService({
    fetchImpl: async url => response(url, GUIDE),
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const episodes = await service.getEpisodes();
  assert.deepEqual(episodes.map(item => item.episodeNumber), [1, 2, 98, 99, 100]);
  assert.equal(episodes[0].airDate, "2026-09-06");
  assert.equal(episodes[0].targetUrl, buildPlayDriveUrl(1));
});

test("selected older episode is verified against its own PlayDrive URL", async () => {
  let checkedUrl = null;
  const service = createStatusService({
    fetchImpl: async url => {
      if (url === EPISODE_GUIDE_URL) return response(url, GUIDE);
      checkedUrl = url;
      return response(url, "<title>Bigg Boss S20E01: Episode 1 - HDHub4u</title>");
    },
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const result = await service.verifyEpisode(1);
  assert.equal(checkedUrl, buildPlayDriveUrl(1));
  assert.equal(result.available, true);
  assert.equal(result.episodeNumber, 1);
  assert.equal(result.airDate, "2026-09-06");
  assert.equal(result.targetUrl, buildPlayDriveUrl(1));
});

test("archive verification rejects an episode absent from the guide", async () => {
  const service = createStatusService({
    fetchImpl: async url => response(url, GUIDE),
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const result = await service.verifyEpisode(3);
  assert.equal(result.available, false);
  assert.equal(result.state, "not-found");
  assert.equal(result.targetUrl, null);
});

test("Watch verification rejects scheduled EP99 while PlayDrive still serves EP98", async () => {
  let calls = 0;
  const fetchImpl = async url => {
    calls++;
    if (url === EPISODE_GUIDE_URL) return response(url, GUIDE);
    return response(url, "<title>Bigg Boss S20E98: Episode 98 - HDHub4u</title>", 200, buildPlayDriveUrl(98));
  };
  const service = createStatusService({
    fetchImpl,
    nowProvider: () => new Date("2026-12-13T17:15:00.000Z"),
    useCache: false
  });
  const beforeClick = await service.getStatus();
  assert.equal(beforeClick.episodeNumber, 99);
  assert.equal(calls, 1);
  const afterClick = await service.verifyCurrentEpisode();
  assert.equal(afterClick.available, false);
  assert.equal(afterClick.episodeNumber, 99);
  assert.match(afterClick.message, /EP099 is not available right now/);
  assert.equal(calls, 4);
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
  await withServer({
    getStatus: async () => ({ state: "unknown" }),
    verifyCurrentEpisode: async () => ({ available: false })
  }, async base => {
    const result = await fetch(base + "/health");
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { status: "ok" });
  });
});

test("loading the home page serves the React app without checking or redirecting", async () => {
  let checks = 0;
  await withServer({
    getStatus: async () => ({ state: "ready" }),
    verifyCurrentEpisode: async () => { checks++; return { available: true }; }
  }, async base => {
    const result = await fetch(base + "/");
    const html = await result.text();
    assert.equal(result.status, 200);
    assert.match(html, /id="root"/);
    const script = html.match(/src="([^"]+)"/)?.[1];
    assert.ok(script, "the built React bundle must be linked");
    const bundleResponse = await fetch(base + script);
    assert.equal(bundleResponse.status, 200);
    const bundle = await bundleResponse.text();
    assert.ok(bundle.includes("/api/watch"));
    assert.ok(bundle.includes("Checking the selected episode"));
    assert.ok(bundle.includes("Switch to "));
    assert.ok(bundle.includes("bb20-theme"));
    assert.ok(html.includes('name="color-scheme" content="light dark"'));
    assert.equal(bundle.includes('window.location.assign("/go")'), false);
    assert.equal(checks, 0);
  });
});

test("/api/status selects the episode but does not check or redirect", async () => {
  let checks = 0;
  await withServer({
    getStatus: async () => ({
      state: "ready",
      airDate: "2026-12-13",
      episodeNumber: 99,
      targetUrl: buildPlayDriveUrl(99)
    }),
    verifyCurrentEpisode: async () => { checks++; return { available: true }; }
  }, async base => {
    const result = await fetch(base + "/api/status");
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.episodeNumber, 99);
    assert.equal(checks, 0);
  });
});

test("/api/episodes returns the archive in ascending episode order", async () => {
  await withServer({
    getStatus: async () => ({ state: "unknown" }),
    getEpisodes: async () => [
      { episodeNumber: 1, airDate: "2026-09-06" },
      { episodeNumber: 2, airDate: "2026-09-07" }
    ],
    verifyCurrentEpisode: async () => ({ available: false }),
    verifyEpisode: async () => ({ available: false })
  }, async base => {
    const result = await fetch(base + "/api/episodes");
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.firstEpisode, 1);
    assert.equal(data.lastEpisode, 2);
    assert.deepEqual(data.episodes.map(item => item.episodeNumber), [1, 2]);
  });
});

test("/api/watch verifies the episode number selected from the archive", async () => {
  await withServer({
    getStatus: async () => ({ state: "ready", episodeNumber: 99 }),
    verifyCurrentEpisode: async () => ({ available: false }),
    verifyEpisode: async number => ({
      available: true, state: "ready", episodeNumber: number,
      targetUrl: buildPlayDriveUrl(number)
    })
  }, async base => {
    const result = await fetch(base + "/api/watch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ episodeNumber: 1 })
    });
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.episodeNumber, 1);
    assert.equal(data.targetUrl, buildPlayDriveUrl(1));
  });
});

test("/api/watch returns available only after exact episode verification", async () => {
  await withServer({
    getStatus: async () => ({ state: "ready" }),
    verifyCurrentEpisode: async () => ({
      state: "ready",
      available: true,
      episodeNumber: 99,
      targetUrl: buildPlayDriveUrl(99)
    })
  }, async base => {
    const result = await fetch(base + "/api/watch", { method: "POST" });
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.available, true);
    assert.equal(data.episodeNumber, 99);
    assert.equal(data.targetUrl, buildPlayDriveUrl(99));
  });
});

test("/api/watch reports unavailable and does not provide a redirect URL", async () => {
  await withServer({
    getStatus: async () => ({ state: "ready" }),
    verifyCurrentEpisode: async () => ({
      state: "unavailable",
      available: false,
      episodeNumber: 99,
      targetUrl: null,
      message: "EP099 is not available right now. Please try again later."
    })
  }, async base => {
    const result = await fetch(base + "/api/watch", { method: "POST" });
    assert.equal(result.status, 409);
    const data = await result.json();
    assert.equal(data.available, false);
    assert.equal(data.targetUrl, null);
    assert.match(data.message, /EP099 is not available right now/);
  });
});

test("/go redirects only after the exact episode is verified", async () => {
  const targetUrl = buildPlayDriveUrl(99);
  await withServer({
    getStatus: async () => ({ state: "ready" }),
    verifyCurrentEpisode: async () => ({ available: true, episodeNumber: 99, targetUrl })
  }, async base => {
    const result = await fetch(base + "/go", { redirect: "manual" });
    assert.equal(result.status, 302);
    assert.equal(result.headers.get("location"), targetUrl);
  });
});

test("/go never redirects when PlayDrive returns a different episode", async () => {
  await withServer({
    getStatus: async () => ({ state: "ready" }),
    verifyCurrentEpisode: async () => ({
      available: false,
      episodeNumber: 99,
      targetUrl: null,
      message: "EP099 is not available right now."
    })
  }, async base => {
    const result = await fetch(base + "/go", { redirect: "manual" });
    assert.equal(result.status, 409);
    assert.equal(result.headers.get("location"), null);
    assert.match(await result.text(), /Episode not available right now/);
  });
});

test("non-GET requests are rejected except the Watch verification POST", async () => {
  await withServer({
    getStatus: async () => ({ state: "unknown" }),
    verifyCurrentEpisode: async () => ({ available: false })
  }, async base => {
    const result = await fetch(base + "/go", { method: "POST" });
    assert.equal(result.status, 405);
  });
});
