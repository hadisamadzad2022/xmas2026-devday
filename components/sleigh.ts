import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { REINDEER, pointAt, reindeerAt } from "@/lib/track";
import { box, gift, sphere, surface } from "./models";

type Frame = { progress: number; lane: number; jumpHeight?: number };
export const DRIVER_HEIGHT = 2.82;

function cylinder(scene: Scene, material: StandardMaterial, bottom: number, top: number, parent?: TransformNode) {
  const mesh = CreateCylinder(material.name, { height: 1, diameterTop: top, diameterBottom: bottom, tessellation: 8 }, scene);
  mesh.parent = parent ?? null;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.rotationQuaternion = Quaternion.Identity();
  return mesh;
}

const up = Vector3.Up();

function link(mesh: Mesh, from: Vector3, to: Vector3) {
  mesh.position.copyFrom(from).addInPlace(to).scaleInPlace(0.5);
  const direction = to.subtract(from);
  mesh.scaling.y = direction.length();
  direction.normalize();
  const axis = Vector3.Cross(up, direction);
  const dot = direction.y;
  if (axis.lengthSquared() < 0.00001) mesh.rotationQuaternion!.set(dot < 0 ? 1 : 0, 0, 0, dot < 0 ? 0 : 1);
  else Quaternion.RotationAxisToRef(axis.normalize(), Math.acos(Math.max(-1, Math.min(1, dot))), mesh.rotationQuaternion!);
}

function bone(scene: Scene, parent: TransformNode, material: StandardMaterial, a: number[], b: number[], start: number, end = start) {
  const mesh = cylinder(scene, material, start, end, parent);
  link(mesh, Vector3.FromArray(a), Vector3.FromArray(b));
  return mesh;
}

function tube(scene: Scene, parent: TransformNode, material: StandardMaterial, path: number[][], radius: number) {
  const mesh = CreateTube(material.name, { path: path.map((p) => Vector3.FromArray(p)), radius, tessellation: 7 }, scene);
  mesh.parent = parent;
  mesh.material = material;
  mesh.isPickable = false;
}

