-- Agente di call: archivio delle attività (una riga per attività).
-- Tutta la configurazione (servizi, orari, voce, saluto, token Google) sta in "dati" (jsonb).
create table if not exists public.aziende (
  id         text primary key,
  token      text not null unique,          -- è il link segreto del cliente: /a/<token>
  numero     text not null default '',      -- numero Twilio dell'attività
  dati       jsonb not null,
  creata     timestamptz not null default now(),
  aggiornata timestamptz not null default now()
);

-- un numero Twilio può appartenere a una sola attività
create unique index if not exists aziende_numero_unico on public.aziende (numero) where numero <> '';

-- Sicurezza: RLS attiva e nessuna policy = nessun accesso dal browser con la chiave pubblica.
-- Solo il server (chiave service_role, mai nel browser) legge e scrive.
alter table public.aziende enable row level security;
