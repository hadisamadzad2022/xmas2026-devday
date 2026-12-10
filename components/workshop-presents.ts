import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { box } from "./models";

function satin(scene: Scene, name: string, hex: string, roughness: number, metallic = 0) {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(hex).toLinearSpace();
  material.roughness = roughness;
  material.metallic = metallic;
  material.clearCoat.isEnabled = true;
  material.clearCoat.intensity = 0.31;
  material.clearCoat.roughness = 0.22;
  return material;
}

function wrapping(scene: Scene, name: string, hex: string, accent: string, pattern: number) {
  const paper = satin(scene, name, "#ffffff", 0.45);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return paper;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const x = (i * 179 + i * i * 17) % 257, y = (i * 97 + (i % 19) * 37) % 257;
    ctx.fillStyle = i % 3 ? "#fff7db12" : "#39292437";
    ctx.fillRect(x, y, 1 + i % 5, 0.65);
  }
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  for (let y = 21; y < 270; y += 46) for (let x = 10; x < 262; x += 45) {
    const left = x + (y % 3) * 6;
    ctx.lineWidth = 0.9;
    if (pattern === 1) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const dy = i * 3.1;
        ctx.moveTo(left - 1.9 - i, y + dy + 4);
        ctx.lineTo(left, y + dy);
        ctx.lineTo(left + 1.9 + i, y + dy + 4);
      }
      ctx.stroke();
    } else if (pattern === 2) {
      ctx.save();
      ctx.translate(left, y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-3, -3, 6, 6);
      ctx.restore();
    } else {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * i / 4;
        ctx.moveTo(left - Math.cos(a) * 5, y - Math.sin(a) * 5);
        ctx.lineTo(left + Math.cos(a) * 5, y + Math.sin(a) * 5);
      }
      ctx.stroke();
    }
  }
  const texture = new DynamicTexture(name, canvas, scene, true);
  texture.update();
  paper.albedoTexture = texture;
  return paper;
}

function ribbonMesh(scene: Scene, parent: TransformNode, name: string, material: PBRMaterial, points: Vector3[], width: number, across: Vector3) {
  const positions: number[] = [], indices: number[] = [], normals: number[] = [];
  points.forEach((p, i) => {
    const t = i / (points.length - 1);
    const wing = across.scale(width * (0.34 + Math.sin(t * Math.PI) * 0.19));
    const bend = Math.sin(t * Math.PI) * width * 0.13;
    positions.push(p.x - wing.x, p.y - wing.y, p.z - wing.z, p.x, p.y + bend, p.z, p.x + wing.x, p.y + wing.y, p.z + wing.z);
    if (!i) return;
    const b = (i - 1) * 3;
    indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
  });
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
}

export function cottagePresents(scene: Scene) {
  const gold = satin(scene, "woven gold satin", "#d4ac64", 0.27, 0.34);
  const berry = satin(scene, "cranberry satin", "#a53b4b", 0.34, 0.21);
  const ivory = satin(scene, "ivory silk ribbon", "#e8d7af", 0.34, 0.16);
  [gold, berry, ivory].forEach((ribbon) => { ribbon.backFaceCulling = false; ribbon.twoSidedLighting = true; });
  const papers = [
    wrapping(scene, "cranberry printed wrapping", "#9d3947", "#dfba768c", 0),
    wrapping(scene, "juniper printed wrapping", "#2e6255", "#d9d19b96", 1),
    wrapping(scene, "old gold printed wrapping", "#b08954", "#e9d0a985", 2),
  ];
  const specifications = [
    { at: [-1.17, 1.19], shape: [0.66, 0.41, 0.51], angle: 0.32, paper: 0, ribbon: gold },
    { at: [1.03, 1.18], shape: [0.52, 0.63, 0.49], angle: -0.32, paper: 1, ribbon: ivory },
    { at: [-1.37, 0.42], shape: [0.46, 0.35, 0.41], angle: -0.27, paper: 2, ribbon: berry },
    { at: [1.37, 0.59], shape: [0.49, 0.24, 0.42], angle: 0.42, paper: 0, ribbon: ivory },
  ];
  return specifications.map(({ at, shape, angle, paper, ribbon }) => {
    const root = new TransformNode("hand-wrapped Christmas present", scene);
    root.position.set(at[0], 0.012, at[1]);
    root.rotation.y = angle;
    const [w, h, d] = shape;
    box(scene, root, papers[paper], 0, h / 2, 0, w, h, d);
    const width = Math.min(w, d) * 0.19;
    box(scene, root, ribbon, 0, h / 2, 0, width, h + 0.01, d + 0.013);
    box(scene, root, ribbon, 0, h / 2, 0, w + 0.012, h + 0.013, width);
    const seam = satin(scene, `paper overlap ${paper}`, paper === 0 ? "#7d3443" : paper === 1 ? "#285047" : "#92724e", 0.57);
    const fold = box(scene, root, seam, 0, h * 0.23, -d / 2 - 0.001, w * 0.91, 0.006, 0.003);
    fold.rotation.z = 0.11;
    for (const sign of [-1, 1]) {
      const tail = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return new Vector3(sign * (0.015 + t * w * 0.40), h + 0.019 + Math.sin(t * Math.PI) * 0.016, t * d * (sign < 0 ? 0.36 : -0.44));
      });
      ribbonMesh(scene, root, "folded ribbon tail", ribbon, tail, width * 0.81, new Vector3(0.42, 0, 0.8));
      const loop = Array.from({ length: 33 }, (_, i) => {
        const t = i / 32 * Math.PI * 2;
        return new Vector3(sign * (1 - Math.cos(t)) * w * 0.175, h + 0.021 + (1 - Math.cos(t)) * 0.032 + Math.sin(t) * 0.033, Math.sin(t) * 0.048);
      });
      ribbonMesh(scene, root, "looped satin bow", ribbon, loop, width, Vector3.Forward());
    }
    box(scene, root, ribbon, 0, h + 0.04, 0, width * 0.72, 0.047, width);
    const tag = satin(scene, "cream gift tag", "#e0c79f", 0.59);
    const label = box(scene, root, tag, w * 0.26, h + 0.013, d * 0.22, 0.079, 0.012, 0.117);
    label.rotation.y = -0.48;
    return root;
  });
}