function batchParts(parent: TransformNode) {
  const inverse = parent.computeWorldMatrix(true).clone().invert();
  const parts = new Map<StandardMaterial, Mesh[]>();
  for (const child of parent.getChildMeshes(true)) {
    if (!(child instanceof Mesh) || !child.material) continue;
    const material = child.material as StandardMaterial;
    const group = parts.get(material) ?? [];
    group.push(child);
    parts.set(material, group);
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

export function teamMaterials(scene: Scene) {
  return {
    fur: ["#765043", "#a06947", "#593a33"].map((color, i) => surface(scene, `winter coat ${i}`, color, 0.1)),
    cream: surface(scene, "cream winter fur", "#ddc4a7", 0.1),
    antler: surface(scene, "bone antlers", "#c4a27d", 0.08),
    eye: surface(scene, "eye and hooves", "#21191d", 0.27),
    nose: surface(scene, "Rudolph's red nose", "#b82538", 0.4, 0.37),
    leather: surface(scene, "oxblood leather", "#3d2528", 0.28),
    rein: surface(scene, "saddle reins", "#673225", 0.16),
    brass: surface(scene, "polished brass", "#e6ad57", 0.79, 0.1),
    red: surface(scene, "sleigh paint", "#962439", 0.54),
    sleeve: surface(scene, "Santa's wool sleeve", "#b32137", 0.18),
    cuff: surface(scene, "Santa's wool cuff", "#fbf1de", 0.15),
    glove: surface(scene, "Santa's leather glove", "#472d30", 0.17),
  };
}

type Palette = ReturnType<typeof teamMaterials>;

function runningDeer(scene: Scene, materials: Palette, scarf: StandardMaterial, index: number) {
  const root = new TransformNode(`harnessed reindeer ${index + 1}`, scene);
  const part = new TransformNode("gallop", scene);
  part.parent = root;
  const coat = materials.fur[index], { cream, antler, eye, nose, leather, brass } = materials;
  sphere(scene, part, coat, 0, 1.2, -0.12, 0.72, 0.73, 1.64);
  sphere(scene, part, coat, 0, 1.13, -0.66, 0.73, 0.76, 0.75);
  sphere(scene, part, coat, 0, 1.29, 0.43, 0.69, 0.88, 0.74);
  sphere(scene, part, cream, 0, 1.11, 0.62, 0.48, 0.61, 0.42);
  sphere(scene, part, coat, 0, 1.57, 0.69, 0.47, 0.99, 0.47).rotation.x = 0.31;
  sphere(scene, part, scarf, 0, 1.56, 0.65, 0.55, 0.17, 0.56).rotation.x = -0.15;
  sphere(scene, part, coat, 0, 1.98, 0.89, 0.47, 0.48, 0.61).rotation.x = 0.2;
  sphere(scene, part, cream, 0, 1.85, 1.17, 0.33, 0.28, 0.45);
  sphere(scene, part, index === 0 ? nose : eye, 0, 1.86, 1.41, 0.22, 0.163, 0.129);
  sphere(scene, part, cream, 0, 1.31, -0.98, 0.21, 0.19, 0.38).rotation.x = -0.54;
  sphere(scene, part, leather, 0, 1.24, 0.13, 0.75, 0.79, 0.14);
  sphere(scene, part, brass, 0, 1.64, 0.47, 0.15, 0.16, 0.145);
  for (const side of [-1, 1]) {
    sphere(scene, part, eye, side * 0.224, 2.04, 1.03, 0.084, 0.102, 0.105);
    sphere(scene, part, coat, side * 0.31, 2.10, 0.74, 0.14, 0.39, 0.17).rotation.z = -side * 0.85;
    sphere(scene, part, cream, side * 0.329, 2.12, 0.815, 0.077, 0.245, 0.032).rotation.z = -side * 0.85;
    sphere(scene, part, brass, side * 0.36, 1.38, 0.16, 0.121, 0.121, 0.121);
    const reach = 1 + (index - 1) * 0.065;
    const branch = (x: number, y: number, z: number) => [side * x * reach, 2.13 + (y - 2.13) * reach, z];
    bone(scene, part, antler, branch(0.15, 2.13, 0.79), branch(0.35, 2.46, 0.56), 0.104, 0.073);
    bone(scene, part, antler, branch(0.35, 2.46, 0.56), branch(0.55, 2.77, 0.46), 0.076, 0.049);
    bone(scene, part, antler, branch(0.55, 2.77, 0.46), branch(0.62, 3.03, 0.48), 0.054, 0.018);
    bone(scene, part, antler, branch(0.36, 2.47, 0.57), branch(0.30, 2.74, 0.78), 0.061, 0.019);
    bone(scene, part, antler, branch(0.54, 2.76, 0.45), branch(0.77, 2.96, 0.47), 0.054, 0.018);
    bone(scene, part, antler, branch(0.53, 2.76, 0.45), branch(0.52, 2.96, 0.33), 0.048, 0.016);
  }
  const legs = Array.from({ length: 4 }, (_, i) => {
    const leg = new TransformNode("reindeer thigh", scene);
    const shin = new TransformNode("reindeer shin", scene);
    const rear = i >= 2;
    leg.parent = part;
    leg.position.set(i % 2 ? 0.245 : -0.245, 1.13, rear ? -0.66 : 0.48);
    const knee = rear ? 0.105 : -0.06;
    shin.parent = leg;
    shin.position.set(0, -0.51, knee);
    bone(scene, leg, coat, [0, 0.14, 0], [0, -0.52, knee], rear ? 0.25 : 0.18, 0.107);
    bone(scene, shin, coat, [0, 0, 0], [0, -0.48, -knee], 0.107, 0.073);
    sphere(scene, shin, eye, 0, -0.48, -knee + 0.048, 0.157, 0.19, 0.25);
    return { leg, shin };
  });
  const hitch = new TransformNode("bridle attachment", scene);
  hitch.parent = part;
  hitch.position.set(0, 1.57, 0.72);
  batchParts(part);
  return {
    root, hitch,
    run(t: number, pace: number) {
      const stride = t * (9 + 5 * pace) + index * 1.35;
      part.position.y = pace * 0.055 * (1 + Math.sin(stride * 2));
      part.rotation.x = Math.cos(stride) * 0.043 * pace;
      legs.forEach(({ leg, shin }, i) => {
        const cycle = stride + (i % 2) * 0.96 + (i >= 2 ? Math.PI : 0);
        leg.rotation.x = Math.sin(cycle) * 0.56 * pace;
        shin.rotation.x = Math.max(0, Math.cos(cycle)) * (i >= 2 ? -0.72 : 0.76) * pace;
      });
    },
  };
}

function makeSleigh(scene: Scene, palette: Palette, paint: StandardMaterial, driver: boolean) {
  const root = new TransformNode("sleigh", scene);
  const { brass, leather, sleeve, glove, cuff } = palette;
  box(scene, root, paint, 0, 0.52, -0.17, 1.72, 0.24, 2.6);
  box(scene, root, leather, 0, 0.8, -0.77, 1.6, 0.22, 0.84);
  box(scene, root, paint, 0, 0.98, -1.46, 1.8, 1.02, 0.16);
  const rimHeight = driver ? 1.43 : 1.08;
  const rimDepth = driver ? 1.36 : 1.12;
  box(scene, root, paint, 0, (0.64 + rimHeight) / 2, rimDepth, 1.87, rimHeight - 0.64, 0.14);
  box(scene, root, brass, 0, rimHeight, rimDepth, 1.93, 0.079, 0.168);
  for (const side of [-1, 1]) {
    box(scene, root, paint, side * 0.9, 0.91, -0.09, 0.105, 0.58, 2.52);
    tube(scene, root, brass, [[side * 0.91, 1.4, -1.45], [side * 0.92, 1.22, -0.62],
      [side * 0.94, 1.11, 0.45], [side * 0.94, rimHeight, rimDepth]], 0.051);
    tube(scene, root, brass, [[side * 0.67, 0.14, -1.7], [side * 0.67, 0.085, -0.9],
      [side * 0.67, 0.085, 0.66], [side * 0.67, 0.13, 1.29], [side * 0.67, 0.37, 1.64],
      [side * 0.67, 0.66, 1.7], [side * 0.67, 0.78, 1.51]], 0.063);
    for (const z of [-0.89, 0.59]) box(scene, root, leather, side * 0.67, 0.33, z, 0.11, 0.49, 0.13);
  }
  if (!driver) gift(scene, root, paint, brass, new Vector3(0, 0.94, -0.67), 0.58);
  const hand = new TransformNode(driver ? "Santa's glove holding the reins" : "drawbar", scene);
  hand.parent = root;
  const handRest = new Vector3(0.46, 1.88, 1.79);
  if (driver) {
    hand.position.copyFrom(handRest);
    bone(scene, hand, sleeve, [0.51, -0.39, -0.22], [0.086, -0.064, -0.025], 0.4, 0.295);
    sphere(scene, hand, cuff, 0.119, -0.099, -0.035, 0.31, 0.24, 0.29).rotation.z = -0.66;
    sphere(scene, hand, glove, 0, 0.014, 0, 0.267, 0.199, 0.26).rotation.z = -0.38;
    sphere(scene, hand, glove, -0.102, 0.04, 0.071, 0.119, 0.111, 0.145).rotation.z = 0.46;
    sphere(scene, hand, leather, 0.006, -0.03, 0.107, 0.209, 0.088, 0.107);
  } else {
    hand.position.set(0, 1.08, 1.09);
  }
  batchParts(root);
  batchParts(hand);
  return { root, hand, handRest };
}

export function makeTeam(scene: Scene, palette: Palette, accent: StandardMaterial, driver: boolean) {
  const sleigh = makeSleigh(scene, palette, driver ? palette.red : accent, driver);
  const team = REINDEER.map((slot, i) => ({
    slot,
    model: runningDeer(scene, palette, accent, i),
    reins: [-1, 1].map(() => [cylinder(scene, palette.rein, 0.032, 0.032), cylinder(scene, palette.rein, 0.032, 0.032)]),
  }));
  function move(root: TransformNode, progress: number, lane: number, lift: number, at = pointAt(progress, lane)) {
    root.position.set(at.x, at.y + 0.055 + lift, at.z);
    const ahead = pointAt(progress + 2, lane), behind = pointAt(progress - 2, lane);
    root.rotation.set(Math.atan2(behind.y - ahead.y, 4), at.rotation, 0);
    root.computeWorldMatrix(true);
    return at;
  }
  return {
    setEnabled(enabled: boolean) {
      if (sleigh.root.isEnabled() === enabled) return;
      sleigh.root.setEnabled(enabled);
      for (const { model, reins } of team) {
        model.root.setEnabled(enabled);
        reins.flat().forEach((mesh) => mesh.setEnabled(enabled));
      }
    },
    animate(frame: Frame, t: number, pace: number, steer = 0) {
      const lift = frame.jumpHeight ?? 0;
      const at = move(sleigh.root, frame.progress, frame.lane, lift);
      if (driver) {
        sleigh.hand.position.copyFrom(sleigh.handRest);
        sleigh.hand.position.x += steer * 0.2;
        sleigh.hand.position.z -= Math.abs(steer) * 0.11;
        sleigh.hand.rotation.z = -steer * 0.29;
      }
      sleigh.hand.computeWorldMatrix(true);
      const grip = sleigh.hand.getAbsolutePosition();
      for (const { slot, model, reins } of team) {
        move(model.root, frame.progress + slot.lead, frame.lane + slot.offset, lift, reindeerAt(frame.progress, frame.lane, slot));
        model.run(t, lift > 0 ? pace * 0.18 : pace);
        model.hitch.computeWorldMatrix(true);
        const bridle = model.hitch.getAbsolutePosition();
        reins.forEach(([first, second], i) => {
          const side = i ? 1 : -1;
          const start = grip.add(new Vector3(at.tz * side * 0.044, 0.023, -at.tx * side * 0.044));
          const end = bridle.add(new Vector3(at.tz * side * 0.17, 0, -at.tx * side * 0.17));
          const bend = Vector3.Lerp(start, end, 0.55);
          bend.y -= 0.13 + Math.sin(t * 9 + slot.lead) * 0.046 * pace;
          link(first, start, bend);
          link(second, bend, end);
        });
      }
      return at;
    },
  };
}
