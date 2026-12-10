import { createSave, type Item, type Save } from "./game";

const KEY = "reindeer-rush-v1";
const listeners = new Set<() => void>();
let current: Save | null = null;

export function getSave() {
  return current;
}

export function getServerSave() {
  return null;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function newId() {
  return globalThis.crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(digit) / 4)))).toString(16));
}

export function initSave() {
  if (current) return;
  try {
    const value = window.localStorage.getItem(KEY);
    if (value) current = JSON.parse(value) as Save;
  } catch {
    // The game still runs when browser storage is disabled.
  }
  if (!current?.profile.token) {
    current = createSave(newId());
  }
  if (!current.workshopVersion) {
    const inventory = current.inventory as Save["inventory"] & { ice?: number };
    const layout = current.layout as Record<string, Item | "ice">;
    const starter = Object.keys(layout).length === 4 && layout.b0 === "ruby" && layout.b2 === "ice"
      && layout.wrap === "lights" && layout.top === "star";
    if (inventory.ice) inventory.silver = (inventory.silver ?? 0) + inventory.ice;
    delete inventory.ice;
    current.layout = starter ? {} : Object.fromEntries(Object.entries(layout).map(([id, item]) => [id, item === "ice" ? "silver" : item]));
    current.workshopVersion = 2;
  }
  writeSave((save) => save);
}

export function writeSave(update: (save: Save) => Save) {
  if (!current) return;
  current = update(current);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Keep in-memory progress when a device disallows local storage.
  }
  listeners.forEach((listener) => listener());
}
