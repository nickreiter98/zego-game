// Drafts. Everything in [brackets] has to be filled in by the operator before accounts are opened.
import { Frame } from './Frame';

export function Imprint() {
  return (
    <Frame title="Impressum">
      <p>Angaben nach § 5 DDG</p>
      <p>[Vor- und Nachname]<br />[Straße und Hausnummer]<br />[PLZ und Ort]</p>
      <p>E-Mail: [Kontaktadresse]</p>
    </Frame>
  );
}

export function Privacy() {
  return (
    <Frame title="Datenschutzerklärung">
      <h2>Verantwortlich</h2>
      <p>[Name, Anschrift und E-Mail wie im Impressum]</p>

      <h2>Ohne Konto</h2>
      <p>Training und das Spiel gegen den Computer brauchen keine Angaben. Deinen Fortschritt speichert nur dein
        Browser. Beim Aufruf verarbeitet der Server deine IP-Adresse, auch in seinen Protokollen (Art. 6 Abs. 1
        lit. f DSGVO, sicherer Betrieb). [Aufbewahrungsdauer der Protokolle]</p>

      <h2>Mit Konto</h2>
      <p>Wir speichern Nutzername, E-Mail, Vorname, Nachname, Anschrift, den Zeitpunkt der Registrierung und dein
        Passwort nur als Prüfwert (Hash). Zweck ist das Konto und das Spielen mit anderen (Art. 6 Abs. 1 lit. b
        DSGVO). Die Anschrift erheben wir, um [Zweck der Anschrift].</p>
      <p>Andere Spieler sehen nur deinen Nutzernamen, nie E-Mail, Namen oder Anschrift.</p>

      <h2>Spiele mit anderen</h2>
      <p>Von Partien gegen andere speichern wir, wer mitgespielt hat, die Züge und die Ergebnisse (Art. 6
        Abs. 1 lit. b DSGVO). Löschst du dein Konto, bleiben die Partien ohne deinen Namen erhalten.</p>
      <p>Die Rangliste ist öffentlich, auch ohne Anmeldung: Nutzername, Zahl der Partien, Siege, Runden und Punkte.
        Aufgenommen wird, wer 24 Runden in Partien mit mindestens zwei Menschen gespielt hat.</p>

      <h2>Cookie</h2>
      <p>Nach dem Anmelden setzen wir ein Cookie, das dich 30 Tage angemeldet hält. Es ist technisch notwendig.
        Werbung und Tracking gibt es nicht.</p>

      <h2>Empfänger</h2>
      <p>Server und E-Mail-Versand laufen bei Amazon Web Services in Frankfurt am Main, als
        Auftragsverarbeiter.</p>

      <h2>Löschung</h2>
      <p>Unter „Konto“ löschst du dein Konto selbst und sofort. Nie bestätigte Konten werden nach sieben Tagen
        gelöscht. Sicherungskopien werden nach spätestens sieben Tagen überschrieben.</p>

      <h2>Deine Rechte</h2>
      <p>Du kannst Auskunft, Berichtigung, Löschung, Einschränkung und Herausgabe deiner Daten verlangen und dich
        bei einer Datenschutz-Aufsichtsbehörde beschweren. Schreib uns dafür an die Adresse oben.</p>
    </Frame>
  );
}
