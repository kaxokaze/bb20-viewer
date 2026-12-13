import React, { useEffect, useMemo, useState } from "react";
import "./styles.css";

const GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";
const THEME_KEY = "bb20-theme";

function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readThemeOverride() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

function applyTheme(theme, override) {
  const root = document.documentElement;

  if (override) root.dataset.theme = override;
  else delete root.dataset.theme;

  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  if (schemeMeta) schemeMeta.content = override || "light dark";
  if (themeMeta) themeMeta.content = theme === "dark" ? "#151316" : "#fbfaf8";
}

function padEpisode(value) {
  return Number.isInteger(value) ? String(value).padStart(3, "0") : "—";
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M10 5l5 5-5 5" />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M11 4h5v5M16 4 8 12" />
      <path d="M14 11v4H5V6h4" />
    </svg>
  );
}

function ThemeIcon({ theme }) {
  return theme === "dark" ? (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 1.7v2M10 16.3v2M1.7 10h2M16.3 10h2M4.1 4.1l1.4 1.4m9 9 1.4 1.4m0-11.8-1.4 1.4m-9 9-1.4 1.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M16.8 12.3A7.2 7.2 0 0 1 7.7 3.2a7.2 7.2 0 1 0 9.1 9.1Z" />
    </svg>
  );
}

