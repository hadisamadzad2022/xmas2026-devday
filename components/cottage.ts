import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Constants } from "@babylonjs/core/Engines/constants";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { PointLight } from "@babylonjs/core/Lights/pointLight";
import type { Scene } from "@babylonjs/core/scene";
import { box, sphere, surface } from "./models";

function texture(scene: Scene, name: string, width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw cottage materials.");
  paint(ctx);
  const image = new DynamicTexture(name, canvas, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  image.anisotropicFilteringLevel = 4;
  image.update();
  return image;
}

function timber(scene: Scene, name: string, colors: string[]) {
  const material = surface(scene, name, "#ffffff", 0.12);
  material.diffuseTexture = texture(scene, name, 512, 512, (ctx) => {
    const width = 64;
    for (let i = 0; i < 8; i++) {
      const x = i * width;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, 0, width, 512);
      const stain = ctx.createLinearGradient(x, 0, x + width, 512);
      stain.addColorStop(0, "#2c180e22");
      stain.addColorStop(0.62, "#e6af6c28");
      stain.addColorStop(1, "#2b140e38");
      ctx.fillStyle = stain;
      ctx.fillRect(x, 0, width, 512);
      ctx.fillStyle = "#2d160f55";
      ctx.fillRect(x, 0, 2, 512);
      ctx.fillStyle = "#fff1cc31";
      ctx.fillRect(x + 2, 0, 1, 512);
      for (let row = 0; row < 2; row++) {
        const joint = ((i * 131 + row * 256) % 512);
        ctx.fillStyle = "#2d160f50";
        ctx.fillRect(x, joint, width, 1.65);
        for (const nail of [5, width - 7]) {
          ctx.beginPath();
          ctx.arc(x + nail, joint + 4, 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let grain = 0; grain < 19; grain++) {
        ctx.beginPath();
        for (let y = 0; y <= 512; y += 8) {
          const line = x + 5 + grain * 2.97 + Math.sin(y * (0.012 + (grain % 4) * 0.006) + i * 0.9 + grain) * 2.9;
          const knot = Math.exp(-(((y - (i * 93 % 350 + 70)) / 41) ** 2)) * Math.sin(grain * 0.27) * 7;
          if (y === 0) ctx.moveTo(line + knot, y);
          else ctx.lineTo(line + knot, y);
        }
        ctx.strokeStyle = grain % 3 ? "#47261933" : "#ffdaa041";
        ctx.lineWidth = grain % 4 ? 0.9 : 1.6;
        ctx.stroke();
      }
    }
  });
  return material;
}

function windowView(scene: Scene) {
  const view = surface(scene, "snow outside the cottage", "#ffffff");
  view.disableLighting = true;
  view.diffuseColor = Color3.Black();
  view.emissiveColor = Color3.FromHexString("#3d4556");
  view.emissiveTexture = texture(scene, "snowy winter night behind the mullions", 512, 768, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 768);
    sky.addColorStop(0, "#08132c");
    sky.addColorStop(0.49, "#132d51");
    sky.addColorStop(0.73, "#355775");
    sky.addColorStop(1, "#819bac");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 768);
    const halo = ctx.createRadialGradient(343, 177, 12, 343, 177, 103);
    halo.addColorStop(0, "#d3e7ffd1");
    halo.addColorStop(0.39, "#8eb6ec29");
    halo.addColorStop(1, "#92c0f400");
    ctx.fillStyle = halo;
    ctx.fillRect(227, 57, 230, 240);
    ctx.fillStyle = "#ddedfa";
    ctx.beginPath();
    ctx.arc(343, 177, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9fbcd166";
    ctx.beginPath();
    ctx.ellipse(337, 169, 9, 6, 0.42, 0, Math.PI * 2);
    ctx.ellipse(354, 187, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#243f5b" : "#2e4b68";
      ctx.beginPath();
      ctx.moveTo(i * 76 - 90, 620);
      ctx.lineTo(i * 76 + 20, 300 + i % 4 * 39);
      ctx.lineTo(i * 76 + 179, 620);
      ctx.fill();
    }
    ctx.fillStyle = "#7895b0";
    ctx.beginPath();
    ctx.moveTo(0, 601);
    ctx.quadraticCurveTo(159, 503, 305, 621);
    ctx.quadraticCurveTo(448, 676, 512, 600);
    ctx.lineTo(512, 768);
    ctx.lineTo(0, 768);
    ctx.fill();
    for (let i = 0; i < 13; i++) {
      const x = (i * 149) % 546 - 11;
      const size = 40 + (i * 31) % 103;
      const y = 600 + (i * 47) % 89;
      ctx.fillStyle = i % 3 === 0 ? "#152e41" : "#253f50";
      for (let branch = 0; branch < 4; branch++) {
        const top = y - size * (1 - branch * 0.2);
        const width = size * (0.1 + branch * 0.036);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x + width, top + size * 0.41);
        ctx.lineTo(x - width, top + size * 0.41);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#e8f4ffa7";
    for (let i = 0; i < 52; i++) {
      const r = 0.7 + i % 5 * 0.44;
      ctx.beginPath();
      ctx.arc((i * 109 + 17) % 511, (i * 173 + 43) % 747, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return view;
}

function hearthFire(scene: Scene, x: number, z: number) {
  const fire = new ShaderMaterial("animated fireplace fire", scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 fireUv;
      void main() {
        fireUv = uv;
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }`,
    fragmentSource: `
      precision mediump float;
      varying vec2 fireUv;
      uniform float time;
      uniform float phase;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),f.x),f.y);
      }
      void main() {
        vec2 uv=fireUv;
        float lift=time*1.19+phase*4.0;
        float wave=noise(vec2(uv.y*6.0+phase, lift))-.5;
        float x=uv.x-.5-wave*uv.y*.30;
        float tongues=(sin(uv.x*30.0+wave*4.5+phase)*.12 + noise(vec2(uv.x*9.0,uv.y*5.0-lift))*.45
          + noise(vec2(uv.x*23.0, uv.y*12.0-lift*1.4))*.11);
        float shape=1.04-uv.y-abs(x)*(1.50+uv.y*.90)+tongues*.98-.29;
        float alpha=smoothstep(-.095,.11,shape)*smoothstep(0.0,.10,uv.y)*(1.0-smoothstep(.82,1.0,uv.y));
        float hot=clamp((shape+.15)*1.65 + (1.0-uv.y)*.20,0.0,1.0);
        vec3 colour=mix(vec3(.90,.14,.014),vec3(1.0,.51,.07),smoothstep(.18,.66, hot));
        colour=mix(colour,vec3(1.0,.91,.53),smoothstep(.69,.99,hot));
        gl_FragColor=vec4(colour,alpha*.88);
      }`,
  }, { attributes: ["position", "uv"], uniforms: ["worldViewProjection", "time", "phase"], needAlphaBlending: true });
  fire.backFaceCulling = false;
  fire.alphaMode = Constants.ALPHA_COMBINE;
  const tongues = [-0.23, 0.04, 0.25].map((offset, i) => {
    const material = i === 0 ? fire : fire.clone(`hearth flame layer ${i}`);
    material.setFloat("phase", i * 0.371);
    const mesh = CreatePlane("rising hearth flames", { width: 0.78, height: 1.2 - (i % 2) * 0.19 }, scene);
    mesh.position.set(x + offset, 0.73, z + i * 0.088);
    mesh.rotation.y = Math.PI + (i - 1) * 0.14;
    mesh.alphaIndex = 10 + i;
    mesh.material = material;
    mesh.isPickable = false;
    return material;
  });
  const ember = surface(scene, "orange sparks rising from the fire", "#ff8d3f", 0, 0.84);
  const sparks = Array.from({ length: 9 }, (_, i) => sphere(scene, null, ember, x, 0.39, z + 0.29, 0.025 + i % 3 * 0.008, 0.028, 0.025));
  return (seconds: number) => {
    tongues.forEach((material) => material.setFloat("time", seconds));
    sparks.forEach((spark, i) => {
      const phase = (seconds * (0.50 + i % 3 * 0.14) + i / 9) % 1;
      spark.position.y = 0.3 + phase * 1.05;
      spark.position.x = x + Math.sin(i * 1.91 + phase * 3.4) * (0.14 + phase * 0.19);
      spark.scaling.setAll(1 - phase * 0.83);
    });
  };
}

function cottageLibrary(scene: Scene, x: number, z: number, oak: ReturnType<typeof timber>) {
  const shelf = new TransformNode("antique cottage bookshelf", scene);
  shelf.position.set(x, 0, z);
  const dark = surface(scene, "dark antique oak backing", "#493126", 0.09);
  const trim = surface(scene, "polished oak moulding", "#785039", 0.18);
  const tag = surface(scene, "gilt tooling on book spines", "#b18b50", 0.29, 0.025);
  const ink = surface(scene, "old laid paper", "#b5a486", 0.11);
  const covers = ["#6d352f", "#384f46", "#394858", "#784d3b", "#6c5e49", "#3f3037"].map((hex, i) =>
    surface(scene, `worn leather book ${i}`, hex, 0.24),
  );
  const width = 1.83, depth = 0.61;
  box(scene, shelf, dark, 0, 1.33, -0.27, width, 2.68, 0.11);
  for (const side of [-1, 1]) {
    box(scene, shelf, oak, side * 0.89, 1.28, 0, 0.12, 2.56, depth);
    box(scene, shelf, trim, side * 0.878, 1.32, depth / 2, 0.09, 2.56, 0.052);
    box(scene, shelf, oak, side * 0.73, 0.098, 0.17, 0.19, 0.196, 0.22);
  }
  for (const y of [0.25, 0.80, 1.35, 1.90, 2.48]) {
    box(scene, shelf, oak, 0, y, 0, width, 0.088, depth);
    box(scene, shelf, trim, 0, y + 0.015, depth / 2, width + 0.035, 0.052, 0.05);
  }
  box(scene, shelf, oak, 0, 2.57, 0, 2.02, 0.14, 0.72);
  box(scene, shelf, trim, 0, 2.65, 0.035, 1.94, 0.078, 0.65);
  for (let row = 0; row < 4; row++) {
    let cursor = -0.77;
    for (let index = 0; cursor < 0.71; index++) {
      const seed = index * 83 + row * 29;
      const w = 0.079 + (seed % 11) * 0.009;
      const h = 0.219 + (seed % 13) * 0.014;
      const d = 0.22 + (seed % 9) * 0.016;
      if (cursor + w > 0.80) break;
      const book = new TransformNode("bound antique volume", scene);
      book.parent = shelf;
      book.position.set(cursor + w / 2, 0.294 + row * 0.55, 0.236 - d / 2);
      if (index % 6 === 5) book.rotation.z = 0.095;
      const cover = covers[(index * 3 + row * 2 + (index % 5)) % covers.length];
      box(scene, book, ink, 0, h / 2, -0.012, w * 0.91, h * 0.94, d);
      for (const side of [-1, 1]) box(scene, book, cover, side * w / 2, h / 2, 0, 0.013, h, d + 0.009);
      box(scene, book, cover, 0, h / 2, d / 2, w + 0.013, h, 0.03);
      for (const t of [0.14, 0.25, 0.77, 0.87]) box(scene, book, tag, 0, h * t, d / 2 + 0.015, w * 0.77, 0.008, 0.005);
      cursor += w + 0.026;
    }
  }
  return shelf;
}

export function addCottage(scene: Scene, hearth: PointLight) {
  const plank = timber(scene, "worn oak floorboards", ["#ad7f56", "#bb8c60", "#a87851", "#c5976c", "#b4875f"]);
  const panels = timber(scene, "honey oak wall panelling", ["#b88355", "#c28d5f", "#b57e54", "#c6976b"]);
  const oak = timber(scene, "old dark oak beams", ["#553729", "#654431", "#5d3b2a", "#755139"]);
  const trim = surface(scene, "mellow oak trim", "#996240", 0.18);
  const cream = surface(scene, "warm limewashed plaster", "#e5cfaa", 0.05);
  cream.diffuseTexture = texture(scene, "uneven limewash", 384, 384, (ctx) => {
    ctx.fillStyle = "#e4dbc9";
    ctx.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 76; i++) {
      const x = (i * 103 + 29) % 384, y = (i * 197 + 17) % 384;
      const grain = ctx.createRadialGradient(x, y, 1, x, y, 12 + (i * 43) % 86);
      grain.addColorStop(0, i % 2 ? "#fff7d826" : "#826b5724");
      grain.addColorStop(1, "#00000000");
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, 384, 384);
    }
  });
  const cloth = surface(scene, "cranberry Christmas fabric", "#9f3040");
  const tartan = surface(scene, "woven hearth rug", "#ffffff");
  tartan.diffuseTexture = texture(scene, "woven cranberry tartan", 512, 512, (ctx) => {
    ctx.fillStyle = "#874149";
    ctx.fillRect(0, 0, 512, 512);
    for (const offset of [89, 333]) {
      ctx.fillStyle = "#4d4142a8";
      ctx.fillRect(offset, 0, 27, 512);
      ctx.fillRect(0, offset, 512, 27);
      for (const line of [offset - 8, offset + 33]) {
        ctx.fillStyle = "#d5a775bd";
        ctx.fillRect(line, 0, 3, 512);
        ctx.fillRect(0, line, 512, 3);
      }
    }
    ctx.strokeStyle = "#d4aa77";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 484);
  });
  const brickTexture = texture(scene, "weathered and pitted hearth brick", 192, 128, (ctx) => {
    ctx.fillStyle = "#bfb8b2";
    ctx.fillRect(0, 0, 192, 128);
    for (let i = 0; i < 1900; i++) {
      const x = (i * 73 + (i * i) % 191) % 192, y = (i * 103 + (i * i) % 127) % 128;
      ctx.fillStyle = i % 3 ? "#2c1d123b" : "#ffedd453";
      ctx.fillRect(x, y, 0.7 + i % 7 * 0.25, 0.8 + i % 5 * 0.18);
    }
  });
  const stone = ["#b9876b", "#b0826a", "#cba182", "#a5745b", "#b78e77"].map((hex, i) => {
    const brick = surface(scene, `hearth brick ${i}`, hex, 0.07);
    brick.diffuseTexture = brickTexture;
    return brick;
  });
  const mortar = surface(scene, "old lime mortar", "#ccb098");
  const soot = surface(scene, "depth of the fireplace", "#3e2a28");
  const rugTrim = surface(scene, "braided rug binding", "#ad7855", 0.07);
  const branches = surface(scene, "pine and holly", "#36543b", 0.10);
  const lighter = surface(scene, "holly leaf tips", "#527047", 0.14);
  const berry = surface(scene, "holly berries", "#ad3943", 0.34, 0.11);
  const brass = surface(scene, "aged brass bells", "#cc9e60", 0.52);
  const glow = surface(scene, "soft lamp and candles", "#ffdf93", 0.18, 0.7);
  const wool = surface(scene, "sheepskin stocking cuffs", "#ecd8b7", 0.04);

  const floor = CreateGround("cottage floorboards", { width: 18, height: 20 }, scene);
  floor.position.set(0, -0.023, 1.1);
  floor.material = plank;
  floor.isPickable = false;
  const runner = CreateGround("Christmas tartan rug", { width: 4.5, height: 4.8 }, scene);
  runner.position.set(0, -0.011, 0.22);
  runner.material = tartan;
  runner.isPickable = false;
  for (const x of [-2.27, 2.27]) box(scene, null, rugTrim, x, -0.012, 0.22, 0.075, 0.027, 4.8);

  const wall = -4.65;
  box(scene, null, cream, 0, 3.58, wall, 16, 7.17, 0.21);
  box(scene, null, cream, -7.72, 3.58, 0.13, 0.22, 7.17, 9.41);
  box(scene, null, cream, 7.72, 3.58, 0.13, 0.22, 7.17, 9.41);
  // Planes keep the board grain continuous instead of repeating on each panel.
  const wainscot = CreatePlane("vertical oak wall planks", { width: 15.4, height: 1.58 }, scene);
  wainscot.rotation.y = Math.PI;
  wainscot.position.set(0, 0.82, wall + 0.13);
  wainscot.material = panels;
  wainscot.isPickable = false;
  for (const height of [0.13, 1.65]) box(scene, null, trim, 0, height, wall + 0.17, 15.5, 0.13, 0.155);
  for (const x of [-7.38, -4.88, -1.9, 1.88, 5.38, 7.39]) {
    box(scene, null, oak, x, 3.55, wall + 0.24, 0.25, 7.10, 0.27);
  }
  for (const y of [5.73, 6.86]) box(scene, null, oak, 0, y, wall + 0.26, 15.5, 0.23, 0.29);
  for (const x of [-5.66, -2.72, 0.12, 3.34, 6.37]) {
    box(scene, null, oak, x, 6.77, -0.4, 0.29, 0.32, 8.7);
  }

  const chimneyX = -3.52, chimneyZ = wall + 0.41;
  box(scene, null, mortar, chimneyX, 2.36, chimneyZ, 2.85, 4.72, 0.74);
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 7; col++) {
      const x = chimneyX - 1.17 + col * 0.39 + (row % 2 ? 0.072 : 0);
      const y = 0.16 + row * 0.318;
      box(scene, null, stone[(row * 7 + col * 3) % stone.length], x, y, chimneyZ + 0.381, 0.372, 0.286, 0.06);
    }
  }
  box(scene, null, soot, chimneyX, 0.79, chimneyZ + 0.429, 1.11, 1.39, 0.02);
  for (const side of [-1, 1]) {
    box(scene, null, stone[4], chimneyX + side * 0.681, 0.75, chimneyZ + 0.48, 0.19, 1.46, 0.22);
  }
  for (let i = 0; i <= 8; i++) {
    const a = i / 8 * Math.PI;
    const brick = box(scene, null, stone[i % stone.length], chimneyX + Math.cos(a) * 0.657,
      1.38 + Math.sin(a) * 0.44, chimneyZ + 0.493, 0.211, 0.23, 0.26);
    brick.rotation.z = a - Math.PI / 2;
  }
  box(scene, null, oak, chimneyX, 1.97, chimneyZ + 0.55, 3.05, 0.225, 0.87);
  box(scene, null, trim, chimneyX, 2.11, chimneyZ + 0.57, 3.12, 0.075, 0.91);
  box(scene, null, stone[2], chimneyX, 0.047, chimneyZ + 0.67, 2.58, 0.12, 1.05);
  for (let i = 0; i < 3; i++) {
    const log = box(scene, null, oak, chimneyX + (i - 1) * 0.20, 0.20 + (i % 2) * 0.071, chimneyZ + 0.46, 0.67, 0.12, 0.23);
    log.rotation.z = (i - 1) * 0.20;
  }
  const animateFire = hearthFire(scene, chimneyX, chimneyZ + 0.49);
  const iron = surface(scene, "sooty cast iron grate", "#2c2020", 0.26);
  for (let i = -3; i <= 3; i++) box(scene, null, iron, chimneyX + i * 0.126, 0.26, chimneyZ + 0.81, 0.035, 0.29, 0.044);
  box(scene, null, iron, chimneyX, 0.39, chimneyZ + 0.815, 0.88, 0.041, 0.047);

  for (let i = 0; i <= 14; i++) {
    const u = i / 14, x = chimneyX + (u - 0.5) * 2.97;
    const y = 1.95 - Math.sin(u * Math.PI) * 0.20;
    sphere(scene, null, i % 2 ? branches : lighter, x, y, chimneyZ + 1.015, 0.37, 0.2, 0.15).rotation.z = Math.cos(u * Math.PI) * -0.34;
    if (i % 3 === 0) sphere(scene, null, berry, x + 0.047, y + 0.007, chimneyZ + 1.085, 0.091, 0.091, 0.09);
  }
  for (let i = 0; i < 3; i++) {
    const x = chimneyX + (i - 1) * 0.66;
    const sock = i % 2 ? branches : cloth;
    box(scene, null, wool, x, 1.67, chimneyZ + 0.952, 0.26, 0.10, 0.075).rotation.z = -0.1;
    box(scene, null, sock, x + 0.018, 1.49, chimneyZ + 0.955, 0.207, 0.325, 0.074).rotation.z = 0.12;
    sphere(scene, null, sock, x - 0.063, 1.345, chimneyZ + 0.968, 0.327, 0.135, 0.102);
  }
  const wreath = CreateTorus("front-door style Christmas wreath", { diameter: 1.3, thickness: 0.21, tessellation: 28 }, scene);
  wreath.position.set(chimneyX, 3.45, chimneyZ + 0.52);
  wreath.rotation.x = Math.PI / 2;
  wreath.material = branches;
  wreath.isPickable = false;
  for (let i = 0; i < 19; i++) {
    const angle = i / 19 * Math.PI * 2;
    const x = chimneyX + Math.cos(angle) * 0.62, y = 3.45 + Math.sin(angle) * 0.62;
    sphere(scene, null, i % 3 === 0 ? lighter : branches, x, y, chimneyZ + 0.62, 0.28, 0.16, 0.16).rotation.z = angle + 0.74;
    if (i % 4 === 0) sphere(scene, null, berry, x, y + 0.027, chimneyZ + 0.71, 0.098, 0.098, 0.09);
  }
  for (const side of [-1, 1]) {
    sphere(scene, null, cloth, chimneyX + side * 0.125, 2.86, chimneyZ + 0.696, 0.29, 0.16, 0.12).rotation.z = side * 0.48;
    box(scene, null, cloth, chimneyX + side * 0.085, 2.72, chimneyZ + 0.708, 0.135, 0.27, 0.065).rotation.z = side * 0.36;
  }
  sphere(scene, null, brass, chimneyX, 2.848, chimneyZ + 0.765, 0.118, 0.118, 0.07);

  const windowX = 2.78, windowZ = wall + 0.153, bottom = 2.78, top = 5.66, width = 2.57;
  const outside = CreatePlane("snow seen through the cottage window", { width, height: top - bottom }, scene);
  outside.rotation.y = Math.PI;
  outside.position.set(windowX, (top + bottom) / 2, windowZ);
  outside.material = windowView(scene);
  outside.isPickable = false;
  const flakeMaterial = surface(scene, "moonlit falling snow outside", "#bad9f7", 0, 0.59);
  const flakes = Array.from({ length: 41 }, (_, i) => {
    const scale = 0.014 + (i % 5) * 0.004;
    return sphere(scene, null, flakeMaterial, windowX, bottom, windowZ + 0.033, scale, scale * 0.77, scale * 0.53);
  });
  for (const side of [-1, 1]) {
    box(scene, null, oak, windowX + side * (width / 2 + 0.075), (top + bottom) * 0.5, windowZ + 0.081, 0.19, top - bottom + 0.33, 0.22);
    for (let fold = 0; fold < 4; fold++) {
      const height = 2.01 + fold * 0.10;
      const hint = box(scene, null, cloth, windowX + side * (width / 2 + (fold - 0.85) * 0.13),
        top - height / 2 + 0.071, windowZ + 0.21 + (fold % 2) * 0.065, 0.145, height, 0.11);
      hint.rotation.z = side * 0.07;
    }
    box(scene, null, brass, windowX + side * (width / 2 + 0.09), bottom + 0.86, windowZ + 0.326, 0.42, 0.055, 0.105);
  }
  for (const y of [bottom, (bottom + top) / 2, top]) {
    box(scene, null, y === bottom ? trim : oak, windowX, y, windowZ + 0.074, width + 0.40, y === bottom ? 0.20 : 0.11, y === bottom ? 0.39 : 0.16);
  }
  for (const offset of [-width / 6, width / 6]) {
    box(scene, null, oak, windowX + offset, (top + bottom) / 2, windowZ + 0.066, 0.103, top - bottom, 0.083);
  }

  cottageLibrary(scene, windowX + 0.27, -4.01, oak);
  const tableX = 3.62, tableZ = -3.94;
  box(scene, null, brass, tableX, 2.72, tableZ, 0.27, 0.045, 0.26);
  box(scene, null, brass, tableX, 2.91, tableZ, 0.06, 0.39, 0.06);
  const shade = CreateCylinder("warm cottage lamp", { height: 0.44, diameterTop: 0.30, diameterBottom: 0.62, tessellation: 12 }, scene);
  shade.position.set(tableX, 3.24, tableZ);
  shade.material = glow;
  shade.isPickable = false;
  const ceramic = surface(scene, "cream cottage pottery", "#d4baa2", 0.49);
  const burgundy = surface(scene, "burgundy family photo frame", "#6e3c32", 0.32);
  box(scene, null, burgundy, tableX - 0.43, 2.88, tableZ + 0.14, 0.24, 0.30, 0.055).rotation.y = 0.14;
  box(scene, null, ceramic, tableX - 0.43, 2.88, tableZ + 0.173, 0.17, 0.223, 0.015).rotation.y = 0.14;
  sphere(scene, null, ceramic, tableX + 0.23, 2.76, tableZ + 0.16, 0.18, 0.11, 0.15);

  for (const mesh of [floor, runner, wainscot]) mesh.receiveShadows = true;
  return (seconds: number) => {
    animateFire(seconds);
    flakes.forEach((flake, i) => {
      const phase = (seconds * (0.14 + (i % 7) * 0.021) + i * 0.618034) % 1;
      const across = ((i * 0.34789 + Math.sin(seconds * 0.61 + i * 1.4) * 0.044) % 1 + 1) % 1;
      flake.position.x = windowX + (across - 0.5) * (width - 0.087);
      flake.position.y = top - 0.044 - phase * (top - bottom - 0.088);
      flake.scaling.setAll(Math.min(1, phase * 14, (1 - phase) * 14));
    });
    hearth.intensity = 0.73 + Math.sin(seconds * 3.1) * 0.067 + Math.sin(seconds * 5.4) * 0.031;
  };
}
