"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { AVATARS, COURSE_NAME, PORTRAIT_COINS, bestSoloRun, creditRace, formatTime, makeResult, type Avatar, type Boards, type Profile, type RaceReport, type Result, type Room, type Save } from "@/lib/game";
import { getSave, getServerSave, initSave, newId, subscribe, writeSave } from "@/lib/browser-save";
import { EventRequestError, eventRequest } from "@/lib/client-api";
import { FestiveIcon } from "./festive-icon";
import type { LiveHeat } from "./race-stage";

const RaceStage = dynamic(() => import("./race-stage"), { ssr: false, loading: SceneLoading });
const TreeWorkshop = dynamic(() => import("./tree-workshop"), { ssr: false, loading: SceneLoading });

type Screen =
  | { name: "home" | "workshop" | "lobby" | "boards" }
  | { name: "race"; id: string; live?: LiveHeat }
  | { name: "solo-result"; result: Result | null }
  | { name: "heat-result"; live: LiveHeat; report: RaceReport | null };

function SceneLoading() {
  return <main className="panel loading" role="status">Opening the snow globe&hellip;</main>;
}

function Cookies({ children }: { children: number }) {
  return <span className="coin-pill"><FestiveIcon glyph="coin" /> {children} <span>Gingerbread Coins</span></span>;
}

function ProfileForm({ save }: { save: Save }) {
  const [name, setName] = useState(save.profile.name);
  const [avatar, setAvatar] = useState<Avatar>(save.profile.avatar);
  function submit(event: FormEvent) {
    event.preventDefault();
    const nickname = name.trim() || "Snow Racer";
    writeSave((value) => ({ ...value, profile: { ...value.profile, name: nickname, avatar } }));
  }
  return <form className="panel profile-form" onSubmit={submit}>
    <h2>Who&apos;s at the reins?</h2>
    <label className="field">Nickname
      <input value={name} onChange={(event) => setName(event.target.value)} maxLength={20}
        placeholder="Snow Racer" autoComplete="off" autoCapitalize="words" />
    </label>
    <fieldset>
      <legend>Pick an avatar</legend>
      <div className="avatars">
        {AVATARS.map((option) => <button key={option.id} type="button" aria-pressed={avatar === option.id}
          onClick={() => setAvatar(option.id)}><span aria-hidden="true">{option.icon}</span>{option.name}</button>)}
      </div>
    </fieldset>
    <button className="button primary" type="submit">Let&apos;s play <span aria-hidden="true">&rarr;</span></button>
  </form>;
}

function Home({ save, solo, cup, workshop, boards }: { save: Save; solo: () => void; cup: () => void; workshop: () => void; boards: () => void }) {
  return <main className="landing">
    <div className="hero">
      <div className="hero-copy">
        <p className="kicker"><span aria-hidden="true">{"\u{2744}"}</span> Christmas Mini Dev Day · 2026</p>
        <h1>Reindeer <em>Rush</em><span>.</span></h1>
        <p className="hero-joke">Hold on to your ho-ho-ho!</p>
        <p>Take the reins on a snowy mountain descent, then spend your Gingerbread Coins on a Christmas tree of your own.</p>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="orbit orbit-one" /><div className="orbit orbit-two" />
        <div className="art-star art-star-one">{"\u{2726}"}</div><div className="art-star art-star-two">{"\u{2726}"}</div>
        <div className="art-tile art-deer">{"\u{1F98C}"}</div>
        <div className="art-tile art-tree">{"\u{1F384}"}</div>
        <div className="art-tile art-coin"><FestiveIcon glyph="coin" /></div>
      </div>
    </div>
    {!save.profile.name ? <ProfileForm save={save} /> : <>
      <div className="split welcome">
        <p>Welcome, <strong>{save.profile.name}</strong></p>
        <Cookies>{save.coins}</Cookies>
      </div>
      <div className="mode-grid">
        <button className="mode-card time-trial" onClick={solo}>
          <span className="mode-icon" aria-hidden="true">{"\u{23F1}"}</span>
          <span className="eyebrow">1 player · Play now</span>
          <strong>Solo Time Trial</strong><span>One descent. Beat your best.</span><span className="card-arrow" aria-hidden="true">&rarr;</span>
        </button>
        <button className="mode-card cup" onClick={cup}>
          <span className="mode-icon" aria-hidden="true">{"\u{1F3C6}"}</span>
          <span className="eyebrow">2–4 players · Online</span>
          <strong>Reindeer Cup</strong><span>Race live and qualify for the Grand Final.</span><span className="card-arrow" aria-hidden="true">&rarr;</span>
        </button>
        <button className="mode-card tree" onClick={workshop}>
          <span className="mode-icon" aria-hidden="true">{"\u{1F384}"}</span>
          <span className="eyebrow">Decorate · Share</span>
          <strong>Tree Workshop</strong><span>Build a tree and send a festive postcard.</span><span className="card-arrow" aria-hidden="true">&rarr;</span>
        </button>
      </div>
    </>}
    <div className="lodge-footer">
      <button className="button quiet" onClick={boards}>Leaderboards &amp; QR</button>
      <p>No signup. Just festive bragging rights.</p>
    </div>
  </main>;
}

