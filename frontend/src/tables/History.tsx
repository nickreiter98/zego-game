// #historie: your finished games, each told from your seat.
import { useEffect, useState } from 'react';
import { call } from '../account/api';
import { Frame } from '../account/Frame';
import { ApiError, Round } from '../api';
import { signed } from '../text';
import SignIn from './SignIn';

type Game = {
  code: string; finished_at: number; rounds: number; names: string[]; totals: number[]; place: number;
  history: Round[];
};

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

export default function History() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  useEffect(() => { call<Game[]>('GET', '/api/history').then(setGames, setProblem); }, []);

  if (problem?.status === 401) return <SignIn />;

  return (
    <Frame title="Meine Partien">
      {problem && <p className="error" role="alert">{problem.message}</p>}
      {games?.length === 0 && <p>Noch keine beendete Partie in der Lobby gespielt.</p>}
      {games?.map((game) => (
        <details key={game.code} className="past">
          <summary>
            {day(game.finished_at)} · Platz {game.place} · {signed(game.totals[0])} ·
            {' '}mit {game.names.slice(1).join(', ')}
          </summary>
          <table className="scores">
            <thead><tr><th>Nr.</th><th>Spiel</th>{game.names.map((name) => <th key={name}>{name}</th>)}</tr></thead>
            <tbody>
              {game.history.map((round) => (
                <tr key={round.round}>
                  <td>{round.round}</td>
                  <th scope="row">{round.contract}<small>{game.names[round.declarer]}</small></th>
                  {round.payments.map((paid, seat) => <td key={seat}>{signed(paid)}</td>)}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th colSpan={2}>Stand</th>{game.totals.map((total, seat) => <td key={seat}>{signed(total)}</td>)}</tr>
            </tfoot>
          </table>
        </details>
      ))}
      <p><a href="#lobby">Zur Lobby</a></p>
    </Frame>
  );
}
