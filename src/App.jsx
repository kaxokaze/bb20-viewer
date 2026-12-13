import React, { useEffect, useRef, useState } from "react";
import "./styles.css";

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

function paddedEpisode(value) {
  return Number.isInteger(value) ? String(value).padStart(3, "0") : "—";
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
  const monitorRef = useRef(null);
  const progressRef = useRef(null);

  const episodeLabel = paddedEpisode(episode.episodeNumber);
  const year = episode.airDate ? episode.airDate.slice(0, 4) : String(new Date().getFullYear());

  useEffect(() => {
    refreshSchedule();
  }, []);

  useEffect(() => {
    const updateProgress = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      if (progressRef.current) {
        progressRef.current.style.transform = "scaleX(" + Math.max(0, Math.min(1, progress)) + ")";
      }
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  function handleMonitorPointer(event) {
    if (!monitorRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = monitorRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    monitorRef.current.style.setProperty("--tilt-x", (-y * 1.2).toFixed(2) + "deg");
    monitorRef.current.style.setProperty("--tilt-y", (x * 2.2).toFixed(2) + "deg");
  }

  function resetMonitorPointer() {
    if (!monitorRef.current) return;
    monitorRef.current.style.setProperty("--tilt-x", "0deg");
    monitorRef.current.style.setProperty("--tilt-y", "0deg");
  }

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

  const isUnavailable = watchResult && watchResult.state === "unavailable";
  const statusLabel = loadingSchedule
    ? "READING SCHEDULE"
    : checkingAvailability
      ? "VERIFYING DESTINATION"
      : isUnavailable
        ? "NOT AVAILABLE RIGHT NOW"
        : episode.state === "ready"
          ? "ON THE SCHEDULE"
          : "SCHEDULE UNAVAILABLE";

  const statusMessage = loadingSchedule
    ? "Checking the scheduled episode for India."
    : checkingAvailability
      ? "Checking that the destination contains EP" + episodeLabel + "."
      : isUnavailable
        ? watchResult.message
        : episode.state === "ready"
          ? "Scheduled for " + formatDate(episode.airDate) + ". The exact destination is checked only when you press the button."
          : episode.message;

  const buttonLabel = loadingSchedule
    ? "READING SCHEDULE"
    : checkingAvailability
      ? "VERIFYING EP" + episodeLabel
      : episode.state !== "ready"
        ? "EPISODE NOT LISTED"
        : isUnavailable
          ? "CHECK AGAIN · EP" + episodeLabel
          : "VERIFY & WATCH EP" + episodeLabel;

  return (
    <div className="site-shell">
      <div className="scroll-progress" aria-hidden="true">
        <span ref={progressRef} />
      </div>

      <header className="masthead">
        <a className="brand" href="/" aria-label="BB20 Viewer home">
          <span className="brand-mark">20</span>
          <span className="brand-name">BB20 <i>VIEWER</i></span>
        </a>
        <div className="masthead-index">
          <span className="signal-pip" />
          <span>DAILY EPISODE INDEX</span>
        </div>
        <div className="masthead-date">
          <span>INDIA / IST</span>
          <strong>{year}</strong>
        </div>
      </header>

      <main className="broadcast-stage">
        <section className="intro-panel">
          <div className="intro-overline">
            <span className="overline-rule" />
            <span>BIGG BOSS · SEASON 20</span>
          </div>

          <div className="intro-title-wrap">
            <p className="intro-index">THE DAILY SELECT / 20—01</p>
            <h1>THE RIGHT<br /><em>EPISODE.</em></h1>
            <p className="intro-copy">
              Today's scheduled episode, checked against the destination before it opens.
              No old links. No wrong episode.
            </p>
          </div>

          <div className="intro-bottom">
            <div className="edition-mark">
              <span className="edition-symbol">20</span>
              <span>SEASON<br />TWENTY</span>
            </div>
            <div className="intro-bottom-copy">
              <span>SELECTED BY AIR DATE</span>
              <span>VERIFIED BEFORE OPEN</span>
            </div>
          </div>
        </section>

        <section className="monitor-column" aria-label="Episode selection panel">
          <div className="monitor-caption">
            <span>PLAYOUT / 20.01</span>
            <span>DESTINATION CHECK</span>
          </div>

          <div
            className="monitor-frame"
            ref={monitorRef}
            onPointerMove={handleMonitorPointer}
            onPointerLeave={resetMonitorPointer}
          >
            <div className="monitor-depth" aria-hidden="true" />
            <div className="monitor-rail" aria-hidden="true"><span>BB20</span></div>

            <div className="monitor-topline">
              <span>BB20 / EPISODE DESK</span>
              <span className="power-label"><i /> SYSTEM READY</span>
            </div>

            <div className="monitor-screen">
              <div className="screen-header">
                <span>SCHEDULED EPISODE</span>
                <span className="screen-season">S20</span>
              </div>

              <div className="screen-episode-block">
                <span className="screen-episode-label">EPISODE</span>
                <div className="episode-readout" aria-live="polite" aria-atomic="true">
                  <span className="episode-prefix">EP</span>
                  <strong>{episodeLabel}</strong>
                </div>
                <span className="episode-season-note">BIGG BOSS / SEASON 20</span>
              </div>

              <div className="screen-date-row">
                <span className="date-label">SCHEDULE DATE</span>
                <time>{episode.airDate ? formatDate(episode.airDate) : "Waiting for schedule"}</time>
              </div>

              <div className="screen-divider" />

              <div className={"verification-state " + (isUnavailable ? "is-unavailable" : "")}>
                <span className="state-pip" />
                <div className="state-copy">
                  <span className="state-label" aria-live="polite">{statusLabel}</span>
                  <p className="state-message" aria-live="polite">{statusMessage}</p>
                </div>
              </div>

              <button
                className="watch-button"
                type="button"
                onClick={verifyAndWatch}
                disabled={loadingSchedule || checkingAvailability || episode.state !== "ready"}
                aria-disabled={loadingSchedule || checkingAvailability || episode.state !== "ready"}
              >
                <span>{buttonLabel}</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>

              <p className="button-footnote">REDIRECT ONLY AFTER AN EXACT EPISODE MATCH</p>
              <button className="refresh-button" type="button" onClick={refreshSchedule} disabled={loadingSchedule || checkingAvailability}>
                REFRESH SCHEDULE <span aria-hidden="true">↻</span>
              </button>
            </div>
            <div className="monitor-base" aria-hidden="true"><span>BB20 / SIGNAL 01</span></div>
          </div>

          <div className="monitor-footer">
            <span>01 / SCHEDULE</span>
            <span>02 / VERIFY</span>
            <span>03 / OPEN</span>
          </div>
        </section>
      </main>

      <footer className="page-footer">
        <span className="footer-brand">BB20 VIEWER</span>
        <span className="footer-note">A personal episode shortcut. Not affiliated with the show.</span>
        <a href="https://www.thetvdb.com/series/bigg-boss/seasons/official/20" target="_blank" rel="noreferrer">
          EPISODE GUIDE <b aria-hidden="true">↗</b>
        </a>
      </footer>
    </div>
  );
}
