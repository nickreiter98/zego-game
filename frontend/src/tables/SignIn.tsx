// Playing with others needs an account. Remembers where you wanted to go.
import { RETURN_TO } from '../account/Konto';
import { Frame } from '../account/Frame';

export default function SignIn() {
  sessionStorage.setItem(RETURN_TO, location.hash);
  return (
    <Frame title="Mit anderen spielen">
      <p>Dafür brauchst du ein Konto.</p>
      <p><a href="#konto">Anmelden</a> · <a href="#registrieren">Registrieren</a></p>
    </Frame>
  );
}