function Lobby({ profile, start, back, solo }: { profile: Profile; start: (live: LiveHeat) => void; back: () => void; solo: () => void }) {
  const [phase, setPhase] = useState<Boards["phase"]>("qualifying");
  const [waiting, setWaiting] = useState(0);
  const [error, setError] = useState("");
  const [tryAgain, setTryAgain] = useState(0);
  const startRef = useRef(start);
  const leaveNow = useRef<(() => void) | null>(null);
  useEffect(() => { startRef.current = start; }, [start]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: Promise<unknown> | undefined;
    leaveNow.current = () => {
      stopped = true;
      clearTimeout(timer);
      void Promise.resolve(pending).catch(() => {}).then(() => eventRequest({ action: "leave", profile })).catch(() => {});
    };
    async function join() {
      if (stopped) return;
      const sent = Date.now();
      try {
        const request = eventRequest<{ phase: Boards["phase"]; waiting: number; eligible: boolean; self: string; serverNow: number; room: Room | null }>({
          action: "join", profile,
        });
        pending = request;
        const reply = await request;
        if (stopped) return;
        setError("");
        setPhase(reply.phase);
        setWaiting(reply.waiting);
        if (reply.room) {
          startRef.current({ room: reply.room, self: reply.self, offset: reply.serverNow - (sent + Date.now()) / 2 });
          return;
        }
        if (reply.phase === "final-lobby" && !reply.eligible) setError("Finalist check-in is open for players with qualifying points.");
        if (reply.phase === "final") setError("The Grand Final is in progress.");
        if (reply.phase === "closed") setError("The Cup has closed. Solo and the workshop are still open.");
        if (reply.phase !== "closed") timer = setTimeout(join, 1_850);
      } catch {
        if (!stopped) setError("Couldn't connect to the Cup. Try again or race solo.");
      }
    }
    timer = setTimeout(join, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
      leaveNow.current = null;
    };
  }, [profile, tryAgain]);

  return <main className="panel centered">
    <div className="badge-icon" aria-hidden="true">{"\u{1F3C1}"}</div>
    <p className="kicker">{COURSE_NAME}</p>
    <h1>{phase === "final-lobby" || phase === "final" ? "Grand Final check-in" : "Reindeer Cup"}</h1>
    <p role="status">{error || (phase === "final-lobby"
      ? `${waiting} checked in. Keep this screen open while the host calls the final.`
      : `${waiting} in the queue. A heat starts with four, or with at least two after a short wait.`)}</p>
    <div className="row">
      <button className="button primary" onClick={() => { leaveNow.current?.(); solo(); }}>Race Solo instead</button>
      {error && phase === "qualifying" && <button className="button secondary" onClick={() => setTryAgain(tryAgain + 1)}>Try again</button>}
      <button className="button quiet" onClick={() => { leaveNow.current?.(); back(); }}>Leave queue</button>
    </div>
  </main>;
}

