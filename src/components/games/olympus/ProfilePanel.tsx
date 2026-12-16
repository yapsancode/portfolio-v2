"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { elapsedTime } from "@/lib/games/olympus/arcade";
import { progressAt, type Progress } from "@/lib/games/olympus/levels";
import { SEASONS } from "@/lib/games/olympus/seasons";
import {
  ACHIEVEMENTS, CLASSIC_RATE, DAILY_BONUS, SKINS, equipSkin, hasSkin, loadProfile,
  profileKey, skinFor, type Profile, type Skin,
} from "@/lib/games/olympus/profile";
import { ArcadeIcon, Ship } from "./ArcadeArt";
import styles from "./ProfilePanel.module.css";

const tabs = { collection: "Collection", achievements: "Achievements", stats: "Stats" };
export type ProfileTab = keyof typeof tabs;
const guest = progressAt();
const count = (value: number) => value.toLocaleString("en");
const flightTime = (ms: number) => ms < 3_600_000
  ? elapsedTime(ms) : Math.floor(ms / 3_600_000) + ":" + elapsedTime(ms % 3_600_000);
const badgeFor = (skin: Skin) => ACHIEVEMENTS.find(a => a.id === skin.badge);
const seasonFor = (skin: Skin) => SEASONS.find(s => s.id === skin.season);
const seasonalShips = SKINS.flatMap(skin => {
  const guardian = seasonFor(skin);
  return guardian ? [{ skin, guardian }] : [];
});

function Preview({ skin }: { skin: Skin }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 96" className={styles.ship}>
      <path d="M19 23h2v2h-2zM97 53h3v3h-3zM95 11h2v2h-2zM22 65h2v2h-2zM74 78h2v2h-2z" fill="#abc1df" />
      <path d="M27 44h7m-3.5-3.5v7M97 27h5m-2.5-2.5v5" stroke="#d5e5fd" />
      <g transform="rotate(32 60 48)">
        <path d="M36 61v20m45-34v14M32 73v12m54-29v11" stroke={skin.trail} strokeWidth="2" />
        <g className={styles.flight}><Ship skin={skin} /></g>
      </g>
    </svg>
  );
}

function Collection({ profile, preview, onEquip }: {
  profile: Profile;
  preview?: Skin;
  onEquip: (skin: Skin) => void;
}) {
  const current = skinFor(profile);
  const [selected, select] = useState(preview ?? current);
  const selection = useRef<HTMLButtonElement>(null);
  useEffect(() => { selection.current?.scrollIntoView({ block: "nearest" }); }, [selected]);
  const owned = hasSkin(profile, selected);
  const active = current === selected;
  const badge = badgeFor(selected);
  const season = seasonFor(selected);
  const cost = selected.cost ?? 0;
  const short = cost - profile.marble;
  const locked = !owned && (selected.cost === undefined || short > 0);
  const hint = owned ? "Only the ship and trail colours change."
    : season ? `Defeat the ${season.name} guardian once (${season.months}).`
    : badge ? badge.description
    : short > 0 ? `${count(cost)} marble · Earn ${count(short)} more.`
    : `${count(cost)} marble · ${count(profile.marble - cost)} left after purchase.`;
  // Derive the row length from the current layout so arrow keys also work after rotation.
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow") || event.altKey || event.metaKey || event.ctrlKey) return;
    const cards = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = cards.findIndex(card => card === event.target);
    if (index < 0) return;
    const columns = cards.filter(card => card.offsetTop === cards[0].offsetTop).length;
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 :
      event.key === "ArrowUp" ? -columns : columns;
    event.preventDefault();
    if (!cards[index + step]) return;
    cards[index + step].focus();
    select(SKINS[index + step]);
  }
  return <>
    <div className={styles.scroller} role="group" aria-label="Preview ships" onKeyDown={navigate}>
      <div className={styles.gallery}>
        {SKINS.map(skin => {
          const available = hasSkin(profile, skin);
          const guardian = seasonFor(skin);
          return <button key={skin.id} type="button" onClick={() => select(skin)} aria-pressed={skin === selected}
            ref={skin === selected ? selection : undefined} autoFocus={skin === preview} data-guardian={guardian?.id}>
            <Preview skin={skin} />
            <strong>{skin.name}</strong>
            <span data-owned={available}>
              {skin === current ? "Equipped" : available ? "Owned" :
                skin.cost !== undefined ? count(skin.cost) + " marble" : guardian?.months ?? "Achievement"}
            </span>
          </button>;
        })}
      </div>
    </div>
    <div className={styles.action}>
      <div aria-live="polite">
        <h2>{selected.name}</h2>
        <p>{hint}</p>
      </div>
      <button type="button" disabled={active || locked} onClick={() => {
        onEquip(selected);
        selection.current?.focus();
      }}>
        {active ? "Equipped" : owned ? "Equip" : locked ? "Locked" : `Buy & equip · ${count(cost)}`}
      </button>
    </div>
  </>;
}

