import { useState } from 'react';
import { call } from './api';
import { Field, Form, Frame } from './Frame';

export function AddressFields({ values }: { values?: Record<string, string> }) {
  const field = (name: string, label: string, autoComplete: string, maxLength: number, value = '') =>
    <Field name={name} label={label} autoComplete={autoComplete} maxLength={maxLength} defaultValue={values?.[name] ?? value} />;
  return <>
    {field('first_name', 'Vorname', 'given-name', 80)}
    {field('last_name', 'Nachname', 'family-name', 80)}
    {field('street', 'Straße', 'address-line1', 120)}
    {field('house_number', 'Hausnummer', 'off', 20)}
    {field('postal_code', 'Postleitzahl', 'postal-code', 20)}
    {field('city', 'Ort', 'address-level2', 80)}
    {field('country', 'Land', 'country-name', 60, 'Deutschland')}
  </>;
}

export default function Register() {
  const [sentTo, setSentTo] = useState('');

  if (sentTo) {
    return (
      <Frame title="Fast geschafft">
        <p>Wir haben eine E-Mail an <b>{sentTo}</b> geschickt. Bestätige dein Konto über den Link darin;
          er gilt 48 Stunden.</p>
        <p><a href="#konto">Zum Anmelden</a></p>
      </Frame>
    );
  }
  return (
    <Frame title="Registrieren">
      <Form submit="Konto anlegen" send={async (fields) => {
        await call('POST', '/api/auth/register', { ...fields, accepted: fields.accepted === 'on' });
        setSentTo(fields.email);
      }}>
        <Field name="username" label="Nutzername (sehen die anderen Spieler)" autoComplete="username" minLength={3}
          maxLength={20} />
        <Field name="email" label="E-Mail" type="email" autoComplete="email" />
        <Field name="password" label="Passwort (mindestens 10 Zeichen)" type="password" autoComplete="new-password"
          minLength={10} maxLength={128} />
        <AddressFields />
        {/* Honeypot: people do not see it, bots fill it. */}
        <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <label className="check">
          <input type="checkbox" name="accepted" required />
          <span>Ich habe die <a href="#datenschutz" target="_blank">Datenschutzerklärung</a> gelesen.</span>
        </label>
      </Form>
      <p>Schon ein Konto? <a href="#konto">Anmelden</a></p>
    </Frame>
  );
}
