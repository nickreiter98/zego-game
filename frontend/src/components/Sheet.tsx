// The score sheet: every finished round and the totals.
import { NAMES, View } from '../api';
import { signed } from '../text';
import Dialog from './Dialog';

export default function Sheet({ view, onClose }: { view: View; onClose: () => void }) {
  return (
    <Dialog label="Tafel" onEscape={onClose}>
      <h3>Tafel · Runde {view.round}/12</h3>
      <table>
        <thead><tr><th>Nr.</th><th>Spiel</th>{NAMES.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>
          {view.history.map((round) => (
            <tr key={round.round}>
              <td>{round.round}</td>
              <th scope="row">{round.contract}<small>{NAMES[round.declarer]}</small></th>
              {round.payments.map((paid, seat) => <td key={seat}>{signed(paid)}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th colSpan={2}>Stand</th>{view.totals.map((total, seat) => <td key={seat}>{signed(total)}</td>)}</tr>
        </tfoot>
      </table>
      <button className="red" onClick={onClose}>Schließen</button>
    </Dialog>
  );
}
