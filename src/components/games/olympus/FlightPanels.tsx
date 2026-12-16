"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { elapsedTime, type Flight } from "@/lib/games/olympus/arcade";
import { ACHIEVEMENTS, equipSkin, type recordRun, type RunStats } from "@/lib/games/olympus/profile";
import type { Progress } from "@/lib/games/olympus/levels";
import type { ScoreSubmission } from "@/lib/games/olympus/client";
import { ArcadeIcon, Ship } from "./ArcadeArt";
import ScoreStatus from "./ScoreStatus";
import GuestChallenge from "./GuestChallenge";
import type { Perk, PerkId } from "./olympus";
import styles from "./FlightPanels.module.css";

export type Destination = "replay" | "menu" | "desktop";
export type Ending = RunStats & ReturnType<typeof recordRun> & {
  submission: ScoreSubmission | null;
  retired: boolean;
};

export function trapMenuFocus(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "Tab") return;
  const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
    'button:not(:disabled), textarea:not(:disabled), summary, a[href], [tabindex="0"]'
  )).filter(el => el.getClientRects().length);
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  const entry = document.activeElement === e.currentTarget;
  if (entry || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

const perkArt: Record<PerkId, string> = {
  rapid: "M2 3h7v2H2zm2 4h10v2H4zm-2 4h7v2H2z",
  wing: "M2 5h2v8H2zm5-4h2v9H7zm5 4h2v8h-2z",
  guide: "M6 1h4v2H6zm0 12h4v2H6zM1 6h2v4H1zm12 0h2v4h-2zM6 6h4v4H6z",
  range: "M1 7h10l-3-3 2-2 6 6-6 6-2-2 3-3H1z",
  chain: "M2 2h8v2H4v6H2zm4 10h6V6h2v8H6zm0-6h4v4H6z",
  gold: "M7 1h2l1 5 5 1v2l-5 1-1 5H7l-1-5-5-1V7l5-1z",
  repair: "M6 1h4v5h5v4h-5v5H6v-5H1V6h5z",
  shield: "M8 1l6 2v6l-2 3-4 3-4-3-2-3V3zm0 3v8l3-3V5z",
  bounty: "M8 1l7 7-7 7-7-7zm0 4L5 8l3 3 3-3z",
  charge: "M7 1h6L9 6h4L4 16l2-7H2z",
  cache: "M3 2h10v3H3zm-2 4h10v3H1zm3 4h10v3H4z",
};

export function UpgradeDraft({ choices, starter, number, lives, seasonName, seasonalBonus, onChoose, onFinish }: {
  choices: Perk[];
  starter: boolean;
  number: number;
  lives: number;
  seasonalBonus: number;
  seasonName: string;
  onChoose: (id: PerkId) => void;
  onFinish: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep held Space from selecting a card when the statue breaks.
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="pick-title" ref={ref}
      tabIndex={-1} onKeyDown={event => {
        trapMenuFocus(event);
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || !/^[123]$/.test(event.key)) return;
        event.preventDefault();
        onChoose(choices[Number(event.key) - 1].id);
      }}>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>
          {starter ? "First pick" : seasonalBonus ? `${seasonName} shattered · +${seasonalBonus} bonus marble` : `Statue ${number} shattered`}
          {" · "}{lives} {lives === 1 ? "life" : "lives"} left
        </p>
        <h2 id="pick-title">Choose an upgrade</h2>
        <p className={styles.note}>{starter ? "Break a statue for your next pick." : "The desktop will return."} Your upgrades last for this flight.</p>
        <div className={styles.cards}>
          {choices.map((choice, index) => (
            <button key={choice.id} type="button" onClick={() => onChoose(choice.id)} aria-keyshortcuts={String(index + 1)}>
              <span className={styles.key} aria-hidden="true">{index + 1}</span>
              <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
                <path d={perkArt[choice.id]} fill="currentColor" fillRule="evenodd" />
              </svg>
              <strong>{choice.name}</strong>
              <span>{choice.description}</span>
            </button>
          ))}
        </div>
        <button type="button" className={styles.link} onClick={onFinish}>End flight &amp; bank marble</button>
      </section>
    </div>
  );
}

