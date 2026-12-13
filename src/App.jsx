import React, { useEffect, useMemo, useRef, useState } from "react";
import "./styles.css";

const GUIDE_URL = "https://www.thetvdb.com/series/bigg-boss/seasons/official/20";
const INSTAGRAM_URL = "https://www.instagram.com/arptshrma1/";
const GITHUB_URL = "https://github.com/kaxokaze";
const LOTTIE_URL = "https://assets-v2.lottiefiles.com/a/03cdc6e0-118b-11ee-bf08-07d88a941cbd/pGp5mr9M5I.lottie";
const THEME_KEY = "bb20-theme-mode";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Kolkata"
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function padEpisode(value) {
  return Number.isInteger(value) ? String(value).padStart(3,"0") : "—";
}

function AppleSpinner({size = 22, inverse = false}) {
  const playerRef = useRef(null);
  const [loaded,setLoaded] = useState(false);
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onLoad = () => setLoaded(true);
    const onLoadError = () => setLoaded(false);
    player.addEventListener("load",onLoad);
    player.addEventListener("loadError",onLoadError);
    if (player.dotLottie?.isLoaded) onLoad();
    return () => {
      player.removeEventListener("load",onLoad);
      player.removeEventListener("loadError",onLoadError);
    };
  },[]);
  return <span className={"apple-spinner" + (inverse ? " apple-spinner-inverse" : "") + (loaded ? " is-loaded" : "")} style={{width:size,height:size}} aria-hidden="true">
    <span className="spinner-fallback" />
    <dotlottie-wc ref={playerRef} src={LOTTIE_URL} autoplay loop />
  </span>;
}

function Icon({name}) {
  if (name === "sun") return <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.25"/><path d="M10 1.7v2M10 16.3v2M1.7 10h2M16.3 10h2M4.1 4.1l1.4 1.4m9 9 1.4 1.4m0-11.8-1.4 1.4m-9 9-1.4 1.4"/></svg>;
  if (name === "moon") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.8 12.3A7.2 7.2 0 0 1 7.7 3.2a7.2 7.2 0 1 0 9.1 9.1Z"/></svg>;
  if (name === "system") return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.4" y="3" width="15.2" height="11" rx="1.7"/><path d="M7.3 17h5.4M10 14v3"/></svg>;
  if (name === "refresh") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 7.5A6.5 6.5 0 0 0 4.6 5.2L3.2 7M3.2 7V3.8M3.2 7h3.2M4 12.5a6.5 6.5 0 0 0 11.4 2.3l1.4-1.8M16.8 13v3.2M16.8 13h-3.2"/></svg>;
  if (name === "search") return <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"/><path d="m13 13 4.2 4.2"/></svg>;
  if (name === "close") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg>;
  if (name === "instagram") return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" rx="4.5"/><circle cx="10" cy="10" r="3.4"/><circle cx="14.7" cy="5.5" r=".8" fill="currentColor" stroke="none"/></svg>;
  if (name === "github") return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.7a8.3 8.3 0 0 0-2.63 16.17c.42.08.57-.18.57-.4v-1.55c-2.32.5-2.81-.98-2.81-.98-.38-.96-.93-1.22-.93-1.22-.76-.52.06-.51.06-.51.84.06 1.28.86 1.28.86.75 1.28 1.96.91 2.44.7.08-.54.3-.91.53-1.12-1.85-.21-3.8-.92-3.8-4.1 0-.9.32-1.64.86-2.22-.09-.21-.37-1.06.08-2.2 0 0 .7-.22 2.28.85a7.9 7.9 0 0 1 4.15 0c1.58-1.07 2.28-.85 2.28-.85.45 1.14.17 1.99.08 2.2.54.58.86 1.32.86 2.22 0 3.19-1.96 3.89-3.82 4.1.3.26.57.76.57 1.53v2.29c0 .22.15.48.58.4A8.3 8.3 0 0 0 10 1.7Z"/></svg>;
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h8v8M13 3 4 12"/></svg>;
}

