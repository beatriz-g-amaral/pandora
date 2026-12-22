# Pandora

Visual: `app/globals.css` (cores e fontes) e `public/` (céu e lua). O medidor de unha
fica em `/painel/clientes/[id]/unhas`; a foto não sai do aparelho, só as medidas são salvas.

Agenda online para quem atende com hora marcada: link público de agendamento,
equipe, clientes, financeiro, metas, materiais, pacotes, galeria, lembretes no
WhatsApp e cartão fidelidade pelo Fidelicard.

O nome do produto fica em `app/lib/marca.ts`.

## Rodar

```bash
npm install
cp .env.example .env   # preencha AUTH_SECRET
npm run db
npm run dev -- -p 3010
```

`npm test` roda os testes de horários e o de marcações simultâneas.

## Fidelicard

Defina `FIDELICARD_URL`. Cada negócio conecta a própria conta em Ajustes. A senha
não é guardada; o token fica cifrado e vale 30 dias (prazo do Fidelicard), depois
é preciso conectar de novo. A integração usa as rotas `/api/mobile/login`,
`/api/mobile/cartoes`, `/api/membros/busca`, `/api/membros/:id/carimbo` e
`/api/publico/:slug/cadastro`: se elas mudarem lá, ajuste `app/lib/fidelicard.ts`.

## Lembretes no WhatsApp

O site faz `POST {"to":"55DDDNÚMERO","text":"..."}` em `WHATSAPP_URL`, com
`Authorization: Bearer $WHATSAPP_TOKEN`. Para outro formato, mude
`app/lib/whatsapp.ts`. O cron do servidor chama a cada 10 minutos:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3010/api/cron/lembretes
```

## Produção

- O proxy precisa definir `X-Real-IP` (usado no limite de tentativas).
- Guarde `FOTOS_DIR` e o banco fora da pasta do deploy. No backup e no rsync do
  SQLite, trate juntos o `.db`, o `-wal`, o `-shm` e o `-journal`.
- Trocar `AUTH_SECRET` encerra as sessões e desconecta o Fidelicard.
