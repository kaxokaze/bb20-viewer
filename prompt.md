# BB20 Viewer — XP + Old Wikipedia Hybrid Brief

## Product
- A one-purpose episode index for Bigg Boss Season 20.
- The main task: read the scheduled episode, then manually verify and open that exact episode.
- The site must stay a normal responsive website.

## Design idea
**Old Wikipedia information architecture + subtle Windows XP visual cues.**

Do not recreate a Windows desktop. Do not simulate an operating system.

## Wikipedia / early web cues
- White page canvas and light grey surrounding surface.
- Narrow, persistent left navigation column on desktop.
- Plain page title and readable article-like content.
- Small horizontal page tabs.
- Blue text links with familiar hover and visited/focus behavior.
- Thin grey rules and simple metadata tables.
- Compact text with clear heading hierarchy.
- One main article column and a small right infobox.

Historical grounding:
- MediaWiki's MonoBook skin appeared in 2004 and retained a sidebar, with page tabs as part of its navigation pattern: https://www.mediawiki.org/wiki/Reading/Web/Desktop_Improvements/Repository/A_History_of_Wiki_Skins
- Historical 2005 Wikipedia examples show the left navigation, article tabs, white page, blue links and thin borders: https://www.versionmuseum.com/history-of/wikipedia-website and https://commons.wikimedia.org/wiki/File:Wikipedia_frontpage_in_Monobook_rendered_by_Internet_Explorer_6.png

## Windows XP cues — use lightly
- XP blue as the small top accent and primary action colour.
- Pale blue active tabs and selected navigation state.
- A subtle silver/blue toolbar surface.
- A compact glossy highlight on the main button.
- Small tactile borders and restrained shadows.
- Do not use XP wallpaper, Start menu, desktop icons, taskbar, window controls or a fake application window.

Historical grounding:
- Microsoft's XP visual design guidelines describe simplicity, clear hierarchy, vivid blue accents and subtle tactile gradients: https://aresluna.org/ui-style-guides/Windows/Windows%20XP%20Visual%20Guidelines%20%282001%29/philosophy.htm

## Layout
1. Compact site header with BB20 Viewer identity and one source link.
2. Small article tabs: Article and About.
3. Left navigation sidebar: Latest episode, Episode details, How it works and episode guide.
4. Main article: Bigg Boss 20, short introduction, latest episode panel, source line and three-step explanation.
5. Right infobox: show, season, episode, date and timezone.
6. Compact footer.

On mobile, put the navigation links above the article and move the infobox below it. No horizontal scroll.

## Palette
- Page: #F6F8FA
- Paper: #FFFFFF
- XP blue: #1769C2
- Active pale blue: #E6F0FA
- XP border blue: #A7C8E8
- Text: #202122
- Muted text: #54595D
- Neutral border: #C8CCD1
- Silver surface: #F1F3F5
- Status green: #2F7D32

## Typography
- Arial / Helvetica for compact old-web readability.
- Georgia for article titles and section headings.
- Body text 12–14px with line-height 1.5–1.75.
- Do not use display fonts or oversized marketing typography.

## Functional requirements
- GET /api/status selects the scheduled episode for the current date in Asia/Kolkata.
- POST /api/watch checks PlayDrive only after the user selects the primary action.
- Redirect only when the destination confirms the same episode.
- If the destination points to an older episode or cannot be confirmed, keep the visitor on BB20 Viewer and show the unavailable status.
- No automatic redirect, video player, iframe or media extraction.
- Refresh button reloads the schedule.

## Avoid
- Fake Windows desktop, Start menu, taskbar, wallpaper or window chrome.
- Full-screen desktop simulators.
- Giant decorative episode typography.
- Generic SaaS cards and marketing landing-page blocks.
- Heavy gradients or glassmorphism.
- Too many controls or decorative icons.
