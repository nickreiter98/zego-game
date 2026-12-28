# Status: docker

- Phase: 9 Pull Request (main 37ad971 enthalten, alle Tests grün, unabhängig getestet)
- Typ: Backend / Betrieb
- Basis: 37ad971ffd4015424c49f9d8a81fd219c6d446a8
- Branch: feat/docker (Spike: spike/docker)
- Starten: docker compose up -d --build (vorher: colima start)
- Tests: ./test.sh && ./test_docker.sh
- Freigegebene Revision: 1
- Offen: –
- Risiken: öffentlicher Betrieb ohne Login und TLS
