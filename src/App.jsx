import React, { useEffect, useState } from "react";
import "./styles.css";

const GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";
const INSTAGRAM_URL = "https://www.instagram.com/arptshrma1/";
const GITHUB_URL = "https://github.com/kaxokaze";
const LOTTIE_URL = "https://assets-v2.lottiefiles.com/a/03cdc6e0-118b-11ee-bf08-07d88a941cbd/pGp5mr9M5I.lottie";
const THEME_KEY = "bb20-theme-mode";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Kolkata" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function AppleSpinner({size = 24, inverse = false}) {
  return <span className={"apple-spinner" + (inverse ? " apple-spinner-inverse" : "")} style={{width:size,height:size}} aria-hidden="true">
    <span className="spinner-fallback" />
    <dotlottie-wc src={LOTTIE_URL} autoplay loop />
  </span>;
}

function RefreshIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 7.5A6.5 6.5 0 0 0 4.6 5.2L3.2 7M3.2 7V3.8M3.2 7h3.2M4 12.5a6.5 6.5 0 0 0 11.4 2.3l1.4-1.8M16.8 13v3.2M16.8 13h-3.2"/></svg>;
}

function ThemeIcon({mode}) {
  if (mode === "light") return <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.3"/><path d="M10 1.7v2M10 16.3v2M1.7 10h2M16.3 10h2M4.1 4.1l1.4 1.4m9 9 1.4 1.4m0-11.8-1.4 1.4m-9 9-1.4 1.4"/></svg>;
  if (mode === "dark") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.8 12.3A7.2 7.2 0 0 1 7.7 3.2a7.2 7.2 0 1 0 9.1 9.1Z"/></svg>;
  return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="3" width="15.2" height="11" rx="1.7"/><path d="M7.3 17h5.4M10 14v3"/></svg>;
}

function SocialIcon({type}) {
  if (type === "instagram") return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" rx="4.5"/><circle cx="10" cy="10" r="3.4"/><circle cx="14.7" cy="5.5" r=".8" fill="currentColor" stroke="none"/></svg>;
  if (type === "github") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.7a8.3 8.3 0 0 0-2.63 16.17c.42.08.57-.18.57-.4v-1.55c-2.32.5-2.81-.98-2.81-.98-.38-.96-.93-1.22-.93-1.22-.76-.52.06-.51.06-.51.84.06 1.28.86 1.28.86.75 1.28 1.96.91 2.44.7.08-.54.3-.91.53-1.12-1.85-.21-3.8-.92-3.8-4.1 0-.9.32-1.64.86-2.22-.09-.21-.37-1.06.08-2.2 0 0 .7-.22 2.28.85a7.9 7.9 0 0 1 4.15 0c1.58-1.07 2.28-.85 2.28-.85.45 1.14.17 1.99.08 2.2.54.58.86 1.32.86 2.22 0 3.19-1.96 3.89-3.82 4.1.3.26.57.76.57 1.53v2.29c0 .22.15.48.58.4A8.3 8.3 0 0 0 10 1.7Z"/></svg>;
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h8v8M13 3 4 12"/></svg>;
}

