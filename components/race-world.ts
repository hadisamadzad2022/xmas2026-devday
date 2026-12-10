import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { CreateRibbon } from "@babylonjs/core/Meshes/Builders/ribbonBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/instancedMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { AVATARS, CHECKPOINTS, type Avatar, type Position, type Racer } from "@/lib/game";
import { LENGTH, MAX_SPEED, OBSTACLES, PICKUPS, ROAD_EDGE, pointAt, type RaceSimulation } from "@/lib/track";
import { box, deerPalette, fir, gift, makeDeer, sphere, star, surface } from "./models";

const labels = ["#ffd276", "#74e0fb", "#ff819c", "#82ebbf"];
type Remote = Position & { current: Position };

export function createRaceWorld(canvas: HTMLCanvasElement, avatar: Avatar, opponents: Racer[]) {
  const engine = new Engine(canvas, true, { stencil: false, powerPreference: "high-performance" });
  engine.setHardwareScalingLevel(1);
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromColor3(Color3.FromHexString("#817da8"), 1);
  scene.fogColor = Color3.FromHexString("#9eacd0");
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 34;
  scene.fogEnd = 143;
  scene.skipPointerMovePicking = true;
  const camera = new UniversalCamera("chase camera", Vector3.Zero(), scene);
  camera.fov = 0.84;
  camera.minZ = 0.35;
  camera.maxZ = 200;
  const sky = new HemisphericLight("moonlit sky", new Vector3(0, 1, 0), scene);
  sky.intensity = 1.12;
  sky.groundColor = Color3.FromHexString("#718ec2");
  const sun = new DirectionalLight("winter sunset", new Vector3(-0.7, -1, 0.7), scene);
  sun.intensity = 0.8;
  sun.diffuse = Color3.FromHexString("#ffe0ac");

  const snow = surface(scene, "snow", "#c1d5f3", 0.04);
  const road = surface(scene, "packed ice", "#708ebb", 0.08);
  const edge = surface(scene, "snowbanks", "#f0eef3");
  const stripe = surface(scene, "pink markers", "#f86485", 0, 0.15);
  const mint = surface(scene, "mint markers", "#65e3bf", 0, 0.16);
  const gold = surface(scene, "checkpoint lights", "#ffe2a0", 0.35, 0.42);
  const bark = surface(scene, "bark", "#765146");
  const needle = surface(scene, "forest", "#23656b");
  const stone = surface(scene, "stone", "#63809c");
  const coin = surface(scene, "gingerbread", "#e28d48", 0.25, 0.35);
  const icing = surface(scene, "icing", "#fff4d9", 0, 0.4);
  const ground = CreateGround("snowfield", { width: 330, height: 290 }, scene);
  ground.position.y = -0.16;
  ground.material = snow;
  ground.isPickable = false;

  function strip(name: string, a: number, b: number, y: number, color: typeof road) {
    const paths = [a, b].map((lane) => Array.from({ length: 249 }, (_, i) => {
      const p = pointAt(i / 248 * LENGTH, lane);
      return new Vector3(p.x, y, p.z);
    }));
    const mesh = CreateRibbon(name, { pathArray: paths, sideOrientation: Mesh.DOUBLESIDE }, scene);
    mesh.material = color;
    mesh.isPickable = false;
    return mesh;
  }
  strip("road", -ROAD_EDGE, ROAD_EDGE, 0, road);
  strip("left snowbank", -ROAD_EDGE - 1.25, -ROAD_EDGE, -0.03, edge);
  strip("right snowbank", ROAD_EDGE, ROAD_EDGE + 1.25, -0.03, edge);
  strip("left edge", -ROAD_EDGE + 0.21, -ROAD_EDGE + 0.31, 0.022, stripe);
  strip("right edge", ROAD_EDGE - 0.31, ROAD_EDGE - 0.21, 0.022, mint);

  const forest = fir(scene, bark, needle, edge);
  forest.position.set(136, 0, 126);
  const template = forest.getChildMeshes() as Mesh[];
  for (let i = 0; i < 86; i++) {
    const at = (i * 45.638) % LENGTH;
    const sign = i % 2 ? 1 : -1;
    const p = pointAt(at, sign * (10 + (i * 17 % 25)));
    const size = 0.67 + (i * 13 % 26) / 21;
    const angle = i * 2.4;
    for (const base of template) {
      const treePart = base.createInstance(`forest-${i}`);
      treePart.position.set(p.x, base.position.y * size - 0.18, p.z);
      treePart.scaling.setAll(size);
      treePart.rotation.y = base.rotation.y + angle;
      treePart.isPickable = false;
    }
  }
  for (let i = 0; i < 22; i++) {
    const p = pointAt(i * 28 + 8, i % 2 ? -8.6 : 8.6);
    const preset = i % 3 ? mint : stripe;
    const present = gift(scene, null, preset, gold, new Vector3(p.x, -0.12, p.z), 0.75 + i % 3 * 0.18);
    present.rotation.y = i * 1.31;
  }

  for (const distance of [0, ...CHECKPOINTS]) {
    const p = pointAt(distance);
    const gate = new TransformNode("checkpoint", scene);
    gate.position.set(p.x, 0, p.z);
    gate.rotation.y = p.rotation;
    const main = distance === 0;
    const pole = main ? stripe : mint;
    for (const side of [-1, 1]) {
      box(scene, gate, pole, side * 6.44, 1.87, 0, 0.43, 3.75, 0.44);
      sphere(scene, gate, gold, side * 6.44, 3.8, 0, 0.48, 0.48, 0.48);
      if (main) for (let band = 0; band < 5; band++) box(scene, gate, icing, side * 6.44, 0.42 + band * 0.71, 0, 0.452, 0.28, 0.46);
    }
    if (main) {
      box(scene, gate, pole, 0, 3.87, 0, 13.3, 0.59, 0.52);
      for (let i = 0; i < 14; i++) {
        box(scene, gate, i % 2 ? icing : stone, (i - 6.5) * 0.89, 0.046, 0, 0.89, 0.048, 1.3);
        sphere(scene, gate, gold, (i - 6.5) * 0.89, 3.88, -0.28, 0.16, 0.16, 0.16);
      }
    }
  }

  OBSTACLES.forEach((item) => {
    const p = pointAt(item.at, item.lane);
    if (item.type === "tree") {
      const tree = fir(scene, bark, needle, edge);
      tree.position.set(p.x, 0, p.z);
      tree.scaling.setAll(0.9);
    } else if (item.type === "rock") {
      const rock = sphere(scene, null, stone, p.x, 0.43, p.z, 2.7, 1.5, 2.08);
      rock.rotation.y = p.rotation + 0.6;
      sphere(scene, null, edge, p.x + 0.25, 1.01, p.z, 1.45, 0.43, 1.37);
    } else if (item.type === "snowman") {
      const snowman = new TransformNode("rolling snowman", scene);
      snowman.position.set(p.x, 0, p.z);
      snowman.rotation.y = p.rotation;
      sphere(scene, snowman, edge, 0, 0.75, 0, 1.7, 1.7, 1.7);
      sphere(scene, snowman, edge, 0, 1.85, 0, 1.28, 1.28, 1.28);
      sphere(scene, snowman, mint, 0, 1.95, 0.57, 0.14, 0.14, 0.14);
      box(scene, snowman, stripe, 0, 1.95, 0.67, 0.22, 0.13, 0.18);
      box(scene, snowman, bark, 0, 2.58, 0, 1.4, 0.18, 1.4);
    } else if (item.type === "lights") {
      const lights = new TransformNode("tangled christmas lights", scene);
      lights.position.set(p.x, 0.15, p.z);
      lights.rotation.y = p.rotation;
      for (let i = 0; i < 8; i++) {
        const bulb = i % 2 ? mint : stripe;
        const angle = i * Math.PI * 0.42;
        box(scene, lights, bark, Math.cos(angle) * 1.25, 0.12 + (i % 3) * 0.11, Math.sin(angle) * 0.55, 0.48, 0.09, 0.09).rotation.y = angle;
        sphere(scene, lights, i % 3 ? gold : bulb, Math.cos(angle) * 1.25, 0.28 + (i % 3) * 0.11, Math.sin(angle) * 0.55, 0.22, 0.22, 0.22);
      }
    } else if (item.type === "elf") {
      const elf = new TransformNode("angry broom elf", scene);
      elf.position.set(p.x, 0, p.z);
      elf.rotation.y = p.rotation;
      sphere(scene, elf, edge, 0, 1.55, 0, 0.95, 1.05, 0.95);
      box(scene, elf, stripe, 0, 2.65, 0, 1.35, 0.22, 1.35).rotation.z = 0.12;
      box(scene, elf, mint, 0.72, 1.15, 0.1, 0.18, 2.2, 0.18).rotation.z = -0.42;
      sphere(scene, elf, stripe, 0.82, 2.32, 0.12, 0.34, 0.34, 0.34);
    } else {
      const log = CreateCylinder("log", { height: 2.8, diameter: 0.84, tessellation: 9 }, scene);
      log.position.set(p.x, 0.37, p.z);
      log.rotation.set(0, p.rotation, Math.PI / 2.08);
      log.material = bark;
      log.isPickable = false;
    }
  });

  const prizes = PICKUPS.map((item) => {
    const at = pointAt(item.at, item.lane);
    const node = new TransformNode(item.type, scene);
    node.position.set(at.x, 1.33, at.z);
    if (item.type === "coin") {
      const disk = CreateCylinder("gingerbread coin", { height: 0.22, diameter: 1.09, tessellation: 14 }, scene);
      disk.parent = node;
      disk.material = coin;
      disk.rotation.x = Math.PI / 2;
      disk.isPickable = false;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          sphere(scene, node, icing, Math.cos(a) * 0.38, Math.sin(a) * 0.38, side * 0.118, 0.091, 0.091, 0.051);
        }
      }
    } else {
      const mesh = star(scene, gold, 0.82);
      mesh.parent = node;
      mesh.rotation.y = at.rotation;
    }
    return node;
  });
  const palette = deerPalette(scene);
  const scarf = surface(scene, "your scarf", AVATARS.find(({ id }) => id === avatar)!.color);
  const player = makeDeer(scene, palette, scarf);
  const snowball = CreateCylinder("crash snowball", { height: 2.2, diameter: 2.2, tessellation: 18 }, scene);
  snowball.material = edge;
  snowball.isPickable = false;
  snowball.setEnabled(false);
  const snowChunks = Array.from({ length: 12 }, (_, i) => {
    const chunk = sphere(scene, null, edge, 0, 0, 0, 0.28, 0.28, 0.28);
    chunk.setEnabled(false);
    chunk.metadata = { angle: i * Math.PI * 2 / 12 };
    return chunk;
  });
  const guests = new Map(opponents.map((racer, i) => {
    const model = makeDeer(scene, palette, surface(scene, `opponent scarf ${i}`, labels[i % labels.length], 0.13, 0.12));
    model.root.setEnabled(false);
    return [racer.id, model];
  }));
  const remotes = new Map<string, Remote>();
  const target = Vector3.Zero();
  let lastProgress = 0;

  function draw(sim: RaceSimulation, seconds: number, deltaSeconds: number) {
    const p = pointAt(sim.progress, sim.lane);
    const behind = pointAt(sim.progress - 7.5, sim.lane * 0.68);
    const ahead = pointAt(sim.progress + 13.7, sim.lane * 0.27);
    const ease = sim.progress + 5 < lastProgress ? 1 : Math.min(1, deltaSeconds * 6);
    lastProgress = sim.progress;
    camera.position.x += (behind.x - camera.position.x) * ease;
    camera.position.z += (behind.z - camera.position.z) * ease;
    camera.position.y = 4.75;
    camera.setTarget(target.set(ahead.x, 0.9, ahead.z));
    player.root.position.set(p.x, 0.05 + sim.jumpHeight, p.z);
    player.root.rotation.y = p.rotation;
    player.root.rotation.z = 0;
    if (sim.crashTime > 0) {
      const phase = 1 - sim.crashTime / 0.95;
      const grows = Math.min(1, phase / 0.68);
      const burst = phase > 0.68 ? (phase - 0.68) / 0.32 : 0;
      const ballSize = 1 + grows * 2.15 * (1 - burst * 0.35);
      player.root.setEnabled(burst > 0.72);
      snowball.setEnabled(burst <= 0.72);
      snowball.position.set(p.x, 1.1 + Math.sin(phase * Math.PI) * 1.15, p.z);
      snowball.rotation.z = phase * Math.PI * 5;
      snowball.rotation.x = phase * Math.PI * 2.5;
      snowball.scaling.setAll(ballSize);
      snowChunks.forEach((chunk, i) => {
        chunk.setEnabled(burst > 0.05);
        const angle = chunk.metadata.angle as number;
        const distance = burst * 4.2;
        chunk.position.set(
          p.x + Math.cos(angle) * distance,
          1.15 + Math.sin(angle * 1.7) * distance * 0.7,
          p.z + Math.sin(angle) * distance,
        );
        chunk.scaling.setAll(0.8 + burst * 1.1);
      });
      player.root.scaling.setAll(1);
      player.root.rotation.z = 0;
      player.root.rotation.x = 0;
    } else {
      player.root.setEnabled(true);
      snowball.setEnabled(false);
      snowChunks.forEach((chunk) => chunk.setEnabled(false));
      player.root.rotation.z = 0;
      player.root.rotation.x = 0;
      player.root.scaling.setAll(1);
    }
    if (sim.crashTime === 0) player.run(seconds, sim.speed / MAX_SPEED);
    prizes.forEach((node, i) => {
      if (sim.collected.has(i)) { if (node.isEnabled()) node.setEnabled(false); return; }
      if (PICKUPS[i].at < sim.progress - 15 || PICKUPS[i].at > sim.progress + 105) { if (node.isEnabled()) node.setEnabled(false); return; }
      if (!node.isEnabled()) node.setEnabled(true);
      node.position.y = 1.35 + Math.sin(seconds * 3 + i) * 0.14;
      node.rotation.y = seconds * 2.45;
    });
    for (const [id, model] of guests) {
      const remote = remotes.get(id);
      if (!remote) continue;
      const blend = remote.progress + 24 < remote.current.progress ? 1 : Math.min(1, deltaSeconds * 7);
      remote.current.progress += (remote.progress - remote.current.progress) * blend;
      remote.current.lane += (remote.lane - remote.current.lane) * blend;
      const at = pointAt(remote.current.progress, remote.current.lane + 0.24);
      model.root.position.set(at.x, 0.05, at.z);
      model.root.rotation.y = at.rotation;
      model.run(seconds, 0.82);
    }
    scene.render();
  }

  const initial = pointAt(-7.5);
  camera.position.set(initial.x, 4.75, initial.z);
  return {
    engine,
    draw,
    updateRemotes(positions: (Position & { id: string })[]) {
      positions.forEach(({ id, progress, lane }) => {
        const model = guests.get(id);
        if (!model) return;
        if (!model.root.isEnabled()) model.root.setEnabled(true);
        const previous = remotes.get(id);
        remotes.set(id, { progress, lane, current: previous?.current ?? { progress, lane } });
      });
    },
    dispose() { engine.dispose(); },
  };
}
