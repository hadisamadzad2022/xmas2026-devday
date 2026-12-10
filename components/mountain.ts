import { Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import type { Scene } from "@babylonjs/core/scene";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { LENGTH, RAIL_LANE, ROAD_EDGE, mountainHeight, nearestTrail, pointAt } from "@/lib/track";
import { surface } from "./models";

function noise(i: number) {
  const value = Math.sin(i * 78.233 + 13.79) * 43758.5453;
  return value - Math.floor(value);
}

type Geometry = { positions: number[]; indices: number[]; colors: number[] };
function geometry(): Geometry {
  return { positions: [], indices: [], colors: [] };
}

function coloredMesh(scene: Scene, name: string, data: Geometry, material: StandardMaterial, doubleSided = false) {
  const mesh = new Mesh(name, scene);
  const vertices = new VertexData();
  const normals: number[] = [];
  VertexData.ComputeNormals(data.positions, data.indices, normals);
  vertices.positions = data.positions;
  vertices.indices = doubleSided ? [...data.indices, ...data.indices.flatMap((_, i) =>
    i % 3 === 0 ? [data.indices[i], data.indices[i + 2], data.indices[i + 1]] : [])] : data.indices;
  vertices.normals = normals;
  vertices.colors = data.colors;
  vertices.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

function vertex(data: Geometry, x: number, y: number, z: number, tone: Color3, variation = 1) {
  data.positions.push(x, y, z);
  data.colors.push(tone.r * variation, tone.g * variation, tone.b * variation, 1);
}

export function addSky(scene: Scene) {
  const sky = CreateSphere("alpine winter sky", { diameter: 950, segments: 12, sideOrientation: Mesh.BACKSIDE }, scene);
  const material = new ShaderMaterial("winter sky gradient", scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }`,
    fragmentSource: `
      precision mediump float;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float altitude = pow(max(0.0, ray.y), 0.62);
        vec3 colour = mix(vec3(0.88, 0.94, 0.98), vec3(0.31, 0.55, 0.72), clamp(altitude * 1.55, 0.0, 1.0));
        float sun = max(0.0, dot(ray, normalize(vec3(-0.55, 0.28, 0.76))));
        colour += pow(sun, 17.0) * vec3(0.16, 0.096, 0.032) + smoothstep(0.9973, 0.9986, sun) * vec3(0.41, 0.29, 0.13);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }, { attributes: ["position"], uniforms: ["worldViewProjection"] });
  sky.material = material;
  sky.isPickable = false;
  sky.infiniteDistance = true;
}

