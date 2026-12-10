import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { boughPoint, FIR_BOUGHS, FIR_HEIGHT } from "@/lib/fir";
import { surface } from "./models";

function noise(seed: number) {
  const v = Math.sin(seed * 91.328 + 13.26) * 41451.287;
  return v - Math.floor(v);
}

function geometry() {
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  function point(p: Vector3, color: Color3) {
    const i = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b, 1);
    return i;
  }
  return {
    stem(path: Vector3[], start: number, tip: number, color: Color3, seed: number, sides: number) {
      const base = positions.length / 3;
      path.forEach((p, j) => {
        const t = j / (path.length - 1);
        const axis = path[Math.min(path.length - 1, j + 1)].subtract(path[Math.max(0, j - 1)]).normalize();
        const normal = Vector3.Cross(axis, Math.abs(axis.y) > 0.91 ? Vector3.Forward() : Vector3.Up()).normalize();
        const binormal = Vector3.Cross(axis, normal);
        for (let i = 0; i < sides; i++) {
          const a = i / sides * Math.PI * 2;
          const r = (start * (1 - t) + tip * t) * (0.9 + noise(seed + i) * 0.2);
          point(p.add(normal.scale(Math.sin(a) * r)).addInPlace(binormal.scale(Math.cos(a) * r)),
            color.scale(0.70 + 0.43 * noise(seed + i * 4 + 1)));
          if (j === 0) continue;
          const prev = base + (j - 1) * sides, next = (i + 1) % sides;
          indices.push(prev + i, prev + i + sides, prev + next, prev + next, prev + i + sides, prev + next + sides);
        }
      });
    },
    needle(from: Vector3, to: Vector3, needleWidth: number, light: Color3, dark: Color3) {
      const mid = Vector3.Lerp(from, to, 0.4);
      const dir = to.subtract(from).normalize();
      const side = Vector3.Cross(dir, Math.abs(dir.y) > 0.94 ? Vector3.Forward() : Vector3.Up()).scaleInPlace(needleWidth);
      const normal = Vector3.Cross(side, dir).scaleInPlace(0.52);
      const a = point(from, dark), b = point(mid.add(side), light), c = point(to, light);
      const d = point(mid.subtract(side), dark), e = point(mid.add(normal), light);
      indices.push(a, b, e, b, c, e, a, e, d, e, c, d, a, d, c, a, c, b);
    },
    mesh(scene: Scene, parent: TransformNode, name: string, rough: boolean) {
      const mesh = new Mesh(name, scene);
      const data = new VertexData();
      const normals: number[] = [];
      VertexData.ComputeNormals(positions, indices, normals);
      data.positions = positions;
      data.indices = indices;
      data.normals = normals;
      data.colors = colors;
      data.applyToMesh(mesh);
      const material = surface(scene, name, "#ffffff", rough ? 0.08 : 0.27, rough ? 0.015 : 0.031);
      material.specularPower = rough ? 19 : 37;
      material.backFaceCulling = false;
      mesh.material = material;
      mesh.parent = parent;
      mesh.receiveShadows = true;
      mesh.isPickable = false;
    },
  };
}

export function addWorkshopFir(scene: Scene, parent: TransformNode) {
  const bark = geometry();
  const foliage = geometry();
  const trunk = Color3.FromHexString("#7b573c");
  const old = Color3.FromHexString("#306343");
  const green = Color3.FromHexString("#527f48");
  const growth = Color3.FromHexString("#87a965");

  bark.stem(Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, sway = Math.sin(t * 9) * t * (1 - t);
    return new Vector3(sway * 0.075, t * FIR_HEIGHT, sway * 0.04);
  }), 0.117, 0.007, trunk, 18, 12);

  function spray(start: Vector3, end: Vector3, seed: number, count: number, needleSize: number) {
    const direction = end.subtract(start).normalize();
    const cross = Vector3.Cross(direction, Vector3.Up()).normalize();
    const upright = Vector3.Cross(cross, direction);
    count = Math.ceil(count * 1.32);
    for (let n = 0; n < count; n++) {
      const t = (n + 0.22) / count;
      const at = Vector3.Lerp(start, end, t);
      const angle = n * 2.39996 + seed;
      const length = needleSize * (0.69 + 0.48 * noise(seed + n * 0.76)) * (1 - t * 0.44);
      const tip = at.add(direction.scale(length * (0.48 + t * 0.43)))
        .addInPlace(cross.scale(Math.cos(angle) * length))
        .addInPlace(upright.scale(Math.sin(angle) * length * 0.71));
      const light = Color3.Lerp(green, growth, noise(seed + n + 5) * (0.30 + t * 0.45));
      foliage.needle(at, tip, 0.0057 + noise(seed + n + 3) * 0.0029, light, old);
    }
  }

  for (const [index, branch] of FIR_BOUGHS.entries()) {
    const sample = (t: number) => {
      const { x, y, z } = boughPoint(branch, t);
      return new Vector3(x, y, z);
    };
    const thickness = 0.016 + branch.reach * 0.013;
    bark.stem(Array.from({ length: 8 }, (_, i) => sample(i / 7)), thickness, 0.0038, trunk, index * 7, 6);
    for (let k = 0; k < 4; k++) spray(sample(0.20 + k * 0.18), sample(0.37 + k * 0.20), index * 9 + k, 11, 0.116);
    for (let n = 0; n < 9; n++) {
      const seed = index * 73 + n * 5;
      const t = 0.23 + Math.floor(n / 2) * 0.153 + (n % 2) * 0.04;
      const start = sample(t);
      const a = branch.angle + (n % 2 ? 1 : -1) * (0.63 + noise(seed) * 0.37);
      const len = (0.115 + branch.reach * 0.29 * Math.sin(t * Math.PI)) * (0.71 + noise(seed + 3) * 0.37);
      const end = start.clone().addInPlaceFromFloats(Math.sin(a) * len, -0.034 + noise(seed + 1) * 0.091, Math.cos(a) * len);
      const middle = Vector3.Lerp(start, end, 0.52).addInPlaceFromFloats(0, -0.022, 0);
      bark.stem([start, middle, end], thickness * 0.36, 0.0021, trunk, seed, 5);
      spray(start, middle, seed, 20, 0.151);
      spray(middle, end, seed + 1, 24, 0.139);
      if (n > 2) continue;
      const fork = middle.clone().addInPlaceFromFloats(Math.sin(a + 1) * len * 0.45, 0.038, Math.cos(a + 1) * len * 0.45);
      spray(middle, fork, seed + 11, 14, 0.123);
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996, y = 3.39 + i * 0.013;
    spray(new Vector3(0, y, 0), new Vector3(Math.cos(a) * 0.09, y + 0.12, Math.sin(a) * 0.09), i + 900, 10, 0.074);
  }

  bark.mesh(scene, parent, "tapered fir trunk and bare boughs", true);
  foliage.mesh(scene, parent, "individual three-dimensional fir needles", false);
}
