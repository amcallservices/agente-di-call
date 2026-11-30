# Agente di call

Receptionist AI telefonico generico (OpenAI Realtime + Twilio) configurabile da pannello per studi medici, parrucchieri, ristoranti, officine, palestre, agenzie immobiliari, call center e altre attività. Gli appuntamenti vanno sul Google Calendar del cliente.

- `/admin`: l'amministratore crea le attività (nome, tipo, numero Twilio) e dà a ogni cliente il suo link.
- `/a/<token>`: il cliente imposta servizi, orari, voce, saluto e collega Google Calendar.
- Webhook Twilio (POST): `URL_PUBBLICO/twilio/<SEGRETO>/voce`.

Avvio: `cp .env.example .env`, compila, `npm install`, `npm start`. Prove: `npm test`.

Nota: il server tiene WebSocket aperti per tutta la chiamata, quindi serve un hosting sempre acceso (Railway, Render, Fly, VPS), non le funzioni serverless di Vercel.
