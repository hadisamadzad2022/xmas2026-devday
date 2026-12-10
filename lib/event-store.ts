import { Redis } from "@upstash/redis";
import { newEvent, type EventState } from "./event";
import { COURSE_ID, type Position } from "./game";

type Version = { revision: number; data: EventState };
type Snapshot = Position & { id: string };
export interface EventStore {
  load(): Promise<Version>;
  write(revision: number, data: EventState): Promise<boolean>;
  positions(roomId: string, id: string, position: Position, expiresAt: number): Promise<Snapshot[]>;
}

const CAS = `
local old = redis.call("GET", KEYS[1])
local revision = old and cjson.decode(old).revision or 0
if revision ~= tonumber(ARGV[1]) then return 0 end
redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
return 1
`;

const POSITIONS = `
if redis.call("HSET", KEYS[1], ARGV[1], ARGV[2]) == 1 then
  redis.call("EXPIREAT", KEYS[1], ARGV[3])
end
return redis.call("HVALS", KEYS[1])
`;

export class RedisEventStore implements EventStore {
  constructor(private redis: Redis, private prefix: string) {}

  async load() {
    const stored = await this.redis.get<string>(`${this.prefix}:state`);
    return stored ? JSON.parse(stored) as Version : { revision: 0, data: newEvent() };
  }

  async write(revision: number, data: EventState) {
    return await this.redis.eval<[number, string, number], number>(CAS, [`${this.prefix}:state`], [
      revision, JSON.stringify({ revision: revision + 1, data }), 7 * 24 * 60 * 60,
    ]) === 1;
  }

  async positions(roomId: string, id: string, position: Position, expiresAt: number) {
    const values = await this.redis.eval<[string, string, number], string[]>(POSITIONS, [`${this.prefix}:track:${roomId}`], [
      id, JSON.stringify({ id, ...position }), Math.ceil(expiresAt / 1000),
    ]);
    return values.map((value) => JSON.parse(value) as Snapshot);
  }
}

export class MemoryEventStore implements EventStore {
  private state: Version = { revision: 0, data: newEvent() };
  private track = new Map<string, { deadline: number; players: Map<string, Snapshot> }>();

  async load() {
    return structuredClone(this.state);
  }

  async write(revision: number, data: EventState) {
    if (this.state.revision !== revision) return false;
    this.state = { revision: revision + 1, data: structuredClone(data) };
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
let remote: RedisEventStore | undefined;

export function getEventStore(): EventStore | undefined {
  if (!process.env.VERCEL && process.env.GAME_STORE === "memory") return local.reindeerStore ??= new MemoryEventStore();
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return remote ??= new RedisEventStore(new Redis({ url, token, automaticDeserialization: false }),
      `reindeer-rush:${process.env.GAME_EVENT_ID || "dev"}:${COURSE_ID}`);
  }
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
