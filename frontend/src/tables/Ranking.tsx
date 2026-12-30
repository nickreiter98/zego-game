// #rangliste: public. The server does the counting.
import { useEffect, useState } from 'react';
import { call } from '../account/api';
import { Frame } from '../account/Frame';
import { signed } from '../text';

type Player = { place: number; name: string; games: number; wins: number; rounds: number; average: number };
type Info = { min_rounds: number; players: Player[] };

export default function Ranking() {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    call<Info>('GET', '/api/ranking').then(setInfo, (problem: Error) => setError(problem.message));
  }, []);

  return (
    <Frame title="Rangliste">
      {error && <p className="error" role="alert">{error}</p>}
      {info && <>
        <p>Nach Punkten je Runde. Gezählt werden beendete Partien mit mindestens zwei Menschen; gelistet ist, wer
          {' '}{info.min_rounds} Runden gespielt hat.</p>
        {info.players.length === 0 ? <p>Noch ist niemand so weit.</p> : (
          <table className="scores">
            <thead><tr><th>Platz</th><th>Name</th><th>Ø</th><th>Runden</th><th>Siege</th></tr></thead>
            <tbody>
              {info.players.map((player) => (
                <tr key={player.name}>
                  <td>{player.place}</td><th scope="row">{player.name}</th>
                  <td>{signed(player.average)}</td><td>{player.rounds}</td><td>{player.wins} / {player.games}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>}
      <p><a href="#lobby">Zur Lobby</a></p>
    </Frame>
  );
}
