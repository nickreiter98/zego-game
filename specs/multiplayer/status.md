# multiplayer: status

- Phase: Etappen 1–3 gemergt (PR #6, #7, #8); Etappe 4 (Historie, Rangliste) im Pull Request. Noch offen:
  `terraform apply` aus `main` nach eigenem OK
- Auftrag: alle Etappen bauen, selbst prüfen und mergen. Nach AWS nur aus `main` und erst nach eigenem OK
- Geprüft: `./test.sh`, `./test_docker.sh`, `./infra/test.sh`; `terraform plan` gegen das Konto (nur lesend):
  13 neu, Server und IP-Zuordnung werden ersetzt, IP und `cego`-Eintrag bleiben
- Nicht geprüft: `apply`, Start mit Volume, echter Mailversand, Snapshot, Wiederherstellung; zwei echte
  Browser gegeneinander (Lauf nicht freigegeben)
- Geänderte Prüfungen: `infra/test.sh` erlaubt jetzt genau die neuen Rollen und DNS-Einträge
- Typ: Backend und UI
- Basis: main nach PR #8, Branch: feat/ranking
- Test: `./test.sh && ./test_docker.sh && ./infra/test.sh`
- Freigegeben: Architektur, Revision 1
- Offen: Impressum-Angaben, Zweck der Anschrift, SES-Produktivzugang (siehe spec.md)
- Risiken: Rechtsseiten mit Platzhaltern wären nach einem Deployment öffentlich; Registrierung bleibt zu