function ResultCard({ result, avatar, waiting, note, again, tree, boards }: {
  result: Result | null; avatar: Avatar; waiting?: boolean; note?: string; again: () => void; tree: () => void; boards: () => void;
}) {
  return <main className="panel centered results">
    <div className="badge-icon" aria-hidden="true">{result?.champion ? "\u{1F451}" : "\u{1F3C1}"}</div>
    <p className="kicker">{COURSE_NAME}</p>
    <h1>{waiting ? "Finishing the heat" : result?.champion ? "Grand Final Champion!" : result ? "Sleighed it!" : "Race ended"}</h1>
    {result && <>
      <p className="result-time">{formatTime(result.timeMs)}{result.place && <span>Place #{result.place}</span>}</p>
      <Cookies>{result.reward}</Cookies>
      <p>{result.coins} picked up · {result.resets} checkpoint {result.resets === 1 ? "reset" : "resets"}</p>
      {result.champion && <p>Crown topper unlocked for your tree.</p>}
      {result.coins >= PORTRAIT_COINS && avatar !== "snowman" && <p>Your avatar can now stand beside your tree.</p>}
      {result.resets === 0 && <p>Clean run: gold bauble unlocked.</p>}
    </>}
    {note && <p role="status">{note}</p>}
    <div className="row">
      <button className="button primary" onClick={tree} disabled={waiting}>Decorate my tree</button>
      <button className="button secondary" onClick={again} disabled={waiting}>Race again</button>
      <button className="button quiet" onClick={boards} disabled={waiting}>View leaderboards</button>
    </div>
  </main>;
}

function SoloResult({ result, profile, again, tree, boards }: { result: Result | null; profile: Profile; again: () => void; tree: () => void; boards: () => void }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    void eventRequest({ action: "solo", profile, raceId: result.raceId, report: result })
      .then(() => { if (!cancelled) setNote("Time posted to the Solo leaderboard."); })
      .catch(() => { if (!cancelled) setNote("Time saved on this device. The shared board wasn't updated."); });
    return () => { cancelled = true; };
  }, [result, profile]);
  return <ResultCard result={result} avatar={profile.avatar} note={result ? note : "Time ran out before the finish. Try another run."} again={again} tree={tree} boards={boards} />;
}

