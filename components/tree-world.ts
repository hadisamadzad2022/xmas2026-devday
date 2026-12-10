import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import "@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput";
import "@babylonjs/core/Culling/ray";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { AVATARS, ITEMS, SHOP, TREES, slotsFor, type Item, type Save } from "@/lib/game";
import { box, deerPalette, gift, makeDeer, sphere, star, surface } from "./models";

function evergreen(scene: Scene, parent: TransformNode) {
  const colors = ["#10483b", "#196049", "#1c7456", "#258367", "#2b8c6b"];
  for (const [tone, hex] of colors.entries()) {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row < 16; row++) {
      const height = 0.71 + row * 0.167;
      const count = Math.round(15 - row / 2.4);
      for (let b = 0; b < count; b++) {
        if ((row * 7 + b * 3) % colors.length !== tone) continue;
        const angle = b * Math.PI * 2 / count + row * 2.41;
        const sway = Math.sin(row * 8.7 + b * 3.99);
        const radius = (1.55 - (height - 0.61) * 0.52) * (1 + sway * 0.11);
        const width = (0.34 - row * 0.0107) * (1 + sway * 0.08);
        for (let layer = 0; layer < 4; layer++) {
          const a = angle + 0.19 * (layer - 1.5);
          const r = radius * (1 - 0.08 * layer);
          const x = Math.sin(a), z = Math.cos(a);
          const base = positions.length / 3;
          const y = height + layer * 0.027;
          positions.push(
            x * r * 0.14, y + 0.17, z * r * 0.14,
            x * r * 0.51 + z * width, y - 0.06, z * r * 0.51 - x * width,
            x * r * 0.61, y + 0.20, z * r * 0.61,
            x * r * 0.6 - z * width, y - 0.09, z * r * 0.6 + x * width,
            x * r, y - 0.12 + sway * 0.095, z * r,
          );
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3, base + 1, base + 4, base + 2, base + 2, base + 4, base + 3);
        }
      }
    }
    const mesh = new Mesh(`evergreen layer ${tone}`, scene);
    const data = new VertexData();
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    data.positions = positions;
    data.indices = indices;
    data.normals = normals;
    data.applyToMesh(mesh);
    mesh.material = surface(scene, `pine shade ${tone}`, hex, 0, 0.13);
    mesh.material.backFaceCulling = false;
    mesh.parent = parent;
    mesh.isPickable = false;
  }
}

