# Assistente – versione senza server

Pagina statica: il telefono chiama direttamente l'API di Anthropic. Agenda, memo e chiave API restano nel browser (localStorage).

- Va pubblicata così com'è su un servizio di pagine statiche con HTTPS.
- Usa una chiave API dedicata, con un tetto di spesa basso. Non scriverla mai nei file.
- Se il telefono rifiuta una richiesta, il fallback automatico di Anthropic (`fallbacks: "default"`) la passa a un altro modello.
- Da verificare sul telefono: chiave vera, voce, sveglia e timer.

Prova locale: `python -m http.server 8765 --bind 127.0.0.1 --directory assistente/telefono`
