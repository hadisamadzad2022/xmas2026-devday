import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { RAIL_LANE, mountainHeight, pointAt } from "@/lib/track";
import { RELEASE_DISTANCE, SNOWBALL_FLIGHT, WINDUP_DISTANCE, releaseSnowball, snowballArc, snowballHitsSleigh, throwTarget, type SnowPoint } from "@/lib/trail-throws";
import { batchParts, box, sphere, surface } from "./models";

type Spectator = { progress: number; side: -1 | 1; setback: number; throwing?: boolean };

const throwers = [
  [43, 1], [84, -1], [141, 1], [193, -1], [248, 1], [295, -1],
  [350, 1], [396, -1], [453, 1], [510, -1], [554, 1], [590, -1],
] as const;

const spectators: Spectator[] = throwers.flatMap(([progress, side], i): Spectator[] => {
  const opposite = side === 1 ? -1 : 1;
  const spacing = i % 3;
  return [
    { progress: progress - 6 - spacing, side, setback: 1.65 },
    { progress, side, setback: 0.92, throwing: true },
    { progress: progress + 4 + spacing, side, setback: 1.22 },
    { progress: progress - 10 + spacing, side: opposite, setback: 0.97 },
    { progress: progress - 1, side: opposite, setback: 1.74 },
    { progress: progress + 7 - spacing, side: opposite, setback: 1.15 },
  ];
});
spectators.push(
  { progress: 26, side: -1, setback: 0.97 },
  { progress: 30, side: 1, setback: 1.10 },
  { progress: 605, side: -1, setback: 1.42 },
  { progress: 607, side: 1, setback: 0.97 },
  { progress: 611, side: -1, setback: 0.91 },
  { progress: 613, side: 1, setback: 1.64 },
);

