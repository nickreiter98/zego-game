// Types and requests. The server is authoritative; nothing here knows any rules.
export type Play = { seat: number; card: number };
export type Action = { type: string; card?: number; cards?: number[] };
export type View = {
  phase: string; to_move: number; hand: number[]; hand_sizes: number[]; leger_size: number;
  declarer: number | null; contract: string | null; trick: Play[]; tricks_won: number[];
  legal_actions: Action[]; result: { points: number; won: boolean } | null;
};
export type GameEvent = { type: string; seat: number; card?: number; name?: string };
export type Game = { id: string; version: number; view: View; events: GameEvent[] };
export type Card = { id: number; name: string; img: string };

export const NAMES = ['Du', 'Resi', 'Bärbel', 'Xaver'];  // counter-clockwise: you, right, top, left

const OFFLINE = 'Der Server antwortet nicht. Läuft das Backend?';

export class ApiError extends Error {
  constructor(message: string, readonly status = 0) { super(message); }
}

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => { throw new ApiError(OFFLINE); });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(typeof data?.detail === 'string' ? data.detail : OFFLINE, response.status);
  }
  return data;
}
