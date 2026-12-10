export const AVATARS = [
  { id: "rudolph", name: "Rudolph", icon: "\u{1F98C}", color: "#f56268" },
  { id: "elf", name: "Elf", icon: "\u{1F9DD}", color: "#57d3ad" },
  { id: "snowman", name: "Snowman", icon: "\u{26C4}", color: "#83cafe" },
  { id: "santa", name: "Santa", icon: "\u{1F385}", color: "#ffb561" },
] as const;

export type Avatar = (typeof AVATARS)[number]["id"];
export type Profile = { token: string; name: string; avatar: Avatar };
export type Racer = { id: string; name: string; avatar: Avatar };
export type RaceMode = "solo" | "cup" | "final";
export type RaceReport = {
  elapsedMs: number;
  coins: number;
  stars: number;
  resets: number;
  checkpoints: number[];
};
export type Result = RaceReport & {
  raceId: string;
  mode: RaceMode;
  timeMs: number;
  reward: number;
  place?: number;
  champion?: boolean;
};
export type Finish = { racer: Racer; result: Result };
export type Room = {
  id: string;
  mode: "cup" | "final";
  racers: Racer[];
  startAt: number;
  deadline: number;
  settled: boolean;
  ranked: boolean;
  submitted: boolean;
  finishes: Finish[];
};
export type SoloEntry = { racer: Racer; timeMs: number; stars: number; rank: number };
export type CupEntry = {
  racer: Racer;
  points: number;
  qualifyingWins: number;
  wins: number;
  heats: number;
  bestTimeMs: number | null;
  achievedAt: number;
};
export type Boards = { solo: SoloEntry[]; cup: CupEntry[]; phase: "qualifying" | "final-lobby" | "final" | "closed"; champion: Racer | null };
export type Position = { progress: number; lane: number };

export const CHECKPOINTS = [92, 181, 282, 379, 476, 565];
export const RACE_LIMIT_MS = 65_000;
export const PENALTY_MS = 2_000;
export const MIN_RACE_MS = 33_000;

export function formatTime(ms: number) {
  return `${(ms / 1000).toFixed(2)}s`;
}

export function makeResult(raceId: string, mode: RaceMode, report: RaceReport, place = 1, validFinishers = 1): Result {
  const timeMs = report.elapsedMs + report.resets * PENALTY_MS;
  return {
    ...report,
    raceId,
    mode,
    timeMs,
    reward: 10 + report.coins + (timeMs <= 38_000 ? 8 : timeMs <= 45_000 ? 4 : 0)
      + (mode === "solo" ? 0 : 3 + 2 * (validFinishers - place)),
    ...(mode !== "solo" ? { place } : {}),
  };
}

export const SHOP = {
  ruby: { name: "Ruby bauble", price: 2, color: "#ed4965", type: "bauble", icon: "\u{25CF}" },
  ice: { name: "Ice bauble", price: 3, color: "#64d6f0", type: "bauble", icon: "\u{25CF}" },
  mint: { name: "Mint bauble", price: 3, color: "#60e4ad", type: "bauble", icon: "\u{25CF}" },
  gingerbread: { name: "Gingerbread ornament", price: 4, color: "#d28d50", type: "bauble", icon: "\u{1F36A}" },
  lights: { name: "Fairy lights", price: 4, color: "#ffd480", type: "wrap", icon: "\u{2728}" },
  tinsel: { name: "Gold tinsel", price: 5, color: "#f5bb56", type: "wrap", icon: "\u{223F}" },
  star: { name: "Classic star", price: 6, color: "#ffd377", type: "top", icon: "\u{2605}" },
  gold: { name: "Clean-run gold bauble", price: null, color: "#f7c854", type: "bauble", icon: "\u{25CF}" },
  crown: { name: "Grand Final crown", price: null, color: "#ffd45e", type: "top", icon: "\u{265B}" },
} as const;
export type Item = keyof typeof SHOP;
export const ITEMS = Object.keys(SHOP) as Item[];
export const TREES = {
  small: { name: "Cosy", price: 0, slots: 6, scale: 0.84 },
  medium: { name: "Festive", price: 12, slots: 10, scale: 1 },
  large: { name: "Grand", price: 24, slots: 14, scale: 1.13 },
} as const;
export type TreeSize = keyof typeof TREES;
export type Slot = { id: string; label: string; type: (typeof SHOP)[Item]["type"]; x: number; y: number; z: number };

