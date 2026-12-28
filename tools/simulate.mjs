// Spielt eine zufällige, regelkonforme Partie und schreibt sie mit.
// Aufruf: node tools/simulate.mjs [seed] [--spiel cego|halbe|…|solo|raeuber|bettel|…]
import { card } from '../src/engine/cards.mjs';
import { apply, legalActions, newGame, seededRandom } from '../src/engine/game.mjs';
import { contractById, specialById } from '../src/engine/rules.mjs';

const args = process.argv.slice(2);
const flag = args.indexOf('--spiel');
const wanted = flag >= 0 ? args[flag + 1] : null;
let seed = Number(args.find((a, i) => /^\d+$/.test(a) && i !== flag + 1) ?? 1);

const contractName = (c) => c.kind === 'leger' ? `${c.gegensolo ? 'Gegensolo ' : ''}${contractById[c.id].name}`
  : c.kind === 'special' ? specialById[c.id].name
    : c.kind === 'raeuber' ? 'Räuber' : c.ulti ? `Solo-Ulti (${c.ulti}er)` : 'Solo';
const names = (ids) => ids.map((id) => card(id).name).join(', ');
const who = (seat) => `Spieler ${seat + 1}`;

function run(seed) {
  const random = seededRandom(seed);
  let state = newGame({ seed });
  const log = [`Seed ${seed}`, ...state.hands.map((h, s) => `${who(s)}: ${names([...h].sort((a, b) => b - a))}`),
    `Leger: ${names(state.leger)}`, ''];
  while (state.phase !== 'done') {
    const actions = legalActions(state);
    // Meist passen, damit alle Spielarten vorkommen. Wird ein hohes Spiel gesucht, wird fleißig gesteigert.
    const raise = contractById[wanted] && actions.find((a) => ['hoeher', 'selbst'].includes(a.type));
    const pass = actions.find((a) => ['fort', 'gut', 'spielen'].includes(a.type));
    const any = actions[Math.floor(random() * actions.length)];
    const action = raise && random() < 0.8 ? raise : pass && random() < 0.6 ? pass : any;
    const seat = state.toMove;
    const before = state.tricks.length;
    const bidding = state.contract === null;
    state = apply(state, action);
    if (bidding) {
      const extra = action.ulti ? ` (${action.ulti}er)` : '';
      log.push(`${who(seat)}: ${action.type}${extra}`);
      if (state.contract) log.push('', `Spiel: ${contractName(state.contract)} von ${who(state.contract.declarer)}`);
    } else if (action.type === 'behalten') {
      log.push(`behält: ${names(action.keep) || '–'}; offen: ${names(action.shown) || '–'}`);
    } else if (action.type === 'druecken') {
      log.push(`drückt: ${names([action.card])}`, '');
    } else if (state.tricks.length > before) {
      const t = state.tricks.at(-1);
      log.push(`Stich ${state.tricks.length}: ${t.cards.map((p) => `${p.seat + 1}:${card(p.card).name}`).join('  ')}  → ${who(t.winner)}`);
    }
  }
  return { state, log };
}

let game = run(seed);
const matches = ({ contract: c }) => [c.id, c.kind, c.ulti ? 'ulti' : null].includes(wanted);
for (let tries = 0; wanted && !matches(game.state); tries++) {
  if (tries > 100000) throw new Error(`Kein Spiel "${wanted}" gefunden`);
  game = run(++seed);
}
const { payments, ...result } = game.state.result;
console.log(game.log.join('\n'));
console.log('\nErgebnis:', JSON.stringify(result));
console.log('Abrechnung:', payments.map((p, s) => `${who(s)} ${p > 0 ? '+' : ''}${p}`).join(' | '));
