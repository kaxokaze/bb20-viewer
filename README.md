# BB20 Viewer

A simple personal redirect page for the latest **Bigg Boss Season 20** episode.

The app reads the episode air-date list from [TheTVDB](https://www.thetvdb.com/series/bigg-boss/seasons/official/20). It selects the episode scheduled for the current calendar date in the **Asia/Kolkata** timezone.

The app does not check PlayDrive when the page loads. When the user presses **WATCH EPISODE**, it checks the exact destination URL and confirms the page belongs to the scheduled episode. It redirects only when the requested episode is confirmed. If PlayDrive redirects to an older episode or the episode identity cannot be confirmed, the site shows that the episode is not available right now.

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

- Select the current calendar date's scheduled episode at all times.
- Change the selected date at midnight in the Asia/Kolkata timezone.
- Load the selected episode number from TheTVDB season guide.
- Do not check PlayDrive when the page loads.
- When **WATCH EPISODE** is pressed, check the exact scheduled episode URL.
- Follow redirects during the check and reject the result if PlayDrive sends the request to a different episode.
- Confirm the returned page title or heading identifies the requested Season 20 episode.
- Redirect only after the exact episode is confirmed.
- If the episode is missing, the page redirects to an older episode, or its identity cannot be confirmed, show an unavailable message and do not redirect.
- Do not fall back to yesterday if the selected date has no episode entry.
- If the schedule cannot be read, keep the Watch button disabled and show a retry option.
- The user can press **WATCH EPISODE** again to repeat the availability check.

## Destination note

PlayDrive showed an \`Embed domain only\` restriction during a normal browser test. The app still opens the scheduled episode URL when the user presses **WATCH EPISODE**. PlayDrive may refuse to show the episode page.

## Tests

The test suite covers the IST switch boundary, date-to-episode parsing, malformed and conflicting schedule data, selecting an episode without checking PlayDrive on page load, exact PlayDrive episode verification, rejecting redirects to older episodes, no previous-episode fallback, explicit redirects, no redirect on page load, HTTP health checks, and failure handling.


## Visual design

The interface uses a restrained Berry Red and Icy Blue palette:

- Berry Red: `#C21121`
- Icy Blue: `#B3E6FB`

The layout is responsive and uses native HTML, CSS, and JavaScript. It has no front-end framework or third-party UI dependency. The Watch action still verifies the exact episode before redirecting.


## Visual design

- Black: `#000000`
- Burgundy: `#6D001A`
- White: `#FFFFFF`

The layout uses a black editorial panel, a burgundy season strip, and a white episode panel. The exact-episode Watch verification remains in place.


## Frontend

The interface is built with React and Vite. The Node.js server serves the production bundle from `dist/` and keeps the schedule and exact-episode verification APIs.

- `src/App.jsx` contains the episode interface and user actions.
- `src/styles.css` contains the Broadcast Slate visual system.
- `src/main.jsx` mounts the React application.
- `prompt.md` records the design brief and reference pull.

The page keeps the black, burgundy (`#6D001A`), and white brand palette. It checks the exact PlayDrive episode only when the user presses the Watch button.