function HeatResult({ live, report, profile, again, tree, boards }: {
  live: LiveHeat; report: RaceReport | null; profile: Profile; again: () => void; tree: () => void; boards: () => void;
}) {
  const [room, setRoom] = useState(live.room);
  const [note, setNote] = useState("Waiting for the other racers.");
  const [abandoned, setAbandoned] = useState(false);
  useEffect(() => {
    const stopAt = Date.now() + 85_000;
    let cancelled = false;
    let submitted = !report || live.room.submitted;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (cancelled) return;
      try {
        const response = await eventRequest<{ room: Room }>({
          action: submitted ? "room" : "finish", profile, roomId: live.room.id, ...(!submitted ? { report } : {}),
        });
        if (cancelled) return;
        const next = response.room;
        submitted ||= next.submitted;
        if (next.settled) {
          const own = next.finishes.find(({ racer }) => racer.id === live.self)?.result;
          if (own) writeSave((save) => creditRace(save, own));
          setNote(own ? next.mode === "cup" && !next.ranked ? "Only one finish; this heat didn't count toward the Cup." : ""
            : "No valid finish was recorded for you in this heat.");
          setRoom(next);
          return;
        }
        setRoom(next);
        setNote("Waiting for the other racers.");
      } catch (error) {
        if (cancelled) return;
        if (error instanceof EventRequestError && error.status === 422) {
          if (submitted) {
            setNote(error.message);
            setAbandoned(true);
            return;
          }
          submitted = true;
        }
        setNote("Reconnecting to the results…");
      }
      if (Date.now() < stopAt) timer = setTimeout(poll, 950);
      else {
        setNote("The shared result couldn't be retrieved.");
        setAbandoned(true);
      }
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [live, profile, report]);
  const result = room.finishes.find(({ racer }) => racer.id === live.self)?.result ?? null;
  return <>
    <ResultCard result={result} avatar={profile.avatar} waiting={!room.settled && !abandoned} note={note} again={again} tree={tree} boards={boards} />
    {room.settled && room.finishes.length > 0 && <ol className="panel finish-order" aria-label="Finishing order">
      {room.finishes.map(({ racer, result }) => <li key={racer.id}><span>{racer.name}</span><strong>{formatTime(result.timeMs)}</strong></li>)}
    </ol>}
  </>;
}

function Leaderboards({ save, back }: { save: Save; back: () => void }) {
  const [boards, setBoards] = useState<Boards | null>(null);
  const [tab, setTab] = useState<"solo" | "cup">("solo");
  const [offline, setOffline] = useState(false);
  const [qr, setQR] = useState("");
  const [url, setUrl] = useState("");
  const [hostKey, setHostKey] = useState("");
  const [hostNote, setHostNote] = useState("");
  const best = bestSoloRun(save.history);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        const data = await eventRequest<{ boards: Boards }>();
        if (!stopped) { setBoards(data.boards); setOffline(false); }
      } catch {
        if (!stopped) setOffline(true);
      }
      if (!stopped) timer = setTimeout(load, 5_000);
    }
    void load();
    const href = new URL("/", window.location.href).href;
    void import("qrcode").then((module) => module.toDataURL(href, { width: 252, margin: 3, errorCorrectionLevel: "M" }))
      .then((image) => { if (!stopped) { setQR(image); setUrl(href); } })
      .catch(() => { if (!stopped) setUrl(href); });
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  async function host(action: "cutoff" | "start-final") {
    try {
      const reply = await eventRequest<{ boards: Boards; ready: number }>({ action }, hostKey);
      setBoards(reply.boards);
      setHostNote(action === "cutoff" ? "Check-in is open. Ask finalists to open Reindeer Cup." : "Grand Final started.");
    } catch (error) {
      setHostNote(error instanceof Error ? error.message : "Couldn't update the final.");
    }
  }

  return <main className="leaderboards">
    <div className="mode-header"><div><p className="kicker">{COURSE_NAME} · The lunch challenge</p><h1>Leaderboards</h1></div><button className="button quiet" onClick={back}>Back to the lodge</button></div>
    <div className="board-grid">
      <section className="panel standings" aria-label="Race standings">
        <div className="row">
          <button className="button compact" aria-pressed={tab === "solo"} onClick={() => setTab("solo")}>Solo Time Trial</button>
          <button className="button compact" aria-pressed={tab === "cup"} onClick={() => setTab("cup")}>Reindeer Cup</button>
        </div>
        {offline && <p className="game-note">{boards ? "Reconnecting. Showing the last shared standings." : "Shared standings unavailable. Showing results from this device only."}</p>}
        {boards?.champion && <p className="champion-callout">{"\u{1F451}"} Grand Final Champion: <strong>{boards.champion.name}</strong></p>}
        {tab === "solo" ? (
          boards?.solo.length ? <div className="table-scroll"><table><caption>Fastest penalty-adjusted runs</caption>
            <thead><tr><th scope="col">Rank</th><th scope="col">Racer</th><th scope="col">Time</th><th scope="col">Coins</th></tr></thead>
            <tbody>{boards.solo.slice(0, 25).map((row) => <tr key={row.racer.id}><td>{row.rank}</td><th scope="row">{row.racer.name}</th><td>{formatTime(row.timeMs)}</td><td>{row.coins}</td></tr>)}</tbody>
          </table></div> : <p>{best ? `Your best on this device: ${formatTime(best.timeMs)}` : "No solo times yet. Set the first record."}</p>
        ) : (
          boards?.cup.length ? <div className="table-scroll"><table><caption>First three ranked heats count toward the final</caption>
            <thead><tr><th scope="col">Rank</th><th scope="col">Racer</th><th scope="col">Points</th><th scope="col">Wins</th></tr></thead>
            <tbody>{boards.cup.slice(0, 25).map((row, i) => <tr key={row.racer.id}><td>{i + 1}</td><th scope="row">{row.racer.name}</th><td>{row.points}</td><td>{row.wins}</td></tr>)}</tbody>
          </table></div> : <p>No ranked heats yet. Finish a Cup race with at least one other racer to qualify.</p>
        )}
      </section>
      <aside className="panel qr-panel">
        <p className="kicker">Scan to play</p><h2>Join the Rush</h2>
        {qr && <Image src={qr} alt="QR code for Reindeer Rush" height={252} width={252} unoptimized />}
        {url && <a href={url}>{url}</a>}
        <p>Share the link with anyone who&apos;s already on their phone.</p>
      </aside>
    </div>
    {boards && <details className="panel host-controls">
      <summary>Host controls</summary>
      <p>Open check-in at the advertised cutoff. Once in-flight heats end, the final takes the top four ranked racers who are checked in.</p>
      <label className="field">Host key<input type="password" value={hostKey} onChange={(event) => setHostKey(event.target.value)} autoComplete="off" /></label>
      <div className="row">
        <button className="button secondary compact" onClick={() => void host("cutoff")} disabled={!hostKey || boards.phase !== "qualifying"}>Open finalist check-in</button>
        <button className="button primary compact" onClick={() => void host("start-final")} disabled={!hostKey || boards.phase !== "final-lobby"}>Start Grand Final</button>
      </div>
      <p role="status">{hostNote}</p>
    </details>}
  </main>;
}

