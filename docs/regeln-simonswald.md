# Cego – Regeln nach Simonswälder Art

Stand: 28.12.2026. Cego hat keine einheitlichen Regeln, schon im Nachbarort kann anders gespielt werden.
Dieses Regelwerk ist die Grundlage der Regel-Engine in `src/engine/`.

## Quellen

Jede Regel trägt ein Kürzel. Widersprechen sich Quellen, gilt die weiter oben stehende.

| Kürzel | Quelle |
|---|---|
| **SW** | Blatt „Spielregeln Simonswälder Preiscegomeisterschaften“, verlinkt auf [cego.de/regionales](https://www.cego.de/regionales) |
| **CD** | Abschnitt „Die Simonswälder Regeln“ (Heinrich Hilzinger), [cego.de/regionales](https://www.cego.de/regionales) |
| **SWM** | „Cego-Regeln bei der Schwarzwaldmeisterschaft“, Achim Laber, Hinterzarten, Mai 2023, über [cego.de/ablauf](https://www.cego.de/ablauf) |
| **PG** | [pagat.com/tarot/cego.html](https://www.pagat.com/tarot/cego.html) |
| **FA** | [Cego-Spielregeln Freiamt](http://veranstaltungen.toubiz.de/media/event/file/230773_Cego-Regeln_Freiamt_2.1_.pdf) |
| **?** | Annahme: keine Quelle regelt es. Bitte mit einem Simonswälder Spieler klären (Liste am Ende). |

## Karten

54 Karten.

- **22 Trümpfe** (Truck): Gstieß > 21 (Mund) > 20 > … > 2 > 1 (Geiß). SWM
- **16 Bilder**: je Farbe König > Dame > Ritter > Bube. SWM
- **16 Leere**: Kreuz und Pik 10 > 9 > 8 > 7; Herz und Karo **1 > 2 > 3 > 4**. PG
- Jedes Bild steht über jeder Leeren seiner Farbe. PG

## Geben

- Vier Spieler. SW (Turniere öffnen notfalls 5er-Tische; das bildet die Engine nicht ab.)
- 10 Karten in den Leger (Blinde), dann 11 je Spieler. Gegeben und gespielt wird gegen den Uhrzeigersinn. SWM
- Vorhand sitzt rechts vom Geber. SWM
- Zu dritt nimmt man Karo 4, Pik 7 und Kreuz 7 heraus. SWM (nicht in der Engine)

## Zählen

Zwei Karten zusammen, 79 Punkte im Spiel. SWM, CD

| Karte | Punkte |
|---|---|
| König, Gstieß, 21, Geiß | 4½ |
| Dame | 3½ |
| Ritter | 2½ |
| Bube | 1½ |
| alle anderen | ½ |

Der Spielmacher braucht **40 Punkte**. Was er weglegt, zählt zu seinen Stichen. SWM

## Ansagen

Alles beginnt bei Vorhand. Rangfolge: Ulti > Solo > Piccolo > Bettel > Cego > Räuber. SWM

### 1. Solo

Jeder sagt „Fort“, „Solo“ oder „Solo-Ulti“. Kein Pflichtsolo. SWM

- **Solo**: mit den eigenen Handkarten allein gegen drei. Der Leger bleibt ungesehen und zählt dem Solospieler. SWM
- **Solo-Ulti** (1er, 2er, 3er): ein Solo, bei dem zusätzlich der **letzte Stich** mit Trumpf 1, 2 bzw. 3 gemacht werden muss. Die Karte wird offen angesagt. SW. „2er/3er = auch letzter Stich“ ist eine Festlegung (?).
- Solo-Ulti geht vor Solo. Gegen ein Solo-Ulti gibt es kein Gegensolo. SW

### 2. Gegensolo

Gegen ein einfaches Solo darf man, beginnend rechts vom Solospieler, „Gegensolo“ sagen. Dann wird gesteigert; der Ansager ist Vorhand, der Solospieler steigert nicht mit. SWM, FA

### 3. Sonderspiele

Haben alle „Fort“ gesagt, kann ein Sonderspiel angemeldet werden. SWM

| Spiel | Ziel | Wert | Quelle |
|---|---|---|---|
| Bettel | kein Stich | 30 | SW |
| Piccolo | genau ein Stich | 40 | SW |
| Bettelmord | kein Stich, offen | 60 | SW |
| Piccolomord | genau ein Stich, offen | 80 | SW |

Bei den Mord-Spielen legt nur der Ansager seine Karten offen, nachdem er die erste ausgespielt hat. SW.
Ein höheres Sonderspiel überbietet ein niedrigeres (?).

### 4. Steigern

Vorhand muss „Cego“ sagen. SWM. Die anderen sagen „gut“ oder erhöhen um **eine** Stufe. SW.
Der bisherige Halter antwortet „selbst“ (er übernimmt die Stufe) oder „gut“. SWM.
Wer zuletzt übrig ist, darf sich noch selbst um eine Stufe erhöhen. SW, CD.
Ansagen darf man nur, was die eigene Hand erfüllen kann (?).

### 5. Räuber

Nur Vorhand, und nur, wenn niemand gesteigert hat. SWM

## Die Spiele und der Kartentausch

Reihenfolge und Faktoren nach SW. Achtung: **eine Leere steht über den beiden Spielen mit zwei Leeren**,
anders als bei der Schwarzwaldmeisterschaft.

| Stufe | Spiel | Faktor | Tausch |
|---|---|---|---|
| 1 | Cego | 1 | 2 Handkarten behalten, Leger aufnehmen, 1 Karte drücken |
| 2 | Halbe | 2 | 1 Leere (oder Bild) offen legen, 1 Karte behalten, Leger aufnehmen, 1 Karte aus dem Leger drücken |
| 3 | Eine | 3 | 1 Karte behalten, Leger aufnehmen |
| 4 | zwei Leere | 4 | 2 Leere **einer** Farbe offen legen, Leger aufnehmen, 1 beliebige Karte des Legers drücken |
| 5 | zwei verschiedene Leere | 5 | 2 Leere verschiedener Farben offen legen, Leger aufnehmen, 1 beliebige drücken |
| 6 | eine Leere | 6 | 1 Leere offen legen, Leger aufnehmen |
| 7 | Geiß | 7 | die Geiß behalten, Leger aufnehmen |

Die übrigen Handkarten werden weggelegt. Ab „zwei Leere“ sind keine Bilder als Ersatz erlaubt. SW.
Beim Drücken gilt bei zwei Leeren kein Trumpfzwang. SW, CD

## Spielen

- Der Spielmacher spielt aus, beim Räuber Vorhand. SWM, FA
- Farbe (auch Trumpf) muss bedient werden. Wer nicht bedienen kann, muss trumpfen. Sonst darf er
  abwerfen. Es besteht **kein Stichzwang** (man muss nicht übertrumpfen). SWM
- Der höchste Trumpf gewinnt, sonst die höchste Karte der angespielten Farbe.
- Offen gelegte Karten eröffnen das Spiel und **stechen nie**. SW, SWM
- Bei zwei offenen Karten spielt der Spielmacher sie in Stich 1 und 2 aus. Den dritten Stich eröffnet, wer
  von beiden Stichen die höhere Karte hatte; bei Gleichstand gilt Kreuz > Pik > Herz > Karo. PG
- Die Ulti-Karte bleibt bis zum letzten Stich zurück, solange eine andere Karte erlaubt ist (?).
- Weggelegte Stiche darf man bis zum dritten Stich ansehen, den letzten immer. SW

## Abrechnen

Gewertet wird je Gegenspieler: Gewinnt der Spielmacher, bekommt er den Wert von jedem der drei, verliert er,
zahlt er ihn an jeden. SW („pro Mann“)

**Fach** = Stufen zu 5 Punkten, gemessen an den Punkten der unterlegenen Seite. SWM

| Punkte | 39–35 | 34–30 | 29–25 | 24–20 | 19–15 | 14–10 | 9–0 | kein Stich |
|---|---|---|---|---|---|---|---|---|
| Fach | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |

**Spielwert** = Fach × 5 × Faktor, auf volle 10 aufgerundet. SW, SWM.
Beispiele: Halbe mit 34 verloren = 2 × 5 × 2 = 20. Eine mit 41 gewonnen = 15, gerundet 20.

- **Kein Stich** („Berg“ bzw. „Durch“): 8 Fach, also 40 × Faktor. SW, SWM. Dass 0–4 Punkte mit Stich noch
  7 Fach sind, ist eine Festlegung (?).
- **Gegensolo**: Faktor + 1. SWM
- **Solo**: gewonnen Faktor 2, verloren Faktor 1. SWM
- **Solo-Ulti**: Das Solo wird normal gewertet, dazu kommen 50 (1er), 30 (2er) oder 20 (3er). SW.
  Ein misslungener Ulti kostet ebenso viel (?).
- **Sonderspiele**: fester Wert laut Tabelle.

### Räuber

Jeder gegen jeden, ohne Regel. Der Leger bleibt liegen. Wer die meisten Punkte hat, verliert 30 je Gegner. SW

- Der Ansager verliert doppelt, auch wenn er nur gleichauf ist. SW
- Jungfrau (jemand macht keinen Stich): doppelter Wert. SW
- Gleichstand zweier anderer: **jeder Verlierer zahlt an jeden Nichtverlierer**, je Verlierer also −60.
  So lese ich „jeder erhält −60 P. Minuspunkte“ im Blatt (?).

### Verstöße

Nicht bedient, falsch verlegt oder Karten nicht gezählt: nach dem Umdrehen des ersten Stichs wird ein
„Durch“ geschrieben. SW. Die Engine lässt ungültige Züge gar nicht erst zu.

## Excel und Recherche

`docs/input/cego_defintitionen.xlsx` bleibt unverändert und ist die Kartendefinition (IDs, Namen, Werte,
`bei3out`); ein Test prüft die Engine dagegen. Bei Widersprüchen gilt die Recherche:

| Excel | gilt |
|---|---|
| Die IDs ordnen Karo 4 über Karo 1 | Die ID ist nur Anzeigereihenfolge; gestochen wird mit der 1 |
| Das Wertungsblatt gibt für 40–43 Punkte 0 Fach | 40–44 Punkte sind 1 Fach |

## Offen: bitte am Tisch klären

1. Sind 2er- und 3er-Ulti wirklich der **letzte** Stich? (In Bernau ist es der vorletzte bzw. drittletzte.)
2. Räuber-Gleichstand: Stimmt die Lesart „−60 je Verlierer“, auch bei Jungfrau?
3. Kostet ein misslungener Ulti genauso viel, wie er bringt? Muss die Ulti-Karte zurückgehalten werden?
4. Wie überbieten sich Bettel, Piccolo und die Mord-Spiele? Darf man sie noch nach dem „Cego“ anmelden?
   (SWM erlaubt das; die Engine fragt sie in einer Runde vorher ab.)
5. Darf man bei der Halbe die offene Leere zurücknehmen, wenn man eine höhere Karte findet? (SWM erlaubt
   es; die Engine nicht.)
6. CD nennt einen Ulti „aus der 2. Hand“: Gibt es einen Ulti auch ohne Solo?
7. Was passiert, wenn keine Karte eines Stichs stechen kann? Die Engine gibt ihn dem Nächsten nach dem
   Ausspieler.
