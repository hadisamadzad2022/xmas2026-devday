type Bough = { angle: number; height: number; reach: number; droop: number; twist: number };

export const FIR_HEIGHT = 3.56;
const tiers = [
  [0.74, 1.37, 7, 0.24], [1.09, 1.28, 7, 0.47], [1.44, 1.18, 7, -0.47],
  [1.8, 1.07, 7, -0.63], [2.14, 0.93, 6, 0.53], [2.48, 0.77, 6, 0.09],
  [2.8, 0.61, 5, -0.35], [3.09, 0.41, 4, 0.75], [3.32, 0.23, 4, -0.1],
];

const whorls = tiers.map(([height, reach, count, rotation], row) =>
  Array.from({ length: count }, (_, branch): Bough => {
    const n = row * 17 + branch * 3;
    return {
      angle: rotation + branch * Math.PI * 2 / count + Math.sin(n * 2.7) * 0.12,
      height: height + Math.sin(n * 1.53) * 0.048,
      reach: reach * (1 + Math.sin(n * 5.1) * 0.088),
      droop: reach * (0.095 + Math.sin(n * 3.7) * 0.023),
      twist: Math.sin(n * 1.85 + 1.1) * 0.063,
    };
  }),
);

export const FIR_BOUGHS = whorls.flat();

export function boughPoint(branch: Bough, t: number) {
  const r = branch.reach * t;
  const a = branch.angle + Math.sin(t * Math.PI / 2) * branch.twist;
  return {
    x: Math.sin(a) * r,
    y: branch.height - Math.sin(Math.PI * t) * branch.droop + t ** 3 * branch.reach * 0.075,
    z: Math.cos(a) * r,
  };
}

// Keep the first six anchors on the front and sides; larger trees expose more of the same branches.
export const FIR_HANGERS = [
  [1, 0], [2, 2], [3, 0], [4, 0], [5, 5], [6, 1], [1, 6],
  [2, 4], [3, 2], [6, 4], [4, 3], [5, 2], [7, 2], [7, 0],
].map(([tier, branch], i) => ({
  ...boughPoint(whorls[tier][branch], 0.85 + (i % 3) * 0.036),
  angle: whorls[tier][branch].angle,
}));