export function slotsFor(size: TreeSize): Slot[] {
  const ornaments = Array.from({ length: TREES[size].slots }, (_, i) => {
    const y = [1.0, 1.47, 1.95, 2.4, 2.81][i % 5];
    const a = i * 2.399963;
    const radius = 1.46 - y * 0.37;
    return { id: `b${i}`, label: `Branch ${i + 1}`, type: "bauble" as const, x: radius * Math.sin(a), y, z: radius * Math.cos(a) };
  });
  return [
    ...ornaments,
    { id: "wrap", label: "Around the tree", type: "wrap", x: 0, y: 0, z: 0 },
    { id: "top", label: "Tree top", type: "top", x: 0, y: 3.45, z: 0 },
  ];
}

export type Save = {
  profile: Profile;
  coins: number;
  size: TreeSize;
  ownedSizes: TreeSize[];
  inventory: Partial<Record<Item, number>>;
  layout: Partial<Record<string, Item>>;
  avatarUnlocked: boolean;
  credited: string[];
  history: Result[];
};

export function createSave(token: string): Save {
  return {
    profile: { token, name: "", avatar: "rudolph" },
    coins: 0,
    size: "small",
    ownedSizes: ["small"],
    inventory: { ruby: 2, ice: 1, lights: 1, star: 1 },
    layout: { b0: "ruby", b2: "ice", wrap: "lights", top: "star" },
    avatarUnlocked: false,
    credited: [],
    history: [],
  };
}

export function creditRace(save: Save, result: Result): Save {
  if (save.credited.includes(result.raceId)) return save;
  return {
    ...save,
    coins: save.coins + result.reward,
    inventory: {
      ...save.inventory,
      ...(result.resets === 0 ? { gold: 1 } : {}),
      ...(result.champion ? { crown: 1 } : {}),
    },
    avatarUnlocked: save.avatarUnlocked || result.stars >= 6,
    credited: [...save.credited, result.raceId],
    history: [result, ...save.history].slice(0, 60),
  };
}

export function buyItem(save: Save, item: Item) {
  const price = SHOP[item].price;
  if (price === null || save.coins < price) return save;
  return { ...save, coins: save.coins - price, inventory: { ...save.inventory, [item]: (save.inventory[item] ?? 0) + 1 } };
}

export function chooseSize(save: Save, size: TreeSize): Save {
  if (save.ownedSizes.includes(size)) return { ...save, size };
  const price = TREES[size].price;
  if (save.coins < price) return save;
  return { ...save, coins: save.coins - price, size, ownedSizes: [...save.ownedSizes, size] };
}

export function placeItem(save: Save, item: Item, slotId: string, from?: string): Save {
  const slot = slotsFor(save.size).find(({ id }) => id === slotId);
  if (!slot || slot.type !== SHOP[item].type || from === slotId) return save;
  const layout = { ...save.layout };
  if (from) {
    if (layout[from] !== item) return save;
    delete layout[from];
  }
  if (layout[slotId] === item && !from) return save;
  delete layout[slotId];
  if (Object.values(layout).filter((placed) => placed === item).length >= (save.inventory[item] ?? 0)) return save;
  layout[slotId] = item;
  return { ...save, layout };
}

export function removeItem(save: Save, slot: string): Save {
  if (!save.layout[slot]) return save;
  const layout = { ...save.layout };
  delete layout[slot];
  return { ...save, layout };
}
