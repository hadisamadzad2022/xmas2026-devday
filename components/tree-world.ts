import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import "@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput";
import "@babylonjs/core/Culling/ray";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { AVATARS, TREES, slotsFor, type Item, type Save } from "@/lib/game";
import { deerPalette, makeDeer, sphere, surface } from "./models";
import { addCottage } from "./cottage";
import { createGarland, createOrnament, ornamentPalette, renderOrnamentPreviews } from "./ornaments";
import { addWorkshopFir } from "./workshop-fir";
import { cottagePresents } from "./workshop-presents";

const FOCUS_Y = 2.19;

export function createTreeWorld(canvas: HTMLCanvasElement, onPick: (slot: string) => void) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: false, powerPreference: "low-power" });
  engine.setHardwareScalingLevel(1 / Math.min(1.6, window.devicePixelRatio));
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromColor3(Color3.FromHexString("#c2966e"), 1);
  scene.skipPointerMovePicking = true;
  const camera = new ArcRotateCamera("cottage postcard camera", Math.PI / 2, 1.43, 7.9, new Vector3(0, FOCUS_Y, 0), scene);
  camera.fov = 0.66;
  camera.minZ = 0.15;
  camera.maxZ = 45;
  camera.lowerAlphaLimit = 1.03;
  camera.upperAlphaLimit = 2.12;
  camera.lowerBetaLimit = 1.02;
  camera.upperBetaLimit = 1.51;
  camera.panningSensibility = 0;
  camera.wheelDeltaPercentage = 0.021;
  camera.attachControl(canvas, true);
  const fill = new HemisphericLight("warm interior bounce", new Vector3(-0.2, 1, 0.7), scene);
  fill.groundColor = Color3.FromHexString("#a78771");
  fill.diffuse = Color3.FromHexString("#fff1d9");
  fill.intensity = 0.69;
  const key = new DirectionalLight("golden overhead room light", new Vector3(-0.34, -0.67, -0.56), scene);
  key.position.set(4, 7, 6);
  key.diffuse = Color3.FromHexString("#fff0df");
  key.intensity = 0.59;
  key.shadowFrustumSize = 15;
  key.shadowMinZ = 0.5;
  key.shadowMaxZ = 25;
  const lamp = new PointLight("cottage lamp", new Vector3(3.62, 3.27, -3.63), scene);
  lamp.diffuse = Color3.FromHexString("#ffcc8b");
  lamp.intensity = 0.42;
  const hearth = new PointLight("amber hearth", new Vector3(-3.14, 0.9, -2.92), scene);
  hearth.diffuse = Color3.FromHexString("#ffae67");
  hearth.intensity = 0.46;
  const animateCottage = addCottage(scene, hearth);
  const shadows = new ShadowGenerator(1024, key);
  shadows.usePoissonSampling = true;
  shadows.bias = 0.0015;
  shadows.normalBias = 0.025;
  const finishes = ornamentPalette(scene);
  const base = surface(scene, "midnight blue", "#273e65", 0.26);
  const cream = surface(scene, "cream icing", "#fff0cf", 0.04, 0.23);
  const guide = surface(scene, "empty hanging point", "#a9d7ba", 0.22, 0.16);
  const occupied = surface(scene, "occupied snap point", "#ffd387", 0.1, 0.4);
  const colours = Object.fromEntries(AVATARS.map(({ id, color }) => [id, surface(scene, `avatar ${id}`, color)]));
  const deer = deerPalette(scene);

  const basket = CreateCylinder("woven tree collar", { height: 0.28, diameterTop: 0.57, diameterBottom: 0.72, tessellation: 18 }, scene);
  basket.position.y = 0.14;
  const wicker = surface(scene, "wicker at the tree base", "#966640", 0.11);
  basket.material = wicker;
  basket.isPickable = false;
  const reed = surface(scene, "honey brown basket reeds", "#b18559", 0.17);
  for (let row = 0; row < 9; row++) {
    const weave = CreateTorus("woven willow ring", { diameter: 0.714 - row * 0.0165, thickness: 0.015, tessellation: 38 }, scene);
    weave.position.y = 0.026 + row * 0.028;
    weave.material = row % 3 ? reed : wicker;
    weave.isPickable = false;
    weave.receiveShadows = true;
  }
  cottagePresents(scene).forEach((parcel) => {
    parcel.getChildMeshes().forEach((mesh) => { shadows.addShadowCaster(mesh); mesh.receiveShadows = true; });
  });

  const root = new TransformNode("tree", scene);
  addWorkshopFir(scene, root);
  root.getChildMeshes().forEach((mesh) => shadows.addShadowCaster(mesh));
  shadows.addShadowCaster(basket);
  let decor = new TransformNode("decorations", scene);
  let actor = new TransformNode("portrait avatar", scene);
  let disposed = false;
  let previewsJob: Promise<Partial<Record<Item, string>>> | undefined;
  let idealRadius = camera.radius;
  function fit() {
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    const zoom = camera.radius / idealRadius;
    camera.fovMode = aspect < 0.88 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    camera.fov = aspect < 0.88 ? 0.84 : 0.72;
    idealRadius = (aspect < 0.88 ? 6.77 : 8.17) + (aspect < 0.73 ? (0.73 - aspect) * 1.15 : 0);
    camera.lowerRadiusLimit = idealRadius * (aspect < 0.88 ? 0.87 : 0.96);
    camera.upperRadiusLimit = idealRadius * 1.17;
    camera.radius = Math.max(camera.lowerRadiusLimit, Math.min(camera.upperRadiusLimit, idealRadius * zoom));
    camera.target.y = FOCUS_Y;
  }
  fit();

  function portrait(save: Save) {
    if (!save.avatarUnlocked || save.profile.avatar === "snowman") return;
    const avatar = save.profile.avatar;
    const tint = colours[avatar];
    actor.position.set(1.83, 0.04, 0.65);
    actor.rotation.y = 0.24;
    if (avatar === "rudolph") {
      const model = makeDeer(scene, deer, tint);
      model.root.parent = actor;
      model.root.scaling.setAll(0.49);
      return;
    }
    sphere(scene, actor, tint, 0, 0.36, 0, 0.57, 0.71, 0.45);
    sphere(scene, actor, cream, 0, 0.79, 0, 0.40, 0.43, 0.41);
    const hat = CreateCylinder("hat", { height: 0.41, diameterBottom: 0.45, diameterTop: 0, tessellation: 12 }, scene);
    hat.parent = actor;
    hat.position.y = 1.09;
    hat.material = tint;
    hat.isPickable = false;
    sphere(scene, actor, cream, 0, 1.31, 0, 0.115, 0.115, 0.115);
    for (const sign of [-1, 1]) sphere(scene, actor, base, 0.074 * sign, 0.855, 0.184, 0.061, 0.055, 0.053);
  }

  const picked = scene.onPointerObservable.add((event) => {
    const slot = event.pickInfo?.pickedMesh?.metadata?.slot as string | undefined;
    if (slot) onPick(slot);
  }, PointerEventTypes.POINTERTAP);
  const start = performance.now();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry) stageVisible = entry.isIntersecting;
  });
  let stageVisible = true;
  visibility.observe(canvas);
  animateCottage(0);
  engine.runRenderLoop(() => {
    if (!stageVisible) return;
    if (!reduceMotion.matches) animateCottage((performance.now() - start) / 1000);
    scene.render();
  });

  return {
    resize() { engine.resize(); fit(); },
    previews() { return previewsJob ??= renderOrnamentPreviews(engine, canvas); },
    update(save: Save, markerIds: string[], lit: boolean) {
      decor.dispose();
      actor.dispose();
      decor = new TransformNode("decorations", scene);
      actor = new TransformNode("portrait avatar", scene);
      const { height } = TREES[save.size];
      root.scaling.y = height;
      finishes.bulbs.forEach((light) => { light.emissiveIntensity = lit ? 1.35 : 0.13; });
      for (const slot of slotsFor(save.size)) {
        const item = save.layout[slot.id];
        const mark = (mesh: Mesh) => {
          if (!lit && markerIds.includes(slot.id)) {
            mesh.isPickable = true;
            mesh.metadata = { slot: slot.id };
          }
        };
        if (item === "lights" || item === "tinsel") {
          const path = Array.from({ length: 164 }, (_, i) => {
            const t = i / 163;
            const y = 0.78 + t * 2.37;
            const angle = t * Math.PI * 7.65;
            const radius = (1.36 - (y - 0.74) * 0.399) * (0.94 + Math.cos(angle * 2.2) * 0.07);
            return new Vector3(Math.sin(angle) * radius, (y + Math.sin(angle * 2.25) * 0.052) * height, Math.cos(angle) * radius);
          });
          createGarland(scene, item, finishes, path, 42).parent = decor;
        } else if (item) {
          const ornament = createOrnament(scene, item, finishes);
          ornament.parent = decor;
          const hangs = slot.type === "bauble";
          const drop = item === "gingerbread" ? 0.386 : 0.366;
          ornament.position.set(slot.x, slot.y - (hangs ? drop : 0.14), slot.z);
          ornament.rotation.y = slot.angle;
          if (hangs) {
            const path = [
              new Vector3(slot.x * 0.988, slot.y + 0.011, slot.z * 0.988),
              new Vector3(slot.x, slot.y - 0.023, slot.z),
              new Vector3(slot.x + Math.cos(slot.angle) * 0.023, slot.y - 0.059, slot.z - Math.sin(slot.angle) * 0.023),
              new Vector3(slot.x, slot.y - 0.089, slot.z),
            ];
            const hook = CreateTube("hook fixed to the fir bough", { path, radius: 0.009, tessellation: 6 }, scene);
            hook.parent = decor;
            hook.material = finishes.gold;
            hook.isPickable = false;
            mark(hook);
          }
          ornament.getChildMeshes().forEach((mesh) => { if (mesh instanceof Mesh) mark(mesh); });
        }
        if (!lit && markerIds.includes(slot.id) && (!item || slot.type === "wrap")) {
          const marker = CreateTorus("decoration snap point", { diameter: 0.178, thickness: 0.021, tessellation: 19 }, scene);
          marker.parent = decor;
          marker.position.set(slot.x, slot.y - (slot.type === "bauble" ? 0.14 : 0), slot.z);
          marker.rotation.set(Math.PI / 2, slot.angle, 0);
          marker.material = item ? occupied : guide;
          mark(marker);
        }
      }
      portrait(save);
    },
    frame() {
      camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
      camera.target.set(0, FOCUS_Y, 0);
      camera.alpha = Math.PI / 2;
      camera.beta = 1.43;
      camera.radius = idealRadius;
    },
    async screenshot() {
      await scene.whenReadyAsync();
      if (disposed) throw new Error("The workshop closed.");
      scene.render();
      const postcard = document.createElement("canvas");
      postcard.width = canvas.width;
      const caption = Math.max(48, Math.round(canvas.width * 0.092));
      postcard.height = canvas.height + caption;
      const ctx = postcard.getContext("2d");
      if (!ctx) return Promise.reject(new Error("Couldn't create a PNG."));
      ctx.drawImage(canvas, 0, 0);
      ctx.fillStyle = "#482f29";
      ctx.fillRect(0, canvas.height, postcard.width, caption);
      ctx.fillStyle = "#fff0cc";
      ctx.font = `700 ${Math.round(caption * 0.32)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("REINDEER RUSH  /  CHRISTMAS 2026", postcard.width / 2, canvas.height + caption / 2);
      return new Promise<Blob>((resolve, reject) => {
        postcard.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Couldn't create a PNG.")), "image/png");
      });
    },
    dispose() {
      disposed = true;
      visibility.disconnect();
      scene.onPointerObservable.remove(picked);
      engine.dispose();
    },
  };
}
