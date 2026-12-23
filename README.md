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

## WhatsApp (Zap3stor)

Defina `ZAP3STOR_URL` (e `ZAP3STOR_HOSTS` para empresas em outro servidor). Cada negócio
conecta a própria conta em Ajustes, e as mensagens saem do número dele: horário marcado e lembrete para a
cliente, horário novo e cancelado para a profissional. A API de lá pede usuário e senha em toda chamada,
por isso a senha fica no banco, cifrada com `AUTH_SECRET`. Rotas usadas: `login`, `departments`,
`newwhatsappchat` e `addmsgadmin`, em `app/lib/zap3stor.ts`.

Sem Zap3stor conectado, o site usa `WHATSAPP_URL`, se houver: `POST {"to":"55DDDNÚMERO","text":"..."}`
com `Authorization: Bearer $WHATSAPP_TOKEN`.

Os lembretes dependem do cron do servidor, a cada 10 minutos:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3310/api/cron/lembretes
```

## Nova senha

O link de "Esqueci minha senha" vai por e-mail (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_DE`),
vale 1 hora e uma única vez; trocar a senha encerra as sessões abertas. Sem e-mail configurado, quem
cuida do servidor gera o link com o comando abaixo e entrega só à dona da conta:

```bash
node --env-file=.env deploy/link-senha.mjs email@dela.com
```

## Produção

Roda inteiro no servidor (telas, banco SQLite e fotos), pelo PM2, na porta 3310. O endereço
público repassa os acessos para essa porta. A Vercel é opcional: com o "Root Directory" em
`vercel/`, ela só repassa para o endereço em `vercel/vercel.json`.

- Código em `~/pandora`; banco, fotos e cópias em `~/pandora-dados`, fora do código.
- Primeira vez: `.env` com caminhos completos em `DATABASE_URL` e `FOTOS_DIR`, segredos novos e
  `APP_BASE_URL` com o endereço que as pessoas abrem. Depois `npm ci`, `npm run db`, `npm run build` e
  `pm2 start node_modules/next/dist/bin/next --name pandora -- start -p 3310`.
- Atualizar: `git pull --ff-only && npm ci && npm run db && npm run build && pm2 restart pandora`.
- Cópia diária no cron: `node --env-file=.env deploy/backup.mjs`. Leve as cópias também para outra máquina.
- Lembretes: chamar a rota do cron a cada 10 minutos.
- O proxy precisa definir `X-Real-IP` (usado no limite de tentativas).
- `APP_BASE_URL` libera os formulários: ao mudar, gere o build de novo e reinicie.
- Trocar `AUTH_SECRET` encerra as sessões e desconecta o Fidelicard e o Zap3stor.