export default function App() {
  const [episode,setEpisode] = useState({state:"loading",airDate:null,episodeNumber:null,targetUrl:null,message:"Reading today's schedule."});
  const [watchResult,setWatchResult] = useState(null);
  const [checkingAvailability,setCheckingAvailability] = useState(false);
  const [loadingSchedule,setLoadingSchedule] = useState(true);
  const [themeMode,setThemeMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      return ["system","light","dark"].includes(saved) ? saved : "system";
    } catch { return "system"; }
  });
  const [activeLink,setActiveLink] = useState("");

  const number = Number.isInteger(episode.episodeNumber) ? String(episode.episodeNumber).padStart(3,"0") : "—";
  const date = formatDate(episode.airDate);
  const ready = episode.state === "ready" && Number.isInteger(episode.episodeNumber);
  const unavailable = watchResult?.state === "unavailable";

  useEffect(() => { refreshSchedule(); }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const activeTheme = themeMode === "system" ? (media.matches ? "dark" : "light") : themeMode;
      document.documentElement.dataset.theme = activeTheme;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content",activeTheme === "dark" ? "#101014" : "#6D001A");
    };
    applyTheme();
    media.addEventListener?.("change",applyTheme);
    try { window.localStorage.setItem(THEME_KEY,themeMode); } catch { /* Session-only preference. */ }
    return () => media.removeEventListener?.("change",applyTheme);
  },[themeMode]);

  function showLinkFeedback(name) {
    setActiveLink(name);
    window.setTimeout(() => setActiveLink(current => current === name ? "" : current),650);
  }

  async function refreshSchedule() {
    setLoadingSchedule(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/status",{cache:"no-store",headers:{accept:"application/json"}});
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
    } finally { setLoadingSchedule(false); }
  }

  async function verifyAndWatch() {
    if (checkingAvailability || loadingSchedule || !ready) return;
    setCheckingAvailability(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/watch",{method:"POST",cache:"no-store",headers:{accept:"application/json"}});
      const result = await response.json();
      if (response.ok && result.available === true && result.targetUrl) {
        setWatchResult({state:"available",message:result.message || "The exact episode is confirmed. Opening now."});
        window.location.assign(result.targetUrl);
        return;
      }
      setWatchResult({state:"unavailable",message:result.message || "EP" + number + " is not available right now. Please try again later."});
    } catch {
      setWatchResult({state:"unavailable",message:"We could not verify EP" + number + " right now. Please try again."});
    } finally { setCheckingAvailability(false); }
  }

  const statusTitle = loadingSchedule ? "Checking today's schedule" :
    checkingAvailability ? "Verifying episode" :
    unavailable ? "Episode not available" :
    ready ? "Episode scheduled" : "Schedule unavailable";
  const statusText = loadingSchedule ? "Finding the scheduled episode for India." :
    checkingAvailability ? "Checking that the destination contains EP" + number + "." :
    unavailable ? watchResult.message :
    ready ? "Listed for " + date + ". We check the destination only when you press Watch." :
    episode.message;
  const watchLabel = loadingSchedule ? "Loading episode" :
    checkingAvailability ? "Verifying EP" + number :
    !ready ? "Episode not listed" :
    unavailable ? "Try again · EP" + number : "Watch episode " + number;

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="BB20 Viewer home">
            <img className="brand-logo" src="/brand-mark.svg" alt="" />
            <span className="brand-text"><strong>BB20 Viewer</strong><small>Bigg Boss episode guide</small></span>
          </a>
          <div className="header-tools">
            <span className="season-chip">SEASON 20</span>
            <div className="theme-control" role="group" aria-label="Colour theme">
              {["system","light","dark"].map(mode => <button key={mode} className={"theme-option" + (themeMode === mode ? " theme-option-active" : "")} type="button" onClick={() => setThemeMode(mode)} aria-pressed={themeMode === mode} title={mode === "system" ? "Use system theme" : "Use " + mode + " theme"}>
                <ThemeIcon mode={mode}/><span>{mode === "system" ? "Auto" : mode === "light" ? "Light" : "Dark"}</span>
              </button>)}
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <section className="intro">
          <div className="eyebrow"><span className="eyebrow-line"/><span>BIGG BOSS</span><span className="eyebrow-dot">/</span><span>INDIA</span></div>
          <div className="intro-row">
            <div><h1>Tonight's episode<span>.</span></h1><p className="intro-copy">The latest episode, selected from the schedule and verified before it opens.</p></div>
            <div className="intro-season">S20 <span>·</span> 2026</div>
          </div>
        </section>

        <section className="episode-card" aria-label="Latest scheduled episode">
          <div className="episode-art">
            <div className="art-topline"><span className="art-logo">BB<span>20</span></span><span className="art-index">DAILY EPISODE <i/> INDIA</span></div>
            <div className="art-main"><span className="art-kicker">NOW SHOWING</span><strong aria-live="polite" aria-atomic="true">{number}</strong>
              {loadingSchedule && <div className="art-loading"><AppleSpinner size={26} inverse/><span>Syncing schedule</span></div>}
            </div>
            <div className="art-bottom"><span>BIGG BOSS</span><span>SEASON TWENTY</span></div>
            <div className="art-orbit art-orbit-one" aria-hidden="true"/><div className="art-orbit art-orbit-two" aria-hidden="true"/><div className="art-glow" aria-hidden="true"/>
          </div>

          <div className="episode-info">
            <div className="info-heading">
              <div><span className="info-kicker">LATEST SCHEDULED EPISODE</span><h2>Episode {number}</h2><p className="episode-date">{episode.airDate ? date : "Waiting for schedule"}</p></div>
              <span className={"status-pill " + (ready ? "status-ready" : unavailable ? "status-unavailable" : "status-pending")}><i/>{loadingSchedule ? "Loading" : ready ? "Scheduled" : unavailable ? "Unavailable" : "Checking"}</span>
            </div>

            <div className="detail-grid">
              <div className="detail-cell"><span>SEASON</span><strong>20</strong></div>
              <div className="detail-cell"><span>AIR DATE</span><strong>{episode.airDate ? date : "—"}</strong></div>
              <div className="detail-cell"><span>TIME ZONE</span><strong>India · IST</strong></div>
            </div>

            <div className={"status-message" + (unavailable ? " status-message-warning" : "")} role="status" aria-live="polite">
              <span className="status-icon">{loadingSchedule || checkingAvailability ? <AppleSpinner size={25}/> : unavailable ? "!" : ready ? <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.5 4 4 8-9"/></svg> : "i"}</span>
              <div><strong>{statusTitle}</strong><p>{statusText}</p></div>
            </div>

            <div className="actions">
              <button className="watch-button" type="button" onClick={verifyAndWatch} disabled={loadingSchedule || checkingAvailability || !ready} aria-disabled={loadingSchedule || checkingAvailability || !ready}>
                {checkingAvailability ? <AppleSpinner size={21} inverse/> : <span className="play-symbol" aria-hidden="true">▶</span>}
                <span>{watchLabel}</span>{!checkingAvailability && <SocialIcon type="external"/>}
              </button>
              <button className="refresh-button" type="button" onClick={refreshSchedule} disabled={loadingSchedule || checkingAvailability} aria-label="Refresh episode schedule" title="Refresh schedule">{loadingSchedule ? <AppleSpinner size={24}/> : <RefreshIcon/>}</button>
            </div>
            <p className="safety-note">No automatic redirect. We verify the exact episode before opening it.</p>
          </div>
        </section>

        <section className="steps" aria-label="How BB20 Viewer works">
          <div className="step-item"><span className="step-number">01</span><div><strong>Scheduled</strong><small>Selected by air date</small></div></div>
          <span className="step-divider"/>
          <div className="step-item"><span className="step-number">02</span><div><strong>Verified</strong><small>Exact episode checked</small></div></div>
          <span className="step-divider"/>
          <div className="step-item"><span className="step-number">03</span><div><strong>Opened</strong><small>Only after your click</small></div></div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand"><img src="/brand-mark.svg" alt=""/><span>BB20 VIEWER</span><small>Unofficial fan-made utility.</small></div>
          <div className="footer-links">
            <a href={GUIDE_URL} target="_blank" rel="noreferrer" onClick={() => showLinkFeedback("source")}><span>Episode source</span>{activeLink === "source" ? <AppleSpinner size={17}/> : <SocialIcon type="external"/>}</a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" onClick={() => showLinkFeedback("instagram")}>{activeLink === "instagram" ? <AppleSpinner size={17}/> : <SocialIcon type="instagram"/>}<span>@arptshrma1</span></a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" onClick={() => showLinkFeedback("github")}>{activeLink === "github" ? <AppleSpinner size={17}/> : <SocialIcon type="github"/>}<span>kaxokaze</span></a>
          </div>
          <span className="footer-disclaimer">Not affiliated with the show.</span>
        </div>
      </footer>
    </div>
  );
}