export function addTerrain(scene: Scene) {
  const white = surface(scene, "alpine terrain", "#ffffff");
  white.specularColor.setAll(0);
  const terrain = geometry();
  const cols = 103, rows = 135;
  const snow = Color3.FromHexString("#dbe9f4");
  const shade = Color3.FromHexString("#b1cade");
  const stone = Color3.FromHexString("#96a7b5");
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const x = -222 + col * 4.4, z = -100 + row * 4.4;
      const near = nearestTrail(x, z);
      const rough = noise(i * 2 + 8);
      const color = near.distance > 19 && rough > 0.78 ? stone : rough > 0.25 ? snow : shade;
      vertex(terrain, x, mountainHeight(x, z) - 0.26, z, color, 0.94 + rough * 0.07);
      if (col < cols - 1 && row < rows - 1) terrain.indices.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols);
    }
  }
  coloredMesh(scene, "continuous snow-covered mountain", terrain, white).freezeWorldMatrix();

  const road = geometry();
  const inside = [-5.95, -4.8, -3.28, -1.3, -0.68, 0, 0.68, 1.3, 3.28, 4.8, 5.95].map((lane) => lane * ROAD_EDGE / 6.3);
  const lanes = [-(ROAD_EDGE + 3.6), -(ROAD_EDGE + 2.3), -(ROAD_EDGE + 1.5), -(ROAD_EDGE + 0.45), -ROAD_EDGE,
    ...inside, ROAD_EDGE, ROAD_EDGE + 0.45, ROAD_EDGE + 1.5, ROAD_EDGE + 2.3, ROAD_EDGE + 3.6];
  const roadColors = ["#e0edf5", "#dceaf5", "#f4f9fc", "#e0edf8", "#b2c9dc", "#c4d8e8", "#cadae6", "#c0d3e2",
    "#cfdeea", "#becfdd", "#d1e0eb", "#becfdd", "#cfdeea", "#c0d3e2", "#cadae6", "#c4d8e8", "#b2c9dc",
    "#e0edf8", "#f4f9fc", "#dceaf5", "#e0edf5"].map((hex) => Color3.FromHexString(hex));
  const rowCount = 262;
  for (let row = 0; row < rowCount; row++) {
    const progress = -17 + row / (rowCount - 1) * (LENGTH + 36);
    for (const [col, lane] of lanes.entries()) {
      const p = pointAt(progress, lane);
      const edge = Math.abs(lane) - ROAD_EDGE;
      const snowbank = edge > 0 ? Math.max(0, 0.46 - Math.abs(edge - 1.5) * 0.39) * (0.77 + noise(row + col) * 0.32) : 0;
      const y = edge > 2.45 ? mountainHeight(p.x, p.z) + 0.05 : p.y + snowbank;
      vertex(road, p.x, y, p.z, roadColors[col], 0.971 + noise(row * 31 + col) * 0.048);
      const i = row * lanes.length + col;
      if (col < lanes.length - 1 && row < rowCount - 1) {
        road.indices.push(i, i + 1, i + lanes.length, i + 1, i + lanes.length + 1, i + lanes.length);
      }
    }
  }
  coloredMesh(scene, "packed snow, runner grooves and snowbanks", road, white).freezeWorldMatrix();

  const peaks = geometry();
  for (let i = 0; i < 13; i++) {
    const angle = i / 13 * Math.PI * 2;
    const x = Math.sin(angle) * (263 + noise(i + 20) * 46);
    const z = 181 + Math.cos(angle) * (272 + noise(i + 70) * 42);
    const crown = (i % 2 ? 186 : 215) + noise(i + 40) * 53;
    const size = 74 + noise(i + 50) * 61;
    const start = peaks.positions.length / 3;
    for (let ring = 0; ring < 3; ring++) {
      for (let s = 0; s < 8; s++) {
        const a = (s + 0.12 * ring) / 8 * Math.PI * 2;
        const radius = size * [1, 0.55, 0.21][ring] * (0.75 + noise(i * 93 + s * 13 + ring) * 0.5);
        const height = [11, crown * 0.49, crown * 0.77][ring] + (noise(s * 42 + i + ring) - 0.5) * 25;
        const color = Color3.FromHexString(ring > 1 ? "#e7f3ff" : ring === 1 ? "#9bb4cb" : "#819db8");
        vertex(peaks, x + Math.sin(a) * radius, height, z + Math.cos(a) * radius, color, 0.77 + noise(i + s * 17 + ring) * 0.22);
      }
    }
    vertex(peaks, x + 8 * Math.sin(i), crown, z + 14 * Math.cos(i), Color3.FromHexString("#eff8ff"));
    for (let s = 0; s < 8; s++) {
      const next = (s + 1) % 8;
      for (let ring = 0; ring < 2; ring++) {
        const a = start + ring * 8 + s, b = start + ring * 8 + next;
        peaks.indices.push(a, b, a + 8, b, b + 8, a + 8);
      }
      peaks.indices.push(start + 16 + s, start + 16 + next, start + 24);
    }
  }
  coloredMesh(scene, "snow-capped alpine ridgeline", peaks, white, true).freezeWorldMatrix();
}

function pineGeometry(variant: number, detailed: boolean) {
  const tree = geometry();
  const bark = Color3.FromHexString("#72584c");
  const snow = Color3.FromHexString("#e2f0fb");
  const needles = [Color3.FromHexString("#284f52"), Color3.FromHexString("#396264"), Color3.FromHexString("#487773")];
  const trunkSides = detailed ? 8 : 5;
  for (let i = 0; i < trunkSides; i++) {
    const angle = i / trunkSides * Math.PI * 2;
    vertex(tree, Math.sin(angle) * 0.16, 0, Math.cos(angle) * 0.16, bark, 0.87 + noise(i) * 0.12);
    vertex(tree, Math.sin(angle) * 0.071, 5.4, Math.cos(angle) * 0.071, bark);
    const a = i * 2, b = (i + 1) % trunkSides * 2;
    tree.indices.push(a, a + 1, b, b, a + 1, b + 1);
  }

  const rows = detailed ? 11 : 5;
  for (let row = 0; row < rows; row++) {
    const y = 0.92 + row / rows * 4.65;
    const count = detailed ? 9 - Math.floor(row / 4) : 7;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + row * 2.39 + variant;
      const dx = Math.sin(angle), dz = Math.cos(angle);
      const seed = variant * 154 + row * 17 + i * 3;
      const reach = (1.72 - 1.45 * row / rows) * (0.76 + noise(seed) * 0.38);
      const width = reach * (detailed ? 0.34 : 0.67);
      const stem = tree.positions.length / 3;
      const color = needles[(i + row + variant) % needles.length];
      const branch = (forward: number, cross: number, dy: number, tint: Color3, light = 1) =>
        vertex(tree, dx * reach * forward + dz * width * cross, y + dy, dz * reach * forward - dx * width * cross, tint, light);
      branch(0.06, 0, 0.38, color);
      branch(0.52, -1, -0.15, color, 0.77);
      branch(0.72, -0.62, -0.19, color);
      branch(1, 0, -0.27 + noise(seed + 2) * 0.2, color);
      branch(0.76, 0.64, -0.19, color, 0.87);
      branch(0.52, 1, -0.14, color, 0.82);
      branch(0.56, 0, 0.14, color, 1.1);
      for (let s = 0; s < 6; s++) tree.indices.push(stem + s, stem + (s + 1) % 6, stem + 6);
      if (row % 3 === 0 || noise(seed + 1) > 0.24) {
        branch(0.11, 0, 0.40, snow);
        branch(0.56, -0.68, -0.01, snow, 0.84);
        branch(0.89, -0.16, -0.12, snow);
        branch(0.60, 0.67, -0.02, snow, 0.93);
        branch(0.56, 0, 0.17, snow);
        for (let s = 0; s < 4; s++) tree.indices.push(stem + 7 + s, stem + 7 + (s + 1) % 4, stem + 11);
      }
    }
  }
  return tree;
}

