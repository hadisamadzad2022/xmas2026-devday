import { FIR_HANGERS, FIR_HEIGHT } from "./fir";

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
export const COURSE_ID = "mountain-sleigh-runner-10";
export const COURSE_NAME = "Frostpine Descent";
export const PORTRAIT_COINS = 20;
export type RaceReport = {
  elapsedMs: number;
  coins: number;
  resets: number;
  checkpoints: number[];
};
export type Result = RaceReport & {
  raceId: string;
  course?: string;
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
export type SoloEntry = { racer: Racer; timeMs: number; coins: number; rank: number };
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
export type Position = { progress: number; lane: number; jumpHeight?: number };

export const CHECKPOINTS = [61, 115, 172, 226, 282, 344, 402, 463, 526, 587];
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
    course: COURSE_ID,
    mode,
    timeMs,
    reward: 10 + report.coins + (timeMs <= 38_000 ? 8 : timeMs <= 45_000 ? 4 : 0)
      + (mode === "solo" ? 0 : 3 + 2 * (validFinishers - place)),
    ...(mode !== "solo" ? { place } : {}),
  };
}

export const SHOP = {
  ruby: { name: "Ruby bauble", price: 3, color: "#ce2846", type: "bauble" },
  silver: { name: "Silver bauble", price: 4, color: "#cbd7e2", type: "bauble" },
  mint: { name: "Mint bauble", price: 2, color: "#51caa1", type: "bauble" },
  gingerbread: { name: "Gingerbread ornament", price: 15, color: "#d28d50", type: "bauble" },
  lights: { name: "Fairy lights", price: 20, color: "#ffd480", type: "wrap" },
  tinsel: { name: "Gold tinsel", price: 30, color: "#f5bb56", type: "wrap" },
  star: { name: "Classic star", price: 30, color: "#ffd377", type: "top" },
  gold: { name: "Gold bauble", price: 5, color: "#f7c854", type: "bauble" },
  crown: { name: "Grand Final crown", price: null, color: "#ffd45e", type: "top" },
} as const;
export type Item = keyof typeof SHOP;
export const ITEMS = Object.keys(SHOP) as Item[];
export const SHOP_GROUPS = [
  { name: "Baubles & hanging ornaments", hint: "Choose a branch for each ornament.", items: ["ruby", "mint", "silver", "gold", "gingerbread"] },
  { name: "Garlands", hint: "One wrap per tree.", items: ["lights", "tinsel"] },
  { name: "Tree toppers", hint: "One topper per tree.", items: ["star", "crown"] },
] as const satisfies readonly { name: string; hint: string; items: readonly Item[] }[];
export const TREES = {
  small: { name: "Cosy", price: 0, slots: 6, height: 0.72 },
  medium: { name: "Festive", price: 15, slots: 10, height: 1 },
  large: { name: "Grand", price: 30, slots: 14, height: 1.29 },
} as const;
export type TreeSize = keyof typeof TREES;
export function prizeTree(result: Result): TreeSize {
  return result.champion || result.coins >= 55 ? "large" : result.coins >= 25 ? "medium" : "small";
}
export type Slot = { id: string; label: string; type: (typeof SHOP)[Item]["type"]; x: number; y: number; z: number; angle: number };

export function slotsFor(size: TreeSize): Slot[] {
  const ornaments = FIR_HANGERS.slice(0, TREES[size].slots).map(({ x, y, z, angle }, i): Slot =>
    ({ id: `b${i}`, label: `Branch ${i + 1}`, type: "bauble", x, y: y * TREES[size].height, z, angle }),
  );
  return [
    ...ornaments,
    { id: "wrap", label: "Around the tree", type: "wrap", x: 0, y: 0, z: 0, angle: 0 },
    { id: "top", label: "Tree top", type: "top", x: 0, y: FIR_HEIGHT * TREES[size].height, z: 0, angle: 0.18 },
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
  workshopVersion?: 2;
};

export function createSave(token: string): Save {
  return {
    profile: { token, name: "", avatar: "rudolph" },
    coins: 0,
    size: "small",
    ownedSizes: ["small"],
    inventory: { ruby: 1 },
    layout: {},
    avatarUnlocked: false,
    credited: [],
    history: [],
    workshopVersion: 2,
  };
}

export function creditRace(save: Save, result: Result): Save {
  if (save.credited.includes(result.raceId)) return save;
  const solo = result.mode === "solo";
  const best = bestSoloRun(save.history);
  const record = !solo || result.coins > (best?.coins ?? -1);
  const size = prizeTree(result);
  const history = record ? [result, ...save.history.filter((entry) => !solo || entry.mode !== "solo" || entry.course !== COURSE_ID)].slice(0, 60) : save.history;
  if (!solo && best && !history.includes(best)) history[history.length - 1] = best;
  return {
    ...save,
    size,
    ownedSizes: save.ownedSizes.includes(size) ? save.ownedSizes : [...save.ownedSizes, size],
    coins: record ? solo ? result.coins : result.reward : save.coins,
    inventory: {
      ...save.inventory,
      ...(result.resets === 0 ? { gold: Math.max(1, save.inventory.gold ?? 0) } : {}),
      ...(result.champion ? { crown: 1 } : {}),
    },
    avatarUnlocked: save.avatarUnlocked || result.coins >= PORTRAIT_COINS,
    credited: [...save.credited, result.raceId],
    history,
  };
}

export function bestSoloRun(history: Result[]) {
  return history.filter(({ mode, course }) => mode === "solo" && course === COURSE_ID)
    .sort((a, b) => b.coins - a.coins)[0];
}

export function buyItem(save: Save, item: Item) {
  const price = SHOP[item].price;
  if (!canBuyItem(save, item) || price === null) return save;
  return { ...save, coins: save.coins - price, inventory: { ...save.inventory, [item]: (save.inventory[item] ?? 0) + 1 } };
}

export function canBuyItem(save: Save, item: Item) {
  const { price, type } = SHOP[item];
  return price !== null && save.coins >= price && (type === "bauble" || !save.inventory[item]);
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

export function looseDecorations(save: Save, item: Item) {
  return Math.max(0, (save.inventory[item] ?? 0) - Object.values(save.layout).filter((value) => value === item).length);
}
