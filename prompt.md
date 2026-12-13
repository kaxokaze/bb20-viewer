# BB20 Viewer — Premium UI Requirements

## Product purpose
A clean, fast episode page for Bigg Boss Season 20. It selects the scheduled episode for the current date in Asia/Kolkata and verifies the exact destination only after the user selects Watch.

## Visual identity
- Burgundy: #6D001A.
- Near-black: #0B0B0C.
- White: #FFFFFF.
- Soft neutral surfaces and thin borders.
- Use the custom BB20 mark and logo in /public.
- Use a system font stack. Avoid external font requests.
- Use clear text sizes and spacing. Prevent overlap and clipping.

## Layout
- Full-width responsive shell with centred content on large screens.
- Compact brand header with season and theme controls.
- Large page heading.
- One premium episode card with a burgundy feature panel and readable episode information.
- A compact three-step explanation.
- Footer with episode source, Instagram @arptshrma1 and GitHub kaxokaze.
- No horizontal scroll. Fit common desktop viewports. Mobile may scroll vertically when needed.

## Theme
- Light and dark modes.
- System mode is the default and follows prefers-color-scheme.
- Store explicit user choices in localStorage.
- Provide Auto / Light / Dark controls.
- Update theme-color metadata when the resolved theme changes.
- Respect reduced-motion preferences.

## Motion and loading
- Use the user-requested iOS-style LottieFiles spinner.
- Animation: https://lottiefiles.com/free-animation/ios-style-loading-spinner-kEXKD4ShHS
- Asset: https://assets-v2.lottiefiles.com/a/03cdc6e0-118b-11ee-bf08-07d88a941cbd/pGp5mr9M5I.lottie
- Player: @lottiefiles/dotlottie-wc web component.
- Reuse the animation for schedule loading, refresh, Watch verification and link feedback.
- Keep a CSS spinner fallback if the player or asset does not load.
- Add subtle reveal, hover, pressed and theme transition effects. Avoid excessive motion.

## Functional rules — preserve
- GET /api/status selects the episode using the date in Asia/Kolkata.
- Page load does not check PlayDrive or redirect.
- POST /api/watch checks the exact scheduled episode only after Watch is selected.
- Redirect only when PlayDrive confirms the same episode number.
- Do not redirect if the destination has another episode or cannot be confirmed.
- No player, iframe or media extraction.
- Refresh updates the schedule without checking PlayDrive.

## Quality
- Semantic headings and landmarks.
- Keyboard-visible focus.
- Real disabled states and accessible labels.
- aria-live for schedule and verification status.
- No horizontal overflow at 320px and above.
- Wrap long status text.
- Respect prefers-reduced-motion.

## Avoid
- Fake operating system or Windows desktop.
- Wiki sidebar, article tabs or browser chrome.
- Tiny text, clipped copy or overlapping elements.
- Generic filler sections and excessive cards.