export default function App() {
  const [schedule, setSchedule] = useState({
    state: "loading",
    airDate: null,
    episodeNumber: null,
    message: "Loading the latest episode…"
  });
  const [episodes, setEpisodes] = useState([]);
  const [archiveLoading, setArchiveLoading] = useState(true);
  const [archiveError, setArchiveError] = useState("");
  const [selectedEpisode, setSelectedEpisode] = useState(null);
  const [watchResult, setWatchResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState("");
  const [themeOverride, setThemeOverride] = useState(readThemeOverride);
  const [theme, setTheme] = useState(() => readThemeOverride() || getSystemTheme());

  const currentNumber = schedule.episodeNumber;
  const activeNumber = selectedEpisode ?? currentNumber;
  const activeEpisode = episodes.find(item => item.episodeNumber === activeNumber);
  const activeDate = activeEpisode?.airDate ||
    (activeNumber === currentNumber ? schedule.airDate : null);
  const isCurrent = Number.isInteger(activeNumber) && activeNumber === currentNumber;
  const activeReady = Number.isInteger(activeNumber) && Boolean(activeDate);
  const episodeLabel = padEpisode(activeNumber);
  const unavailable = watchResult?.state === "unavailable";

  const archiveEpisodes = useMemo(() => {
    if (!Number.isInteger(currentNumber)) return episodes;
    return episodes.filter(item => item.episodeNumber < currentNumber);
  }, [episodes, currentNumber]);

  const filteredEpisodes = useMemo(() => {
    const query = archiveSearch.trim().toLowerCase();
    if (!query) return archiveEpisodes;

    const numberQuery = query.replace(/^ep(?:isode)?\s*/i, "");
    return archiveEpisodes.filter(item => {
      const number = padEpisode(item.episodeNumber);
      const date = formatDate(item.airDate).toLowerCase();
      return number.includes(numberQuery) ||
        ("episode " + number).includes(query) ||
        item.airDate.includes(query) ||
        date.includes(query);
    });
  }, [archiveEpisodes, archiveSearch]);

  useEffect(() => {
    refreshSchedule();
    loadArchive();
  }, []);

  useEffect(() => {
    applyTheme(theme, themeOverride);

    const syncTheme = () => {
      const saved = readThemeOverride();
      const nextTheme = saved || getSystemTheme();
      setThemeOverride(saved);
      setTheme(nextTheme);
      applyTheme(nextTheme, saved);
    };

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onStorage = event => {
      if (event.key === THEME_KEY || event.key === null) syncTheme();
    };

    media.addEventListener("change", syncTheme);
    window.addEventListener("storage", onStorage);

    return () => {
      media.removeEventListener("change", syncTheme);
      window.removeEventListener("storage", onStorage);
    };
  }, [theme, themeOverride]);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    const systemTheme = getSystemTheme();
    const nextOverride = nextTheme === systemTheme ? null : nextTheme;

    try {
      if (nextOverride) window.localStorage.setItem(THEME_KEY, nextOverride);
      else window.localStorage.removeItem(THEME_KEY);
    } catch {
      // The selected theme still applies for this visit when storage is blocked.
    }

    setThemeOverride(nextOverride);
    setTheme(nextTheme);
    applyTheme(nextTheme, nextOverride);
  }

  async function refreshSchedule(resetSelection = false) {
    setScheduleLoading(true);
    setWatchResult(null);

    try {
      const response = await fetch("/api/status", {
        cache: "no-store",
        headers: { accept: "application/json" }
      });
      if (!response.ok) throw new Error("Schedule request failed");

      const data = await response.json();
      const number = Number.isInteger(data.episodeNumber) ? data.episodeNumber : null;

      setSchedule({
        state: data.state === "ready" && number !== null ? "ready" : "unknown",
        airDate: data.airDate || null,
        episodeNumber: number,
        message: data.message || "The latest episode is not listed right now. Please try again."
      });

      if (number !== null) {
        setSelectedEpisode(current => resetSelection || current === null ? number : current);
      } else if (resetSelection) {
        setSelectedEpisode(null);
      }
    } catch {
      setSchedule({
        state: "unknown",
        airDate: null,
        episodeNumber: null,
        message: "We could not load the latest episode. Please try again."
      });
    } finally {
      setScheduleLoading(false);
    }
  }

  async function loadArchive() {
    setArchiveLoading(true);
    setArchiveError("");

    try {
      const response = await fetch("/api/episodes", {
        cache: "no-store",
        headers: { accept: "application/json" }
      });
      if (!response.ok) throw new Error("Archive request failed");

      const data = await response.json();
      if (!Array.isArray(data.episodes) || data.episodes.length === 0) {
        throw new Error("No episodes found");
      }

      setEpisodes(data.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber));
    } catch {
      setArchiveError("We could not load the episode list. Please try again.");
    } finally {
      setArchiveLoading(false);
    }
  }

  function toggleArchive() {
    if (!archiveOpen) setArchiveSearch("");
    setArchiveOpen(!archiveOpen);
  }

  function chooseEpisode(number) {
    setSelectedEpisode(number);
    setWatchResult(null);
    setArchiveOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function returnToLatest() {
    setSelectedEpisode(currentNumber);
    setWatchResult(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function verifyAndWatch() {
    if (checking || !activeReady) return;

    setChecking(true);
    setWatchResult(null);

    try {
      const response = await fetch("/api/watch", {
        method: "POST",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          accept: "application/json"
        },
        body: JSON.stringify({ episodeNumber: activeNumber })
      });
      const result = await response.json();

      if (
        response.ok &&
        result.available === true &&
        result.episodeNumber === activeNumber &&
        result.targetUrl
      ) {
        window.location.assign(result.targetUrl);
        return;
      }

      setWatchResult({
        state: "unavailable",
        message: result.message || "This episode is not available right now. Please try again."
      });
    } catch {
      setWatchResult({
        state: "unavailable",
        message: "We could not verify this episode. Please try again."
      });
    } finally {
      setChecking(false);
    }
  }

  const episodeStatus = checking
    ? "Checking the selected episode…"
    : unavailable
      ? watchResult.message
      : activeReady
        ? (isCurrent ? "Scheduled for " : "Originally aired ") + formatDate(activeDate)
        : scheduleLoading
          ? "Loading the latest episode…"
          : schedule.message;

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">Skip to content</a>

      <header className="site-header">
        <div className="header-inner">
          <a className="wordmark" href="/" aria-label="BB20 Viewer home">
            <span className="wordmark-main">BB20</span>
            <span className="wordmark-sub">VIEWER</span>
          </a>

          <div className="header-actions">
            <button
              className="theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              <ThemeIcon theme={theme} />
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            <button
              className="archive-nav"
              type="button"
              onClick={toggleArchive}
              aria-expanded={archiveOpen}
              aria-controls="archive-content"
            >
              <span>Episodes</span>
              <span className="archive-nav-count">
                {archiveLoading ? "—" : archiveEpisodes.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content" id="main">
        <section className="latest-section" aria-labelledby="episode-title">
          <p className="eyebrow">BIGG BOSS <span>/</span> SEASON 20</p>

          <div className="latest-layout">
            <div className="latest-copy">
              <p className="section-label">
                {isCurrent ? "LATEST SCHEDULED EPISODE" : "SELECTED EPISODE"}
              </p>
              <h1 id="episode-title">
                Episode <span>{episodeLabel}</span>
              </h1>
              <p className="episode-date">
                {activeDate ? formatDate(activeDate) : "Episode details are loading"}
              </p>
            </div>

            <div className="latest-actions">
              <button
                className="watch-button"
                type="button"
                onClick={verifyAndWatch}
                disabled={!activeReady || checking}
              >
                <span>{checking ? "Checking…" : isCurrent ? "Watch episode" : "Watch EP" + episodeLabel}</span>
                <ExternalIcon />
              </button>

              {isCurrent ? (
                <button
                  className="text-action"
                  type="button"
                  onClick={() => refreshSchedule(true)}
                  disabled={scheduleLoading || checking}
                >
                  {scheduleLoading ? "Refreshing…" : "Refresh episode"}
                </button>
              ) : (
                <button className="text-action" type="button" onClick={returnToLatest}>
                  Back to latest episode
                </button>
              )}
            </div>
          </div>

          <div className="episode-status" role="status" aria-live="polite">
            <span className={"status-dot" + (unavailable ? " is-error" : activeReady ? " is-ready" : "")} />
            <p>{episodeStatus}</p>
          </div>

          {unavailable && (
            <p className="error-note">
              The episode could not be confirmed at the source. No redirect was made.
            </p>
          )}
        </section>

        <section className="archive-section" id="episode-archive" aria-labelledby="archive-title">
          <div className="archive-heading">
            <div>
              <p className="section-label">THE SEASON</p>
              <h2 id="archive-title">Earlier episodes</h2>
              <p className="archive-description">Choose an episode from the beginning.</p>
            </div>

            <button
              className="browse-button"
              type="button"
              onClick={toggleArchive}
              aria-expanded={archiveOpen}
              aria-controls="archive-content"
            >
              {archiveOpen ? "Close list" : "Browse earlier episodes"}
              <span>{archiveLoading ? "—" : archiveEpisodes.length}</span>
              <ArrowIcon />
            </button>
          </div>

          <div className="archive-content" id="archive-content" hidden={!archiveOpen}>
              <div className="archive-tools">
                <label className="archive-search">
                  <span className="sr-only">Search by episode or date</span>
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="8.5" cy="8.5" r="5.5" />
                    <path d="m12.5 12.5 4 4" />
                  </svg>
                  <input
                    type="search"
                    value={archiveSearch}
                    onChange={event => setArchiveSearch(event.target.value)}
                    placeholder="Search episodes…"
                  />
                </label>
                <span className="archive-total" aria-live="polite">
                  {archiveLoading ? "Loading…" : archiveError ? "Unavailable" : filteredEpisodes.length + " shown"}
                </span>
              </div>

              {archiveLoading ? (
                <p className="archive-message">Loading the episode list…</p>
              ) : archiveError ? (
                <div className="archive-message archive-error">
                  <p>{archiveError}</p>
                  <button className="text-action" type="button" onClick={loadArchive}>Try again</button>
                </div>
              ) : filteredEpisodes.length > 0 ? (
                <div className="episode-list">
                  {filteredEpisodes.map(item => (
                    <button
                      key={item.episodeNumber}
                      type="button"
                      className={
                        "episode-row" +
                        (item.episodeNumber === activeNumber ? " is-selected" : "")
                      }
                      onClick={() => chooseEpisode(item.episodeNumber)}
                    >
                      <span className="episode-row-number">EP{padEpisode(item.episodeNumber)}</span>
                      <span className="episode-row-date">{formatDate(item.airDate)}</span>
                      {item.episodeNumber === currentNumber ? (
                        <span className="latest-tag">Latest</span>
                      ) : (
                        <ArrowIcon />
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="archive-message">No episodes match that search.</p>
              )}

              <p className="archive-footnote">Episodes are listed in order, starting with EP001.</p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p><strong>BB20 Viewer</strong><span>Unofficial fan project. Not affiliated with Bigg Boss.</span></p>
          <a href={GUIDE_URL} target="_blank" rel="noreferrer">
            Episode guide <ExternalIcon />
          </a>
        </div>
      </footer>
    </div>
  );
}
