"use client";

import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { site } from "@/config/site";
import { guestProgress, leaderboardRequest, loadChallenge } from "@/lib/games/olympus/client";
import { parseProgress } from "@/lib/games/olympus/levels";
import { DAILY_BONUS, loadProfile, skinFor } from "@/lib/games/olympus/profile";
import { today, startFlight, nextDailyRule, resetTime, type Challenge, type Mode } from "@/lib/games/olympus/arcade";
import { useGame } from "@/components/games/olympus/GameContext";
import { isSoundMuted, toggleSound } from "@/components/games/olympus/sound";
import { subscribeToTouchControls, usesTouchControls } from "@/components/games/olympus/touch-controls";
import { ArcadeIcon, Wordmark, Ship } from "@/components/games/olympus/ArcadeArt";
import FullscreenHelp from "@/components/games/olympus/FullscreenHelp";
import PilotNotes from "@/components/games/olympus/PilotNotes";
import HighScores from "@/components/games/olympus/HighScores";
import PlayerNamePrompt, { type Pilot } from "@/components/games/olympus/PlayerNamePrompt";
import FlightSchoolIntro from "@/components/games/olympus/FlightSchoolIntro";
import styles from "./OlympusWindow.module.css";

const ProfilePanel = lazy(() => import("@/components/games/olympus/ProfilePanel"));
const destinations = [
  ["collection", "Collection"], ["achievements", "Achievements"],
  ["stats", "Stats"], ["scores", "Leaderboard"], ["guide", "How to play"],
] as const;
type Screen = typeof destinations[number][0] | "home" | "switch" | "intro";
const PILOT_KEY = "isyraf98:olympus-pilot";
function prefersGuest() {
  try { return localStorage.getItem(PILOT_KEY) === "guest"; } catch { return false; }
}

