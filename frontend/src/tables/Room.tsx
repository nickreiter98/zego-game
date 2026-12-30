// #tisch/{code}: the waiting room behind an invite link, then the game.
import { ReactNode, useEffect, useState } from 'react';
import { call } from '../account/api';
import { Frame } from '../account/Frame';
import { ApiError } from '../api';
import Stube from '../components/Stube';
import SignIn from './SignIn';

type Info = {
  code: string; status: 'waiting' | 'playing' | 'finished' | 'aborted'; rounds: number; private: boolean;
  players: (string | null)[]; me: number | null; creator: boolean;
};

export default function Room({ code, nav }: { code: string; nav: ReactNode }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [asked, setAsked] = useState(0);  // counts up to look again right away

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      try {
        const next = await call<Info>('GET', `/api/tables/${code}/room`);
        if (stop) return;
        setInfo(next);
        setProblem(null);
        if (next.status !== 'waiting') return;  // from here on the table itself keeps up to date
      } catch (found) {
        if (stop) return;
        setProblem(found as ApiError);
        if ([401, 404].includes((found as ApiError).status)) return;
      }
      timer = setTimeout(look, 2000);
    };
    void look();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [code, asked]);

  const lobby = () => { location.hash = '#lobby'; };
  if (problem?.status === 401) return <SignIn />;
  if (info && info.me !== null && (info.status === 'playing' || info.status === 'finished')) {
    return <Stube key={code} nav={nav} shared={{ code, onLobby: lobby }} />;
  }

  const act = (what: string, then?: () => void) => async () => {
    try {
      await call('POST', `/api/tables/${code}/${what}`, {});
      then?.();
      setAsked((n) => n + 1);
    } catch (found) {
      setProblem(found as ApiError);
    }
  };
  const link = `${location.origin}${location.pathname}#tisch/${code}`;

  return (
    <Frame title="Am Tisch">
      {problem && <p className="error" role="alert">{problem.message}</p>}
      {!info ? !problem && <p>Einen Augenblick …</p> : info.status !== 'waiting'
        ? <p>{info.status === 'aborted' ? 'Dieses Spiel wurde abgebrochen.' : 'Dieses Spiel läuft ohne dich.'}</p>
        : <>
          <p>{info.rounds} Runden. Freie Plätze übernehmen Bots.</p>
          <ul className="open-tables" aria-label="Plätze">
            {info.players.map((name, seat) => (
              <li key={seat}>{name ? <b>{name}{seat === info.me && ' (du)'}</b> : <i>frei</i>}</li>
            ))}
          </ul>
          {info.me === null ? <p><button className="red" onClick={act('join')}>Beitreten</button></p> : <>
            <label className="field">
              <span>Einladungslink</span>
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
            <p>
              {info.creator
                ? <button className="red" onClick={act('start')}>Spiel starten</button>
                : 'Warten, bis das Spiel startet …'}{' '}
              <button className="wood" onClick={act('leave', lobby)}>Tisch verlassen</button>
            </p>
          </>}
        </>}
      <p><a href="#lobby">Zur Lobby</a></p>
    </Frame>
  );
}
