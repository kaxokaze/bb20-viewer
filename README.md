# BB20 Viewer

A simple personal redirect page for the latest **Bigg Boss Season 20** episode.

The app reads the episode air-date list from [TheTVDB](https://www.thetvdb.com/series/bigg-boss/seasons/official/20). It selects the scheduled episode using the **Asia/Kolkata** timezone. The selected air date changes at **10:45 PM IST**.

The app does not check whether PlayDrive has uploaded the episode. It builds the PlayDrive URL from the scheduled episode number. It redirects only when the user presses **WATCH EPISODE**.

## Run locally

Requirements: Node.js 20 or newer.

\`\`\`bash
npm install
npm test
npm start
\`\`\`

Open \`http://localhost:10000\`.

## Render

The included \`render.yaml\` defines the free Node.js web service. The service uses \`npm install\` to build, \`npm start\` to run, and \`/health\` for health checks.

## Behaviour

- Before 10:45 PM IST, select the previous calendar date's scheduled episode.
- At and after 10:45 PM IST, select the current date's scheduled episode.
- Load the selected episode number from TheTVDB season guide.
- Do not check PlayDrive upload status or page metadata.
- Do not redirect when the page loads.
- Redirect only after the user presses **WATCH EPISODE**.
- Do not fall back to yesterday if the selected date has no episode entry.
- If the schedule cannot be read, keep the Watch button disabled and show a retry option.

## Destination note

PlayDrive showed an \`Embed domain only\` restriction during a normal browser test. The app still opens the scheduled episode URL when the user presses **WATCH EPISODE**. PlayDrive may refuse to show the episode page.

## Tests

The test suite covers the IST switch boundary, date-to-episode parsing, malformed and conflicting schedule data, selecting an episode when PlayDrive is not checked, no previous-episode fallback, explicit redirects, no redirect on page load, HTTP health checks, and failure handling.
