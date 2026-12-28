// Resi's textbook. Rules: docs/regeln-simonswald.md. "Faustregeln" are advice, not rules.
import { ReactNode } from 'react';
import { Bars, Cards, Exchange, Figure, Flow, Seats, Tip } from './components/figures';

/** `exercise`: the tick comes from passing the exercise; without it, from reading on with "Weiter". */
export type Chapter = { part: string; title: string; say: string; body: ReactNode; exercise?: boolean };

const BASICS = 'Grundlagen';
const GAMES = 'Die Spiele';
const TABLE = 'Am Tisch';

export const CHAPTERS: Chapter[] = [
  {
    part: BASICS, title: 'Worum geht’s?',
    say: 'Grüß Gott und hock dich her! Ich zeig dir Cego, wie man’s in Simonswald spielt.',
    body: <>
      <h3>Cego in drei Sätzen</h3>
      <p>Cego ist ein Stichspiel aus dem Schwarzwald für vier Personen. Meistens spielt <b>einer gegen drei</b>:
        der Spielmacher gegen die anderen, die zusammenhalten. Ein Spiel geht über zwölf Runden.</p>

      <h3>Dein Ziel</h3>
      <p>In jeder Runde liegen <b>79 Punkte</b> in den Karten. Als Spielmacher brauchst du <b>mindestens 40</b>,
        also gut die Hälfte. Als Gegenspieler willst du genau das verhindern.</p>
      <Figure caption="Ab 40 Punkten hat der Spielmacher gewonnen.">
        <div className="goal">
          <span style={{ flex: 40 }}>Spielmacher: 40</span>
          <span style={{ flex: 39 }}>Gegenspieler: 39</span>
        </div>
      </Figure>
      <p>Am Ende zählt nicht die einzelne Runde, sondern wer nach zwölf Runden die meisten Pluspunkte hat.</p>

      <h3>Das Besondere: der Leger</h3>
      <p>Zehn Karten liegen verdeckt in der Mitte. Wer „Cego“ spielt, legt fast seine ganze Hand weg und
        spielt mit diesen zehn unbekannten Karten weiter. Daher der Name: <i>cego</i> heißt „blind“.</p>
      <Figure caption="Der Leger: zehn Karten, die keiner kennt."><Cards names={[]} back={10} /></Figure>

      <h3>So lernst du es</h3>
      <p><b>Grundlagen:</b> Karten, Ablauf am Tisch und Zählen. <b>Die Spiele:</b> was man ansagen kann und wann es
        sich lohnt. <b>Am Tisch:</b> Abrechnen und deine erste Runde.</p>
    </>,
  },
  {
    part: BASICS, title: 'Die Karten und ihre Werte', exercise: true,
    say: '54 Karten: 22 Trümpfe und viermal acht Farbkarten.',
    body: <>
      <h3>Die 22 Trümpfe</h3>
      <p>Sie heißen <b>Trümpfe</b> und tragen Zahlen: je höher, desto stärker. Jeder Trumpf sticht jede
        Farbkarte.</p>
      <Figure caption="Von stark nach schwach: Gstieß, Mund (21), 20 … bis zur Geiß (1).">
        <Cards names={['Gstiess', 'Mund', 'Truck20', 'Truck10', 'Geiss']} sign="›"
          labels={['Gstieß', 'Mund 21', '20', '10', 'Geiß 1']} />
      </Figure>

      <h3>Die vier Farben: Bilder</h3>
      <p>Jede Farbe (Kreuz, Pik, Herz, Karo) hat vier Bilder. Die Reihenfolge ist überall gleich.</p>
      <Figure caption="König › Dame › Ritter › Bube">
        <Cards names={['Herz-Hanor', 'Herz-Dame', 'Herz-Ritter', 'Herz-Bue']} sign="›"
          labels={['König', 'Dame', 'Ritter', 'Bube']} />
      </Figure>

      <h3>Die Leeren: aufgepasst!</h3>
      <p>Jede Farbe hat außerdem vier Zahlkarten, die <b>Leeren</b>. Jedes Bild steht über jeder Leeren.</p>
      <Figure caption="Schwarz (Kreuz, Pik): die 10 ist die höchste.">
        <Cards names={['Kreuz-10', 'Kreuz-09', 'Kreuz-08', 'Kreuz-07']} sign="›" />
      </Figure>
      <Figure caption="Rot (Herz, Karo): rückwärts! Die 1 ist die höchste.">
        <Cards names={['Herz-01', 'Herz-02', 'Herz-03', 'Herz-04']} sign="›" />
      </Figure>

      <h3>Was die Karten wert sind</h3>
      <p>Stärke und Punktwert sind zweierlei. Die Trümpfe 2 bis 20 stechen gut, bringen aber nur ½ Punkt.</p>
      <Bars max={4.5} rows={[
        { label: 'König, Gstieß, Mund, Geiß', value: 4.5, note: '4½' },
        { label: 'Dame', value: 3.5, note: '3½' },
        { label: 'Ritter', value: 2.5, note: '2½' },
        { label: 'Bube', value: 1.5, note: '1½' },
        { label: 'alle anderen', value: 0.5, note: '½' },
      ]} />
      <Tip title="Merk dir">Die <b>Geiß</b> ist der schwächste Trumpf, aber 4½ Punkte wert. Auf die musst du
        aufpassen.</Tip>
    </>,
  },
  {
    part: BASICS, title: 'Reihum: Geben und Stechen', exercise: true,
    say: 'Bei uns geht alles rechtsherum, also gegen den Uhrzeigersinn.',
    body: <>
      <h3>Die Richtung</h3>
      <p>Gegeben, angesagt und gespielt wird <b>gegen den Uhrzeigersinn</b>. Wer rechts vom Geber sitzt, ist
        die <b>Vorhand</b> und kommt immer zuerst dran. Nach jeder Runde wandert das Geben eins weiter.</p>
      <Figure caption="Hier gibt Xaver, also bist du Vorhand."><Seats /></Figure>

      <h3>Das Geben</h3>
      <p>Zuerst kommen 10 Karten in den Leger, dann bekommt jeder 11. Macht 10 + 4 × 11 = 54.
        In jeder Runde gibt es also <b>elf Stiche</b>.</p>

      <h3>Der Stich</h3>
      <p>Einer spielt aus, die anderen legen reihum eine Karte dazu. Wer den Stich gewinnt, spielt als Nächster
        aus. Dabei gilt:</p>
      <Flow steps={[
        { title: 'Bedienen', text: 'Hast du die angespielte Farbe (oder Trumpf, wenn Trumpf liegt), musst du sie legen.' },
        { title: 'Sonst trumpfen', text: 'Kannst du nicht bedienen, musst du einen Trumpf legen.' },
        { title: 'Sonst abwerfen', text: 'Hast du auch keinen Trumpf, legst du eine beliebige Karte.' },
      ]} />
      <p><b>Kein Stichzwang:</b> Du musst nie höher legen als die anderen. Der höchste Trumpf gewinnt; liegt
        keiner, gewinnt die höchste Karte der angespielten Farbe.</p>
      <Figure caption="Herz wird angespielt. Xaver hat kein Herz und gewinnt schon mit dem kleinen Trumpf 2.">
        <Cards names={['Herz-Hanor', 'Herz-03', 'Truck02', 'Herz-Bue']} dim={['Herz-Hanor', 'Herz-03', 'Herz-Bue']}
          labels={['Resi', 'Bärbel', 'Xaver: sticht', 'Du']} />
      </Figure>
    </>,
  },
  {
    part: BASICS, title: 'Zählen', exercise: true,
    say: 'Gezählt wird immer zu zweit. Das klingt komisch, geht aber flott.',
    body: <>
      <h3>Zwei zusammen</h3>
      <p>Am Tisch rechnet keiner mit halben Punkten. Man nimmt zwei Karten, addiert ihre <b>Zählwerte</b> und
        zieht <b>1</b> ab.</p>
      <Bars max={5} rows={[
        { label: 'König, Gstieß, Mund, Geiß', value: 5 }, { label: 'Dame', value: 4 }, { label: 'Ritter', value: 3 },
        { label: 'Bube', value: 2 }, { label: 'alle anderen', value: 1 },
      ]} />
      <Figure caption="5 + 1 − 1 = 5 Punkte">
        <Cards names={['Herz-Hanor', 'Herz-03']} sign="+" labels={['zählt 5', 'zählt 1']} />
      </Figure>
      <Figure caption="4 + 2 − 1 = 5 Punkte">
        <Cards names={['Kreuz-Dame', 'Pig-Bue']} sign="+" labels={['zählt 4', 'zählt 2']} />
      </Figure>
      <Figure caption="1 + 1 − 1 = 1 Punkt: zwei Luschen sind zusammen ein Punkt.">
        <Cards names={['Truck07', 'Truck12']} sign="+" labels={['zählt 1', 'zählt 1']} />
      </Figure>

      <h3>Was dem Spielmacher gehört</h3>
      <Flow steps={[
        { title: 'Seine Stiche', text: 'Alle Karten aus den Stichen, die er gewonnen hat.' },
        { title: 'Was er weggelegt hat', text: 'Die Karten, die er vor dem Aufnehmen des Legers abgelegt hat.' },
        { title: 'Was er gedrückt hat', text: 'Auch die eine Karte, die er danach ablegt.' },
      ]} />
      <Tip>Zähl während der Runde mit. Wenn du weißt, dass dir noch 6 Punkte fehlen, spielst du anders.</Tip>
    </>,
  },
  {
    part: GAMES, title: 'Ansagen: wer spricht wann',
    say: 'Bevor eine Karte fällt, wird ausgemacht, wer was spielt. Die Vorhand fängt an.',
    body: <>
      <h3>Die Reihenfolge jeder Runde</h3>
      <Flow steps={[
        { title: '1. Solo-Runde', text: 'Jeder sagt „Fort“, „Solo“ oder „Solo-Ulti“. Wer Solo sagt, spielt mit seiner Hand.' },
        { title: '2. Gegensolo', text: 'Nur nach einem einfachen Solo: Die anderen dürfen dagegenhalten.' },
        { title: '3. Sonderspiele', text: 'Haben alle „Fort“ gesagt: Bettel, Piccolo oder die Mord-Spiele.' },
        { title: '4. Cego und Steigern', text: 'Will niemand, muss die Vorhand „Cego“ sagen. Die anderen können erhöhen.' },
        { title: '5. Räuber', text: 'Hat niemand erhöht, darf die Vorhand stattdessen „Räuber“ rufen.' },
      ]} />

      <h3>Was geht vor?</h3>
      <p>Von oben nach unten: was weiter oben steht, verdrängt das darunter.</p>
      <Bars max={6} rows={[
        { label: 'Solo-Ulti', value: 6, note: '1.' }, { label: 'Solo', value: 5, note: '2.' },
        { label: 'Piccolo', value: 4, note: '3.' }, { label: 'Bettel', value: 3, note: '4.' },
        { label: 'Cego', value: 2, note: '5.' }, { label: 'Räuber', value: 1, note: '6.' },
      ]} />
      <Tip title="Gut zu wissen">„Fort“ heißt einfach: Ich sage nichts. Der Tisch zeigt dir nur die Ansagen, die
        gerade erlaubt sind.</Tip>
    </>,
  },
  {
    part: GAMES, title: 'Cego und der Leger', exercise: true,
    say: 'Das ist das Spiel, das du am häufigsten siehst. Es hat dem Ganzen den Namen gegeben.',
    body: <>
      <h3>So läuft ein Cego</h3>
      <Exchange keep={2} discard />
      <p>Du behältst <b>zwei</b> Karten, legst neun verdeckt weg, nimmst den Leger auf und drückst eine Karte.
        Danach hast du wieder elf und spielst aus. Faktor <b>1</b>.</p>

      <h3>Wann spielt man Cego?</h3>
      <p>Die Vorhand <b>muss</b> es ansagen, wenn vorher alle „Fort“ gesagt haben. Freiwillig lohnt sich das
        Halten, wenn du zwei hohe Trümpfe hast.</p>
      <Figure caption="Eine gute Cego-Hand hat zwei starke Trümpfe zum Behalten.">
        <Cards names={['Gstiess', 'Truck20']} />
      </Figure>

      <h3>Was behalten, was drücken?</h3>
      <Flow steps={[
        { title: 'Behalten', text: 'Die zwei höchsten Trümpfe. Sie holen dir Stiche und Trümpfe der anderen.' },
        { title: 'Weglegen', text: 'Könige ruhig mit: Weggelegt zählen sie sicher für dich.' },
        { title: 'Drücken', text: 'Am besten die einzige Karte einer Farbe mit vielen Punkten. Dann darfst du dort stechen.' },
      ]} />
    </>,
  },
  {
    part: GAMES, title: 'Die höheren Spiele',
    say: 'Je weniger du von deiner Hand behältst, desto mehr ist das Spiel wert.',
    body: <>
      <h3>Die Leiter im Überblick</h3>
      <Bars max={7} rows={[
        { label: 'Cego', value: 1, note: '×1' }, { label: 'eine Halbe', value: 2, note: '×2' },
        { label: 'Eine', value: 3, note: '×3' }, { label: 'zwei Leere', value: 4, note: '×4' },
        { label: 'zwei verschiedene', value: 5, note: '×5' }, { label: 'eine Leere', value: 6, note: '×6' },
        { label: 'Geiß', value: 7, note: '×7' },
      ]} />

      <h3>Eine Halbe (×2)</h3>
      <Exchange keep={1} open={1} discard />
      <p>Eine Leere oder ein Bild offen, eine Karte verdeckt behalten. Drücken musst du eine Karte aus dem Leger.
        <b> Wann:</b> Du hast einen sehr hohen Trumpf (ab 19) und eine Karte, auf die du verzichten kannst.</p>

      <h3>Eine (×3)</h3>
      <Exchange keep={1} />
      <p>Nur eine Karte bleibt. <b>Wann:</b> Diese eine Karte ist überragend, etwa Gstieß oder Mund.</p>

      <h3>Zwei Leere (×4) und zwei verschiedene (×5)</h3>
      <Exchange open={2} discard />
      <p>Zwei Leere offen, bei ×4 aus derselben Farbe, bei ×5 aus zwei Farben. Kein eigener Trumpf bleibt.
        <b> Wann:</b> selten, als Wagnis oder um jemanden zu überbieten.</p>

      <h3>Eine Leere (×6)</h3>
      <Exchange open={1} />
      <p>Eine Leere offen, alles andere kommt aus dem Leger.</p>

      <h3>Geiß (×7)</h3>
      <Exchange keep={1} />
      <p>Du behältst ausgerechnet den schwächsten Trumpf. <b>Wann:</b> nur mit viel Mut.</p>

      <h3>Offene Karten</h3>
      <p>Offen gelegte Karten <b>stechen nie</b> und werden zuerst ausgespielt. Du verschenkst damit die ersten
        Stiche.</p>
      <Tip>Die Computergegner gehen höchstens bis zur Halbe, und nur mit einem sehr hohen Trumpf. Damit liegst du
        am Anfang auch richtig.</Tip>
    </>,
  },
  {
    part: GAMES, title: 'Steigern',
    say: 'Jetzt wird’s spannend: Wer traut sich höher?',
    body: <>
      <h3>So wird gesteigert</h3>
      <Flow steps={[
        { title: 'Vorhand: „Cego“', text: 'Sie hält jetzt Stufe 1.' },
        { title: 'Der Nächste: „gut“ oder höher', text: 'Erhöht wird immer nur um eine Stufe.' },
        { title: 'Wer hält, antwortet', text: '„Selbst“ heißt: Ich gehe mit. „Gut“ heißt: Nimm du es.' },
        { title: 'Der Letzte gewinnt', text: 'Wer übrig bleibt, spielt. Er darf sich noch einmal selbst erhöhen.' },
      ]} />

      <h3>Ein Beispiel</h3>
      <div className="talk">
        <p><b>Du (Vorhand):</b> Cego.</p>
        <p><b>Resi:</b> eine Halbe!</p>
        <p><b>Du:</b> Selbst.</p>
        <p><b>Resi:</b> Gut.</p>
        <p><b>Bärbel, Xaver:</b> Gut.</p>
        <p className="outcome">Du spielst eine Halbe.</p>
      </div>

      <h3>Wann mitgehen?</h3>
      <Figure caption="Selbst: Mit so einem Trumpf kannst du die Halbe tragen."><Cards names={['Gstiess', 'Mund']} /></Figure>
      <Figure caption="Gut: Mit kleinen Trümpfen lass den anderen machen."><Cards names={['Truck08', 'Truck05']} /></Figure>
      <Tip>Frag dich vor jeder Stufe: Was bleibt mir noch, wenn der Leger schlecht ist?</Tip>
    </>,
  },
  {
    part: GAMES, title: 'Solo, Gegensolo, Ulti',
    say: 'Mit einer starken Hand brauchst du keinen Leger.',
    body: <>
      <h3>Das Solo</h3>
      <p>Du spielst mit deinen elf Karten allein gegen drei. Der Leger bleibt ungesehen und zählt für dich,
        sobald du mindestens einen Stich machst. Gewonnen zählt es doppelt, verloren einfach.</p>
      <Figure caption="Faustregel: ab etwa sieben Trümpfen, davon mehrere hohe.">
        <Cards names={['Gstiess', 'Mund', 'Truck19', 'Truck17', 'Truck12', 'Truck08', 'Truck03']} />
      </Figure>

      <h3>Das Gegensolo</h3>
      <p>Hast du gegen ein fremdes Solo selbst viel zu bieten, sag „Gegensolo“. Dann wird mit dem Leger
        gesteigert, ohne den Solospieler. Der Faktor steigt um 1.</p>

      <h3>Das Solo-Ulti</h3>
      <p>Ein Solo mit Versprechen: Du machst den <b>letzten Stich</b> mit der 1, 2 oder 3. Die Karte sagst du an und
        hältst sie bis zum Schluss zurück.</p>
      <Bars max={50} rows={[
        { label: 'Ulti mit der 1', value: 50, note: '±50' }, { label: 'Ulti mit der 2', value: 30, note: '±30' },
        { label: 'Ulti mit der 3', value: 20, note: '±20' },
      ]} />
      <Tip>Beim Ulti zieh zuerst mit den hohen Trümpfen die Trümpfe der anderen heraus.</Tip>
    </>,
  },
  {
    part: GAMES, title: 'Sonderspiele und Räuber',
    say: 'Schlechte Karten? Auch daraus kann man was machen.',
    body: <>
      <h3>Bettel und Piccolo</h3>
      <p>Hier willst du <b>keine</b> Stiche. Beim Bettel keinen einzigen, beim Piccolo genau einen. Bei den
        Mord-Spielen legst du nach deiner ersten Karte die ganze Hand offen.</p>
      <Bars max={80} rows={[
        { label: 'Bettel (kein Stich)', value: 30 }, { label: 'Piccolo (ein Stich)', value: 40 },
        { label: 'Bettelmord (offen)', value: 60 }, { label: 'Piccolomord (offen)', value: 80 },
      ]} />
      <Figure caption="Faustregel: kleine Karten und höchstens zwei oder drei kleine Trümpfe.">
        <Cards names={['Kreuz-07', 'Pig-07', 'Herz-04', 'Karo-04', 'Truck02']} />
      </Figure>

      <h3>Räuber</h3>
      <p>Nur die Vorhand, und nur wenn niemand erhöht hat. Dann spielt jeder gegen jeden, der Leger bleibt
        liegen. <b>Wer die meisten Punkte holt, verliert</b> und zahlt jedem 30.</p>
      <Flow steps={[
        { title: 'Ansager verliert', text: 'Er zahlt doppelt, auch bei Gleichstand.' },
        { title: 'Jungfrau', text: 'Macht jemand gar keinen Stich, verdoppelt sich der Wert.' },
      ]} />
      <Tip>Räuber lohnt sich, wenn du keinen hohen und nur wenige Trümpfe hast.</Tip>
    </>,
  },
  {
    part: TABLE, title: 'Abrechnen',
    say: 'Am Schluss wird angeschrieben. Drei Schritte, mehr ist es nicht.',
    body: <>
      <h3>1. Fach bestimmen</h3>
      <p>Man schaut auf die Punkte der <b>unterlegenen</b> Seite. Je weniger, desto mehr Fach.</p>
      <Bars max={8} rows={[
        { label: '39–35 Punkte', value: 1 }, { label: '34–30', value: 2 }, { label: '29–25', value: 3 },
        { label: '24–20', value: 4 }, { label: '19–15', value: 5 }, { label: '14–10', value: 6 },
        { label: '9–0', value: 7 }, { label: 'kein Stich', value: 8 },
      ]} />

      <h3>2. Spielwert rechnen</h3>
      <p className="formula">Fach × 5 × Faktor, aufgerundet auf volle 10</p>
      <p>Beispiel: Du verlierst eine Halbe mit 34 Punkten. 2 Fach × 5 × 2 = <b>20</b>.</p>

      <h3>3. Bezahlen</h3>
      <p>Gewinnt der Spielmacher, bekommt er den Wert von <b>jedem</b> der drei. Verliert er, zahlt er ihn an
        jeden.</p>
      <Figure>
        <table>
          <tbody>
            <tr><th>Du</th><th>Resi</th><th>Bärbel</th><th>Xaver</th></tr>
            <tr><td>−60</td><td>+20</td><td>+20</td><td>+20</td></tr>
          </tbody>
        </table>
      </Figure>
      <p>Die Summe ist immer null. Sonderspiele haben einen festen Wert, beim Ulti kommt der Bonus dazu.</p>
    </>,
  },
  {
    part: TABLE, title: 'Deine erste Runde', exercise: true,
    say: 'Jetzt kennst du alles Wichtige. Noch ein paar Kniffe, dann setzt du dich her.',
    body: <>
      <h3>Als Spielmacher</h3>
      <Flow steps={[
        { title: 'Trümpfe ziehen', text: 'Spiel hohe Trümpfe aus, damit die anderen ihre loswerden.' },
        { title: 'Blank stechen', text: 'Hast du eine Farbe nicht mehr, holst du dort mit kleinen Trümpfen Punkte.' },
        { title: 'Mitzählen', text: '40 ist die Marke.' },
      ]} />
      <h3>Als Gegenspieler</h3>
      <Flow steps={[
        { title: 'Schmieren', text: 'Gewinnt dein Mitspieler den Stich, leg ihm Punkte dazu.' },
        { title: 'Sparen', text: 'Gewinnt der Spielmacher, gib ihm nur Karten ohne Wert.' },
        { title: 'Die Geiß jagen', text: 'Und die eigene nie in einen fremden Stich legen.' },
      ]} />
      <Tip title="Ab an den Tisch">Fang einfach an. Der Tisch erlaubt dir nur gültige Züge, du kannst nichts
        falsch bedienen.</Tip>
    </>,
  },
];
