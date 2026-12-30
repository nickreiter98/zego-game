# multiplayer: status

- Phase: Etappe 1 (Konten), Pull Request offen: https://github.com/nickreiter98/zego-game/pull/6 (main 63fa89d enthalten)
- Geprüft: `./test.sh`, `./test_docker.sh` (Ports 8080/8443), `./infra/test.sh`; Konten-Ablauf im Browser
  (Desktop und 390 px)
- Geändert an Bestehendem: Startseiten-Test erwartet jetzt auch Konto, Impressum, Datenschutz
- Typ: Backend und UI
- Basis: 7e534c2 (main), Branch: worktree-user-registration
- Test: `./test.sh && ./test_docker.sh && ./infra/test.sh`
- Freigegeben: Architektur, Revision 1
- Offen: Impressum-Angaben, Zweck der Anschrift, SES-Produktivzugang (siehe spec.md)
- Risiken: vor Etappe 2 kein `infra/deploy.sh` mit offener Registrierung; im Container ist sie `off`