function Achievements({ profile, preview }: { profile: Profile; preview: (skin: Skin) => void }) {
  const earned = ACHIEVEMENTS.filter(a => profile[a.metric] >= a.target).length;
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label="Achievement progress">
      <h2 className={styles.subtitle}>{earned} / {ACHIEVEMENTS.length} achievements unlocked</h2>
      <ol className={styles.badges}>
        {ACHIEVEMENTS.map(achievement => {
          const { id, metric, target, secret } = achievement;
          const done = profile[metric] >= target;
          const skin = SKINS.find(s => s.badge === id);
          const format = metric === "longestMs" || metric === "totalMs" ? flightTime : count;
          return <li key={id} data-earned={done}>
            <div className={styles.medal} aria-hidden="true">{secret && !done ? "?" : <ArcadeIcon name="achievements" />}</div>
            <div>
              <h3>{!done && secret ? "Secret achievement" : achievement.name}</h3>
              <p>{!done && secret ? "Watch for a rare guardian." : achievement.description}</p>
            </div>
            <div className={styles.progress}>
              <span>{done ? "Earned" : secret ? "???" : `${format(profile[metric])} / ${format(target)}`}</span>
              {skin && (!secret || done) && (
                <button type="button" aria-label={`Preview ${skin.name} in Collection`} onClick={() => preview(skin)}>
                  <Ship skin={skin} />{skin.name} ›
                </button>
              )}
            </div>
          </li>;
        })}
      </ol>
    </div>
  );
}

function Stats({ profile: p, preview }: { profile: Profile; preview: (skin: Skin) => void }) {
  const stats = [
    ["Endless best", count(p.best)], ["Longest flight", flightTime(p.longestMs)],
    ["Best combo", `${count(p.bestCombo)} ${p.bestCombo === 1 ? "hit" : "hits"}`], ["Most statues in one flight", count(p.mostStatues)],
    ["Finished flights", count(p.games)], ["Total flight time", flightTime(p.totalMs)],
    ["Statues defeated", count(p.statues)], ["Objects destroyed", count(p.objects)],
    ["Lifetime marble", count(p.lifetimeMarble)], ["Daily bonuses", count(p.dailyDays)],
  ];
  const recent = Object.keys(p.dailies).sort().reverse().slice(0, 7);
  return <div className={styles.scroller} tabIndex={0} role="region" aria-label="Flight statistics">
    <dl className={styles.stats}>
      {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <h2 className={styles.subtitle}>Seasonal guardians · {count(p.eclipses)} defeated</h2>
    <p className={styles.note}>Beat each guardian once to keep its ship. They return every year.</p>
    <div className={styles.seasons}>
      {seasonalShips.map(({ skin, guardian }) => (
        <button type="button" key={skin.id} onClick={() => preview(skin)}>
          <Ship skin={skin} />
          <span>{skin.name} ›<small>{guardian.months}</small></span>
          <span aria-label={`${p.seasonal[guardian.id]} defeated`}>×{count(p.seasonal[guardian.id])}</span>
        </button>
      ))}
    </div>
    <h2 className={styles.subtitle}>Daily Challenges</h2>
    {recent.length ? <table className={styles.daily}>
      <thead><tr><th>Date (UTC)</th><th>Flights</th><th>Best</th><th>Bonus</th></tr></thead>
      <tbody>{recent.map(date => <tr key={date}>
        <td>{date}</td><td>{count(p.dailies[date].games)}</td><td>{count(p.dailies[date].best)}</td>
        <td>{p.dailies[date].best ? `+${DAILY_BONUS}` : "—"}</td>
      </tr>)}</tbody>
    </table> : <p className={styles.note}>Score in a Daily Challenge to earn {DAILY_BONUS} extra marble once per day.</p>}
    {(p.classicBest > 0 || p.classicMarble > 0) && <>
      <h2 className={styles.subtitle}>Classic Olympus</h2>
      {p.classicBest > 0 && <p className={styles.note}>This browser’s classic best was {count(p.classicBest)}.</p>}
      {p.classicMarble > 0 && <p className={styles.note}>
        Your {count(p.classicMarble)} classic marble gave you {count(Math.ceil(p.classicMarble / CLASSIC_RATE))} starting marble
        at {CLASSIC_RATE} to 1, rounded up. The original save is untouched.
      </p>}
    </>}
  </div>;
}

export default function ProfilePanel({ progress = guest, tab, onClose }: {
  progress?: Progress;
  tab: ProfileTab;
  onClose: (profile: Profile) => void;
}) {
  const [active, setActive] = useState(tab);
  const [preview, setPreview] = useState<Skin>();
  const [profile, setProfile] = useState(() => loadProfile(progress));
  const [message, setMessage] = useState("");
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === null || event.key === profileKey(progress)) setProfile(loadProfile(progress));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [progress]);
  function equip(skin: Skin) {
    try {
      setProfile(equipSkin(progress, skin.id));
      setMessage(`${skin.name} equipped.`);
    } catch (error) {
      setProfile(loadProfile(progress));
      setMessage(error instanceof Error ? error.message : "Could not equip this ship.");
    }
  }
  function openTab(key: ProfileTab, skin?: Skin) {
    setActive(key);
    setPreview(skin);
    setMessage("");
  }
  return (
    <section className={styles.panel} aria-label="Pilot profile" onKeyDown={e => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(profile); }
    }}>
      <header className={styles.top}>
        <button type="button" onClick={() => onClose(profile)}>← Back</button>
        <p>{progress.epoch ? "Player" : "Guest"} · This browser</p>
        <strong><ArcadeIcon name="marble" />{count(profile.marble)} marble</strong>
      </header>
      <nav className={styles.tabs} aria-label="Pilot profile pages">
        {(Object.keys(tabs) as ProfileTab[]).map(key => (
          <button type="button" key={key} autoFocus={key === tab} aria-pressed={key === active}
            onClick={() => openTab(key)}><ArcadeIcon name={key} />{tabs[key]}</button>
        ))}
      </nav>
      {active === "collection" ? <Collection profile={profile} preview={preview} onEquip={equip} />
        : active === "achievements" ? <Achievements profile={profile} preview={skin => openTab("collection", skin)} />
        : <Stats profile={profile} preview={skin => openTab("collection", skin)} />}
      <p className={profile.notice ? styles.alert : "sr-only"} role="status">{message} {profile.notice}</p>
    </section>
  );
}
