import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { RAIL_LANE, mountainHeight, pointAt } from "@/lib/track";
import { box, sphere, surface } from "./models";

export function addCheeringElves(scene: Scene) {
  const evergreen = surface(scene, "elf green coat", "#22734e", 0.15);
  const cranberry = surface(scene, "elf red coat", "#bb2849", 0.15);
  const bright = surface(scene, "elf mint scarf", "#69ce9d", 0.1);
  const skin = surface(scene, "elf skin", "#e8ae83", 0.15);
  const brownSkin = surface(scene, "elf skin warm", "#b46c4c", 0.15);
  const leather = surface(scene, "elf boots", "#38302d", 0.12);
  const trim = surface(scene, "elf hat and cuff trim", "#fff4df", 0.12);
  const gold = surface(scene, "elf buckles and bells", "#e9b24e", 0.42, 0.15);

  const placements = [[27, -1], [31, 1], [146, 1], [199, -1], [292, 1], [399, -1], [578, 1], [607, -1]];
  const elves = placements.map(([progress, side], i) => {
    const p = pointAt(progress, side * (RAIL_LANE + 0.92));
    const racer = pointAt(progress - 8);
    const root = new TransformNode("cheering elf", scene);
    root.position.set(p.x, Math.max(mountainHeight(p.x, p.z), p.y - 0.59) + 0.16, p.z);
    root.rotation.y = Math.atan2(racer.x - p.x, racer.z - p.z);
    root.scaling.setAll(0.95 + i % 3 * 0.11);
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
      return arm;
    });
    return { progress, root, upper, arms };
  });

  return (progress: number, seconds: number) => {
    elves.forEach((elf, i) => {
      const distance = elf.progress - progress;
      const visible = distance >= -13 && distance < 107;
      if (elf.root.isEnabled() !== visible) elf.root.setEnabled(visible);
      if (!visible) return;
      const bounce = seconds * 7.9 + i * 1.17;
      elf.upper.position.y = Math.max(0, Math.sin(bounce * 0.72)) * 0.11;
      elf.arms[0].rotation.z = -0.41 - Math.sin(bounce) * 0.81;
      elf.arms[1].rotation.z = 0.71 + Math.sin(bounce + 1.26) * 0.53;
      elf.arms[1].rotation.y = Math.sin(bounce * 0.85) * 0.28;
    });
  };
}
