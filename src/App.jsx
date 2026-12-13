import React, { useEffect, useState } from "react";
import "./styles.css";

const EPISODE_GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const parts = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)));
}

function getClock() {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Kolkata"
  }).format(new Date());
}

function episodeText(value) {
  return Number.isInteger(value) ? String(value).padStart(3, "0") : "—";
}

function MonitorIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="3.2" width="19" height="13.2" rx="1.5" />
      <path d="M9 20.5h6M12 16.5v4" />
      <path d="M5 6h14v7.5H5z" className="monitor-icon-screen" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M16 7.5A6.5 6.5 0 0 0 4.6 5.2L3.2 7M3.2 7V3.8M3.2 7h3.2M4 12.5a6.5 6.5 0 0 0 11.4 2.3l1.4-1.8M16.8 13v3.2M16.8 13h-3.2" />
    </svg>
  );
}

function WindowsMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M2 6.1 14.3 4.4v10.1H2z" />
      <path d="M16 4.2 30 2v12.5H16z" />
      <path d="M2 16h12.3v10.1L2 24.4z" />
      <path d="M16 16h14v12.6l-14-2z" />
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
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [windowMode, setWindowMode] = useState("normal");
  const [clock, setClock] = useState(getClock());

  const episodeLabel = episodeText(episode.episodeNumber);
  const scheduledDate = formatDate(episode.airDate);
  const windowVisible = windowMode === "normal" || windowMode === "maximized";

  useEffect(() => {
    refreshSchedule();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getClock()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!startMenuOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === "Escape") setStartMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [startMenuOpen]);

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
    if (checkingAvailability || loadingSchedule || episode.state !== "ready" || !episode.episodeNumber) return;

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
        setWatchResult({ state: "available", message: result.message || "Exact episode confirmed. Opening now." });
        window.location.assign(result.targetUrl);
        return;
      }

      setWatchResult({
        state: "unavailable",
        message: result.message || "EP" + episodeLabel + " is not available right now. Please try again later."
      });
    } catch {
      setWatchResult({
        state: "unavailable",
        message: "We could not verify EP" + episodeLabel + " right now. Please try again."
      });
    } finally {
      setCheckingAvailability(false);
    }
  }

  function openWindow() {
    setWindowMode("normal");
    setStartMenuOpen(false);
  }

  function refreshFromMenu() {
    setStartMenuOpen(false);
    refreshSchedule();
  }

  const isUnavailable = watchResult?.state === "unavailable";
  const statusLabel = loadingSchedule
    ? "CHECKING THE SCHEDULE"
    : checkingAvailability
      ? "VERIFYING EPISODE"
      : isUnavailable
        ? "EPISODE NOT AVAILABLE"
        : episode.state === "ready"
          ? "SCHEDULED FOR TODAY"
          : "SCHEDULE NOT AVAILABLE";

  const statusMessage = loadingSchedule
    ? "Getting the scheduled episode for India."
    : checkingAvailability
      ? "Checking that the destination contains EP" + episodeLabel + "."
      : isUnavailable
        ? watchResult.message
        : episode.state === "ready"
          ? "This is the episode listed for " + scheduledDate + ". We check the exact destination only after you press Watch."
          : episode.message;

  const buttonLabel = loadingSchedule
    ? "Loading schedule"
    : checkingAvailability
      ? "Checking episode " + episodeLabel
      : episode.state !== "ready"
        ? "Episode not listed"
        : isUnavailable
          ? "Try episode " + episodeLabel + " again"
          : "Watch episode " + episodeLabel;

  return (
    <div className="desktop">
      <div className="desktop-wallpaper" aria-hidden="true">
        <div className="wallpaper-sun" />
        <div className="wallpaper-cloud cloud-one" />
        <div className="wallpaper-cloud cloud-two" />
        <div className="wallpaper-hill hill-distant" />
        <div className="wallpaper-hill hill-middle" />
        <div className="wallpaper-hill hill-front" />
        <div className="wallpaper-grain" />
      </div>

      <div className="desktop-topline">
        <span className="desktop-edition">BB20 DESKTOP</span>
        <span className="desktop-region">INDIA STANDARD TIME</span>
      </div>

      <button className="desktop-shortcut" type="button" onClick={openWindow} aria-label="Open BB20 Viewer">
        <span className="shortcut-icon"><MonitorIcon /></span>
        <span>BB20 Viewer</span>
      </button>

      {windowVisible && (
        <main className={"app-window " + (windowMode === "maximized" ? "window-maximized" : "")}>
          <header className="xp-titlebar">
            <div className="window-title">
              <span className="window-app-icon"><MonitorIcon /></span>
              <span>BB20 Viewer</span>
            </div>
            <div className="window-controls" aria-label="Window controls">
              <button type="button" className="window-control minimize-control" onClick={() => setWindowMode("minimized")} aria-label="Minimize window" title="Minimize">
                <span />
              </button>
              <button
                type="button"
                className="window-control maximize-control"
                onClick={() => setWindowMode(current => current === "maximized" ? "normal" : "maximized")}
                aria-label={windowMode === "maximized" ? "Restore window" : "Maximize window"}
                title={windowMode === "maximized" ? "Restore" : "Maximize"}
              >
                <span />
              </button>
              <button type="button" className="window-control close-control" onClick={() => setWindowMode("closed")} aria-label="Close window" title="Close">
                <span />
              </button>
            </div>
          </header>

          <div className="window-toolbar">
            <div className="toolbar-breadcrumb">
              <span>Episode Center</span>
              <span className="breadcrumb-chevron">›</span>
              <strong>Season 20</strong>
            </div>
            <div className="toolbar-meta"><span className="toolbar-led" /> DAILY SCHEDULE</div>
          </div>

          <div className="window-content">
            <aside className="task-pane">
              <div className="task-pane-heading">
                <span className="task-pane-icon"><MonitorIcon /></span>
                <div>
                  <strong>Bigg Boss</strong>
                  <small>SEASON 20</small>
                </div>
              </div>
              <div className="task-pane-copy">
                <h1>Welcome to BB20 Viewer</h1>
                <p>Find the latest scheduled episode and open the correct one.</p>
              </div>
              <div className="task-pane-links">
                <button type="button" onClick={refreshSchedule} disabled={loadingSchedule || checkingAvailability}>
                  <span className="task-link-icon"><RefreshIcon /></span>
                  Refresh schedule
                </button>
                <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer">
                  <span className="task-link-icon guide-icon">▤</span>
                  View episode guide
                  <span className="external-mark">↗</span>
                </a>
              </div>
              <div className="task-pane-tip">
                <span className="tip-bulb" aria-hidden="true">i</span>
                <p>We check the exact episode before we open it.</p>
              </div>
            </aside>

            <section className="episode-workspace" aria-label="Scheduled episode">
              <div className="workspace-heading">
                <div>
                  <p className="workspace-kicker">YOUR DAILY EPISODE</p>
                  <h2>Latest episode</h2>
                </div>
                <span className="season-chip">SEASON 20</span>
              </div>

              <div className="episode-card">
                <div className="episode-card-top">
                  <span className="episode-card-label">SCHEDULED EPISODE</span>
                  <span className={"schedule-badge " + (episode.state === "ready" ? "badge-ready" : "badge-pending")}>
                    <span className="badge-dot" />
                    {loadingSchedule ? "LOADING" : episode.state === "ready" ? "ON THE SCHEDULE" : "WAITING"}
                  </span>
                </div>

                <div className="episode-number-area">
                  <span className="episode-prefix">EP</span>
                  <strong className="episode-number" aria-live="polite" aria-atomic="true">{episodeLabel}</strong>
                  <span className="episode-watermark" aria-hidden="true">20</span>
                </div>

                <div className="episode-meta-row">
                  <div className="episode-date">
                    <span className="meta-label">SCHEDULE DATE</span>
                    <strong>{episode.airDate ? scheduledDate : "Waiting for schedule"}</strong>
                  </div>
                  <div className="episode-season">
                    <span className="meta-label">SHOW</span>
                    <strong>Bigg Boss · S20</strong>
                  </div>
                </div>

                <div className={"episode-status " + (isUnavailable ? "status-unavailable" : "")}>
                  <span className="status-icon" aria-hidden="true">{isUnavailable ? "!" : episode.state === "ready" && !checkingAvailability ? "✓" : "…"}</span>
                  <div>
                    <strong aria-live="polite">{statusLabel}</strong>
                    <p aria-live="polite">{statusMessage}</p>
                  </div>
                </div>

                <div className="episode-actions">
                  <button
                    className="watch-button"
                    type="button"
                    onClick={verifyAndWatch}
                    disabled={loadingSchedule || checkingAvailability || episode.state !== "ready"}
                    aria-disabled={loadingSchedule || checkingAvailability || episode.state !== "ready"}
                  >
                    <span className="watch-play" aria-hidden="true">▶</span>
                    <span>{buttonLabel}</span>
                    <span className="watch-arrow" aria-hidden="true">↗</span>
                  </button>
                  <button className="refresh-button" type="button" onClick={refreshSchedule} disabled={loadingSchedule || checkingAvailability} aria-label="Refresh schedule" title="Refresh schedule">
                    <RefreshIcon />
                  </button>
                </div>

                <p className="episode-footnote">NO AUTO-REDIRECT · OPENS ONLY AFTER YOU CLICK WATCH</p>
              </div>

              <div className="workspace-bottomline">
                <span><i /> Schedule source: TheTVDB</span>
                <span>Times shown in IST</span>
              </div>
            </section>
          </div>

          <footer className="window-statusbar">
            <span className="statusbar-ready"><i /> {loadingSchedule ? "Reading schedule" : checkingAvailability ? "Verifying destination" : "Ready"}</span>
            <span>Scheduled by air date</span>
            <span className="statusbar-season">S20</span>
          </footer>
        </main>
      )}

      {startMenuOpen && (
        <>
          <button className="menu-dismiss" type="button" aria-label="Close Start menu" onClick={() => setStartMenuOpen(false)} />
          <section id="start-menu" className="start-menu" aria-label="Start menu">
            <div className="start-menu-header">
              <span className="start-menu-avatar"><MonitorIcon /></span>
              <div>
                <strong>BB20 Viewer</strong>
                <small>Episode Center</small>
              </div>
            </div>
            <div className="start-menu-body">
              <div className="start-menu-left">
                <p className="start-menu-section-label">QUICK START</p>
                <button type="button" onClick={openWindow}>
                  <span className="menu-app-icon"><MonitorIcon /></span>
                  <span><strong>Open BB20 Viewer</strong><small>Latest scheduled episode</small></span>
                </button>
                <button type="button" onClick={refreshFromMenu}>
                  <span className="menu-refresh-icon"><RefreshIcon /></span>
                  <span><strong>Refresh schedule</strong><small>Check today's episode</small></span>
                </button>
                <a href={EPISODE_GUIDE_URL} target="_blank" rel="noreferrer" onClick={() => setStartMenuOpen(false)}>
                  <span className="menu-guide-icon">▤</span>
                  <span><strong>Episode guide</strong><small>Open TheTVDB</small></span>
                </a>
              </div>
              <div className="start-menu-right">
                <span className="menu-season-mark">20</span>
                <strong>Bigg Boss</strong>
                <small>Season 20</small>
                <div className="menu-right-rule" />
                <span className="menu-right-label">SCHEDULED EPISODE</span>
                <b>EP {episodeLabel}</b>
                <span className="menu-date">{episode.airDate ? scheduledDate : "Schedule pending"}</span>
              </div>
            </div>
            <div className="start-menu-footer">
              <span>BB20 Viewer</span>
              <button type="button" onClick={() => setStartMenuOpen(false)}>Close menu</button>
            </div>
          </section>
        </>
      )}

      <footer className="taskbar">
        <button
          type="button"
          className={"start-button " + (startMenuOpen ? "start-active" : "")}
          onClick={() => setStartMenuOpen(value => !value)}
          aria-expanded={startMenuOpen}
          aria-controls="start-menu"
        >
          <WindowsMark />
          <span>start</span>
        </button>

        <div className="taskbar-divider" />
        <button
          type="button"
          className={"taskbar-app " + (windowVisible ? "taskbar-app-active" : "")}
          onClick={openWindow}
          aria-label="Restore BB20 Viewer"
          title="BB20 Viewer"
        >
          <span className="taskbar-app-icon"><MonitorIcon /></span>
          <span>BB20 Viewer</span>
        </button>

        <div className="taskbar-spacer" />
        <div className="system-tray">
          <span className="tray-network" aria-label="India Standard Time">◉</span>
          <div className="tray-clock">
            <strong>{clock}</strong>
            <small>IST</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
