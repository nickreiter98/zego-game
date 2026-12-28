// The end of a round, and after round 12 the end of the game. All numbers come from the server.
import { NAMES, View } from '../api';
import { signed, title } from '../text';
import Dialog from './Dialog';

type Props = { view: View; error: string; onNext: () => void; onNew: () => void; onClose: () => void;
  next?: { label: string; go: () => void };  // instead of the next round, in the training
};

const has = (seat: number) => (seat === 0 ? 'Du hast' : `${NAMES[seat]} hat`);

function Breakdown({ view }: { view: View }) {
  const result = view.result!;
  const declarer = view.declarer!;
  if (result.kind === 'raeuber') {
    const losers = result.losers!;
    return <>
      <p className="headline">
        Räuber · {losers.length === 1 ? has(losers[0]) : `${losers.map((s) => NAMES[s]).join(' und ')} haben`} verloren
      </p>
      <p>Punkte: {NAMES.map((name, s) => `${name} ${result.points_by_seat![s]}`).join(' · ')}</p>
      {result.jungfrau && <p>Jungfrau: doppelter Wert.</p>}
      {losers.includes(declarer) && <p>Vorhand verliert doppelt.</p>}
    </>;
  }
  const tricks = result.tricks_taken!;
  const value = result.kind === 'special' ? 0 : result.fach! * 5 * result.factor!;
  const paid = Math.abs(result.game ?? 0);
  return <>
    <p className="headline">{title(view.contract!)} · {has(declarer)} {result.won ? 'gewonnen' : 'verloren'}</p>
    {result.kind === 'special' ? <>
      <p>{has(declarer)} {tricks} {tricks === 1 ? 'Stich' : 'Stiche'} gemacht.</p>
      <p>Fester Wert: {view.contract!.value} je Gegenspieler</p>
    </> : <>
      <p>{has(declarer)} {result.declarer_points} von 79 Punkten.</p>
      <p>{result.fach} Fach × 5 × {result.factor} = {value === paid ? value : `${value}, aufgerundet ${paid}`}</p>
      {result.ulti_won != null && (
        <p>{view.contract!.ulti}er-Ulti {result.ulti_won ? 'geschafft' : 'misslungen'}: {signed(result.ulti!)}</p>
      )}
    </>}
  </>;
}

function Ranking({ totals }: { totals: number[] }) {
  const order = [0, 1, 2, 3].sort((a, b) => totals[b] - totals[a]);
  return <>
    <h3>Endstand</h3>
    <ol aria-label="Endstand">
      {order.map((seat) => (
        // equal totals share the place
        <li key={seat}>{`${1 + totals.filter((t) => t > totals[seat]).length}. ${NAMES[seat]} ${signed(totals[seat])}`}</li>
      ))}
    </ol>
  </>;
}

export default function Plaque({ view, error, onNext, onNew, onClose, next }: Props) {
  const { payments } = view.result!;
  const heading = payments[0] > 0 ? 'Gewonnen!' : payments[0] < 0 ? 'Verloren' : 'Unentschieden';
  return (
    <Dialog label={view.game_over ? 'Spielende' : 'Rundenende'}>
      <h2>{heading}</h2>
      <Breakdown view={view} />
      <table>
        <thead><tr><th>Spieler</th><th>Runde</th><th>Stand</th></tr></thead>
        <tbody>
          {NAMES.map((name, seat) => (
            <tr key={name}><th scope="row">{name}</th><td>{signed(payments[seat])}</td><td>{signed(view.totals[seat])}</td></tr>
          ))}
        </tbody>
      </table>
      {view.game_over && <Ranking totals={view.totals} />}
      {error && <p className="error" role="alert">{error}</p>}
      {next ? <button className="red" onClick={next.go}>{next.label}</button> : view.game_over
        ? <button className="red" onClick={onNew}>Neues Spiel</button>
        : <button className="red" onClick={onNext}>Nächste Runde</button>}
      <button className="wood" onClick={onClose}>Tisch ansehen</button>
    </Dialog>
  );
}