export function EndScreen({ result, progress, flight, onEnd }: {
  result: Ending;
  progress: Progress;
  flight: Flight;
  onEnd: (destination: Destination) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const { score, newBest, bonus, unlocked } = result;
  const [profile, setProfile] = useState(result.profile);
  const [equipmentError, setEquipmentError] = useState("");
  function equip(id: string) {
    try {
      setProfile(equipSkin(progress, id));
      setEquipmentError("");
    } catch {
      setEquipmentError("Your collection changed. Check your ships in the main menu.");
    }
  }
  const best = Math.max(result.previousBest, score);
  const goal = profile.objects === 0 ? ACHIEVEMENTS[0] :
    ACHIEVEMENTS.filter(a => !a.secret && profile[a.metric] < a.target)
      .sort((a, b) => profile[b.metric] / b.target - profile[a.metric] / a.target)[0];
  const formatProgress = (value: number) => goal?.metric === "longestMs" || goal?.metric === "totalMs"
    ? elapsedTime(value) : value.toLocaleString("en");
  const target = flight.challenge;
  const ships = result.newSkins;
  return (
    <div ref={ref} className={`${styles.backdrop} ${styles.end}`} role="dialog" aria-modal="true"
      aria-labelledby="result-title" tabIndex={-1} onKeyDown={e => {
        trapMenuFocus(e);
        if (e.repeat || e.defaultPrevented) return;
        if (e.key === "Escape" || (e.key === "Enter" && e.currentTarget === e.target)) {
          // The new desktop handler can mount before the same key reaches window.
          e.preventDefault();
          e.stopPropagation();
          onEnd(e.key === "Escape" ? "menu" : "replay");
        }
      }}>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>Olympus.exe · {flight.rule?.name ?? "Endless survival"}</p>
        <h2 id="result-title">{result.retired ? "Flight complete" : "Game over"}</h2>
        {!result.retired && <p className={styles.crash}>Your mouse pointer has been terminated.</p>}
        <p className={styles.score}>{score.toLocaleString("en")} <span>PTS</span></p>
        <p className={styles.best}>
          {newBest ? (flight.day ? "★ New daily best!" : "★ New personal best!") : `Best ${best.toLocaleString("en")}`}
          {newBest && result.previousBest > 0 && ` (+${(score - result.previousBest).toLocaleString("en")})`}
          {!newBest && !target && best > 0 && ` · ${(best - score + 10).toLocaleString("en")} more to beat it`}
          {target?.guest && " · Unverified guest challenge"}
          {target && (score > target.score ? ` · You beat ${target.name}!` : ` · ${(target.score - score + 10).toLocaleString("en")} more to beat ${target.name}`)}
        </p>
        <dl className={styles.summary}>
          <div><dt>Survived</dt><dd>{elapsedTime(result.durationMs)}</dd></div>
          <div><dt>Statues</dt><dd>{result.statues}</dd></div>
          <div><dt>Best chain</dt><dd>{result.bestCombo}</dd></div>
          <div><dt>Marble</dt><dd>+{result.earned.toLocaleString("en")}</dd></div>
        </dl>
        {bonus > 0 && <p className={styles.reward}>Includes +{bonus} marble for your first daily score.</p>}
        {unlocked.length > 0 ? <p className={styles.reward}><ArcadeIcon name="achievements" /> Unlocked {unlocked.map(a => a.name).join(" · ")}</p>
          : goal && <p className={styles.note}>Next badge · {goal.name} · {formatProgress(profile[goal.metric])}/{formatProgress(goal.target)}
            <br />{goal.description}</p>}
        {ships.length > 0 && <div className={styles.ships} role="group" aria-label="New ships">
          {ships.map(ship => <button key={ship.id} type="button" aria-pressed={profile.equipped === ship.id}
            onClick={() => equip(ship.id)}>
            <Ship skin={ship} /> {profile.equipped === ship.id ? "Equipped" : "Equip"} {ship.name}
          </button>)}
        </div>}
        {equipmentError && <p role="alert" className={styles.note}>{equipmentError}</p>}
        <div className={styles.actions}>
          <button type="button" className="olympus-button olympus-button-primary" onClick={() => onEnd("replay")}>Play again</button>
          <button type="button" className="olympus-button" onClick={() => onEnd("menu")}>Main menu</button>
        </div>
        <div className={styles.links}>
          {!result.submission && <GuestChallenge result={result} flight={flight} />}
          <button type="button" className={styles.link} onClick={() => onEnd("desktop")}>Exit to desktop</button>
        </div>
        {profile.notice && <p role="status" className={styles.note}>{profile.notice}</p>}
        {result.submission && <ScoreStatus submission={result.submission} mode={flight.mode} day={flight.day} />}
      </section>
    </div>
  );
}
