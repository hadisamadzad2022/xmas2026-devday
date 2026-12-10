import { COURSE_ID } from "./game";

export class EventRequestError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function eventRequest<T>(input?: object, key?: string): Promise<T> {
  const response = await fetch("/api/event", {
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
    ...(input ? {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(key ? { "x-race-host-key": key } : {}) },
      body: JSON.stringify({ ...input, course: COURSE_ID }),
    } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new EventRequestError(data.error ?? "Online play is temporarily unavailable.", response.status);
  return data as T;
}
