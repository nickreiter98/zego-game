// #lobby: open a table, or sit down at one.
import { useEffect, useState } from 'react';
import { call } from '../account/api';
import { Frame } from '../account/Frame';
import { ApiError } from '../api';
import SignIn from './SignIn';

type Open = { code: string; rounds: number; players: string[]; free: number };
type Info = { mine: string | null; open: Open[] };

export default function Lobby() {
  const [info, setInfo] = useState<Info | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState('');
  const [rounds, setRounds] = useState(12);
  const [closed, setClosed] = useState(false);  // "private": only by link

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      try {
        const next = await call<Info>('GET', '/api/tables');
        if (stop) return;
        setInfo(next);
      } catch (problem) {
        if (stop) return;
        if ((problem as ApiError).status === 401) return setSignedOut(true);
        setError((problem as Error).message);
      }
      timer = setTimeout(look, 3000);
    };
    void look();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  if (signedOut) return <SignIn />;

  const go = (work: () => Promise<string>) => async () => {
    setError('');
    try {
      location.hash = `#tisch/${await work()}`;
    } catch (problem) {
      setError((problem as Error).message);
    }
  };
  const create = go(async () => (await call<{ code: string }>('POST', '/api/tables', { rounds, private: closed })).code);
  const join = (code: string) => go(async () => {
    await call('POST', `/api/tables/${code}/join`, {});
    return code;
  });

  return (
    <Frame title="Lobby">
      <p><a href="#historie">Meine Partien</a> · <a href="#rangliste">Rangliste</a></p>
      {error && <p className="error" role="alert">{error}</p>}
      {!info ? <p>Einen Augenblick …</p> : info.mine
        ? <p className="note">Du sitzt schon an einem Tisch. <a href={`#tisch/${info.mine}`}>Zurück an deinen Tisch</a></p>
        : <>
          <h2>Neuer Tisch</h2>
          <div className="new-table">
            <label>Runden{' '}
              <select value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
                {[4, 8, 12].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} />
              <span>Nur mit Einladungslink</span>
            </label>
            <button className="red" onClick={create}>Tisch eröffnen</button>
          </div>

          <h2>Offene Tische</h2>
          {info.open.length === 0 && <p>Gerade wartet niemand. Eröffne einen Tisch und lade jemanden ein.</p>}
          <ul className="open-tables">
            {info.open.map((table) => (
              <li key={table.code}>
                <span><b>{table.players.join(', ')}</b><br />{table.rounds} Runden · {table.free} frei</span>
                <button className="red" onClick={join(table.code)}>Beitreten</button>
              </li>
            ))}
          </ul>
        </>}
    </Frame>
  );
}