export function makePineVariant(scene: Scene, variant: number, material: StandardMaterial, detailed: boolean) {
  return coloredMesh(scene, `snow-laden fir ${variant} ${detailed ? "near" : "distant"}`, pineGeometry(variant, detailed), material, true);
}

export function addForest(scene: Scene) {
  const white = surface(scene, "winter pine bark, needles and snow", "#ffffff");
  const matrixGroups = Array.from({ length: 3 }, () => ({ near: [] as Matrix[], far: [] as Matrix[] }));
  function plant(progress: number, lane: number, seed: number, detailed: boolean) {
    const p = pointAt(progress, lane);
    if (nearestTrail(p.x, p.z).distance < ROAD_EDGE + 3.0) return;
    const scale = (0.73 + noise(seed) * 0.76) * (progress > LENGTH - 35 ? 0.87 : 1);
    const matrix = Matrix.Scaling(scale, scale, scale);
    matrix.multiplyToRef(Matrix.RotationY(noise(seed + 1) * Math.PI * 2), matrix);
    matrix.setTranslationFromFloats(p.x, mountainHeight(p.x, p.z) - 0.43, p.z);
    matrixGroups[seed % matrixGroups.length][detailed ? "near" : "far"].push(matrix);
  }
  for (let i = 0; i < 143; i++) {
    const progress = i * 4.54 - 16;
    for (const side of [-1, 1]) {
      const id = (i + 1) * 79 + (side < 0 ? 113 : 5);
      plant(progress + noise(id + 4) * 2.3, side * (RAIL_LANE + 4.3 + noise(id + 2) * 7.3), id, true);
      if (i % 2 === 0 || noise(id + 3) > 0.65) {
        plant(progress + 2.9, side * (20 + noise(id + 3) * 25), id + 3, false);
        plant(progress - 2.3, side * (46 + noise(id + 8) * 39), id + 11, false);
      }
    }
  }
  matrixGroups.forEach(({ near, far }, i) => {
    for (const [detailed, placements] of [[true, near], [false, far]] as const) {
      const chunkSize = 18;
      for (let first = 0; first < placements.length; first += chunkSize) {
        const mesh = makePineVariant(scene, i, white, detailed);
        const matrices = new Float32Array(Math.min(chunkSize, placements.length - first) * 16);
        placements.slice(first, first + chunkSize).forEach((matrix, index) => matrix.copyToArray(matrices, index * 16));
        mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
        mesh.freezeWorldMatrix();
      }
    }
  });
}

export function addGuardrails(scene: Scene) {
  const wood = surface(scene, "weathered wooden guardrails", "#ffffff");
  const timber = Color3.FromHexString("#8f6246"), frost = Color3.FromHexString("#e2f1fc");
  const crossSection = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

  function timberRun(data: Geometry, side: number, at: number, end: number, width: number, height: number, lift: number) {
    const a = data.positions.length / 3;
    const steps = Number.isInteger(at) ? 4 : 1;
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(at + (end - at) * i / steps, side * RAIL_LANE);
      const shade = 0.84 + 0.17 * noise(Math.floor(at) * 13 + side);
      for (const [x, y] of crossSection) {
        vertex(data, p.x + p.tz * x * width / 2, p.y + lift + y * height / 2, p.z - p.tx * x * width / 2, timber, shade);
      }
      if (i === 0) continue;
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4, b = a + (i - 1) * 4;
        data.indices.push(b + j, b + j + 4, b + k, b + k, b + j + 4, b + k + 4);
      }
    }
  }

  for (const side of [-1, 1]) {
    for (let from = -12; from < LENGTH + 11; from += 48) {
      const data = geometry();
      for (let at = from; at < Math.min(from + 48, LENGTH + 11); at += 6) {
        for (const height of [0.52, 1.07]) timberRun(data, side, at, at + 6.05, 0.24, 0.15, height);
        timberRun(data, side, at - 0.18, at + 0.18, 0.4, 1.67, 0.48);
        const p = pointAt(at, side * RAIL_LANE);
        const start = data.positions.length / 3;
        for (const [sx, sz] of crossSection) {
          vertex(data, p.x + 0.24 * (p.tz * sx + p.tx * sz), p.y + 1.32,
            p.z + 0.24 * (-p.tx * sx + p.tz * sz), frost);
        }
        data.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
      coloredMesh(scene, "snow-capped timber guardrail", data, wood, true).freezeWorldMatrix();
    }
  }
}
