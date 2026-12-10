import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { AVATARS, CHECKPOINTS, type Avatar, type Position, type Racer } from "@/lib/game";
import { COINS, COIN_HEIGHT, LENGTH, MAX_SPEED, OBSTACLES, OBSTACLE_PROFILE, RAIL_LANE, ROAD_EDGE, pointAt, type RaceSimulation } from "@/lib/track";
import { batchParts, box, gingerbreadCoin, sphere, surface } from "./models";
import { addForest, addGuardrails, addSky, addTerrain, makePineVariant } from "./mountain";
import { DRIVER_HEIGHT, makeTeam, teamMaterials } from "./sleigh";
import { addCheeringElves } from "./trail-spectators";

const labels = ["#ffd276", "#74e0fb", "#ff819c", "#82ebbf"];
type Remote = Position & { current: Position };

export function createRaceWorld(canvas: HTMLCanvasElement, avatar: Avatar, opponents: Racer[]) {
  const engine = new Engine(canvas, true, { stencil: false, powerPreference: "high-performance" });
  engine.setHardwareScalingLevel(1);
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromColor3(Color3.FromHexString("#bcd8e8"), 1);
  scene.fogColor = Color3.FromHexString("#c7dce9");
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 49;
  scene.fogEnd = 365;
  scene.skipPointerMovePicking = true;
  const camera = new UniversalCamera("Santa's seated first-person view", Vector3.Zero(), scene);
  camera.fov = 1.12;
  camera.minZ = 0.12;
  camera.maxZ = 570;
  const sky = new HemisphericLight("reflected winter sky", new Vector3(0.25, 1, -0.3), scene);
  sky.intensity = 0.76;
  sky.diffuse = Color3.FromHexString("#ecf7ff");
  sky.groundColor = Color3.FromHexString("#8babc6");
  const sun = new DirectionalLight("low afternoon sun", new Vector3(0.55, -0.7, -0.76), scene);
  sun.intensity = 0.53;
  sun.diffuse = Color3.FromHexString("#ffedcd");

  addSky(scene);
  addTerrain(scene);
  addForest(scene);
  addGuardrails(scene);
  const cheer = addCheeringElves(scene);
  const edge = surface(scene, "powder snow", "#e4f2fc");
  const stripe = surface(scene, "cranberry course markers", "#9d203e", 0.13, 0.08);
  const flag = surface(scene, "checkpoint flags", "#275875", 0, 0.1);
  const gold = surface(scene, "checkpoint lights", "#ffe2a0", 0.35, 0.42);
  const bark = surface(scene, "dark fir bark", "#72534a");
  const wood = surface(scene, "fresh timber", "#ba9271");
  const stone = surface(scene, "exposed granite", "#637281");
  const cookieRim = surface(scene, "caramelised coin edge", "#925025", 0.27, 0.08);
  const bakedCookie = surface(scene, "baked gingerbread", "#b3652a", 0.25, 0.14);
  const cookieFace = surface(scene, "gingerbread coin face", "#d68b40", 0.22, 0.2);
  const icing = surface(scene, "raised icing", "#fff4d9", 0.24, 0.31);
  const pine = surface(scene, "snow-loaded branches", "#ffffff");

  function banner(parent: TransformNode, message: string, subtitle: string, width: number, y: number) {
    const title = new DynamicTexture(message, { width: 768, height: 128 }, scene, true);
    const ctx = title.getContext();
    ctx.fillStyle = "#8c1f36";
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = "#efddbc";
    ctx.fillRect(8, 7, 752, 3);
    ctx.fillRect(8, 118, 752, 3);
    ctx.font = "bold 59px Georgia, serif";
    ctx.fillText(message, (768 - ctx.measureText(message).width) / 2, 70);
    ctx.fillStyle = "#fff9ef";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText(subtitle, (768 - ctx.measureText(subtitle).width) / 2, 103);
    title.update();
    const paint = surface(scene, message, "#ffffff");
    paint.diffuseTexture = title;
    paint.emissiveTexture = title;
    paint.disableLighting = true;
    const mesh = CreatePlane(message, { width, height: width / 7 }, scene);
    mesh.parent = parent;
    mesh.position.set(0, y, -0.41);
    mesh.material = paint;
    mesh.isPickable = false;
  }

  for (const [index, distance] of [0, ...CHECKPOINTS, LENGTH].entries()) {
    const p = pointAt(distance);
    const gate = new TransformNode("checkpoint", scene);
    gate.position.set(p.x, p.y, p.z);
    gate.rotation.y = p.rotation;
    const main = distance === 0 || distance === LENGTH;
    for (const side of [-1, 1]) {
      const height = 5.8;
      const bank = side * p.bank * RAIL_LANE;
      box(scene, gate, bark, side * RAIL_LANE, height / 2 + bank, 0, 0.37, height, 0.39);
      box(scene, gate, edge, side * RAIL_LANE, height + bank, 0, 0.5, 0.16, 0.51);
      box(scene, gate, main ? stripe : flag, side * (RAIL_LANE - 0.6), height - 0.64 + bank, 0, 1.05, 0.6, 0.11);
      sphere(scene, gate, gold, side * RAIL_LANE, height + 0.09 + bank, 0, 0.24, 0.29, 0.25);
    }
    if (!main) {
      const railHeight = 5.8, rise = 1.7;
      const path = Array.from({ length: 25 }, (_, i) => {
        const angle = Math.PI * i / 24;
        const x = -Math.cos(angle) * RAIL_LANE;
        return new Vector3(x, railHeight + p.bank * x + rise * Math.sin(angle), 0);
      });
      const arch = CreateTube("snowy checkpoint arch", { path, radius: 0.31, tessellation: 8 }, scene);
      arch.parent = gate;
      arch.material = stripe;
      arch.isPickable = false;
      for (const point of path.filter((_, i) => i % 3 === 0)) {
        sphere(scene, gate, gold, point.x, point.y + 0.22, -0.16, 0.28, 0.28, 0.28);
      }
      banner(gate, `CHECKPOINT ${index}`, `GATE ${index} OF ${CHECKPOINTS.length}`, 7.7, railHeight + rise - 0.6);
    }
    if (main) {
      box(scene, gate, bark, 0, 5.63, 0, RAIL_LANE * 2 + 0.42, 0.24, 0.32).rotation.z = Math.atan(p.bank);
      banner(gate, distance === 0 ? "FROSTPINE DESCENT" : "FINISH", distance === 0 ? "THE NORTH POLE ALPINE TRAIL" : "SLEIGHED IT", 15, 5.1);
      for (let i = 0; i < 18; i++) {
        const lane = (i - 8.5) * ROAD_EDGE / 9;
        const paint = box(scene, gate, i % 2 ? edge : stone, lane, p.bank * lane + 0.042, 0, ROAD_EDGE / 9, 0.043, 0.5);
        paint.rotation.z = Math.atan(p.bank);
      }
    }
  }

  const warning = surface(scene, "orange obstacle warning", "#f29027", 0.12, 0.24);
  const hazard = surface(scene, "charcoal safety stripes", "#493b35");
  const warningSign = surface(scene, "orange trail warning board", "#ffc45c", 0.1, 0.18);
  const warningInk = new DynamicTexture("obstacle warning symbol", 128, scene, true);
  const warningCanvas = warningInk.getContext();
  warningCanvas.fillStyle = "#ffc45c";
  warningCanvas.fillRect(0, 0, 128, 128);
  warningCanvas.fillStyle = "#472c1e";
  warningCanvas.fillRect(57, 27, 14, 50);
  warningCanvas.fillRect(57, 88, 14, 14);
  warningInk.update();
  warningSign.diffuseTexture = warningInk;
  warningSign.backFaceCulling = false;
  OBSTACLES.forEach((item, i) => {
    const p = pointAt(item.at, item.lane);
    const { halfWidth } = OBSTACLE_PROFILE[item.type];
    const marker = new TransformNode("marked obstacle footprint", scene);
    marker.position.set(p.x, p.y + 0.045, p.z);
    marker.rotation.set(Math.atan2(pointAt(item.at - 1, item.lane).y - pointAt(item.at + 1, item.lane).y, 2),
      p.rotation, Math.atan(p.bank));
    for (const side of [-1, 1]) {
      box(scene, marker, warning, side * halfWidth, 0, -0.73, 0.14, 0.08, 2.75);
      for (let stripeIndex = 0; stripeIndex < 4; stripeIndex++) {
        box(scene, marker, stripeIndex % 2 ? hazard : warning,
          side * (halfWidth - 0.32), 0.013, -2.26 + stripeIndex * 0.22, 0.44, 0.075, 0.23).rotation.y = side * 0.58;
      }
      const postX = side * (halfWidth - 0.11);
      box(scene, marker, hazard, postX, 0.46, -1.38, 0.075, 0.92, 0.085);
      const sign = CreatePlane("obstacle warning plaque", { size: 0.46 }, scene);
      sign.parent = marker;
      sign.position.set(postX, 0.93, -1.42);
      sign.rotation.z = Math.PI / 4;
      sign.material = warningSign;
      sign.isPickable = false;
    }
    if (item.type === "tree") {
      const tree = makePineVariant(scene, i % 3, pine, true);
      tree.position.set(p.x, p.y - 0.11, p.z);
      tree.scaling.setAll(0.72);
      tree.rotation.y = i;
      const band = CreateCylinder("high-visibility trunk band", { height: 0.25, diameter: 0.34, tessellation: 9 }, scene);
      band.position.set(p.x, p.y + 0.64, p.z);
      band.material = warning;
      band.isPickable = false;
    } else if (item.type === "rock") {
      const rock = sphere(scene, null, stone, p.x, p.y + 0.45, p.z, 2.7, 1.47, 2.08);
      rock.rotation.y = p.rotation + 0.6;
      const cap = sphere(scene, null, edge, p.x + 0.18, p.y + 1, p.z, 1.8, 0.48, 1.53);
      cap.rotation.z = 0.16;
      box(scene, marker, warning, 0, 0.65, -0.90, 1.42, 0.13, 0.14);
    } else {
      const fallen = new TransformNode("fallen tree", scene);
      fallen.position.set(p.x, p.y + 0.39, p.z);
      fallen.rotation.y = p.rotation;
      const log = CreateCylinder("log", { height: 2.8, diameter: 0.84, tessellation: 9 }, scene);
      log.parent = fallen;
      log.rotation.z = Math.PI / 2.08;
      log.material = bark;
      log.isPickable = false;
      sphere(scene, fallen, wood, -1.4, 0.1, 0, 0.08, 0.64, 0.68);
      sphere(scene, fallen, wood, 1.4, -0.1, 0, 0.08, 0.64, 0.68);
      box(scene, fallen, edge, 0.07, 0.32, 0, 2.39, 0.13, 0.36).rotation.z = -0.064;
      for (const x of [-0.80, 0.80]) {
        const band = CreateCylinder("high-visibility log strap", { height: 0.17, diameter: 0.87, tessellation: 9 }, scene);
        band.parent = fallen;
        band.position.set(x, x * 0.071, 0);
        band.rotation.z = log.rotation.z;
        band.material = warning;
        band.isPickable = false;
      }
    }
    batchParts(marker);
  });
  const prizes = COINS.map((item) => {
    const at = pointAt(item.at, item.lane);
    const node = new TransformNode("Gingerbread Coin", scene);
    node.position.set(at.x, at.y + COIN_HEIGHT, at.z);
    node.setEnabled(false);
    return { node, y: at.y + COIN_HEIGHT, heading: at.rotation, tx: at.tx, tz: at.tz, x: at.x, z: at.z, poppedAt: null as number | null };
  });
  const coinVisual = new TransformNode("Gingerbread Coin source", scene);
  gingerbreadCoin(scene, coinVisual, 0.93, cookieRim, bakedCookie, cookieFace, icing);
  const coinMeshes = coinVisual.getChildMeshes();
  coinVisual.setEnabled(false);
  const palette = teamMaterials(scene);
  const scarf = surface(scene, "your scarf", AVATARS.find(({ id }) => id === avatar)!.color);
  const player = makeTeam(scene, palette, scarf, true);
  const guests = new Map(opponents.map((racer, i) => {
    const model = makeTeam(scene, palette, surface(scene, `opponent scarf ${i}`, labels[i % labels.length], 0.14, 0.08), false);
    model.setEnabled(false);
    return [racer.id, model];
  }));
  const remotes = new Map<string, Remote>();
  const target = Vector3.Zero();
  const snowballImpact = Vector3.Zero();
  let lastProgress = -1, steer = 0, lookHeading = 0;

  function resize() {
    engine.resize();
    const aspect = engine.getAspectRatio(camera);
    camera.fov = Math.max(1.12, Math.min(1.49, 2 * Math.atan(Math.tan(0.4) / aspect)));
  }
  resize();

  function draw(sim: RaceSimulation, seconds: number, deltaSeconds: number, steering: number) {
    steer += (steering - steer) * Math.min(1, deltaSeconds * 10);
    const pace = sim.speed / MAX_SPEED;
    const p = player.animate(sim, seconds, pace, steer);
    const position = pointAt(sim.progress - 0.41, sim.lane);
    const ahead = pointAt(sim.progress + 14, sim.lane);
    const bend = Math.atan2(ahead.x - position.x, ahead.z - position.z) - p.rotation;
    const look = p.rotation + Math.max(-0.18, Math.min(0.18, Math.atan2(Math.sin(bend), Math.cos(bend)))) + steer * 0.021;
    const ease = lastProgress < 0 || sim.progress + 5 < lastProgress ? 1 : Math.min(1, deltaSeconds * 16);
    lastProgress = sim.progress;
    lookHeading += Math.atan2(Math.sin(look - lookHeading), Math.cos(look - lookHeading)) * ease;
    camera.position.set(position.x, position.y + DRIVER_HEIGHT + sim.jumpHeight + Math.sin(seconds * 10) * pace * 0.025, position.z);
    // Ease the look direction without delaying the sleigh or rolling the horizon.
    camera.setTarget(target.set(
      camera.position.x + Math.sin(lookHeading) * 14,
      ahead.y + 1.82 + sim.jumpHeight * 0.78,
      camera.position.z + Math.cos(lookHeading) * 14,
    ));
    snowballImpact.set(p.x + p.tx * 1.14, p.y + sim.jumpHeight + 1.48, p.z + p.tz * 1.14);
    const snowballHits = cheer(sim.progress, seconds, sim.lane, sim.speed, snowballImpact);
    prizes.forEach((prize, i) => {
      const { node, y, heading, tx, tz, x, z } = prize;
      if (sim.collected.has(i)) prize.poppedAt ??= seconds;
      const age = prize.poppedAt === null ? null : seconds - prize.poppedAt;
      if ((age !== null && age >= 0.49) || COINS[i].at < sim.progress - 16 || COINS[i].at > sim.progress + 99) {
        if (node.isEnabled()) node.setEnabled(false);
        return;
      }
      if (!node.getChildren().length) {
        coinMeshes.forEach((mesh) => { mesh.clone(mesh.name, node)?.setEnabled(true); });
      }
      if (!node.isEnabled()) node.setEnabled(true);
      if (age !== null) {
        const t = age / 0.49, shrink = Math.max(0.02, 1 - Math.max(0, t - 0.24) / 0.76);
        node.position.set(x + tx * age * 4.3, y + 3.9 * (1 - (1 - t) ** 2), z + tz * age * 4.3);
        node.scaling.setAll(shrink * (1 + Math.sin(Math.min(t * 2.8, 1) * Math.PI) * 0.23));
        node.rotation.y = heading + age * 9.7;
      } else {
        node.position.y = y + Math.sin(seconds * 3.1 + i * 0.25) * 0.12;
        node.rotation.y = heading + Math.sin(seconds * 2.15 + i * 0.42) * 0.79;
      }
    });
    for (const [id, model] of guests) {
      const remote = remotes.get(id);
      if (!remote || Math.abs(remote.progress - sim.progress) > 105) { model.setEnabled(false); continue; }
      model.setEnabled(true);
      const blend = remote.progress + 24 < remote.current.progress ? 1 : Math.min(1, deltaSeconds * 7);
      remote.current.progress += (remote.progress - remote.current.progress) * blend;
      remote.current.lane += (remote.lane - remote.current.lane) * blend;
      const currentLift = remote.current.jumpHeight ?? 0;
      remote.current.jumpHeight = currentLift + ((remote.jumpHeight ?? 0) - currentLift) * blend;
      model.animate(remote.current, seconds, remote.progress === 0 ? 0 : 0.82);
    }
    scene.render();
    return snowballHits;
  }

  return {
    engine,
    draw,
    resize,
    updateRemotes(positions: (Position & { id: string })[]) {
      positions.forEach(({ id, progress, lane, jumpHeight }) => {
        const model = guests.get(id);
        if (!model) return;
        const previous = remotes.get(id);
        remotes.set(id, { progress, lane, jumpHeight, current: previous?.current ?? { progress, lane, jumpHeight } });
      });
    },
    dispose() { engine.dispose(); },
  };
}
