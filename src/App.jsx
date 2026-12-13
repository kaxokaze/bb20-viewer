import React, { useEffect, useState } from "react";
import "./styles.css";

const EPISODE_GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";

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

function paddedEpisode(value) {
  return Number.isInteger(value) ? String(value).padStart(3, "0") : "—";
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M16 7.5A6.5 6.5 0 0 0 4.6 5.2L3.2 7M3.2 7V3.8M3.2 7h3.2M4 12.5a6.5 6.5 0 0 0 11.4 2.3l1.4-1.8M16.8 13v3.2M16.8 13h-3.2" />
    </svg>
  );
}

export default function App() {
  const [episode, setEpisode] = useState({
    state: "loading",
    airDate: null,
    episodeNumber: null,
    targetUrl: null,
    message: "Reading today's schedule."
  });
  const [watchResult, setWatchResult] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [loadingSchedule, setLoadingSchedule] = useState(true);

  const episodeNumber = paddedEpisode(episode.episodeNumber);
  const scheduleDate = formatDate(episode.airDate);
  const episodeReady = episode.state === "ready" && Number.isInteger(episode.episodeNumber);
  const unavailable = watchResult?.state === "unavailable";

  useEffect(() => {
    refreshSchedule();
  }, []);

  async function refreshSchedule() {
    setLoadingSchedule(true);
    setWatchResult(null);
    setEpisode(current => ({
      ...current,
      state: "loading",
      message: "Reading today's schedule."
    }));

    try {
      const response = await fetch("/api/status", {
        cache: "no-store",
        headers: { accept: "application/json" }
      });
      if (!response.ok) throw new Error("Schedule request failed");
      const data = await response.json();

      setEpisode({
        state: data.state === "ready" && Number.isInteger(data.episodeNumber) ? "ready" : "unknown",
        airDate: data.airDate || null,
        episodeNumber: Number.isInteger(data.episodeNumber) ? data.episodeNumber : null,
        targetUrl: data.targetUrl || null,
        message: data.message || "We cannot load the episode schedule right now."
      });
    } catch {
      setEpisode({
        state: "unknown",
        airDate: null,
        episodeNumber: null,
        targetUrl: null,
        message: "We cannot load the episode schedule right now. Please try again."
      });
    } finally {
      setLoadingSchedule(false);
    }
  }

  async function verifyAndWatch() {
    if (checkingAvailability || loadingSchedule || !episodeReady) return;

    setCheckingAvailability(true);
    setWatchResult(null);

    try {
      const response = await fetch("/api/watch", {
        method: "POST",
        cache: "no-store",
        headers: { accept: "application/json" }
      });
      const result = await response.json();

      if (response.ok && result.available === true && result.targetUrl) {
        setWatchResult({
          state: "available",
          message: result.message || "The exact episode is confirmed. Opening now."
        });
        window.location.assign(result.targetUrl);
        return;
      }

      setWatchResult({
        state: "unavailable",
        message: result.message ||
          "EP" + episodeNumber + " is not available right now. Please try again later."
      });
    } catch {
      setWatchResult({
        state: "unavailable",
        message: "We could not verify EP" + episodeNumber + " right now. Please try again."
      });
    } finally {
      setCheckingAvailability(false);
    }
  }

  const stateLabel = loadingSchedule
    ? "Loading schedule"
    : checkingAvailability
      ? "Verifying episode"
      : unavailable
        ? "Episode not available"
        : episodeReady
          ? "Scheduled"
          : "Schedule unavailable";

  const stateMessage = loadingSchedule
    ? "Checking the episode list for India."
    : checkingAvailability
      ? "Checking that the destination contains episode " + episodeNumber + "."
      : unavailable
        ? watchResult.message
        : episodeReady
          ? "Episode " + episodeNumber + " is listed for " + scheduleDate + ". The destination is checked when you select Watch."
          : episode.message;

  const watchLabel = loadingSchedule
    ? "Loading schedule"
    : checkingAvailability
      ? "Checking episode " + episodeNumber
      : !episodeReady
        ? "Episode not listed"
        : unavailable
          ? "Check episode " + episodeNumber + " again"
          : "Verify & watch episode " + episodeNumber;

  return (
    <div className="wiki-site">
      <div className="top-accent" aria-hidden="true" />

      <header className="site-header">
        <div className="header-inner">
          <a className="site-brand" href="/" aria-label="BB20 Viewer home">
            <span className="brand-mark" aria-hidden="true">BB</span>
            <span className="brand-copy">
              <strong>BB20 Viewer</strong>
              <small>The episode index</small>
            </span>
          </a>

          <div className="header-tools">
            <span className="region-label">India · IST</span>
            <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">Episode guide <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </header>

      <div className="page-tabs-wrap">
        <div className="page-tabs">
          <a className="tab-active" href="#current-episode">Article</a>
          <a href="#how-it-works">About</a>
        </div>
        <div className="page-tools">
          <span>BIGG BOSS / SEASON 20</span>
        </div>
      </div>

      <div className="page-layout">
        <aside className="sidebar" aria-label="Site navigation">
          <section className="sidebar-section">
            <h2>Navigation</h2>
            <nav>
              <a className="sidebar-link sidebar-link-active" href="#current-episode">Latest episode</a>
              <a className="sidebar-link" href="#episode-details">Episode details</a>
              <a className="sidebar-link" href="#how-it-works">How it works</a>
              <a className="sidebar-link" href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">
                TheTVDB guide <span>↗</span>
              </a>
            </nav>
          </section>

          <section className="sidebar-section sidebar-about">
            <h2>About BB20 Viewer</h2>
            <p>A simple index for the latest scheduled Bigg Boss 20 episode.</p>
          </section>

          <div className="sidebar-note">
            <span className="note-mark">i</span>
            <p>We check the destination before opening an episode.</p>
          </div>
        </aside>

        <main className="article">
          <div className="article-kicker">EPISODE INDEX <span>·</span> INDIA</div>
          <div className="article-title-row">
            <div>
              <h1>Bigg Boss 20</h1>
              <p className="article-subtitle">Latest scheduled episode</p>
            </div>
            <span className="article-season">SEASON 20</span>
          </div>

          <p className="article-intro">
            This page follows the official episode schedule. It selects the episode listed for today's date in India.
            The destination is checked only when you choose to watch.
          </p>

          <section className="article-section" id="current-episode">
            <div className="section-title-row">
              <h2>Latest episode</h2>
              <span className="section-reference">Current schedule</span>
            </div>

            <div className="episode-box">
              <div className="episode-box-heading">
                <span>Scheduled episode</span>
                <span className={"schedule-status " + (episodeReady ? "status-scheduled" : "status-pending")}>
                  <i />
                  {loadingSchedule ? "Loading" : episodeReady ? "On schedule" : "Waiting"}
                </span>
              </div>

              <div className="episode-box-body">
                <div className="episode-number-block">
                  <span className="episode-prefix">EP</span>
                  <strong aria-live="polite" aria-atomic="true">{episodeNumber}</strong>
                </div>

                <div className="episode-data">
                  <div className="data-row">
                    <span>Air date</span>
                    <strong>{episode.airDate ? scheduleDate : "Waiting for schedule"}</strong>
                  </div>
                  <div className="data-row">
                    <span>Season</span>
                    <strong>20</strong>
                  </div>
                  <div className="data-row">
                    <span>Region</span>
                    <strong>India · IST</strong>
                  </div>
                </div>
              </div>

              <div className={"availability-note " + (unavailable ? "availability-unavailable" : "")} role="status" aria-live="polite">
                <span className="availability-icon" aria-hidden="true">{unavailable ? "!" : episodeReady ? "✓" : "i"}</span>
                <div>
                  <strong>{stateLabel}</strong>
                  <p>{stateMessage}</p>
                </div>
              </div>

              <div className="episode-actions">
                <button
                  className="watch-button"
                  type="button"
                  onClick={verifyAndWatch}
                  disabled={loadingSchedule || checkingAvailability || !episodeReady}
                  aria-disabled={loadingSchedule || checkingAvailability || !episodeReady}
                >
                  <span className="watch-icon" aria-hidden="true">▶</span>
                  {watchLabel}
                  <span className="watch-arrow" aria-hidden="true">↗</span>
                </button>
                <button
                  className="refresh-button"
                  type="button"
                  onClick={refreshSchedule}
                  disabled={loadingSchedule || checkingAvailability}
                >
                  <RefreshIcon />
                  <span>Refresh</span>
                </button>
              </div>

              <p className="episode-footnote">No automatic redirect. The episode opens only after you select Watch.</p>
            </div>

            <p className="source-line">
              Schedule source: <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">TheTVDB — Bigg Boss, Season 20</a>.
            </p>
          </section>

          <section className="article-section how-section" id="how-it-works">
            <h2>How it works</h2>
            <ol className="how-list">
              <li><strong>Select.</strong> We find the episode scheduled for today's date in India.</li>
              <li><strong>Verify.</strong> When you select Watch, we check that the destination contains the same episode.</li>
              <li><strong>Open.</strong> We redirect only when the episode number matches. If it does not match, you stay on this page.</li>
            </ol>
          </section>

          <footer className="article-footer">
            <span>BB20 Viewer</span>
            <span>Unofficial fan-made utility · Not affiliated with the show.</span>
          </footer>
        </main>

        <aside className="right-column" aria-label="Episode information">
          <section className="info-box" id="episode-details">
            <h2>Episode details</h2>
            <div className="info-table">
              <div><span>Show</span><strong>Bigg Boss</strong></div>
              <div><span>Season</span><strong>20</strong></div>
              <div><span>Episode</span><strong>{episodeNumber}</strong></div>
              <div><span>Air date</span><strong>{episode.airDate ? scheduleDate : "—"}</strong></div>
              <div><span>Timezone</span><strong>Asia/Kolkata</strong></div>
            </div>
          </section>

          <section className="info-box source-box">
            <h2>Source</h2>
            <p>The episode number comes from the published season schedule.</p>
            <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">Open TheTVDB guide ↗</a>
          </section>
        </aside>
      </div>

      <footer className="site-footer">
        <span>BB20 Viewer</span>
        <span>Simple episode index</span>
        <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">TheTVDB ↗</a>
      </footer>
    </div>
  );
}
