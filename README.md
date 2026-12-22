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
`/api/mobile/cartoes`, `/api/mobile/membros` (Trazer clientes), `/api/membros/busca`, `/api/membros/:id/carimbo` e
`/api/publico/:slug/cadastro`: se elas mudarem lá, ajuste `app/lib/fidelicard.ts`.

## Lembretes no WhatsApp

O site faz `POST {"to":"55DDDNÚMERO","text":"..."}` em `WHATSAPP_URL`, com
`Authorization: Bearer $WHATSAPP_TOKEN`. Para outro formato, mude
`app/lib/whatsapp.ts`. O cron do servidor chama a cada 10 minutos:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3010/api/cron/lembretes
```

## Produção

O Pandora roda inteiro no servidor (Node, banco SQLite e fotos). O site público fica na
Vercel, que só repassa os acessos para `https://pandora.zap3stor.com.br`: na Vercel, o
"Root Directory" do projeto é `vercel/`. Se o endereço mudar, ajuste `vercel/vercel.json`
e `deploy/apache.conf`.

No servidor:

1. Código em `/opt/pandora/app`, dados em `/opt/pandora/dados` (fora do código, para um
   deploy nunca apagar o banco nem as fotos). No `.env`:
   `DATABASE_URL="file:/opt/pandora/dados/pandora.db"`, `FOTOS_DIR="/opt/pandora/dados/fotos"`,
   `AUTH_SECRET` e `CRON_SECRET` novos, e `APP_BASE_URL` com o endereço público (o da Vercel).
2. `npm ci && npm run db && npm run build`
3. `deploy/pandora.service` (systemd) e `deploy/apache.conf`, depois o HTTPS com certbot.
4. Cron: `deploy/backup.sh` uma vez por dia e a rota de lembretes a cada 10 minutos.
   Copie os backups também para outra máquina.

- `APP_BASE_URL` libera os formulários: se ele não for o endereço público, nada salva.
  Depois de mudar, gere o build de novo e reinicie.
- Se copiar por rsync, exclua `.env`, `data/`, `*.db` e também `*.db-wal`, `*.db-shm` e `*.db-journal`.
- Trocar `AUTH_SECRET` encerra as sessões e desconecta o Fidelicard.
