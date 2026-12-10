import { Curve3 } from "@babylonjs/core/Maths/math.path";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { sphere, surface } from "./models";

function sweptShape(scene: Scene, parent: TransformNode, material: StandardMaterial, points: number[][],
  radius: (along: number) => number, sides: number, steps: number) {
  const path = Curve3.CreateCatmullRomSpline(points.map((p) => Vector3.FromArray(p)), steps).getPoints();
  const mesh = CreateTube(material.name, {
    path, tessellation: sides, cap: Mesh.CAP_ALL, radiusFunction: (i) => radius(i / (path.length - 1)),
  }, scene);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
}

function seam(scene: Scene, parent: TransformNode, material: StandardMaterial, points: number[][], radius: number) {
  sweptShape(scene, parent, material, points, () => radius, 5, 4);
}

type SleeveRing = { center: number[]; width: number; depth: number };

function sleeveMesh(scene: Scene, parent: TransformNode, material: StandardMaterial, rings: SleeveRing[], fur: boolean) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  const sides = fur ? 26 : 22;
  rings.forEach(({ center, width, depth }, i) => {
    for (let s = 0; s < sides; s++) {
      const a = s * Math.PI * 2 / sides;
      const fold = 1 + Math.sin(s * 1.73 + i * 0.87) * (fur ? 0.075 : 0.052)
        + Math.cos(s * 2.91 - i * 0.57) * 0.038;
      positions.push(center[0] + Math.sin(a) * width * 0.58 * fold,
        center[1] + Math.sin(a) * width * 0.814 * fold, center[2] + Math.cos(a) * depth * fold);
      const shade = 0.87 + Math.sin(s * 2.1 + i * 0.77) * 0.10 + Math.cos(a - 1.5) * 0.054;
      colors.push(shade, shade, shade, 1);
      if (i === 0) continue;
      const p = (i - 1) * sides, n = i * sides, next = (s + 1) % sides;
      indices.push(p + s, n + s, p + next, p + next, n + s, n + next);
    }
  });
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  data.colors = colors;
  const mesh = new Mesh(material.name, scene);
  data.applyToMesh(mesh);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
}

export function makeReinGrip(scene: Scene, hand: TransformNode) {
  const wool = surface(scene, "creased cranberry wool", "#ac1b32", 0.09);
  const cuff = surface(scene, "winter coat shearling", "#f6ead1", 0.12);
  const leather = surface(scene, "warm brown glove leather", "#714535", 0.44);
  const panels = surface(scene, "reinforced leather panels", "#553127", 0.33);
  const stitch = surface(scene, "tan glove stitching", "#c2956a", 0.12);
  leather.specularPower = 33;
  wool.backFaceCulling = cuff.backFaceCulling = false;
  wool.twoSidedLighting = cuff.twoSidedLighting = true;

  sleeveMesh(scene, hand, wool, [
    { center: [0.63, -0.45, -0.23], width: 0.181, depth: 0.174 },
    { center: [0.49, -0.365, -0.17], width: 0.176, depth: 0.154 },
    { center: [0.38, -0.282, -0.12], width: 0.155, depth: 0.139 },
    { center: [0.29, -0.218, -0.083], width: 0.143, depth: 0.127 },
    { center: [0.228, -0.17, -0.066], width: 0.135, depth: 0.116 },
    { center: [0.179, -0.136, -0.049], width: 0.127, depth: 0.103 },
  ], false);
  sleeveMesh(scene, hand, cuff, [
    { center: [0.213, -0.157, -0.064], width: 0.143, depth: 0.124 },
    { center: [0.18, -0.134, -0.058], width: 0.145, depth: 0.12 },
    { center: [0.144, -0.109, -0.046], width: 0.138, depth: 0.114 },
    { center: [0.115, -0.083, -0.036], width: 0.123, depth: 0.101 },
    { center: [0.095, -0.067, -0.028], width: 0.102, depth: 0.087 },
  ], true);
  sphere(scene, hand, panels, 0.103, -0.067, -0.031, 0.17, 0.132, 0.179).rotation.z = -0.57;
  const palm = sphere(scene, hand, leather, 0.027, -0.005, 0.004, 0.241, 0.147, 0.194);
  palm.rotation.z = -0.39;
  let i = 0;
  for (const z of [0.082, 0.028, -0.028, -0.08]) {
    const index = i++;
    const reach = [0.137, 0.153, 0.143, 0.114][index];
    const path = [[0.009, 0.022, z * 0.93], [-reach * 0.75, 0.043, z],
      [-reach, 0.012, z + 0.008], [-reach * 0.91, -0.037, z + 0.018], [-reach * 0.53, -0.062, z + 0.017]];
    sweptShape(scene, hand, leather, path, (t) => (index === 3 ? 0.024 : 0.03) * (1 - 0.55 * t ** 3), 9, 4);
    seam(scene, hand, panels, [[-reach * 0.60, 0.069, z], [-reach * 0.82, 0.064, z + 0.01], [-reach, 0.036, z + 0.01]], 0.005);
  }
  sweptShape(scene, hand, leather, [[0.076, 0.015, 0.055], [0.024, 0.082, 0.099],
    [-0.051, 0.111, 0.104], [-0.107, 0.080, 0.075], [-0.12, 0.043, 0.061]],
  (t) => 0.043 * (1 - t ** 3 * 0.58), 10, 5);
  seam(scene, hand, panels, [[0.08, 0.038, -0.062], [0.052, 0.063, -0.058], [-0.017, 0.066, -0.064], [-0.057, 0.053, -0.074]], 0.005);
  seam(scene, hand, stitch, [[0.09, 0.042, -0.041], [0.048, 0.070, -0.039], [-0.01, 0.071, -0.042], [-0.056, 0.057, -0.045]], 0.004);
  seam(scene, hand, stitch, [[0.09, 0.045, -0.017], [0.041, 0.071, -0.012], [-0.025, 0.073, -0.013]], 0.0038);
  const grip = new TransformNode("reins emerging from the closed fingers", scene);
  grip.parent = hand;
  grip.position.set(-0.115, -0.022, 0.067);
  return grip;
}
