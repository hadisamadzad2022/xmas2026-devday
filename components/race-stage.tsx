"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AVATARS, CHECKPOINTS, PENALTY_MS, RACE_LIMIT_MS, formatTime, type Position, type Profile, type RaceReport, type Room } from "@/lib/game";
import { LENGTH, RaceSimulation, startLane } from "@/lib/track";
import { eventRequest } from "@/lib/client-api";
import { createRaceWorld } from "./race-world";
import { RaceSound } from "@/lib/race-sound";

export type LiveHeat = { room: Room; self: string; offset: number };
const SNAPSHOT_MS = 335;
const feedback = {
  reset: "Checkpoint reset · +2 seconds",
  bonk: "Bonk!",
  slow: "Glancing hit · speed down",
  checkpoint: "Checkpoint cleared",
  coin: "+1 Gingerbread Coin",
  star: "+1 star",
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
  const jumpControl = useRef<(() => void) | null>(null);
  const [error, setError] = useState("");
  const [hud, setHud] = useState({ time: 0, progress: 0, coins: 0, stars: 0, count: 3, gates: 0, message: "" });
  const santaCheer = hud.progress >= 540
    ? "Santa: Finish strong!"
    : hud.progress >= 420
      ? "Santa: Amazing run!"
      : hud.progress >= 230
        ? "Santa: Keep going!"
        : hud.progress >= 80
          ? "Santa: Nice run!"
          : "Ho ho, ho!";

  useEffect(() => { end.current = finish; }, [finish]);
  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const sim = new RaceSimulation();
    if (live) sim.lane = startLane(live.room.racers.findIndex(({ id }) => id === live.self), live.room.racers.length);
    let world: ReturnType<typeof createRaceWorld> | undefined;
    let ready = 0, poll: ReturnType<typeof setTimeout> | undefined;
    let ended = false;
    const held = keys.current, pointers = touch.current;
    const sound = new RaceSound();
    jumpControl.current = () => { sim.jump(); sound.jump(); };
    void sound.unlock();
    const clear = () => { held.clear(); pointers.clear(); };
    const onDown = (event: KeyboardEvent) => {
      const isSteering = event.code === "ArrowLeft" || event.code === "ArrowRight" || event.code === "KeyA" || event.code === "KeyD";
      const isJump = event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space";
      if (!isSteering && !isJump) return;
      event.preventDefault();
      void sound.unlock();
      if (isJump) {
        sim.jump();
        sound.jump();
      }
      else held.add(event.code);
    };
    const onUp = (event: KeyboardEvent) => { held.delete(event.code); };
    const onPointerDown = () => { void sound.unlock(); };

    ready = requestAnimationFrame(() => {
      const start = live ? performance.now() + live.room.startAt - live.offset - Date.now() : performance.now() + 3_000;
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
      let previous = performance.now(), drawTime = 0, lastHud = 0, accumulator = 0, flashUntil = 0;
      let lastSteering = 0;
      let message = "";
      let lastCountdown = 0;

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
        if (count > 0 && count <= 3) {
          sound.startRunning();
          if (count !== lastCountdown) {
            sound.countdown(count);
            lastCountdown = count;
          }
        } else if (count === 0 && lastCountdown > 0) {
          sound.go();
          lastCountdown = 0;
        }
        if (now >= start) {
          accumulator += Math.min(0.25, Math.max(0, now - Math.max(previous, start)) / 1000);
          const right = held.has("ArrowRight") || held.has("KeyD") || [...pointers.values()].includes(1);
          const left = held.has("ArrowLeft") || held.has("KeyA") || [...pointers.values()].includes(-1);
          const steering = Number(right) - Number(left);
          if (Math.abs(steering - lastSteering) === 2) sound.skid();
          lastSteering = steering;
          while (accumulator >= 1 / 60 && !sim.finished) {
            sim.step(1 / 60, Number(right) - Number(left));
            if (sim.feedback) {
              message = feedback[sim.feedback];
              flashUntil = now + 1_400;
              if (sim.feedback === "coin" || sim.feedback === "star") sound.coin();
              if (sim.feedback === "bonk") {
                sound.bonk();
                sound.crash();
              }
              if (sim.feedback === "reset") sound.crash();
            }
            accumulator -= 1 / 60;
          }
        }
        previous = now;
        if (sim.finished || elapsed > RACE_LIMIT_MS) {
          if (sim.finished) sound.finish();
          sound.stopRunning();
          ended = true;
          clearTimeout(poll);
          end.current(sim.finished && elapsed <= RACE_LIMIT_MS ? sim.report(elapsed) : null);
          return;
        }
        if (now >= start && !sim.finished) sound.startRunning();
        if (now - lastHud >= 65) {
          setHud({
            time: elapsed + sim.resets * PENALTY_MS, progress: sim.progress, coins: sim.coins, stars: sim.stars,
            count, gates: sim.checkpoints.length, message: now < flashUntil ? message : "",
          });
          lastHud = now;
        }
        world.draw(sim, drawTime, delta);
      });
    });
    let observer: ResizeObserver | undefined;
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      ended = true;
      cancelAnimationFrame(ready);
      clearTimeout(poll);
      observer?.disconnect();
      world?.dispose();
      sound.dispose();
      jumpControl.current = null;
      clear();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [profile, live]);

  function hold(event: PointerEvent<HTMLButtonElement>, direction: number) {
    event.currentTarget.setPointerCapture(event.pointerId);
    touch.current.set(event.pointerId, direction);
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    touch.current.delete(event.pointerId);
  }

  return (
    <main className="race-page">
      <div className="mode-header">
        <div><p className="kicker">Frostpine Circuit</p><h1 tabIndex={-1} ref={heading}>{live?.room.mode === "final" ? "Grand Final" : live ? "Reindeer Cup" : "Solo Time Trial"}</h1></div>
        <button className="button quiet" onClick={leave}>Leave race</button>
      </div>
      {live && <ul className="roster" aria-label="Racers">
        {live.room.racers.map((racer) => <li key={racer.id}>
          <span aria-hidden="true">{AVATARS.find(({ id }) => id === racer.avatar)?.icon}</span> {racer.name}{racer.id === live.self ? " (you)" : ""}
        </li>)}
      </ul>}
      <div className="race-frame">
        <canvas ref={canvas} className="race-canvas" aria-label="3D snowy race track" />
        {!error && <>
          <div className="race-hud">
            <span aria-label="Race time" className="time">{formatTime(hud.time)}</span>
            <span className="tag"><span aria-hidden="true">{"\u{1F36A}"}</span> {hud.coins}</span>
            <span className="tag"><span aria-hidden="true">{"\u{2605}"}</span> {hud.stars}</span>
          </div>
          {hud.count > 0 ? <div className="countdown"><strong>{hud.count}</strong><span>Get ready</span></div> : null}
          {hud.count === 0 && <div className="race-santa" aria-label={santaCheer}>
            <span className="santa-speech">{santaCheer}</span>
            <img src="/santa-cheer.svg" alt="Santa cheering" />
          </div>}
          <div className="race-feedback" role="status">{hud.message}</div>
          <div className="race-progress">
            <progress max={LENGTH} value={hud.progress} aria-label="Lap progress" />
            <span>{hud.gates}/{CHECKPOINTS.length} checkpoints</span>
          </div>
        </>}
        {error && <p className="canvas-message" role="alert">{error}</p>}
      </div>
      {!error && <>
        <div className="steering">
          <button aria-label="Steer left" onPointerDown={(event) => hold(event, -1)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}>&larr; <span>Left</span></button>
          <span className="steering-hint"><button className="jump-button" onPointerDown={() => jumpControl.current?.()} aria-label="Jump over an obstacle">Jump ↑</button></span>
          <button aria-label="Steer right" onPointerDown={(event) => hold(event, 1)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}><span>Right</span> &rarr;</button>
        </div>
        <p className="game-note">Dodge trees, rocks and logs. Hard hits reset you to the last gate and add two seconds.</p>
      </>}
    </main>
  );
}
