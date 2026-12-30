// #konto: the profile, or the sign-in form when nobody is signed in.
import { useEffect, useState } from 'react';
import { ApiError } from '../api';
import { call, Profile } from './api';
import { Field, Form, Frame } from './Frame';
import { AddressFields } from './Register';

/** Where to go once signed in, for someone who followed a link to a table. */
export const RETURN_TO = 'cego.next';

export default function Konto() {
  const [profile, setProfile] = useState<Profile | null>();  // undefined: not asked yet
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    call<Profile>('GET', '/api/me').then(setProfile, (problem: ApiError) => {
      if (problem.status !== 401) setError(problem.message);
      setProfile(null);
    });
  }, []);

  function leave(message: string) {
    setProfile(null);
    setNote(message);
  }

  if (profile === undefined) return <Frame title="Konto"><p>Einen Augenblick …</p></Frame>;

  if (!profile) {
    return (
      <Frame title="Anmelden">
        {note && <p className="note" role="status">{note}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Form submit="Anmelden" send={async (fields) => {
          setProfile(await call<Profile>('POST', '/api/auth/login', fields));
          setNote('');
          setError('');
          const back = sessionStorage.getItem(RETURN_TO);
          if (back) {
            sessionStorage.removeItem(RETURN_TO);
            location.hash = back;
          }
        }}>
          <Field name="login" label="Nutzername oder E-Mail" autoComplete="username" />
          <Field name="password" label="Passwort" type="password" autoComplete="current-password" />
        </Form>
        <p><a href="#registrieren">Neu hier? Registrieren</a> · <a href="#passwort-vergessen">Passwort vergessen?</a></p>
      </Frame>
    );
  }

  return (
    <Frame title={`Servus, ${profile.username}`}>
      {note && <p className="note" role="status">{note}</p>}
      <p>Angemeldet mit {profile.email}. <a href="#lobby">Zur Lobby: gegen andere spielen</a></p>
      <p><a href="#historie">Meine Partien</a> · <a href="#rangliste">Rangliste</a></p>

      <h2>Anschrift</h2>
      <Form submit="Speichern" send={async (fields) => {
        setProfile(await call<Profile>('PATCH', '/api/me', fields));
        setNote('Gespeichert.');
      }}>
        <AddressFields values={profile} />
      </Form>

      <h2>Passwort ändern</h2>
      <Form submit="Passwort ändern" send={async (fields) => {
        await call('PATCH', '/api/me', fields);
        leave('Passwort geändert. Bitte melde dich neu an.');
      }}>
        <Field name="password" label="Bisheriges Passwort" type="password" autoComplete="current-password" />
        <Field name="new_password" label="Neues Passwort" type="password" autoComplete="new-password" minLength={10}
          maxLength={128} />
      </Form>

      <p><button className="wood" onClick={async () => {
        await call('POST', '/api/auth/logout', {}).then(() => leave('Du bist abgemeldet.'),
          (problem: Error) => setNote(problem.message));
      }}>Abmelden</button></p>

      <details>
        <summary>Konto löschen</summary>
        <p>Dein Konto und alle Angaben werden sofort und endgültig gelöscht.</p>
        <Form submit="Endgültig löschen" send={async (fields) => {
          await call('DELETE', '/api/me', fields);
          leave('Dein Konto ist gelöscht.');
        }}>
          <Field name="password" label="Passwort zur Bestätigung" type="password" autoComplete="current-password" />
        </Form>
      </details>
    </Frame>
  );
}