export default function App() {
  const [schedule,setSchedule] = useState({state:"loading",airDate:null,episodeNumber:null,message:"Loading the schedule."});
  const [episodes,setEpisodes] = useState([]);
  const [archiveLoading,setArchiveLoading] = useState(true);
  const [archiveError,setArchiveError] = useState("");
  const [selectedEpisode,setSelectedEpisode] = useState(null);
  const [watchResult,setWatchResult] = useState(null);
  const [checking,setChecking] = useState(false);
  const [scheduleLoading,setScheduleLoading] = useState(true);
  const [archiveOpen,setArchiveOpen] = useState(false);
  const [archiveSearch,setArchiveSearch] = useState("");
  const [activeLink,setActiveLink] = useState("");
  const [themeMode,setThemeMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      return ["system","light","dark"].includes(saved) ? saved : "system";
    } catch { return "system"; }
  });

  const currentNumber = schedule.episodeNumber;
  const activeNumber = selectedEpisode ?? currentNumber;
  const activeEpisode = episodes.find(item => item.episodeNumber === activeNumber);
  const activeDate = activeEpisode?.airDate || (activeNumber === currentNumber ? schedule.airDate : null);
  const isCurrent = Number.isInteger(activeNumber) && activeNumber === currentNumber;
  const activeReady = Number.isInteger(activeNumber) && Boolean(activeDate);
  const episodeLabel = padEpisode(activeNumber);
  const filteredEpisodes = useMemo(() => {
    const query = archiveSearch.trim().toLowerCase();
    if (!query) return episodes;
    return episodes.filter(item => {
      const number = padEpisode(item.episodeNumber).toLowerCase();
      const date = formatDate(item.airDate).toLowerCase();
      const shortDate = item.airDate.toLowerCase();
      return number.includes(query.replace(/^ep/i,"")) ||
        ("episode " + number).includes(query) ||
        date.includes(query) ||
        shortDate.includes(query);
    });
  },[episodes,archiveSearch]);

  useEffect(() => {
    refreshSchedule();
    loadArchive();
  },[]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const activeTheme = themeMode === "system" ? (media.matches ? "dark" : "light") : themeMode;
      document.documentElement.dataset.theme = activeTheme;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content",activeTheme === "dark" ? "#111013" : "#F7F5F6");
    };
    applyTheme();
    media.addEventListener?.("change",applyTheme);
    try { window.localStorage.setItem(THEME_KEY,themeMode); } catch { /* Session-only preference. */ }
    return () => media.removeEventListener?.("change",applyTheme);
  },[themeMode]);

  useEffect(() => {
    if (!archiveOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = event => {
      if (event.key === "Escape") setArchiveOpen(false);
    };
    window.addEventListener("keydown",onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown",onKeyDown);
    };
  },[archiveOpen]);

  async function refreshSchedule() {
    setScheduleLoading(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/status",{cache:"no-store",headers:{accept:"application/json"}});
      if (!response.ok) throw new Error("Schedule request failed");
      const data = await response.json();
      setSchedule({
        state:data.state === "ready" && Number.isInteger(data.episodeNumber) ? "ready" : "unknown",
        airDate:data.airDate || null,
        episodeNumber:Number.isInteger(data.episodeNumber) ? data.episodeNumber : null,
        message:data.message || "The episode schedule is not available right now."
      });
      if (Number.isInteger(data.episodeNumber)) {
        setSelectedEpisode(current => current === null ? data.episodeNumber : current);
      }
    } catch {
      setSchedule({state:"unknown",airDate:null,episodeNumber:null,message:"We could not load the schedule. Please try again."});
    } finally {
      setScheduleLoading(false);
    }
  }

  async function loadArchive() {
    setArchiveLoading(true);
    setArchiveError("");
    try {
      const response = await fetch("/api/episodes",{cache:"no-store",headers:{accept:"application/json"}});
      if (!response.ok) throw new Error("Archive request failed");
      const data = await response.json();
      if (!Array.isArray(data.episodes) || data.episodes.length === 0) throw new Error("No episodes found");
      setEpisodes(data.episodes.slice().sort((a,b) => a.episodeNumber - b.episodeNumber));
    } catch {
      setArchiveError("We could not load the episode archive. Try again.");
    } finally {
      setArchiveLoading(false);
    }
  }

  function chooseEpisode(number) {
    setSelectedEpisode(number);
    setWatchResult(null);
    setArchiveOpen(false);
  }

  async function verifyAndWatch() {
    if (checking || !activeReady) return;
    setChecking(true);
    setWatchResult(null);
    try {
      const response = await fetch("/api/watch",{
        method:"POST",
        cache:"no-store",
        headers:{"content-type":"application/json",accept:"application/json"},
        body:JSON.stringify({episodeNumber:activeNumber})
      });
      const result = await response.json();
      if (response.ok && result.available === true && result.episodeNumber === activeNumber && result.targetUrl) {
        setWatchResult({state:"available",message:result.message || "Episode confirmed. Opening now."});
        window.location.assign(result.targetUrl);
        return;
      }
      setWatchResult({
        state:"unavailable",
        message:result.message || "EP" + episodeLabel + " is not available right now. Please try again."
      });
    } catch {
      setWatchResult({state:"unavailable",message:"We could not verify EP" + episodeLabel + ". Please try again."});
    } finally {
      setChecking(false);
    }
  }

  const unavailable = watchResult?.state === "unavailable";
  const statusTitle = scheduleLoading && !activeEpisode
    ? "Loading season schedule"
    : checking
      ? "Verifying EP" + episodeLabel
      : unavailable
        ? "Episode not available"
        : isCurrent
          ? "Today's scheduled episode"
          : activeReady
            ? "Selected from the archive"
            : "Choose an episode";
  const statusText = checking
    ? "Checking that the destination contains this exact episode."
    : unavailable
      ? watchResult.message
      : activeReady
        ? (isCurrent ? "Listed for " : "Originally aired ") + formatDate(activeDate) + ". Availability is checked when you press Watch."
        : archiveError || schedule.message;
  const watchLabel = checking
    ? "Verifying EP" + episodeLabel
    : activeReady
      ? "Watch episode " + episodeLabel
      : "Choose an episode";

  function openArchive() {
    setArchiveSearch("");
    setArchiveOpen(true);
  }

  function linkClickFeedback(name) {
    setActiveLink(name);
    window.setTimeout(() => setActiveLink(current => current === name ? "" : current),650);
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="BB20 Viewer home">
            <img className="brand-logo" src="/brand-mark.svg" alt="" />
            <span className="brand-copy"><strong>BB20 Viewer</strong><small>Bigg Boss · Season 20</small></span>
          </a>

          <div className="header-actions">
            <span className="season-label">S20 <i /> INDIA</span>
            <div className="theme-control" role="group" aria-label="Colour theme">
              {[
                {mode:"system",label:"Auto",icon:"system"},
                {mode:"light",label:"Light",icon:"sun"},
                {mode:"dark",label:"Dark",icon:"moon"}
              ].map(item => <button
                key={item.mode}
                type="button"
                className={"theme-option" + (themeMode === item.mode ? " is-active" : "")}
                onClick={() => setThemeMode(item.mode)}
                aria-pressed={themeMode === item.mode}
                title={item.label + " theme"}
              ><Icon name={item.icon}/><span>{item.label}</span></button>)}
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <section className="intro">
          <p className="eyebrow"><span /> THE SEASON, IN ORDER</p>
          <div className="intro-row">
            <div>
              <h1>Every episode.<br/><span>One place.</span></h1>
              <p className="intro-copy">Pick up where you left off, or go back to the very beginning.</p>
            </div>
            <button className="archive-open-button" type="button" onClick={openArchive}>
              <span>Browse episodes</span>
              <span className="archive-count">{episodes.length || "—"}</span>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>
            </button>
          </div>
        </section>

        <section className="episode-panel" aria-label="Selected episode">
          <div className="episode-display">
            <div className="display-top"><span>BB20</span><span>{isCurrent ? "LATEST" : "ARCHIVE"}</span></div>
            <div className="display-center">
              <span>EPISODE</span>
              <strong aria-live="polite" aria-atomic="true">{episodeLabel}</strong>
            </div>
            <div className="display-bottom">
              <span>{activeDate ? formatDate(activeDate).toUpperCase() : "SEASON 20"}</span>
              <span>INDIA / IST</span>
            </div>
            <div className="display-edge" aria-hidden="true"/>
          </div>

          <div className="episode-content">
            <div className="episode-heading">
              <div>
                <p className="content-eyebrow">{isCurrent ? "CURRENT EPISODE" : "FROM THE ARCHIVE"}</p>
                <h2>Episode {episodeLabel}</h2>
                <p className="episode-date">{activeDate ? formatDate(activeDate) : "Select an episode from the archive"}</p>
              </div>
              <span className={"status-chip" + (unavailable ? " is-unavailable" : activeReady ? " is-ready" : "")}>
                <i/>{unavailable ? "Unavailable" : activeReady ? isCurrent ? "Scheduled" : "In archive" : "Loading"}
              </span>
            </div>

            <div className="episode-meta">
              <div><span>SEASON</span><strong>20</strong></div>
              <div><span>EPISODE</span><strong>{episodeLabel}</strong></div>
              <div><span>RELEASE DATE</span><strong>{activeDate ? formatDate(activeDate) : "—"}</strong></div>
            </div>

            <div className={"availability" + (unavailable ? " has-error" : "")} role="status" aria-live="polite">
              <span className="availability-icon">
                {checking || scheduleLoading && !activeDate
                  ? <AppleSpinner size={23}/>
                  : unavailable
                    ? "!"
                    : activeReady
                      ? <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.5 4 4 8-9"/></svg>
                      : "i"}
              </span>
              <div><strong>{statusTitle}</strong><p>{statusText}</p></div>
            </div>

            <div className="episode-actions">
              <button className="watch-button" type="button" onClick={verifyAndWatch} disabled={!activeReady || checking} aria-disabled={!activeReady || checking}>
                {checking ? <AppleSpinner size={20} inverse/> : <span className="play-icon">▶</span>}
                <span>{watchLabel}</span>
                {!checking && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h8v8M13 3 4 12"/></svg>}
              </button>
              <button className="refresh-button" type="button" onClick={refreshSchedule} disabled={scheduleLoading || checking} aria-label="Refresh current schedule" title="Refresh current schedule">
                {scheduleLoading ? <AppleSpinner size={21}/> : <Icon name="refresh"/>}
              </button>
            </div>
            <p className="episode-footnote">We check the exact episode before opening it. No automatic redirect.</p>
          </div>
        </section>

        <section className="archive-shortcut">
          <div><strong>Missed an episode?</strong><span>Browse from EP001 and choose any episode listed for Season 20.</span></div>
          <button type="button" onClick={openArchive}>Open episode archive <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand"><img src="/brand-mark.svg" alt=""/><span>BB20 VIEWER</span><small>Unofficial fan project</small></div>
          <div className="footer-links">
            <a href={GUIDE_URL} target="_blank" rel="noreferrer" onClick={() => linkClickFeedback("source")}>{activeLink === "source" ? <AppleSpinner size={14}/> : <Icon name="external"/>}Episode guide</a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" onClick={() => linkClickFeedback("instagram")}>{activeLink === "instagram" ? <AppleSpinner size={14}/> : <Icon name="instagram"/>}@arptshrma1</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" onClick={() => linkClickFeedback("github")}>{activeLink === "github" ? <AppleSpinner size={14}/> : <Icon name="github"/>}kaxokaze</a>
          </div>
          <span className="footer-note">Not affiliated with the show.</span>
        </div>
      </footer>

      {archiveOpen && <div className="archive-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setArchiveOpen(false); }}>
        <section className="archive-dialog" role="dialog" aria-modal="true" aria-labelledby="archive-title">
          <header className="archive-header">
            <div>
              <p className="archive-kicker">BIGG BOSS · SEASON 20</p>
              <h2 id="archive-title">Episode archive</h2>
              <p>Start at EP001. Choose any episode in the season guide.</p>
            </div>
            <button className="close-archive" type="button" onClick={() => setArchiveOpen(false)} aria-label="Close archive"><Icon name="close"/></button>
          </header>

          <div className="archive-toolbar">
            <label className="archive-search">
              <Icon name="search"/>
              <input type="search" value={archiveSearch} onChange={event => setArchiveSearch(event.target.value)} placeholder="Find episode or date…" autoFocus/>
              {archiveSearch && <button type="button" onClick={() => setArchiveSearch("")} aria-label="Clear search">×</button>}
            </label>
            <span className="archive-total">{archiveLoading ? "Loading…" : archiveError ? "Unavailable" : episodes.length + " episodes"}</span>
          </div>

          {archiveLoading
            ? <div className="archive-loading"><AppleSpinner size={30}/><span>Loading episode list</span></div>
            : archiveError
              ? <div className="archive-empty"><p>{archiveError}</p><button type="button" onClick={loadArchive}>Try again</button></div>
              : filteredEpisodes.length
                ? <div className="episode-grid">
                    {filteredEpisodes.map(item => <button
                      key={item.episodeNumber}
                      type="button"
                      className={"episode-option" + (item.episodeNumber === activeNumber ? " selected" : "")}
                      onClick={() => chooseEpisode(item.episodeNumber)}
                    >
                      <strong>EP{padEpisode(item.episodeNumber)}</strong>
                      <span>{formatDate(item.airDate)}</span>
                      {item.episodeNumber === currentNumber && <i>Latest</i>}
                    </button>)}
                  </div>
                : <div className="archive-empty"><p>No episodes match that search.</p><button type="button" onClick={() => setArchiveSearch("")}>Clear search</button></div>
          }

          <footer className="archive-footer">
            <span>Listed in episode order · EP001 first</span>
            <button type="button" onClick={() => setArchiveOpen(false)}>Done</button>
          </footer>
        </section>
      </div>}
    </div>
  );
}