export default function GameShell({ initial = "home" }: { initial?: "home" | "boards" }) {
  const save = useSyncExternalStore(subscribe, getSave, getServerSave);
  const [screen, setScreen] = useState<Screen>({ name: initial });
  useEffect(initSave, []);

  const home = () => setScreen({ name: "home" });
  const solo = () => setScreen({ name: "race", id: newId() });
  const cup = () => setScreen({ name: "lobby" });
  const workshop = () => setScreen({ name: "workshop" });
  const board = () => setScreen({ name: "boards" });
  if (!save) return <div className="site"><header className="site-header"><span>Reindeer Rush</span></header><SceneLoading /></div>;

  const profile = save.profile;
  function complete(report: RaceReport | null, race: Extract<Screen, { name: "race" }>) {
    if (race.live) {
      setScreen({ name: "heat-result", live: race.live, report });
      return;
    }
    const result = report && makeResult(race.id, "solo", report);
    if (result) writeSave((value) => creditRace(value, result));
    setScreen({ name: "solo-result", result });
  }

  return <div className="site">
    <header className="site-header">
      <span className="site-mark" aria-hidden="true">{"\u{2744}"}</span>
      <strong>Reindeer Rush</strong><span className="site-season">Christmas 2026</span>
    </header>
    {screen.name === "home" && <Home save={save} solo={solo} cup={cup} workshop={workshop} boards={board} />}
    {screen.name === "boards" && <Leaderboards save={save} back={home} />}
    {screen.name === "workshop" && <TreeWorkshop save={save} back={home} />}
    {screen.name === "lobby" && <Lobby profile={profile} back={home} solo={solo}
      start={(live) => setScreen(live.room.submitted ? { name: "heat-result", live, report: null } : { name: "race", live, id: live.room.id })} />}
    {screen.name === "race" && <RaceStage key={screen.id} profile={profile} live={screen.live}
      finish={(report) => complete(report, screen)} leave={() => {
        if (screen.live) void eventRequest({ action: "leave", profile }).catch(() => {});
        home();
      }} />}
    {screen.name === "solo-result" && <SoloResult result={screen.result} profile={profile} again={solo} tree={workshop} boards={board} />}
    {screen.name === "heat-result" && <HeatResult live={screen.live} report={screen.report} profile={profile} again={cup} tree={workshop} boards={board} />}
  </div>;
}
