"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AVATARS, CHECKPOINTS, COURSE_NAME, PENALTY_MS, RACE_LIMIT_MS, formatTime, type Position, type Profile, type RaceReport, type Room } from "@/lib/game";
import { LENGTH, RaceSimulation, startLane } from "@/lib/track";
import { eventRequest } from "@/lib/client-api";
import { RaceSound } from "@/lib/race-sound";
import { FestiveIcon } from "./festive-icon";
import { createRaceWorld } from "./race-world";

export type LiveHeat = { room: Room; self: string; offset: number };
const SNAPSHOT_MS = 335;
const feedback = {
  reset: "Oh deer! Back to the checkpoint · +2 seconds",
  slow: "Glancing hit · speed down",
  rail: "Rail scrape! Steer back onto the trail",
  cleared: "Obstacle cleared!",
  checkpoint: "Checkpoint cleared",
  coin: "+1 Gingerbread Coin",
} as const;

type Props = {
  profile: Profile;
  live?: LiveHeat;
  finish: (report: RaceReport | null) => void;
  leave: () => void;
};

export default function RaceStage({ profile, live, finish, leave }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const keys = useRef(new Set<string>());
  const touch = useRef(new Map<number, number>());
  const end = useRef(finish);
  const requestJump = useRef<() => void>(null);
  const soundToggle = useRef<() => void>(null);
  const unlockSound = useRef<() => void>(null);
  const soundPreference = useRef<"idle" | "on" | "off">("idle");
  const [soundOn, setSoundOn] = useState(false);
  const [error, setError] = useState("");
  const [hud, setHud] = useState({ time: 0, progress: 0, coins: 0, count: 3, gates: 0, message: "" });

  useEffect(() => { end.current = finish; }, [finish]);
  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const sim = new RaceSimulation();
    if (live) sim.lane = startLane(live.room.racers.findIndex(({ id }) => id === live.self), live.room.racers.length);
    let world: ReturnType<typeof createRaceWorld> | undefined;
    let ready = 0, poll: ReturnType<typeof setTimeout> | undefined;
    let ended = false, displayedCoins = 0;
    let startAt: number | undefined;
    const held = keys.current, pointers = touch.current;
    const sound = new RaceSound();
    if (soundPreference.current === "off") sound.setMuted(true);
    const enableSound = () => {
      if (soundPreference.current === "off") return;
      if (soundPreference.current === "idle") {
        soundPreference.current = "on";
        setSoundOn(true);
      }
      sound.unlock();
    };
    unlockSound.current = enableSound;
    soundToggle.current = () => {
      const muted = soundPreference.current === "on";
      soundPreference.current = muted ? "off" : "on";
      setSoundOn(!muted);
      sound.setMuted(muted);
    };
    requestJump.current = () => {
      enableSound();
      if (!ended && startAt !== undefined && performance.now() >= startAt && sim.jump()) sound.jump();
    };
    const clear = () => { held.clear(); pointers.clear(); };
    const visibility = () => {
      clear();
      if (document.hidden) sound.stopMusic();
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") {
        if (event.code === "Space" && event.target instanceof HTMLElement && event.target.closest("button")) return;
        event.preventDefault();
        if (!event.repeat) requestJump.current?.();
        return;
      }
      if (event.code !== "ArrowLeft" && event.code !== "ArrowRight" && event.code !== "KeyA" && event.code !== "KeyD") return;
      event.preventDefault();
      if (!event.repeat) enableSound();
      held.add(event.code);
    };
    const onUp = (event: KeyboardEvent) => { held.delete(event.code); };

    ready = requestAnimationFrame(() => {
      try {
        world = createRaceWorld(node, profile.avatar, live?.room.racers.filter((racer) => racer.id !== live.self) ?? []);
        if (live) world.updateRemotes(live.room.racers.flatMap(({ id }, index) =>
          id === live.self ? [] : [{ id, progress: 0, lane: startLane(index, live.room.racers.length) }]));
      } catch (cause) {
        console.error("Race renderer couldn't start", cause);
        setError("This device could not start WebGL. Try another browser or device.");
        return;
      }
      const engine = world.engine;
      const resize = new ResizeObserver(() => engine.resize());
      observer = resize;
      resize.observe(node);
      const start = live ? performance.now() + live.room.startAt - live.offset - Date.now() : performance.now() + 3_000;
      startAt = start;
      let previous = performance.now(), drawTime = 0, lastHud = 0, accumulator = 0, flashUntil = 0;
      let message = "";
      let lastCountdown = -1, lastSteering = 0, wasScraping = false;

      const publish = async () => {
        if (!live || ended) return;
        if (performance.now() >= start) {
          try {
            const data = await eventRequest<{ positions: (Position & { id: string })[] }>({
              action: "position", profile, roomId: live.room.id, position: sim.position(),
            });
            if (!ended) world?.updateRemotes(data.positions);
          } catch {
            // Keep the local race responsive during a short network interruption.
          }
        }
        if (!ended) poll = setTimeout(publish, SNAPSHOT_MS);
      };
      if (live) poll = setTimeout(publish, SNAPSHOT_MS);

      engine.runRenderLoop(() => {
        if (!world || ended) return;
        const now = performance.now();
        const delta = Math.min(0.25, (now - previous) / 1_000);
        drawTime += delta;
        const elapsed = Math.max(0, Math.round(now - start));
        const count = Math.max(0, Math.ceil((start - now) / 1000));
        if (!document.hidden) {
          if (count <= 3) sound.startMusic();
          if (count !== lastCountdown && count <= 3) {
            if (count > 0) sound.countdown(count);
            else sound.go();
          }
        }
        lastCountdown = count;
        const right = held.has("ArrowRight") || held.has("KeyD") || [...pointers.values()].includes(1);
        const left = held.has("ArrowLeft") || held.has("KeyA") || [...pointers.values()].includes(-1);
        const steering = Number(right) - Number(left);
        if (now >= start) {
          if (Math.abs(steering - lastSteering) === 2) sound.skid();
          lastSteering = steering;
          accumulator += Math.min(0.25, Math.max(0, now - Math.max(previous, start)) / 1000);
          const beforeCoins = sim.coins;
          let latestFeedback: keyof typeof feedback | null = null;
          while (accumulator >= 1 / 60 && !sim.finished) {
            sim.step(1 / 60, steering);
            if (sim.feedback) {
              latestFeedback = sim.feedback;
              if (sim.feedback === "reset") sound.crash();
              if (sim.feedback === "slow" || (sim.feedback === "rail" && !wasScraping)) sound.skid();
            }
            wasScraping = sim.feedback === "rail";
            accumulator -= 1 / 60;
          }
          const pickedUp = sim.coins - beforeCoins;
          if (pickedUp) sound.coin();
          if (latestFeedback || pickedUp) {
            message = pickedUp && latestFeedback !== "reset" && latestFeedback !== "rail"
              ? pickedUp === 1 ? feedback.coin : `+${pickedUp} Gingerbread Coins`
              : feedback[latestFeedback!];
            flashUntil = now + 1_400;
          }
        }
        previous = now;
        if (sim.finished || elapsed > RACE_LIMIT_MS) {
          if (sim.finished && elapsed <= RACE_LIMIT_MS) sound.finish();
          else sound.stopMusic();
          ended = true;
          clearTimeout(poll);
          end.current(sim.finished && elapsed <= RACE_LIMIT_MS ? sim.report(elapsed) : null);
          return;
        }
        if (now - lastHud >= 65 || displayedCoins !== sim.coins) {
          setHud({
            time: elapsed + sim.resets * PENALTY_MS, progress: sim.progress, coins: sim.coins,
            count, gates: sim.checkpoints.length, message: now < flashUntil ? message : "",
          });
          lastHud = now;
          displayedCoins = sim.coins;
        }
        world.draw(sim, drawTime, delta, steering);
      });
    });
    let observer: ResizeObserver | undefined;
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      ended = true;
      cancelAnimationFrame(ready);
      clearTimeout(poll);
      observer?.disconnect();
      world?.dispose();
      sound.dispose();
      requestJump.current = soundToggle.current = unlockSound.current = null;
      clear();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [profile, live]);

  function hold(event: PointerEvent<HTMLButtonElement>, direction: number) {
    unlockSound.current?.();
    event.currentTarget.setPointerCapture(event.pointerId);
    touch.current.set(event.pointerId, direction);
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    touch.current.delete(event.pointerId);
  }

  return (
    <main className="race-page">
      <div className="mode-header">
        <div><p className="kicker">{COURSE_NAME} · Santa&apos;s view</p><h1 tabIndex={-1} ref={heading}>{live?.room.mode === "final" ? "Grand Final" : live ? "Reindeer Cup" : "Solo Time Trial"}</h1></div>
        <button className="button quiet" onClick={leave}>Leave race</button>
      </div>
      {live && <ul className="roster" aria-label="Racers">
        {live.room.racers.map((racer) => <li key={racer.id}>
          <span aria-hidden="true">{AVATARS.find(({ id }) => id === racer.avatar)?.icon}</span> {racer.name}{racer.id === live.self ? " (you)" : ""}
        </li>)}
      </ul>}
      <div className="race-frame">
        <canvas ref={canvas} className="race-canvas" aria-label="First-person view of Santa's sleigh on a snowy mountain trail" />
        {!error && <>
          <div className="race-hud">
            <span aria-label="Race time" className="time">{formatTime(hud.time)}</span>
            <span className="tag"><FestiveIcon glyph="coin" /><span className="sr-only">Gingerbread Coins: </span>{hud.coins}</span>
          </div>
          {hud.count > 0 ? <div className="countdown"><strong>{hud.count}</strong><span>Get ready</span></div> : null}
          <div className="race-feedback" role="status">{hud.message}</div>
          <div className="race-progress">
            <progress max={LENGTH} value={hud.progress} aria-label="Descent progress" />
            <span>{hud.gates}/{CHECKPOINTS.length} checkpoints</span>
          </div>
        </>}
        {error && <p className="canvas-message" role="alert">{error}</p>}
      </div>
      {!error && <>
        <div className="steering">
          <button aria-label="Steer left" onPointerDown={(event) => hold(event, -1)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}>&larr; <span>Left</span></button>
          <button type="button" onClick={() => requestJump.current?.()} disabled={hud.count > 0}>Jump &uarr;</button>
          <button aria-label="Steer right" onPointerDown={(event) => hold(event, 1)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}><span>Right</span> &rarr;</button>
        </div>
        <div className="split">
          <p className="game-note">Hold to steer. Jump over logs and rocks with the Jump button, Up, W, or Space.</p>
          <button type="button" className="button quiet compact" aria-pressed={soundOn} onClick={() => soundToggle.current?.()}>
            Sound: {soundOn ? "on" : "off"}
          </button>
        </div>
      </>}
    </main>
  );
}