export function createTreeWorld(canvas: HTMLCanvasElement, onPick: (slot: string) => void) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: false, powerPreference: "low-power" });
  engine.setHardwareScalingLevel(1 / Math.min(1.6, window.devicePixelRatio));
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromColor3(Color3.FromHexString("#112641"), 1);
  scene.skipPointerMovePicking = true;
  const camera = new ArcRotateCamera("postcard camera", 1.36, 1.34, 8.23, new Vector3(0, 1.63, 0), scene);
  camera.fov = 0.71;
  camera.lowerRadiusLimit = 5.5;
  camera.upperRadiusLimit = 10.1;
  camera.lowerBetaLimit = 0.69;
  camera.upperBetaLimit = 1.53;
  camera.panningSensibility = 0;
  camera.wheelDeltaPercentage = 0.021;
  camera.attachControl(canvas, true);
  const fill = new HemisphericLight("soft blue sky", new Vector3(-0.18, 1, 0.28), scene);
  fill.groundColor = Color3.FromHexString("#659ac2");
  fill.intensity = 0.67;
  const warm = new PointLight("workshop window", new Vector3(-2.4, 4.3, 3.6), scene);
  warm.intensity = 0.83;
  warm.diffuse = Color3.FromHexString("#ffd5a3");
  const rim = new PointLight("winter rim", new Vector3(2.7, 3.8, -2.8), scene);
  rim.intensity = 0.44;
  rim.diffuse = Color3.FromHexString("#9fd7ff");
  const bark = surface(scene, "trunk", "#775742");
  const snow = surface(scene, "snow", "#b8d7f1", 0.09);
  const base = surface(scene, "midnight blue", "#273e65", 0.26);
  const gold = surface(scene, "warm gold", "#ffd387", 0.69, 0.16);
  const cream = surface(scene, "cream icing", "#fff0cf", 0.04, 0.23);
  const pine = surface(scene, "distant trees", "#1c3553", 0, 0.12);
  const ruby = surface(scene, "red wrapping paper", "#b13864", 0.18);
  const teal = surface(scene, "teal wrapping paper", "#209e8e", 0.18);
  const guide = surface(scene, "empty snap point", "#c5fff1", 0.1, 0.72);
  const occupied = surface(scene, "occupied snap point", "#ffd387", 0.1, 0.4);
  const cookie = surface(scene, "gingerbread", "#c47c43", 0.11);
  const itemMaterials = Object.fromEntries(ITEMS.map((item) =>
    [item, surface(scene, item, SHOP[item].color, 0.93, item === "star" ? 0.29 : 0)])) as Record<Item, typeof gold>;
  const colours = Object.fromEntries(AVATARS.map(({ id, color }) => [id, surface(scene, `avatar ${id}`, color)]));
  const deer = deerPalette(scene);

  const ground = CreateGround("blue snowfield", { width: 31, height: 25 }, scene);
  ground.position.y = -0.255;
  ground.material = surface(scene, "snow under moonlight", "#1c3350");
  ground.isPickable = false;
  const pedestal = CreateCylinder("postcard base", { height: 0.20, diameter: 5.0, tessellation: 52 }, scene);
  pedestal.material = base;
  pedestal.position.y = -0.15;
  pedestal.isPickable = false;
  const snowDisk = CreateCylinder("snow carpet", { height: 0.12, diameter: 4.97, tessellation: 52 }, scene);
  snowDisk.material = snow;
  snowDisk.position.y = -0.011;
  snowDisk.isPickable = false;
  for (let i = 0; i < 13; i++) {
    const a = (2.3 + i * 0.188);
    const height = 0.82 + (i * 7 % 10) * 0.17;
    const background = CreateCylinder("silhouette", { height, diameterTop: 0, diameterBottom: height * 0.58, tessellation: 6 }, scene);
    background.position.set(Math.sin(a) * 5.7, height / 2 - 0.24, Math.cos(a) * 5.7);
    if (i > 6) background.position.x = -5.3 + (i - 7) * 0.81;
    background.position.z = -4.9 - (i % 2) * 0.55;
    background.material = pine;
    background.isPickable = false;
  }
  for (let i = 0; i < 31; i++) {
    const x = Math.sin(i * 154.61) * 5.1;
    const y = 0.35 + ((i * 17) % 29) * 0.18;
    const size = 0.024 + (i % 3) * 0.015;
    sphere(scene, null, i % 4 ? cream : gold, x, y, -4.4 - i % 3, size, size, size);
  }
  gift(scene, null, ruby, gold, new Vector3(-0.95, 0.03, 1.36), 0.51).rotation.y = 0.35;
  gift(scene, null, teal, cream, new Vector3(0.8, 0.03, 1.31), 0.59).rotation.y = -0.21;
  gift(scene, null, teal, gold, new Vector3(-1.48, 0.03, 0.51), 0.40).rotation.y = 0.37;

  const root = new TransformNode("tree", scene);
  const trunk = CreateCylinder("trunk", { height: 2.8, diameterTop: 0.06, diameterBottom: 0.29, tessellation: 10 }, scene);
  trunk.parent = root;
  trunk.position.y = 1.41;
  trunk.material = bark;
  trunk.isPickable = false;
  evergreen(scene, root);
  let decor = new TransformNode("decorations", scene);
  decor.parent = root;
  let actor = new TransformNode("portrait avatar", scene);
  const bulbs = [
    surface(scene, "soft gold bulbs", "#ffcf7b", 0.4, 0.2),
    surface(scene, "ruby bulbs", "#fa637c", 0.4, 0.2),
    surface(scene, "mint bulbs", "#78f3ce", 0.4, 0.2),
  ];

  function garland(item: Item) {
    if (item === "lights") {
      for (let i = 0; i < 49; i++) {
        const y = 0.77 + i / 48 * 2.29;
        const angle = i / 48 * Math.PI * 2 * 3.9;
        const radius = 1.58 - (y - 0.61) * 0.52;
        sphere(scene, decor, bulbs[i % bulbs.length], Math.sin(angle) * radius, y, Math.cos(angle) * radius, 0.087, 0.105, 0.087);
      }
    } else {
      for (let i = 0; i < 68; i++) {
        const y = 0.80 + i / 67 * 2.21;
        const angle = i / 67 * Math.PI * 2 * 3.7;
        const radius = 1.57 - (y - 0.61) * 0.52;
        const piece = box(scene, decor, gold, Math.sin(angle) * radius, y, Math.cos(angle) * radius, 0.28, 0.046, 0.072);
        piece.rotation.set(0, angle, -0.18);
      }
    }
  }

  function portrait(save: Save) {
    if (!save.avatarUnlocked) return;
    const avatar = save.profile.avatar;
    const tint = colours[avatar];
    actor.position.set(1.69, 0.04, 0.65);
    actor.rotation.y = 0.24;
    if (avatar === "rudolph") {
      const model = makeDeer(scene, deer, tint);
      model.root.parent = actor;
      model.root.scaling.setAll(0.49);
      return;
    }
    if (avatar === "snowman") {
      sphere(scene, actor, cream, 0, 0.34, 0, 0.58, 0.65, 0.58);
      sphere(scene, actor, cream, 0, 0.79, 0, 0.43, 0.43, 0.43);
      sphere(scene, actor, tint, 0, 0.60, 0, 0.49, 0.15, 0.5);
      sphere(scene, actor, cookie, 0, 0.79, 0.24, 0.09, 0.09, 0.22);
    } else {
      sphere(scene, actor, tint, 0, 0.36, 0, 0.57, 0.71, 0.45);
      sphere(scene, actor, cream, 0, 0.79, 0, 0.40, 0.43, 0.41);
      const hat = CreateCylinder("hat", { height: 0.41, diameterBottom: 0.45, diameterTop: 0, tessellation: 12 }, scene);
      hat.parent = actor;
      hat.position.y = 1.09;
      hat.material = tint;
      hat.isPickable = false;
      sphere(scene, actor, cream, 0, 1.31, 0, 0.115, 0.115, 0.115);
    }
    for (const sign of [-1, 1]) sphere(scene, actor, base, 0.074 * sign, 0.855, 0.184, 0.061, 0.055, 0.053);
  }

  const picked = scene.onPointerObservable.add((event) => {
    const slot = event.pickInfo?.pickedMesh?.metadata?.slot as string | undefined;
    if (slot) onPick(slot);
  }, PointerEventTypes.POINTERTAP);
  engine.runRenderLoop(() => scene.render());

  return {
    resize() { engine.resize(); },
    update(save: Save, markerIds: string[], lit: boolean) {
      decor.dispose();
      actor.dispose();
      decor = new TransformNode("decorations", scene);
      decor.parent = root;
      actor = new TransformNode("portrait avatar", scene);
      root.scaling.setAll(TREES[save.size].scale);
      warm.intensity = lit ? 1.11 : 0.83;
      bulbs.forEach((light) => { light.emissiveColor = light.diffuseColor.scale(lit ? 1 : 0.24); });
      for (const slot of slotsFor(save.size)) {
        const item = save.layout[slot.id];
        if (item) {
          if (slot.type === "wrap") garland(item);
          if (slot.type === "bauble") {
            if (item === "gingerbread") {
              const ornament = CreateCylinder("cookie ornament", { height: 0.07, diameter: 0.26, tessellation: 12 }, scene);
              ornament.parent = decor;
              ornament.position.set(slot.x, slot.y, slot.z);
              ornament.rotation.x = Math.PI / 2;
              ornament.material = itemMaterials[item];
              ornament.isPickable = false;
              sphere(scene, decor, cream, slot.x, slot.y, slot.z + 0.043, 0.069, 0.069, 0.035);
            } else {
              sphere(scene, decor, itemMaterials[item], slot.x, slot.y, slot.z, 0.25, 0.25, 0.25);
              box(scene, decor, gold, slot.x, slot.y + 0.131, slot.z, 0.065, 0.036, 0.065);
            }
          }
          if (item === "star") {
            const topper = star(scene, itemMaterials.star, 0.31);
            topper.parent = decor;
            topper.position.set(slot.x, slot.y + 0.18, slot.z);
            topper.rotation.y = Math.PI + 0.18;
          }
          if (item === "crown") {
            const band = CreateCylinder("champion crown", { height: 0.23, diameter: 0.43, tessellation: 10 }, scene);
            band.parent = decor;
            band.position.set(slot.x, slot.y, slot.z);
            band.material = gold;
            band.isPickable = false;
            for (let i = 0; i < 5; i++) {
              const angle = i * Math.PI * 2 / 5;
              sphere(scene, decor, gold, Math.sin(angle) * 0.19, slot.y + 0.17, Math.cos(angle) * 0.19, 0.12, 0.22, 0.12);
            }
          }
        }
        if (!lit && markerIds.includes(slot.id)) {
          const marker = sphere(scene, decor, item ? occupied : guide, slot.x, slot.y, slot.z, 0.18, 0.18, 0.18);
          marker.position.x *= 1.19;
          marker.position.z *= 1.19;
          marker.isPickable = true;
          marker.metadata = { slot: slot.id };
        }
      }
      portrait(save);
    },
    frame() {
      camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
      camera.target.set(0, 1.70, 0);
      camera.alpha = 1.33;
      camera.beta = 1.34;
      camera.radius = Math.max(8.25, 8.3 * canvas.height / canvas.width);
    },
    async screenshot(playerName: string) {
      scene.render();
      const postcard = document.createElement("canvas");
      postcard.width = canvas.width;
      const caption = Math.max(72, Math.round(canvas.width * 0.138));
      postcard.height = canvas.height + caption;
      const ctx = postcard.getContext("2d");
      if (!ctx) return Promise.reject(new Error("Couldn't create a PNG."));
      ctx.drawImage(canvas, 0, 0);

      const name = (playerName.trim() || "Snow Racer").slice(0, 20);
      const nameX = postcard.width * 0.79;
      const nameY = postcard.height * 0.23;
      const availableWidth = postcard.width * 0.38;
      let nameSize = Math.max(18, Math.round(postcard.width * 0.034));
      ctx.font = `800 ${nameSize}px system-ui, sans-serif`;
      while (ctx.measureText(name).width > availableWidth && nameSize > 18) {
        nameSize -= 1;
        ctx.font = `800 ${nameSize}px system-ui, sans-serif`;
      }

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(3, Math.round(nameSize * 0.12));
      ctx.strokeStyle = "rgba(16, 26, 45, 0.72)";
      ctx.fillStyle = "#fff3b0";
      ctx.shadowColor = "rgba(255, 216, 135, 0.95)";
      ctx.shadowBlur = Math.max(8, nameSize * 0.5);
      ctx.font = `800 ${nameSize}px system-ui, sans-serif`;
      ctx.strokeText(name, nameX, nameY);
      ctx.fillText(name, nameX, nameY);

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff3b0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const sparkleSize = Math.max(8, Math.round(postcard.width * 0.012));
      const sparkles = [
        [nameX - sparkleSize * 1.7, nameY - sparkleSize * 1.1, 1],
        [nameX + Math.min(ctx.measureText(name).width, availableWidth) + sparkleSize * 1.2, nameY - sparkleSize * 1.45, 0.65],
        [nameX - sparkleSize * 0.7, nameY + sparkleSize * 1.8, 0.55],
        [nameX + Math.min(ctx.measureText(name).width, availableWidth) + sparkleSize * 0.7, nameY + sparkleSize * 1.6, 0.75],
      ] as const;
      for (const [x, y, scale] of sparkles) {
        const size = sparkleSize * scale;
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.24, y - size * 0.24);
        ctx.lineTo(x + size, y);
        ctx.lineTo(x + size * 0.24, y + size * 0.24);
        ctx.lineTo(x, y + size);
        ctx.lineTo(x - size * 0.24, y + size * 0.24);
        ctx.lineTo(x - size, y);
        ctx.lineTo(x - size * 0.24, y - size * 0.24);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = "#101a2d";
      ctx.fillRect(0, canvas.height, postcard.width, caption);
      ctx.fillStyle = "#e8eef7";
      ctx.font = `700 ${Math.round(caption * 0.18)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("CHRISTMAS 2026", canvas.width / 2, canvas.height + caption / 2);
      return new Promise<Blob>((resolve, reject) => {
        postcard.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Couldn't create a PNG.")), "image/png");
      });
    },
    dispose() {
      scene.onPointerObservable.remove(picked);
      engine.dispose();
    },
  };
}
