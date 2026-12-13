# BB20 Viewer — Windows XP Inspired Premium UI Brief

## 1. Field-first declaration
- Field: television and entertainment episode discovery.
- Product: one focused Bigg Boss Season 20 episode selector and verified redirect.
- Audience: viewers who want the scheduled episode without an incorrect episode link.
- The interface should feel playful and nostalgic, but its main task must remain obvious.

## 2. Visual subject and scene match
- Literal subject: a compact desktop operating environment with one application window for an episode center.
- No unrelated Spline scene is needed. A literal Windows XP-like desktop is the subject itself.
- Create the wallpaper with CSS layers: blue sky, soft clouds, and green rolling hills. Do not copy the original Windows XP Bliss image.
- Build the application window, Start menu, title bar and taskbar with CSS. The controls are functional React elements.

## 3. Previous scenes used
- No Spline scenes have been used in this session.
- No external 3D scene is embedded in the site.

## 4. Structural DNA
- Chosen concept: **Product UI Slate**, expressed as a compact desktop shell.
- One main application window sits above a desktop wallpaper and taskbar.
- Do not turn the page into a large fake desktop with many irrelevant icons or apps.
- The app window is the focus. The Start menu and taskbar are supporting navigation.

## 5. Design reference pull
- **Holger Kleine — Windows XP Simulation**: use the clear desktop / taskbar / Start menu metaphor, but keep only one useful app. https://www.holgerkleine.com/fun/xp/index.html
- **XP.css**: use the classic title-bar, button, window and status-bar visual language. Do not copy its component styling without adapting it to a modern responsive layout. https://botoxparty.github.io/ XP.css
- **MitchIvin XP**: use an app-window experience with recognizable XP-era system details and a small number of meaningful launch actions. https://mitchivin.com/
- **Astro Windows XP theme**: use desktop icons, a Start menu and a taskbar as a cohesive shell, not as decorative isolated parts. https://astro.build/themes/details/windows-xp/
- **Microsoft Windows 11 design principles**: retain clear hierarchy, calm layout, useful layering, legible type and motion that responds to the user. https://learn.microsoft.com/en-us/windows/apps/design/design-principles
- The result blends XP Luna visual cues with current responsive and accessible interaction patterns. It does not copy any reference site's full layout.

## 6. Palette
- Desktop sky: `#4FA8E8`.
- Desktop cloud: `#F5FBFF`.
- Hill green: `#328B38`.
- XP title blue: `#1769D2`.
- Deep title edge: `#064CB6`.
- Start green: `#39A82A`.
- XP silver: `#ECE9D8`.
- Clean app surface: `#F7F8FB`.
- Body text: `#182638`.

## 7. Font system
- Primary UI: Tahoma, Segoe UI, Arial fallback.
- Use small labels only when they add useful metadata.
- Keep normal copy at a readable 11–14px scale for the desktop-style app. Increase touch targets on mobile.
- Do not use Instrument Serif or monospaced display type in this direction.

## 8. Navigation pattern
- Bottom-fixed XP taskbar.
- Green Start control opens a functional menu.
- One desktop shortcut opens or restores BB20 Viewer.
- The taskbar app button restores the app window after minimize or close.
- Window controls perform minimize, maximize / restore and close actions.

## 9. Brand voice
- Friendly, direct and clear.
- Use familiar desktop language, but do not use fake system errors or fake connection states.
- Do not claim that an episode is available until the exact destination has been checked.
- Do not use long marketing copy.

## 10. Structure
1. **Desktop wallpaper** — CSS sky, soft clouds and rolling hills. One shortcut sits in the upper-left corner.
2. **BB20 Viewer window** — blue XP-style title bar, working window controls, clean toolbar and silver frame.
3. **Task pane** — show identity, short instructions, schedule refresh and episode-guide link.
4. **Episode workspace** — large episode number, date, clear schedule state, Watch button and manual refresh.
5. **Window status bar** — schedule state, schedule source and season.
6. **Taskbar** — green Start button, running app button, clock and IST label.
7. **Start menu** — open app, refresh schedule, episode guide and current scheduled episode summary.

## 11. Copy hooks
- Window title: “BB20 Viewer”.
- Main heading: “Latest episode”.
- Supporting line: “Find the latest scheduled episode and open the correct one.”
- Primary action: “Watch episode EP###”.
- Safety line: “No auto-redirect · Opens only after you click Watch.”

## 12. Technical hooks
- `GET /api/status` selects the episode from the India schedule.
- `POST /api/watch` checks the exact PlayDrive episode.
- Redirect only when the exact scheduled episode is confirmed.
- Opening the website must never redirect automatically.
- Keep the schedule / upload logic unchanged.
- No player, iframe, media extraction or hosting.

## 13. Motion choreography
- Window: a short scale-and-position reveal on first open.
- Start menu: a short upward reveal from the taskbar.
- Controls: quick visual feedback for hover, press and focus.
- Disable motion when the user requests reduced motion.

## 14. Critical rules / banned moves
- Do not copy the original Windows XP Bliss wallpaper.
- Do not create extra fake applications, folders, files or decorative desktop icons.
- Do not use a cluttered full-screen desktop that makes the episode action hard to find.
- Keep the window controls functional.
- Keep the Start menu actions functional.
- Do not use the previous black / burgundy editorial theme.
- Do not change the India schedule or episode verification behaviour.

## 15. Render verification checkpoint
- Desktop capture: 1440×900. Check that the app window is centered, the title bar and controls are visible, and the taskbar does not cover the content.
- Mobile capture: 390×844. Check that the task pane, episode number, Watch action and taskbar fit without horizontal scrolling.
- Interaction: test Start menu, open shortcut, minimize, maximize / restore, close and restore from the taskbar.
- Function: page load calls only `/api/status`; Watch click calls `/api/watch`; wrong-episode verification must not redirect.
- Accessibility: test keyboard focus, Escape to close Start menu, readable contrast and reduced-motion behavior.
