// The page around accounts and legal texts, and the little that all their forms share.
import { FormEvent, ReactNode, useState } from 'react';

export const Legal = () => (
  <p className="legal"><a href="#impressum">Impressum</a> · <a href="#datenschutz">Datenschutz</a></p>
);

export function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="account">
      <main className="page">
        <p className="part"><a href="#">← Zur Startseite</a></p>
        <h1 className="title">{title}</h1>
        {children}
        <footer><Legal /></footer>
      </main>
    </div>
  );
}

/** A field with its label. */
export function Field({ label, name, ...input }: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field"><span>{label}</span><input name={name} required {...input} /></label>;
}

/** A form that sends its fields once at a time and shows what the server said. */
export function Form({ submit, send, children }: {
  submit: string; send: (fields: Record<string, string>, form: HTMLFormElement) => Promise<void>; children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await send(Object.fromEntries(new FormData(form)) as Record<string, string>, form);
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="red" disabled={busy}>{submit}</button>
    </form>
  );
}
