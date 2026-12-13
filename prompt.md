# BB20 Viewer — Premium Web Design Brief

## 1. Field-first declaration
- Field: entertainment and TV episode discovery.
- Product: a single-purpose Bigg Boss Season 20 episode selector and verified redirect.
- Audience: viewers who want the newest scheduled episode without being sent to an older one.
- The user task is small. The design must stay quiet and make the episode state and one action obvious.

## 2. Scene / subject match
- The literal visual subject is a broadcast monitor / episode playout slate.
- Spline search passes: direct `my.spline.design` topic search; Spline community camera and television tags; production-site iframe / viewer harvesting.
- The community search did not provide a verified, clearly relevant public embed URL for a Bigg Boss set or broadcast monitor. Do not guess a Spline slug.
- Use an original CSS perspective monitor. It literally represents the episode display. No unrelated 3D scene, stock image, or Three.js primitive model is used.
- Site ground: black `#000000`; monitor surface: white `#FFFFFF`; accent: burgundy `#6D001A`. The custom CSS object uses those same colors.

## 3. Previous scenes used
- No Spline scene URLs have been used in this session.
- No external Spline scene is embedded in this site.

## 4. Structural DNA
- Chosen concept: **Product UI Slate**.
- The page is the product interface itself, styled as a broadcast episode-selection slate.
- The main visual is a single, dimensional monitor containing the episode number, date, availability check and action. It is not a marketing landing-page section grid.

## 5. Design reference pull
- **Netflix Tudum** — use a clear story-first hierarchy and direct discovery language. Its public page groups shows, movies, trending stories and spotlights. Typography and brand colors are custom and are not copied. URL: https://www.netflix.com/tudum
- **MUBI** — use the separation between the primary watch experience and the editorial Notebook. The homepage leads with “Now Showing” and keeps its editorial magazine as a separate destination. MUBI's measured type family is reported as Riforma. URL: https://mubi.com/
- **The Criterion Collection** — borrow its catalog vocabulary: Current, All Films, New Releases, Coming Soon, essays and daily editorial. Its exact font is not asserted here because it was not confirmed in the captured page. URL: https://www.criterion.com/
- **Letterboxd** — borrow legible watch-related metadata and a clear hierarchy between title, activity and date. Independent live-page analysis reports GraphikWeb and TiemposTextWeb; the green brand palette is not adopted. URL: https://letterboxd.com/
- **A24** — borrow large, confident title typography and a restrained content surface. Independent live-page analysis reports neueMontreal and neueMontrealMono, with white and charcoal as main colors. URL: https://a24films.com/
- The result combines those patterns without copying brand marks, proprietary font files, artwork or page layouts.

## 6. Palette
- Ground: `#000000` — black.
- Main panel: `#FFFFFF` — white.
- Primary accent: `#6D001A` — burgundy.
- Raised black: `#101010` — monitor housing.
- Secondary text: `#A7A29E` — readable muted text on black.
- Divider: `#DFDDDA` — subtle line on light surfaces.

## 7. Font system
- Display: Instrument Serif.
- Body and controls: Instrument Sans.
- Metadata and episode labels: IBM Plex Mono.
- Do not use Inter, Poppins, Montserrat, Raleway, Space Grotesk or Outfit as primary fonts.
- Load only the font families and weights used by the page. Provide local system fallbacks.

## 8. Navigation pattern
- Use a compact status-bar masthead with a wordmark, a small live pip, and region/year metadata.
- Do not use a conventional marketing navigation menu.
- Keep the episode guide as a small source link in the footer.

## 9. Brand voice
- Be direct, calm and factual.
- Say what is scheduled and what has been verified.
- Do not promise that an episode is available before PlayDrive confirms the exact episode.
- Avoid hype, filler, slang and fake live claims.

## 10. Structure
1. **Status masthead** — BB20 wordmark, daily index label, India / IST and year. Height about 76px.
2. **Broadcast slate** — left title and explanation; right CSS-perspective monitor. The monitor contains the dynamic episode number, air date, status, one primary action and one refresh action.
3. **Sequence line** — compact schedule / verify / open labels below the monitor.
4. **Footer** — short non-affiliation note and TheTVDB guide link.

## 11. Copy hooks
- Hero: “THE RIGHT EPISODE.”
- Support line: “Today's scheduled episode, checked against the destination before it opens.”
- Button: “VERIFY & WATCH EP###”
- Unavailable state: “EP### is not available right now. Please try again later.”

## 12. Technical hooks
- `GET /api/status` supplies the India schedule date and episode number.
- `POST /api/watch` verifies the exact PlayDrive destination.
- Open the destination only when the server confirms the requested episode.
- Keep the schedule selection independent from the upload check.
- Do not add a player, iframe or media extraction.

## 13. Motion choreography
- Hero: use a horizontal clip-path reveal on the monitor, not a fade-up.
- Depth: use a small pointer-driven CSS perspective shift on the monitor. Disable it for reduced-motion users and touch layouts.
- Micro-interaction: the burgundy action arrow moves a few pixels on hover; focus states remain visible.
- A thin top progress line tracks page scroll.

## 14. Critical rules / banned moves
- Do not change the schedule mapping or exact-episode verification logic.
- Do not redirect on page load.
- Do not open an older episode when PlayDrive redirects to it.
- Do not use unrelated 3D, stock imagery, fake show artwork, gradient meshes, icon cards or a generic three-column feature grid.
- Do not add extra sections that compete with the Watch action.
- Keep the supplied black, burgundy and white palette.

## 15. Render verification checkpoint
- Desktop: capture at 1440×900. Confirm the monitor is fully visible, proportional and not cropped. Confirm the white episode display has strong contrast and the burgundy action is clear.
- Mobile: capture at 390×844. Confirm the monitor is unrotated, fills the available width, and the Watch and refresh actions remain visible.
- Functional check: page load calls only `/api/status`; pressing Watch calls `/api/watch`; an EP099-to-EP098 redirect must keep the user on BB20 and show the unavailable state.
- Accessibility: tab through the links and buttons, verify focus indicators, readable text and reduced-motion behavior.
