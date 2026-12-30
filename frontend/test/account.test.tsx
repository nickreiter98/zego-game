// The account pages of specs/multiplayer/spec.md against a scripted server.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';

const PROFILE = {
  username: 'Moritz', email: 'moritz@example.com', first_name: 'Moritz', last_name: 'Muster',
  street: 'Hauptstraße', house_number: '1', postal_code: '78147', city: 'Vöhrenbach', country: 'Deutschland',
};

/** Answers in order: [status, body]. */
function serve(...answers: [number, unknown?][]) {
  const requests: { method: string; url: string; body?: any }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests.push({ method: init.method!, url, body: init.body ? JSON.parse(init.body as string) : undefined });
    const [status, body] = answers.shift()!;
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return requests;
}

function open(hash: string) {
  location.hash = hash;
  const user = userEvent.setup();
  render(<App />);
  return user;
}

const type = (user: ReturnType<typeof userEvent.setup>, label: string | RegExp, text: string) =>
  user.type(screen.getByLabelText(label), text);
const button = (name: string) => screen.getByRole('button', { name });

describe('account', () => {
  it('links account and legal pages from the start page without asking the server', () => {
    const requests = serve();
    open('');
    expect(screen.getByRole('link', { name: /Konto/ }).getAttribute('href')).toBe('#konto');
    expect(screen.getByRole('link', { name: 'Impressum' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Datenschutz' })).toBeTruthy();
    expect(requests).toHaveLength(0);
  });

  it('registers with all fields and says where the mail went', async () => {
    const requests = serve([202, {}]);
    const user = open('#registrieren');
    await type(user, /Nutzername/, 'Moritz');
    await type(user, 'E-Mail', 'moritz@example.com');
    await type(user, /Passwort/, 'sehr-geheim-123');
    for (const label of ['Vorname', 'Nachname', 'Straße', 'Hausnummer', 'Postleitzahl', 'Ort']) {
      await type(user, label, 'x1');
    }
    await user.click(screen.getByRole('checkbox'));
    await user.click(button('Konto anlegen'));
    expect(await screen.findByText('Fast geschafft')).toBeTruthy();
    expect(requests[0]).toMatchObject({ method: 'POST', url: '/api/auth/register' });
    expect(requests[0].body).toMatchObject({
      username: 'Moritz', email: 'moritz@example.com', country: 'Deutschland', accepted: true, website: '',
    });
  });

  it('shows the message of the server and keeps what was typed', async () => {
    serve([401, { detail: 'Bitte melde dich an' }], [401, { detail: 'Anmeldung fehlgeschlagen' }]);
    const user = open('#konto');
    await screen.findByRole('button', { name: 'Anmelden' });
    await type(user, 'Nutzername oder E-Mail', 'Moritz');
    await type(user, 'Passwort', 'falsch');
    await user.click(button('Anmelden'));
    expect((await screen.findByRole('alert')).textContent).toBe('Anmeldung fehlgeschlagen');
    expect((screen.getByLabelText('Nutzername oder E-Mail') as HTMLInputElement).value).toBe('Moritz');
  });

  it('signs in, shows the profile and signs out', async () => {
    const requests = serve([401, { detail: 'Bitte melde dich an' }], [200, PROFILE], [204]);
    const user = open('#konto');
    await screen.findByRole('button', { name: 'Anmelden' });
    await type(user, 'Nutzername oder E-Mail', 'Moritz');
    await type(user, 'Passwort', 'sehr-geheim-123');
    await user.click(button('Anmelden'));
    expect(await screen.findByText('Servus, Moritz')).toBeTruthy();
    expect((screen.getByLabelText('Ort') as HTMLInputElement).value).toBe('Vöhrenbach');
    await user.click(button('Abmelden'));
    expect(await screen.findByText('Du bist abgemeldet.')).toBeTruthy();
    expect(requests.map((r) => `${r.method} ${r.url}`))
      .toEqual(['GET /api/me', 'POST /api/auth/login', 'POST /api/auth/logout']);
  });

  it('deletes the account only with the password', async () => {
    const requests = serve([200, PROFILE], [403, { detail: 'Das Passwort ist falsch' }], [204]);
    const user = open('#konto');
    await user.click(await screen.findByText('Konto löschen'));
    const password = () => screen.getByLabelText('Passwort zur Bestätigung');
    await user.type(password(), 'falsch');
    await user.click(button('Endgültig löschen'));
    expect((await screen.findByRole('alert')).textContent).toBe('Das Passwort ist falsch');
    await user.clear(password());
    await user.type(password(), 'richtig');
    await user.click(button('Endgültig löschen'));
    expect(await screen.findByText('Dein Konto ist gelöscht.')).toBeTruthy();
    expect(requests[2]).toEqual({ method: 'DELETE', url: '/api/me', body: { password: 'richtig' } });
  });

  it('confirms the address only on a click', async () => {
    const requests = serve([204]);
    const user = open('#bestaetigen/abc_-123');
    expect(requests).toHaveLength(0);
    await user.click(button('E-Mail bestätigen'));
    expect(await screen.findByText('Dein Konto ist bestätigt.')).toBeTruthy();
    expect(requests[0].body).toEqual({ token: 'abc_-123' });
  });

  it('sets a new password with the token from the link', async () => {
    const requests = serve([204]);
    const user = open('#passwort-neu/tok');
    await type(user, /Neues Passwort/, 'ganz-neues-wort');
    await user.click(button('Passwort speichern'));
    expect(await screen.findByText('Das neue Passwort gilt.')).toBeTruthy();
    expect(requests[0].body).toEqual({ token: 'tok', password: 'ganz-neues-wort' });
  });
});
