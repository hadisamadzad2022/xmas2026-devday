import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";

export function surface(scene: Scene, name: string, hex: string, shine = 0, emit = 0) {
  const material = new StandardMaterial(name, scene);
  const color = Color3.FromHexString(hex);
  material.diffuseColor = color;
  material.specularColor = Color3.White().scale(shine);
  material.specularPower = shine ? 40 : 8;
  material.emissiveColor = color.scale(emit);
  return material;
}

export function box(scene: Scene, parent: TransformNode | null, material: Material,
  x: number, y: number, z: number, width: number, height: number, depth: number) {
  const mesh = CreateBox(material.name, { width, height, depth }, scene);
  mesh.parent = parent;
  mesh.position.set(x, y, z);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

export function batchParts(parent: TransformNode) {
  const inverse = parent.computeWorldMatrix(true).clone().invert();
  const parts = new Map<Material, Mesh[]>();
  for (const child of parent.getChildMeshes(true)) {
    if (!(child instanceof Mesh) || !child.material) continue;
    const group = parts.get(child.material) ?? [];
    group.push(child);
    parts.set(child.material, group);
  }
  for (const [material, meshes] of parts) {
    if (meshes.length < 2) continue;
    const data = meshes.map((mesh) => VertexData.ExtractFromMesh(mesh, true, true).transform(mesh.computeWorldMatrix(true).multiply(inverse)));
    const merged = new Mesh(material.name, parent.getScene());
    data[0].merge(data.slice(1)).applyToMesh(merged);
    merged.parent = parent;
    merged.material = material;
    merged.isPickable = false;
    meshes.forEach((mesh) => mesh.dispose());
  }
}

export function sphere(scene: Scene, parent: TransformNode | null, material: Material,
  x: number, y: number, z: number, width: number, height: number, depth: number) {
  const mesh = CreateSphere(material.name, { diameterX: width, diameterY: height, diameterZ: depth, segments: 8 }, scene);
  mesh.parent = parent;
  mesh.position.set(x, y, z);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

export function star(scene: Scene, material: Material, radius: number) {
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + i * Math.PI / 5;
    const r = radius * (i % 2 ? 0.46 : 1);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const vertices: number[] = [], indices: number[] = [], colors: number[] = [];
  function face(a: number[], b: number[], c: number[], tone: number) {
    const start = vertices.length / 3;
    vertices.push(...a, ...b, ...c);
    indices.push(start, start + 1, start + 2);
    for (let i = 0; i < 3; i++) colors.push(tone, tone, tone, 1);
  }
  const lip = radius * 0.12;
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i], b = rim[(i + 1) % rim.length];
    const shade = i % 2 ? 0.79 : 1;
    face([0, 0, -radius * 0.3], [...a, -lip], [...b, -lip], shade);
    face([0, 0, radius * 0.3], [...b, lip], [...a, lip], shade);
    face([...a, -lip], [...b, -lip], [...a, lip], 0.68);
    face([...b, -lip], [...b, lip], [...a, lip], 0.68);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(vertices, indices, normals);
  const mesh = new Mesh("faceted gold star", scene);
  const data = new VertexData();
  data.positions = vertices;
  data.indices = indices;
  data.normals = normals;
  data.colors = colors;
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

export function gingerbreadCoin(scene: Scene, parent: TransformNode, radius: number,
  edge: Material, baked: Material, faceMaterial: Material, icing: Material) {
  function disk(material: Material, width: number, thickness: number) {
    const disk = CreateCylinder(material.name, { height: radius * thickness, diameter: radius * width, tessellation: 25 }, scene);
    disk.rotation.x = Math.PI / 2;
    disk.parent = parent;
    disk.material = material;
    disk.isPickable = false;
  }
  disk(edge, 2, 0.35);
  disk(baked, 1.87, 0.4);
  disk(faceMaterial, 1.72, 0.49);

  const points: number[] = [], indices: number[] = [];
  function piece(x: number, y: number, width: number, height: number, a: number, sign: number) {
    const start = points.length / 3;
    const c = Math.cos(a), s = Math.sin(a);
    for (const depth of [0.246, 0.279]) {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const u = Math.cos(angle) * width, v = Math.sin(angle) * height;
        points.push((x + c * u - s * v) * radius, (y + s * u + c * v) * radius, sign * depth * radius);
      }
    }
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8, a = start + i, b = start + next;
      if (sign < 0) indices.push(a, b, a + 8, b, b + 8, a + 8);
      else indices.push(a, a + 8, b, b, a + 8, b + 8);
      if (i >= 1 && i < 7) {
        if (sign < 0) indices.push(start + 8, a + 8, b + 8);
        else indices.push(start + 8, b + 8, a + 8);
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      piece(Math.cos(angle) * 0.718, Math.sin(angle) * 0.718, 0.043, 0.043, 0, sign);
    }
    piece(0, 0.31, 0.126, 0.126, 0, sign);
    piece(0, -0.044, 0.079, 0.262, 0, sign);
    piece(-0.1, 0.049, 0.214, 0.071, 0.23, sign);
    piece(0.1, 0.049, 0.214, 0.071, -0.23, sign);
    piece(-0.105, -0.255, 0.068, 0.213, -0.56, sign);
    piece(0.105, -0.255, 0.068, 0.213, 0.56, sign);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(points, indices, normals);
  const relief = new Mesh("raised gingerbread icing", scene);
  const data = new VertexData();
  data.positions = points;
  data.indices = indices;
  data.normals = normals;
  data.applyToMesh(relief);
  relief.parent = parent;
  relief.isPickable = false;
  relief.material = icing;
}

export function deerPalette(scene: Scene) {
  return {
    body: surface(scene, "chestnut", "#975539", 0.17),
    cream: surface(scene, "muzzle", "#edd8b0"),
    antler: surface(scene, "antlers", "#d4a777"),
    hoof: surface(scene, "hooves", "#352c3c"),
    nose: surface(scene, "red nose", "#f5254e", 0.4, 0.44),
  };
}

export function makeDeer(scene: Scene, palette: ReturnType<typeof deerPalette>, scarf: StandardMaterial) {
  const root = new TransformNode("reindeer", scene);
  const body = new TransformNode("reindeer gait", scene);
  body.parent = root;
  sphere(scene, body, palette.body, 0, 1.13, -0.12, 0.84, 0.88, 1.64);
  sphere(scene, body, palette.cream, 0, 0.98, 0.28, 0.62, 0.56, 0.84);
  sphere(scene, body, palette.body, 0, 1.51, 0.55, 0.57, 1.08, 0.62).rotation.x = 0.22;
  sphere(scene, body, scarf, 0, 1.47, 0.57, 0.66, 0.24, 0.74);
  box(scene, body, scarf, -0.3, 1.28, 0.29, 0.16, 0.5, 0.095).rotation.z = -0.24;
  sphere(scene, body, palette.body, 0, 1.96, 0.69, 0.62, 0.63, 0.72);
  sphere(scene, body, palette.cream, 0, 1.81, 1.01, 0.45, 0.31, 0.48);
  sphere(scene, body, palette.nose, 0, 1.86, 1.24, 0.24, 0.22, 0.2);
  sphere(scene, body, palette.cream, 0, 1.3, -0.89, 0.26, 0.25, 0.36);
  for (const side of [-1, 1]) {
    sphere(scene, body, palette.hoof, side * 0.251, 2.02, 0.91, 0.115, 0.14, 0.09);
    sphere(scene, body, palette.body, side * 0.34, 2.12, 0.56, 0.15, 0.37, 0.18).rotation.z = side * -0.67;
    box(scene, body, palette.antler, side * 0.22, 2.38, 0.6, 0.095, 0.57, 0.095).rotation.z = side * -0.33;
    box(scene, body, palette.antler, side * 0.35, 2.44, 0.6, 0.085, 0.36, 0.085).rotation.z = side * -0.91;
    box(scene, body, palette.antler, side * 0.32, 2.64, 0.63, 0.077, 0.29, 0.077).rotation.x = -0.53;
  }
  const legs = Array.from({ length: 4 }, (_, i) => {
    const leg = new TransformNode("leg", scene);
    leg.parent = body;
    leg.position.set(i % 2 ? 0.28 : -0.28, 0.99, i < 2 ? 0.44 : -0.6);
    box(scene, leg, palette.body, 0, -0.34, 0, 0.17, 0.73, 0.17);
    box(scene, leg, palette.hoof, 0, -0.71, 0.045, 0.2, 0.23, 0.26);
    return leg;
  });
  return {
    root,
    run(t: number, pace: number) {
      body.position.y = pace * 0.09 * (1 + Math.sin(t * 15));
      legs.forEach((mesh, i) => { mesh.rotation.x = Math.sin(t * 15 + (i === 1 || i === 2 ? Math.PI : 0)) * pace * 0.58; });
    },
  };
}

export function fir(scene: Scene, bark: StandardMaterial, needles: StandardMaterial, snow: StandardMaterial) {
  const root = new TransformNode("pine", scene);
  const trunk = CreateCylinder("trunk", { height: 3, diameter: 0.37, tessellation: 6 }, scene);
  trunk.parent = root;
  trunk.position.y = 1.2;
  trunk.material = bark;
  trunk.isPickable = false;
  for (let i = 0; i < 3; i++) {
    const height = 2.25 - i * 0.42;
    const diameter = 2.7 - i * 0.54;
    const mesh = CreateCylinder("needles", { height, diameterTop: 0.05, diameterBottom: diameter, tessellation: 7 }, scene);
    mesh.parent = root;
    mesh.position.y = 1.85 + i * 1.05;
    mesh.rotation.y = i * 0.4;
    mesh.material = needles;
    mesh.isPickable = false;
    const cap = CreateCylinder("snow", { height: height * 0.65, diameterTop: 0.04, diameterBottom: diameter * 0.71, tessellation: 7 }, scene);
    cap.parent = root;
    cap.position.y = mesh.position.y + height * 0.19;
    cap.rotation.y = mesh.rotation.y;
    cap.material = snow;
    cap.isPickable = false;
  }
  return root;
}

export function gift(scene: Scene, parent: TransformNode | null, paper: StandardMaterial, ribbon: StandardMaterial,
  position: Vector3, size: number) {
  const root = new TransformNode("present", scene);
  root.parent = parent;
  root.position.copyFrom(position);
  box(scene, root, paper, 0, size / 2, 0, size, size, size);
  box(scene, root, ribbon, 0, size / 2, 0, size * 0.2, size + 0.017, size + 0.017);
  box(scene, root, ribbon, 0, size / 2, 0, size + 0.017, size + 0.017, size * 0.2);
  const bow = sphere(scene, root, ribbon, 0, size * 1.07, 0, size * 0.56, size * 0.16, size * 0.26);
  bow.rotation.z = 0.2;
  return root;
}
