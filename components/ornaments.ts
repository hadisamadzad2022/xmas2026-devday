import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Constants } from "@babylonjs/core/Engines/constants";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import "@babylonjs/core/Materials/Textures/baseTexture.polynomial";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { ITEMS, SHOP, type Item } from "@/lib/game";
import { gingerbreadCoin, sphere, star } from "./models";

function addRoomReflections(scene: Scene) {
  const size = 64;
  const buffers = Array.from({ length: 6 }, (_, face) => {
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1;
        const ray = face === 0 ? [1, -v, -u] : face === 1 ? [-1, -v, u] : face === 2 ? [u, 1, v]
          : face === 3 ? [u, -1, -v] : face === 4 ? [u, -v, 1] : [-u, -v, -1];
        const length = Math.hypot(...ray);
        const up = ray[1] / length;
        let red = 105 + up * 38, green = 76 + up * 43, blue = 52 + up * 49;
        if (face === 0 && u > -0.67 && u < 0.52 && v > -0.81 && v < 0.36) {
          const frame = Math.abs(u + 0.31) < 0.042 || Math.abs(u - 0.08) < 0.042 || Math.abs(v + 0.24) < 0.045;
          [red, green, blue] = frame ? [87, 66, 49] : [222, 241, 255];
        }
        if (face === 4) {
          const key = Math.exp(-((u + 0.25) ** 2 * 9 + (v + 0.34) ** 2 * 7));
          red += key * 150; green += key * 149; blue += key * 142;
        }
        if (face === 2) {
          const ceilingBounce = Math.exp(-((u + 0.15) ** 2 * 4 + (v - 0.11) ** 2 * 6));
          red += ceilingBounce * 92; green += ceilingBounce * 86; blue += ceilingBounce * 74;
        }
        if (face === 1) {
          const fire = Math.exp(-((u - 0.24) ** 2 * 14 + (v - 0.35) ** 2 * 21));
          red += fire * 150; green += fire * 76; blue += fire * 19;
        }
        const index = (y * size + x) * 4;
        pixels.set([red, green, blue, 255].map((value) => Math.min(255, value)), index);
      }
    }
    return pixels;
  });
  const cube = new RawCubeTexture(scene, buffers, size, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, true);
  cube.name = "cottage window and hearth reflections";
  cube.gammaSpace = true;
  return cube;
}

function finish(scene: Scene, name: string, hex: string, metallic: number, roughness: number, varnish = 0) {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(hex).toLinearSpace();
  material.metallic = metallic;
  material.roughness = roughness;
  material.enableSpecularAntiAliasing = true;
  material.clearCoat.isEnabled = varnish > 0;
  material.clearCoat.intensity = varnish;
  material.clearCoat.roughness = 0.085;
  return material;
}

export function ornamentPalette(scene: Scene) {
  const reflections = addRoomReflections(scene);
  scene.environmentTexture = reflections;
  scene.environmentIntensity = 1.13;
  return {
    gold: finish(scene, "polished spun brass", "#eaba6c", 0.91, 0.19),
    glass: (["ruby", "silver", "mint", "gold"] as const).map((item) =>
      finish(scene, SHOP[item].name, SHOP[item].color, item === "gold" || item === "silver" ? 0.92 : 0.51, 0.12, 0.90)),
    star: finish(scene, "polished gilded star", "#ffd17a", 0.72, 0.16, 0.45),
    ribbon: finish(scene, "twisted foil ribbon", "#dca33f", 0.83, 0.22),
    wire: finish(scene, "lacquered green cord", "#36533e", 0.12, 0.27, 0.36),
    cookie: [
      finish(scene, "baked gingerbread rim", "#9c4b26", 0, 0.34, 0.48),
      finish(scene, "glazed gingerbread", "#bb662a", 0, 0.29, 0.72),
      finish(scene, "glazed gingerbread face", "#d89246", 0, 0.27, 0.8),
      finish(scene, "sugar icing", "#fff0cf", 0, 0.24, 0.58),
    ] as const,
    gems: finish(scene, "polished garnet", "#aa1933", 0.34, 0.13, 0.94),
    bulbs: ["#f8c86e", "#ef6657", "#68d7af"].map((hex, i) => {
      const lens = finish(scene, `glass fairy light ${i}`, hex, 0.26, 0.13, 0.92);
      lens.emissiveColor = Color3.FromHexString(hex).toLinearSpace();
      lens.emissiveIntensity = 0.1;
      return lens;
    }),
  };
}

type Palette = ReturnType<typeof ornamentPalette>;

