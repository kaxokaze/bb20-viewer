import React, { useEffect, useState } from "react";
import "./styles.css";

const GUIDE = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata"
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function RefreshIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 7.5A6.5 6.5 0 0 0 4.6 5.2L3.2 7M3.2 7V3.8M3.2 7h3.2M4 12.5a6.5 6.5 0 0 0 11.4 2.3l1.4-1.8M16.8 13v3.2M16.8 13h-3.2" /></svg>;
}

export default function App() {
  const [episode, setEpisode] = useState({state:"loading",airDate:null,episodeNumber:null,targetUrl:null,message:"Reading today's schedule."});
  const [watchResult, setWatchResult] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [loadingSchedule, setLoadingSchedule] = useState(true);

  const number = Number.isInteger(episode.episodeNumber) ? String(episode.episodeNumber).padStart(3,"0") : "—";
  const date = formatDate(episode.airDate);
  const ready = episode.state === "ready" && Number.isInteger(episode.episodeNumber);
  const unavailable = watchResult?.state === "unavailable";

  useEffect(() => { refreshSchedule(); }, []);

  async function refreshSchedule() {
    setLoadingSchedule(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/status", {cache:"no-store",headers:{accept:"application/json"}});
      if (!response.ok) throw new Error("Schedule request failed");
      const data = await response.json();
      setEpisode({
        state:data.state === "ready" && Number.isInteger(data.episodeNumber) ? "ready" : "unknown",
        airDate:data.airDate || null,
        episodeNumber:Number.isInteger(data.episodeNumber) ? data.episodeNumber : null,
        targetUrl:data.targetUrl || null,
        message:data.message || "We cannot load the episode schedule right now."
      });
    } catch {
      setEpisode({state:"unknown",airDate:null,episodeNumber:null,targetUrl:null,message:"We cannot load the episode schedule right now. Please try again."});
    } finally {
      setLoadingSchedule(false);
    }
  }

  async function verifyAndWatch() {
    if (checkingAvailability || loadingSchedule || !ready) return;
    setCheckingAvailability(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/watch", {method:"POST",cache:"no-store",headers:{accept:"application/json"}});
      const result = await response.json();
      if (response.ok && result.available === true && result.targetUrl) {
        setWatchResult({state:"available",message:result.message || "The exact episode is confirmed. Opening now."});
        window.location.assign(result.targetUrl);
        return;
      }
      setWatchResult({state:"unavailable",message:result.message || "EP" + number + " is not available right now. Please try again later."});
    } catch {
      setWatchResult({state:"unavailable",message:"We could not verify EP" + number + " right now. Please try again."});
    } finally {
      setCheckingAvailability(false);
    }
  }

  const stateLabel = loadingSchedule ? "Checking schedule" :
    checkingAvailability ? "Verifying episode" :
    unavailable ? "Not available right now" :
    ready ? "On today's schedule" : "Schedule unavailable";

  const stateMessage = loadingSchedule ? "Finding the scheduled episode for India." :
    checkingAvailability ? "Checking that the destination contains EP" + number + "." :
    unavailable ? watchResult.message :
    ready ? "This episode is listed for " + date + ". We check the destination only when you press Watch." :
    episode.message;

  const buttonLabel = loadingSchedule ? "Loading episode" :
    checkingAvailability ? "Checking EP" + number :
    !ready ? "Episode not listed" :
    unavailable ? "Try again · EP" + number : "Watch episode";

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="BB20 Viewer home">
            <span className="brand-mark">BB<span>20</span></span>
            <span className="brand-text"><strong>BB20 Viewer</strong><small>Bigg Boss episode guide</small></span>
          </a>
          <div className="header-meta"><span>SEASON 20</span><i /><span>INDIA · IST</span></div>
        </div>
      </header>

      <main className="main-content">
        <section className="intro">
          <p className="eyebrow"><span /> THE DAILY EPISODE</p>
          <h1>Bigg Boss <em>20.</em></h1>
          <p>Find the latest scheduled episode. Watch only when the correct episode is ready.</p>
        </section>

        <section className="episode-card" aria-label="Latest scheduled episode">
          <div className="episode-art">
            <div className="art-label"><span>BB20</span><span>01 / 20</span></div>
            <div className="art-number"><small>LATEST EPISODE</small><strong aria-live="polite" aria-atomic="true">{number}</strong></div>
            <div className="art-caption"><span>BIGG BOSS</span><span>SEASON TWENTY</span></div>
            <div className="art-orbit orbit-one" aria-hidden="true" />
            <div className="art-orbit orbit-two" aria-hidden="true" />
          </div>

          <div className="episode-info">
            <div className="info-top">
              <span className="info-eyebrow">SCHEDULED EPISODE</span>
              <span className={"status-pill " + (ready ? "is-ready" : unavailable ? "is-unavailable" : "is-pending")}><i />{loadingSchedule ? "Loading" : ready ? "Scheduled" : unavailable ? "Unavailable" : "Checking"}</span>
            </div>
            <h2>Episode {number}</h2>
            <p className="episode-date">{episode.airDate ? date : "Waiting for schedule"}</p>
            <div className="rule" />
            <div className={"status-message " + (unavailable ? "message-warning" : "")} role="status" aria-live="polite">
              <span className="status-symbol">{unavailable ? "!" : ready && !checkingAvailability ? "✓" : "·"}</span>
              <div><strong>{stateLabel}</strong><p>{stateMessage}</p></div>
            </div>
            <div className="actions">
              <button className="watch-button" type="button" onClick={verifyAndWatch} disabled={loadingSchedule || checkingAvailability || !ready} aria-disabled={loadingSchedule || checkingAvailability || !ready}>
                {checkingAvailability ? <span className="spinner" aria-hidden="true" /> : <span className="play-icon" aria-hidden="true">▶</span>}
                <span>{buttonLabel}</span><span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <button className="refresh-button" type="button" onClick={refreshSchedule} disabled={loadingSchedule || checkingAvailability} aria-label="Refresh schedule" title="Refresh schedule"><RefreshIcon /></button>
            </div>
            <p className="safety-note">Exact episode check before opening. No automatic redirect.</p>
          </div>
        </section>

        <section className="steps" aria-label="How BB20 Viewer works">
          <div><span>01</span><p><strong>Scheduled</strong><small>Selected by air date.</small></p></div>
          <i />
          <div><span>02</span><p><strong>Verified</strong><small>Exact destination check.</small></p></div>
          <i />
          <div><span>03</span><p><strong>Opened</strong><small>Only after your click.</small></p></div>
        </section>
      </main>

      <footer className="site-footer">
        <strong>BB20 VIEWER</strong>
        <span>Unofficial fan-made utility · Not affiliated with the show.</span>
        <a href={GUIDE} target="_blank" rel="noreferrer">Episode source ↗</a>
      </footer>
    </div>
  );
}
