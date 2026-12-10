import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { boardsFor, newEvent, type EventState } from "./event";
import { COURSE_ID, type Position } from "./game";
import { encodeLeaderboard, leaderboardSnapshot, restoreLeaderboard } from "./leaderboard-snapshot";

type Version = { revision: number; data: EventState };
type Snapshot = Position & { id: string };
export interface EventStore {
  load(): Promise<Version>;
  write(revision: number, data: EventState): Promise<boolean>;
  positions(roomId: string, id: string, position: Position, expiresAt: number): Promise<Snapshot[]>;
}

export class MemoryEventStore implements EventStore {
  private state: Version = { revision: 0, data: newEvent() };
  private track = new Map<string, { deadline: number; players: Map<string, Snapshot> }>();
  private opening?: Promise<void>;
  private saving = Promise.resolve();

  constructor(private file?: string) {}

  async load() {
    if (this.file) await (this.opening ??= this.readSnapshot(this.file));
    return structuredClone(this.state);
  }

  private async readSnapshot(path: string) {
    try {
      const saved = leaderboardSnapshot.parse(JSON.parse(await readFile(path, "utf8")));
      restoreLeaderboard(this.state.data, saved.boards);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.warn("Could not read leaderboard snapshot", error);
    }
  }

  async write(revision: number, data: EventState) {
    if (this.state.revision !== revision) return false;
    const previous = this.state.data;
    this.state = { revision: revision + 1, data: structuredClone(data) };
    const file = this.file;
    if (file && (JSON.stringify(previous.solo) !== JSON.stringify(data.solo)
      || JSON.stringify(previous.cup) !== JSON.stringify(data.cup)
      || previous.phase !== data.phase || previous.champion?.id !== data.champion?.id
      || Object.keys(previous.soloReceipts).length !== Object.keys(data.soloReceipts).length
      || Object.entries(data.rooms).some(([id, room]) =>
        Object.keys(room.reports).length !== Object.keys(previous.rooms[id]?.reports ?? {}).length))) {
      const text = encodeLeaderboard(boardsFor(data));
      this.saving = this.saving.then(async () => {
        await mkdir(dirname(file), { recursive: true });
        const temporary = `${file}.${process.pid}.tmp`;
        await writeFile(temporary, text, "utf8");
        await rename(temporary, file);
      }).catch((error: unknown) => { console.warn("Could not save leaderboard snapshot", error); });
      await this.saving;
    }
    return true;
  }

  async positions(roomId: string, id: string, position: Position, expiresAt: number) {
    for (const [room, { deadline }] of this.track) {
      if (deadline < Date.now()) this.track.delete(room);
    }
    const snapshot = this.track.get(roomId) ?? { deadline: expiresAt, players: new Map<string, Snapshot>() };
    snapshot.players.set(id, { id, ...position });
    this.track.set(roomId, snapshot);
    return [...snapshot.players.values()];
  }
}

const local = globalThis as typeof globalThis & { reindeerStore?: MemoryEventStore };
export function getEventStore(): EventStore {
  const event = (process.env.GAME_EVENT_ID || "dev").replace(/[^a-zA-Z0-9_-]/g, "_");
  const file = process.env.LEADERBOARD_FILE ?? join(tmpdir(), `reindeer-rush-${event}-${COURSE_ID}.txt`);
  return local.reindeerStore ??= new MemoryEventStore(file || undefined);
}

export async function changeEvent<T>(store: EventStore, run: (state: EventState) => T): Promise<T> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const { revision, data } = await store.load();
    const before = JSON.stringify(data);
    const result = run(data);
    if (before === JSON.stringify(data) || await store.write(revision, data)) return result;
    await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 12 + Math.random() * 20));
  }
  throw new Error("Event state is busy.");
}