function tube(scene: Scene, parent: TransformNode, name: string, path: Vector3[], radius: number, material: PBRMaterial) {
  const mesh = CreateTube(name, { path, radius, tessellation: 7 }, scene);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

function cap(scene: Scene, parent: TransformNode, y: number, palette: Palette) {
  const collar = CreateCylinder("fluted brass ornament cap", { diameterTop: 0.108, diameterBottom: 0.142, height: 0.077, tessellation: 14 }, scene);
  collar.parent = parent;
  collar.position.y = y;
  collar.material = palette.gold;
  collar.isPickable = false;
  const loop = CreateTorus("wire ornament loop", { diameter: 0.102, thickness: 0.016, tessellation: 18 }, scene);
  loop.parent = parent;
  loop.position.y = y + 0.057;
  loop.rotation.x = Math.PI / 2;
  loop.material = palette.gold;
  loop.isPickable = false;
}

export function createOrnament(scene: Scene, item: Exclude<Item, "lights" | "tinsel">, palette: Palette) {
  const root = new TransformNode(item, scene);
  if (item === "gingerbread") {
    gingerbreadCoin(scene, root, 0.224, ...palette.cookie);
    cap(scene, root, 0.231, palette);
  } else if (item === "star") {
    const topper = star(scene, palette.star, 0.455);
    topper.parent = root;
    topper.position.y = 0.12;
  } else if (item === "crown") {
    const points = Array.from({ length: 41 }, (_, i) => {
      const angle = i / 40 * Math.PI * 2;
      return new Vector3(Math.sin(angle) * 0.265, 0.167 + Math.pow(Math.max(0, Math.cos(angle * 5)), 2) * 0.171, Math.cos(angle) * 0.265);
    });
    tube(scene, root, "five-point coronet", points, 0.04, palette.gold);
    for (const y of [0.036, 0.099, 0.167]) {
      const band = CreateTorus("polished crown band", { diameter: 0.54, thickness: 0.075, tessellation: 32 }, scene);
      band.position.y = y;
      band.parent = root;
      band.material = palette.gold;
      band.isPickable = false;
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      sphere(scene, root, palette.gems, Math.sin(a) * 0.273, 0.336, Math.cos(a) * 0.273, 0.095, 0.103, 0.095);
    }
  } else {
    const paint = palette.glass[(["ruby", "silver", "mint", "gold"] as const).indexOf(item)];
    const glass = CreateSphere("rounded glossy bauble", { diameter: 0.25, segments: 22 }, scene);
    glass.parent = root;
    glass.material = paint;
    glass.isPickable = false;
    const hardware = new TransformNode("small brass bauble hanger", scene);
    hardware.parent = root;
    hardware.scaling.setAll(0.71);
    hardware.position.y = -0.01;
    cap(scene, hardware, 0.210, palette);
  }
  return root;
}

export function createGarland(scene: Scene, item: "lights" | "tinsel", palette: Palette, path: Vector3[], count: number) {
  const root = new TransformNode(item, scene);
  if (item === "tinsel") {
    tube(scene, root, "twisted metallic garland", path, 0.025, palette.ribbon);
    for (let i = 0; i < path.length; i += 2) {
      const p = path[i];
      const strand = sphere(scene, root, palette.gold, p.x, p.y, p.z, 0.137, 0.043, 0.041);
      strand.rotation.y = i * 0.57;
      strand.rotation.z = i * 1.32;
    }
  } else {
    tube(scene, root, "fairy-light cord", path, 0.015, palette.wire);
    for (let i = 0; i < count; i++) {
      const p = path[Math.round(i / (count - 1) * (path.length - 1))];
      const bulb = CreateSphere("smooth glass bulb", { diameterX: 0.093, diameterY: 0.144, diameterZ: 0.093, segments: 12 }, scene);
      bulb.parent = root;
      bulb.position.copyFrom(p).addInPlaceFromFloats(0, -0.057, 0);
      bulb.rotation.z = Math.sin(i * 2.4) * 0.37;
      bulb.material = palette.bulbs[i % palette.bulbs.length];
      bulb.isPickable = false;
      sphere(scene, root, palette.gold, p.x, p.y, p.z, 0.068, 0.047, 0.062);
    }
  }
  return root;
}

export async function renderOrnamentPreviews(engine: Engine, canvas: HTMLCanvasElement) {
  const scene = new Scene(engine);
  try {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new ArcRotateCamera("ornament catalog camera", 1.04, 1.27, 1.85, new Vector3(0, 0.06, 0), scene);
    camera.minZ = 0.02;
    camera.maxZ = 10;
    const sky = new HemisphericLight("catalog fill", new Vector3(0, 1, 0.4), scene);
    sky.intensity = 0.76;
    const key = new DirectionalLight("catalog softbox", new Vector3(-0.4, -0.8, -0.55), scene);
    key.intensity = 1.25;
    const catalog = ornamentPalette(scene);
    catalog.bulbs.forEach((light) => { light.emissiveIntensity = 0.68; });
    const display = ITEMS.map((item) => {
      let model: TransformNode;
      if (item === "lights" || item === "tinsel") {
        const path = Array.from({ length: 49 }, (_, i) => {
          const a = i / 48 * Math.PI * 2;
          return new Vector3(Math.sin(a) * 0.265, Math.cos(a) * 0.185 + Math.sin(a * 2) * 0.055, Math.cos(a) * 0.14);
        });
        model = createGarland(scene, item, catalog, path, 9);
      } else {
        model = createOrnament(scene, item, catalog);
      }
      return { item, model };
    });
    await scene.whenReadyAsync();
    if (scene.isDisposed) return {};
    const portrait = document.createElement("canvas");
    portrait.width = portrait.height = 128;
    const ctx = portrait.getContext("2d");
    if (!ctx) return {};
    const previews: Partial<Record<Item, string>> = {};
    display.forEach(({ model }) => model.setEnabled(false));
    for (const { item, model } of display) {
      camera.radius = item === "star" ? 2.05 : 1.3;
      camera.fov = 0.72 * Math.min(1, canvas.width / canvas.height);
      camera.alpha = item === "gingerbread" || item === "star" ? 1.28 : 1.04;
      model.setEnabled(true);
      scene.render();
      const square = Math.min(canvas.width, canvas.height);
      ctx.clearRect(0, 0, 128, 128);
      ctx.drawImage(canvas, (canvas.width - square) / 2, (canvas.height - square) / 2, square, square, 0, 0, 128, 128);
      previews[item] = portrait.toDataURL("image/png");
      model.setEnabled(false);
    }
    return previews;
  } finally {
    scene.dispose();
  }
}