export default function OlympusWindow() {
  const { start, close } = useGame();
  const touch = useSyncExternalStore(subscribeToTouchControls, usesTouchControls, () => false);
  const [screen, setScreen] = useState<Screen>("home");
  const [guest] = useState(() => guestProgress().progress);
  const [owner, setOwner] = useState<Pilot | null>();
  const [offline, setOffline] = useState(false);
  const [guestSelected, setGuestSelected] = useState(prefersGuest);
  const pilot = guestSelected ? null : owner;
  const progress = pilot?.progress ?? guest;
  const [daily, setDaily] = useState(() => today());
  const [challenge, setChallenge] = useState<Challenge>();
  const [challengeError, setChallengeError] = useState("");
  const [muted, setMuted] = useState(isSoundMuted);
  const lastControl = useRef<string>("endless");
  const home = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    leaderboardRequest<Pilot>("player").then(({ name, progress }) => {
      if (active) setOwner(name ? { name, progress: parseProgress(progress) } : null);
    }).catch(() => {
      if (active) { setOwner(null); setOffline(true); }
    });
    const id = new URLSearchParams(location.search).get("challenge");
    if (id) loadChallenge(id).then(target => {
      if (active) setChallenge(target);
    }).catch(() => { if (active) setChallengeError("That challenge is unavailable. You can still play."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const refresh = () => setDaily(today());
    // Refresh precisely at the next minute boundary, including the daily reset.
    const timer = setTimeout(refresh, daily.remaining % 60_000 || 60_000);
    window.addEventListener("focus", refresh);
    return () => { clearTimeout(timer); window.removeEventListener("focus", refresh); };
  }, [daily]);

  useEffect(() => {
    if (screen === "home") home.current?.querySelector<HTMLElement>(`[data-control="${lastControl.current}"]`)?.focus({ preventScroll: true });
  }, [screen]);

  function back() { setScreen("home"); }
  function play(next: Mode) {
    start(progress, startFlight(next, !loadProfile(progress).games, challenge));
  }
  function choose(next: Pilot | null) {
    if (next) setOwner(next);
    setGuestSelected(!next);
    try { localStorage.setItem(PILOT_KEY, next ? "ranked" : "guest"); } catch { /* Remember for this visit. */ }
    back();
  }
  if (screen === "intro") return (
    <FlightSchoolIntro touch={touch} onBack={() => setScreen("guide")}
      onStart={() => start(progress, startFlight("endless", true, challenge))} />
  );
  if (screen === "switch") return (
    <PlayerNamePrompt owner={owner} offline={offline} onChoose={choose} onBack={back} />
  );
  if (screen === "scores") return (
    <div className="olympus-title olympus-scores-screen" onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); back(); }
    }}>
      <HighScores />
      <div className={styles.boardActions}>
        <button type="button" className="olympus-button" autoFocus onClick={back}>Back to game</button>
        {!pilot && !offline && <button type="button" className="olympus-button olympus-button-primary" onClick={() => setScreen("switch")}>
          {owner ? "Switch pilot" : "Claim a name"}
        </button>}
      </div>
    </div>
  );
  if (screen === "guide") return <PilotNotes season={daily.season} onBack={back} onLearn={() => setScreen("intro")} onPlay={() => play("endless")} />;
  if (screen !== "home") return (
    <Suspense fallback={<div className="olympus-title" role="status">Opening pilot records…</div>}>
      <ProfilePanel key={progress.epoch ?? "guest"} progress={progress} tab={screen} onClose={back} />
    </Suspense>
  );

  const profile = loadProfile(progress);
  const skin = skinFor(profile);
  const bestToday = profile.dailies[daily.day]?.best ?? 0;
  const expired = challenge?.mode === "daily" && challenge.day !== daily.day;
  return (
    <div className={styles.home} ref={home}>
      <div className={styles.shell}>
        <header className={styles.status}>
          <button type="button" data-control="pilot" aria-label={`Change pilot, currently ${pilot?.name ?? "Guest"}`}
            onClick={() => { lastControl.current = "pilot"; setScreen("switch"); }}>
            <Ship skin={skin} /> <span>{pilot?.name ?? "Guest"}</span> <span>▾</span>
          </button>
          <div><ArcadeIcon name="marble" /> {profile.marble.toLocaleString("en")} marble</div>
          <button type="button" onClick={() => setMuted(toggleSound())} aria-pressed={muted} aria-label="Mute sound effects">
            <svg viewBox="0 0 16 16" aria-hidden="true" width="18" height="18" fill="currentColor">
              <path d="M1 6h3l4-4v12l-4-4H1z" />
              <path d={muted ? "M10 6l4 4m0-4-4 4" : "M10 5q3 3 0 6m2-8q5 5 0 10"} stroke="currentColor" strokeWidth="1.5" fill="none" />
            </svg>
            Sound {muted ? "off" : "on"}
          </button>
        </header>
        <div className={styles.hero} data-season={daily.season.id}>
          <div className={styles.sky} aria-hidden="true">
            <div className={styles.sun} /><div className={styles.statue} />
            <div className={styles.plane}><Ship skin={skin} /></div>
          </div>
          <div className={styles.brand}>
            <p>{daily.season.name} season · {daily.season.months}</p>
            <h1><span className="sr-only">Olympus</span><Wordmark /></h1>
            <p>{site.olympus.title.tagline}</p>
          </div>
        </div>
        {challenge && !expired && (
          <button className={styles.challenge} onClick={() => play(challenge.mode)}>
            {challenge.guest ? "Unverified guest challenge · Beat the" : `Beat ${challenge.name}’s`} {challenge.mode === "daily" ? "daily" : "endless"} score of {challenge.score.toLocaleString("en")} ▶
          </button>
        )}
        {(challengeError || expired) && <p className={styles.notice} role="status">
          {expired ? "That daily challenge has ended. A new one is ready." : challengeError}
        </p>}
        <div className={styles.modes}>
          <button type="button" data-control="endless" className={styles.play} aria-label="Play"
            aria-describedby="endless-note" onClick={() => play("endless")}>
            <strong><span aria-hidden="true">▶</span> Play</strong>
            <span id="endless-note">Endless survival</span>
            <small>Best {profile.best.toLocaleString("en")}</small>
          </button>
          <button type="button" data-control="daily" className={styles.daily} onClick={() => play("daily")}
            aria-label="Daily challenge" aria-describedby="daily-note">
            <strong><ArcadeIcon name="daily" /> Daily challenge</strong>
            <span id="daily-note"><b>{daily.rule.name}</b> · {daily.rule.description}</span>
            <small>{bestToday
              ? `Best ${bestToday.toLocaleString("en")} · ${nextDailyRule(daily.rule).name} in ${resetTime(daily.remaining)}`
              : `+${DAILY_BONUS} marble for your first score · Resets in ${resetTime(daily.remaining)}`}</small>
          </button>
        </div>
        <nav className={styles.tools} aria-label="Olympus menu">
          {destinations.map(([id, label]) => (
            <button key={id} type="button" data-control={id} onClick={() => { lastControl.current = id; setScreen(id); }}>
              <ArcadeIcon name={id} />{label}
            </button>
          ))}
        </nav>
        <footer className={styles.footer}>
          <span>{touch ? "Play in landscape · Joystick to fly · Hold FIRE" : "← → Turn   ↑ Fly   Space Fire   P Pause"}</span>
          <button type="button" onClick={close}>Exit to desktop</button>
        </footer>
        {profile.notice && <p role="status" className={styles.notice}>{profile.notice}</p>}
        <FullscreenHelp />
      </div>
    </div>
  );
}
