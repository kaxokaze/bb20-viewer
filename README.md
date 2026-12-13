# BB20 Viewer

A small personal redirect page for the latest **Bigg Boss Season 20** episode.

The app reads the episode air-date list from [TheTVDB](https://www.thetvdb.com/series/bigg-boss/seasons/official/20). It switches to the current air date at **10:45 PM Asia/Kolkata**.

Before it redirects, the server checks the PlayDrive response. The final URL, canonical URL, season number, and episode number must all match. A mismatch never redirects. The app does not play, embed, download, or store video.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm test
npm start
```

Open `http://localhost:10000`.

## Render

The included `render.yaml` defines a free Node.js web service. In Render, create a new Blueprint from this repository and review the service plan before applying it. Render uses `npm install` to build, `npm start` to run, and `/health` for health checks.

## Behaviour

- Before 10:45 PM IST, use the previous calendar date.
- At and after 10:45 PM IST, use the current calendar date.
- Fetch the matching episode number from the season episode guide.
- Verify the PlayDrive page metadata before redirecting.
- Show `Latest episode not available rn. Please check back later.` when the page clearly points to another episode or returns 404/410.
- Show a separate retry message when the upstream check fails or metadata is missing.
- Never fall back to yesterday's episode.

## Important destination limitation

PlayDrive returned an `Embed domain only` page in a normal browser test during development. Its server-side metadata check also returned EP98 metadata for EP99 and EP100 requests. This app blocks those mismatches, but a successful metadata check does not guarantee that PlayDrive will allow a direct browser visit. Confirm this behaviour with a real browser after deployment.

## Tests

The test suite covers the IST switch boundary, date-to-episode parsing, malformed schedule data, exact metadata matching, wrong season/episode values, redirected URLs, unavailable responses, upstream failures, no previous-episode fallback, HTTP health checks, and redirect safety.
