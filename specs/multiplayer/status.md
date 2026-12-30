# multiplayer: status

- Phase: Etappen 1 (PR #6) und 2 (PR #7) gemergt; Etappe 3 (Mehrspieler) im Pull Request
- Auftrag: alle Etappen bauen, selbst prüfen und mergen. Nach AWS nur aus `main` und erst nach eigenem OK
- Geprüft: `./test.sh`, `./test_docker.sh`, `./infra/test.sh`; `terraform plan` gegen das Konto (nur lesend):
  13 neu, Server und IP-Zuordnung werden ersetzt, IP und `cego`-Eintrag bleiben
- Nicht geprüft: `apply`, Start mit Volume, echter Mailversand, Snapshot, Wiederherstellung; zwei echte
  Browser gegeneinander (Lauf nicht freigegeben)
- Geänderte Prüfungen: `infra/test.sh` erlaubt jetzt genau die neuen Rollen und DNS-Einträge
- Typ: Backend und UI
- Basis: 14890b5 (main), Branch: feat/tables
- Test: `./test.sh && ./test_docker.sh && ./infra/test.sh`
- Freigegeben: Architektur, Revision 1
- Offen: Impressum-Angaben, Zweck der Anschrift, SES-Produktivzugang (siehe spec.md)
- Risiken: Rechtsseiten mit Platzhaltern wären nach einem Deployment öffentlich; Registrierung bleibt zu
