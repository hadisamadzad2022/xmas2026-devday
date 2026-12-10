import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { box, surface } from "./models";

export function workshopTrain(scene: Scene) {
  const track = new TransformNode("wooden train track", scene);
  const wood = surface(scene, "oiled walnut sleepers", "#86553a", 0.14);
  const brass = surface(scene, "train brass fittings", "#c89a54", 0.75);
  const red = surface(scene, "lacquered locomotive", "#9d2933", 0.58);
  const iron = surface(scene, "cast iron wheels", "#333033", 0.36);
  const radius = 1.83;
  for (const offset of [-0.085, 0.085]) {
    const rail = CreateTorus("train rail", { diameter: 2 * (radius + offset), thickness: 0.023, tessellation: 92 }, scene);
    rail.parent = track;
    rail.position.y = 0.034;
    rail.material = brass;
    rail.isPickable = false;
  }
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    box(scene, track, wood, Math.cos(a) * radius, 0.016, Math.sin(a) * radius, 0.26, 0.027, 0.057).rotation.y = -a;
  }
  const cars = [0, 1, 2].map((i) => {
    const car = new TransformNode("wooden train car", scene);
    car.parent = track;
    box(scene, car, wood, 0, 0.107, 0, 0.21, 0.052, 0.36);
    if (i === 0) {
      box(scene, car, red, 0, 0.232, -0.095, 0.18, 0.19, 0.135);
      box(scene, car, iron, 0, 0.336, -0.095, 0.22, 0.035, 0.17);
      const boiler = CreateCylinder("rounded train boiler", { height: 0.21, diameter: 0.128, tessellation: 18 }, scene);
      boiler.parent = car;
      boiler.position.set(0, 0.203, 0.051);
      boiler.rotation.x = Math.PI / 2;
      boiler.material = red;
      boiler.isPickable = false;
      box(scene, car, brass, 0, 0.204, 0.162, 0.087, 0.08, 0.019);
      box(scene, car, iron, 0, 0.291, 0.102, 0.063, 0.095, 0.065);
    } else {
      box(scene, car, i === 1 ? red : wood, 0, 0.175, 0, 0.192, 0.092, 0.274);
      box(scene, car, brass, 0, 0.229, 0.025, 0.092, 0.088, 0.095);
    }
    for (const x of [-0.105, 0.105]) for (const z of [-0.109, 0.108]) {
      const wheel = CreateCylinder("flanged wheel", { height: 0.031, diameter: 0.105, tessellation: 14 }, scene);
      wheel.parent = car;
      wheel.position.set(x, 0.077, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = iron;
      wheel.isPickable = false;
    }
    return car;
  });
  track.setEnabled(false);
  return {
    show(lit: boolean) { track.setEnabled(lit); },
    animate(phase: number) {
      cars.forEach((car, i) => {
        const a = phase - i * 0.22;
        car.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        car.rotation.y = -a;
      });
    },
  };
}
