// The pages reached through the links in our mails, and the one that asks for such a link.
import { useState } from 'react';
import { call } from './api';
import { Field, Form, Frame } from './Frame';

/** Confirms only on a click: mail scanners that open links must not use the link up. */
export function Confirm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  return (
    <Frame title="E-Mail bestätigen">
      {done ? <><p>Dein Konto ist bestätigt.</p><p><a href="#konto">Zum Anmelden</a></p></> : <>
        <Form submit="E-Mail bestätigen" send={async () => {
          await call('POST', '/api/auth/verify', { token });
          setDone(true);
        }}>
          <p>Ein Klick, und dein Konto ist fertig.</p>
        </Form>
        <p>Link abgelaufen? <a href="#passwort-vergessen">Neues Passwort anfordern</a>, das bestätigt dich auch.</p>
      </>}
    </Frame>
  );
}

export function Forgot() {
  const [sent, setSent] = useState(false);
  return (
    <Frame title="Passwort vergessen">
      {sent ? <p>Wenn es zu dieser Adresse ein Konto gibt, ist eine E-Mail unterwegs. Der Link gilt eine Stunde.</p> :
        <Form submit="Link schicken" send={async (fields) => {
          await call('POST', '/api/auth/forgot', fields);
          setSent(true);
        }}>
          <Field name="email" label="E-Mail" type="email" autoComplete="email" />
        </Form>}
      <p><a href="#konto">Zum Anmelden</a></p>
    </Frame>
  );
}

export function NewPassword({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  return (
    <Frame title="Neues Passwort">
      {done ? <><p>Das neue Passwort gilt.</p><p><a href="#konto">Zum Anmelden</a></p></> :
        <Form submit="Passwort speichern" send={async (fields) => {
          await call('POST', '/api/auth/reset', { token, password: fields.password });
          setDone(true);
        }}>
          <Field name="password" label="Neues Passwort (mindestens 10 Zeichen)" type="password"
            autoComplete="new-password" minLength={10} maxLength={128} />
        </Form>}
    </Frame>
  );
}
