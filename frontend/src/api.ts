// Types and requests. The server is authoritative; nothing here knows any rules.
export type Play = { seat: number; card: number };
export type Action = { type: string; card?: number; cards?: number[]; shown?: number[]; ulti?: number };
export type Contract = {
  id: string; kind: string; name: string; factor: number | null; value: number | null;
  declarer: number; ulti: number | null; gegensolo: boolean;
};
export type GameEvent = {
  type: string; seat: number; card?: number; cards?: number[]; shown?: number[];
  name?: string; factor?: number; ulti?: number; contract?: Contract;
};
export type Bidding = {
  stage: string; holder: number | null; name: string | null; factor: number | null;
  next: { name: string; factor: number } | null; said: Record<string, GameEvent>;
};
/** Which fields are set depends on the kind of contract. */
export type Result = {
  kind: string; payments: number[]; won?: boolean; declarer_points?: number; tricks_taken?: number;
  fach?: number; factor?: number; game?: number; ulti_won?: boolean | null; ulti?: number;
  losers?: number[]; jungfrau?: boolean; points_by_seat?: number[];
};
export type OpenHand = { seat: number; cards: number[] };
export type Trick = { cards: Play[]; winner: number };
export type Round = { round: number; contract: string; declarer: number; payments: number[] };
export type View = {
  phase: string; to_move: number; dealer: number; vorhand: number;
  hand: number[]; hand_sizes: number[]; leger_size: number;
  bidding: Bidding | null; declarer: number | null; contract: Contract | null;
  shown: number[]; open_hand: OpenHand | null; trick: Play[]; last_trick: Trick | null; tricks_won: number[];
  legal_actions: Action[]; result: Result | null;
  round: number; rounds?: number; totals: number[]; history: Round[]; game_over: boolean;
};
/** Resi's part of an exercise. */
export type Lesson = { say: string; step: number; steps: number; done: boolean; expected: Action | null };
/** At a table with other people: recent events by version, who is who, and who is missing or ready. */
export type Batch = { version: number; round: number; events: GameEvent[] };
export type Game = {
  id: string; version: number; view: View; events: GameEvent[]; lesson?: Lesson;
  log?: Batch[]; names?: string[]; away?: boolean[]; ready?: boolean[]; status?: 'playing' | 'finished' | 'aborted';
};
export type Card = { id: number; name: string; img: string };

export const NAMES = ['Du', 'Resi', 'Bärbel', 'Xaver'];  // counter-clockwise: you, right, top, left

export const OFFLINE = 'Der Server antwortet nicht. Läuft das Backend?';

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

/** The card ids from the server's card list, in German: "Truck07" is Trumpf 7, "Pig-Hanor" the Pik König. */
export const germanName = (id: string) => id
  .replace(/^Truck0?/, 'Trumpf ').replace('Gstiess', 'Gstieß').replace('Geiss', 'Geiß')
  .replace('Pig', 'Pik').replace('Hanor', 'König').replace('Bue', 'Bube').replace(/-0?/, ' ');