export function addCheeringElves(scene: Scene) {
  const evergreen = surface(scene, "elf green coat", "#22734e", 0.15);
  const cranberry = surface(scene, "elf red coat", "#bb2849", 0.15);
  const bright = surface(scene, "elf mint scarf", "#69ce9d", 0.1);
  const skin = surface(scene, "elf skin", "#e8ae83", 0.15);
  const brownSkin = surface(scene, "elf skin warm", "#b46c4c", 0.15);
  const leather = surface(scene, "elf boots", "#38302d", 0.12);
  const trim = surface(scene, "elf hat and cuff trim", "#fff4df", 0.12);
  const gold = surface(scene, "elf buckles and bells", "#e9b24e", 0.42, 0.15);
  const snow = surface(scene, "packed snowball", "#dceaf6", 0.16, 0.13);
  const powder = surface(scene, "scattered snow", "#eef6ff", 0.07, 0.2);

  const elves = spectators.map(({ progress, side, setback, throwing }, i) => {
    const p = pointAt(progress, side * (RAIL_LANE + setback));
    const racer = pointAt(progress - 8);
    const root = new TransformNode("cheering elf", scene);
    root.position.set(p.x, Math.max(mountainHeight(p.x, p.z), p.y - 0.59) + 0.16, p.z);
    root.rotation.y = Math.atan2(racer.x - p.x, racer.z - p.z);
    const scale = 0.95 + i % 3 * 0.11;
    root.scaling.set(scale, scale * 1.32, scale);
    const upper = new TransformNode("elf jacket and waving arms", scene);
    upper.parent = root;
    const coat = i % 2 ? cranberry : evergreen, accent = i % 2 ? bright : cranberry;
    const face = i % 3 ? skin : brownSkin;
    sphere(scene, upper, coat, 0, 0.91, 0, 0.81, 0.92, 0.62);
    box(scene, upper, leather, 0, 0.8, 0, 0.71, 0.17, 0.54);
    box(scene, upper, gold, 0, 0.81, 0.293, 0.21, 0.16, 0.07);
    sphere(scene, upper, accent, 0, 1.32, 0.022, 0.58, 0.17, 0.55);
    sphere(scene, upper, face, 0, 1.62, 0.026, 0.565, 0.61, 0.525);
    sphere(scene, upper, face, 0.008, 1.625, 0.285, 0.137, 0.122, 0.13);
    sphere(scene, upper, leather, 0, 1.505, 0.267, 0.15, 0.067, 0.04);
    const hat = CreateCylinder("pointed elf hat", { height: 0.56, diameterBottom: 0.59, diameterTop: 0.025, tessellation: 11 }, scene);
    hat.parent = upper;
    hat.position.set(-0.068, 2.0, -0.04);
    hat.rotation.z = 0.2;
    hat.material = coat;
    hat.isPickable = false;
    sphere(scene, upper, trim, 0, 1.8, -0.015, 0.628, 0.13, 0.582);
    sphere(scene, upper, gold, -0.12, 2.29, -0.065, 0.15, 0.15, 0.15);

    const arms = [-1, 1].map((hand) => {
      box(scene, root, coat, hand * 0.187, 0.33, 0, 0.2, 0.55, 0.22);
      sphere(scene, root, leather, hand * 0.187, 0.13, 0.145, 0.237, 0.225, 0.442);
      sphere(scene, upper, face, hand * 0.284, 1.65, 0.026, 0.11, 0.25, 0.153).rotation.z = hand * -0.73;
      sphere(scene, upper, leather, hand * 0.105, 1.687, 0.265, 0.061, 0.077, 0.034);
      const arm = new TransformNode("waving elf arm", scene);
      arm.parent = upper;
      arm.position.set(hand * 0.36, 1.19, 0.03);
      sphere(scene, arm, coat, hand * 0.23, 0, 0, 0.53, 0.24, 0.23);
      sphere(scene, arm, trim, hand * 0.451, 0, 0, 0.13, 0.226, 0.224);
      sphere(scene, arm, accent, hand * 0.55, 0.017, 0, 0.19, 0.19, 0.16);
      batchParts(arm);
      return arm;
    });
    batchParts(root);
    batchParts(upper);
    const mitten = new TransformNode("elf snowball release", scene);
    mitten.parent = arms[1];
    mitten.position.set(0.62, 0.06, 0.045);
    const held = throwing ? sphere(scene, mitten, snow, 0.1, 0.05, 0, 0.41, 0.39, 0.43) : null;
    held?.setEnabled(false);
    root.setEnabled(false);
    return { progress, side, root, upper, arms, mitten, held, released: -Infinity, spent: false };
  });

  const projectiles = Array.from({ length: 3 }, () => {
    const ball = sphere(scene, null, snow, 0, 0, 0, 0.64, 0.62, 0.66);
    const flakes = Array.from({ length: 6 }, (_, index) => {
      const size = 0.12 + index % 3 * 0.045;
      return sphere(scene, null, powder, 0, 0, 0, size, size * 0.82, size);
    });
    ball.setEnabled(false);
    flakes.forEach((mesh) => mesh.setEnabled(false));
    return { ball, flakes, start: -Infinity, hit: -Infinity, from: Vector3.Zero(), to: Vector3.Zero() };
  });
  let lastProgress = 0;

  return (progress: number, seconds: number, lane: number, speed: number, sleigh: SnowPoint) => {
    let hits = 0;
    if (progress + 5 < lastProgress) {
      elves.forEach((elf) => {
        if (elf.progress - progress <= RELEASE_DISTANCE + 2) return;
        elf.spent = false;
        elf.released = -Infinity;
      });
      projectiles.forEach((shot) => { shot.start = shot.hit = -Infinity; });
    }
    elves.forEach((elf, i) => {
      const distance = elf.progress - progress;
      const visible = distance >= -13 && distance < 78;
      if (elf.root.isEnabled() !== visible) elf.root.setEnabled(visible);
      if (!visible) return;
      const bounce = seconds * 7.9 + i * 1.17;
      elf.upper.position.y = Math.max(0, Math.sin(bounce * 0.72)) * 0.11;
      elf.arms[0].rotation.z = -0.41 - Math.sin(bounce) * 0.81;
      elf.arms[1].rotation.z = 0.71 + Math.sin(bounce + 1.26) * 0.53;
      elf.arms[1].rotation.y = Math.sin(bounce * 0.85) * 0.28;
      if (!elf.held) return;
      const windup = !elf.spent && distance <= WINDUP_DISTANCE && distance > 0;
      if (elf.held.isEnabled() !== windup) elf.held.setEnabled(windup);
      if (windup) {
        const t = Math.max(0, Math.min(1, (WINDUP_DISTANCE - distance) / (WINDUP_DISTANCE - RELEASE_DISTANCE)));
        const aim = pointAt(progress + 12, lane);
        elf.root.rotation.y = Math.atan2(aim.x - elf.root.position.x, aim.z - elf.root.position.z);
        elf.arms[1].rotation.set(0.22, 0.48 - t * 1.27, 0.55 + Math.sin(t * Math.PI) * 1.20 + t * 0.15);
        if (releaseSnowball(elf.progress - lastProgress, distance)) {
          const shot = projectiles.find((entry) => seconds - entry.start >= SNOWBALL_FLIGHT + 0.25);
          if (shot) {
            elf.mitten.computeWorldMatrix(true);
            shot.from.copyFrom(elf.mitten.getAbsolutePosition());
            const aim = throwTarget(progress, speed, lane, elf.side);
            const hit = pointAt(aim.progress, aim.lane);
            shot.to.set(hit.x, hit.y + 1.56, hit.z);
            shot.start = elf.released = seconds;
            shot.hit = -Infinity;
            elf.spent = true;
            elf.held.setEnabled(false);
          }
        }
      } else if (seconds - elf.released < 0.37) {
        const t = (seconds - elf.released) / 0.37;
        elf.arms[1].rotation.set(0.22 * (1 - t), -0.79 - 0.42 * Math.sin(t * Math.PI), 0.70 - t * 0.68);
      } else {
        elf.arms[1].rotation.x = 0;
      }
    });
    projectiles.forEach((shot) => {
      const { ball, flakes, from, to, start } = shot;
      const age = seconds - start;
      let flying = age < SNOWBALL_FLIGHT && shot.hit === -Infinity;
      if (flying) {
        snowballArc(from, to, age / SNOWBALL_FLIGHT, ball.position);
        if (age > SNOWBALL_FLIGHT * 0.75 && snowballHitsSleigh(ball.position, sleigh)) {
          shot.hit = seconds;
          hits++;
          to.copyFrom(ball.position);
          flying = false;
        }
      }
      if (ball.isEnabled() !== flying) ball.setEnabled(flying);
      if (flying) {
        ball.rotation.set(age * 4.5, age * 6.1, age * 2.9);
      }
      const burst = seconds - (shot.hit === -Infinity ? start + SNOWBALL_FLIGHT : shot.hit);
      const scattering = burst >= 0 && burst < 0.25;
      flakes.forEach((mesh, i) => {
        if (mesh.isEnabled() !== scattering) mesh.setEnabled(scattering);
        if (!scattering) return;
        const t = burst / 0.25, angle = i * Math.PI / 3;
        mesh.position.set(to.x + Math.cos(angle) * t * 0.72, to.y + t * (0.98 - t * 0.65), to.z + Math.sin(angle) * t * 0.72);
        mesh.scaling.setAll(1 - t * 0.88);
      });
    });
    lastProgress = progress;
    return hits;
  };
}
