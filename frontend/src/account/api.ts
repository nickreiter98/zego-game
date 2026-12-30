// Requests for accounts. Unlike the game's, some answers have no body.
import { ApiError, OFFLINE } from '../api';

export type Profile = {
  username: string; email: string; first_name: string; last_name: string; street: string;
  house_number: string; postal_code: string; city: string; country: string;
};

export async function call<T = void>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: object): Promise<T> {
  const response = await fetch(url, {
    method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  }).catch(() => { throw new ApiError(OFFLINE); });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(typeof data?.detail === 'string' ? data.detail : OFFLINE, response.status);
  }
  return data;
}
