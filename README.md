# DefesaCerta — Gerador de Recurso de Multa de Trânsito (PWA)

Aplicativo **PWA mobile-first** com visual nativo, navegação inferior (nav bar mobile), login em duas etapas, isolamento total de contas em SQLite, painel administrativo, webhook de checkout, **Web Push real (VAPID)** 3×/dia via backend e gerador completo de **Defesa Prévia, Recurso à JARI e Indicação de Condutor** em **PDF pronto para protocolar (`pdf-lib`)** com anexos comprimidos.

## Principais Funcionalidades

- **Instalação obrigatória do PWA (iOS e Android)**: bloqueia a tela de login até que o app seja instalado e aberto em modo `standalone`.
- **Login em 2 etapas (sem cadastro público)**:
  1. Usuário digita apenas o e-mail.
  2. Se for primeiro acesso (veio do webhook sem senha), solicita criação de senha com confirmação. Caso contrário, solicita a senha.
- **Isolamento absoluto entre contas**: sessões armazenadas em SQLite via cookie `HttpOnly` (`SameSite=Lax`), **sem** armazenar dados de conta ou tokens em `localStorage`/`sessionStorage`. Toda consulta/alteração no backend é filtrada por `user_id`.
- **Banco SQLite simples** (`data/app.db` / configurável via `DB_PATH`).
- **Painel Admin**:
  - Definido via variáveis `ADMIN_EMAIL` e `ADMIN_PASSWORD`.
  - Lista todos os usuários, planos, vencimentos, status, quantidade de recursos e logs de webhook.
  - Edição completa do usuário (nome, telefone, plano, período, status, vencimento), reset de senha (força novo primeiro acesso), reset do tutorial interativo e disparo manual de lote push.
- **Webhook de Checkout** (`POST /api/webhook/checkout`):
  - Recebe o JSON de pagamento e cria/renova o assinante automaticamente.
  - Suporta `monthly` (mensal), `quarterly` (trimestral), `annual` (anual) e `lifetime` (vitalício).
  - Calcula o vencimento preservando o **mesmo dia do mês** (ex.: `21/12/2026` → `21/01/2027`).
  - Se o período não vier no JSON, cadastra automaticamente como **vitalício**.
- **Web Push real (VAPID) + Cron 3×/dia**:
  - Agendado às `09:00`, `14:00` e `19:00` (`America/Sao_Paulo`).
  - Envia alertas de vencimento/renovação e prazos de multa mesmo com o celular bloqueado e app fechado.
  - Usa ícone de status monocromático **96×96 PNG32** (silhueta branca em fundo transparente) em `public/icons/badge-96x96.png`.
- **Tutorial Interativo (Product Tour)**: exibido automaticamente no primeiro login de contas novas e também na conta admin para testes.
- **Gerador de Recursos de Multa (`pdf-lib`)**:
  - Formulário guiado por tipo de infração (erro de placa/local, sinalização ruim, atraso na expedição > 30 dias, indicação de condutor, radar sem aferição e outra nulidade).
  - Templates jurídicos estruturados em JSON (`src/data/legalTemplates.json`).
  - Compressão automática de fotos/comprovantes no navegador antes de embutir no PDF.
  - Geração de PDF A4 pronto para protocolar com checklist final.

## Variáveis de Ambiente (EasyPanel)

Configure no serviço no EasyPanel (**porta 80**):

```env
PORT=80
DB_PATH=/app/data/app.db
ADMIN_EMAIL=seu-admin@dominio.com
ADMIN_PASSWORD=SuaSenhaForteAqui123!
WEBHOOK_SECRET=opcional-segredo-do-webhook
VAPID_PUBLIC_KEY=BGgQinWQf6stBa2qi9zqClOxfEX8IyGi_2W_3meolC0StGb0C9Hp-jQ_ye9Hbty5_OjpI6wBEQwl1rLXSWEQesc
VAPID_PRIVATE_KEY=FNlaLBWWbFU5Xg4tnu7GrHr7S-PVfx4dzZmCJ2yn8ks
VAPID_SUBJECT=mailto:contato@defesacerta.com.br
TZ=America/Sao_Paulo
```

> **Dica EasyPanel:** Monte um **Volume Persistente** apontando para `/app/data` para preservar o banco SQLite entre deploys.

## Endpoint de Webhook

```
POST https://seu-dominio.com/api/webhook/checkout
Content-Type: application/json
```

Se definir `WEBHOOK_SECRET`, envie o header `x-webhook-secret: <seu-segredo>` (ou query `?secret=<seu-segredo>`).

## Desenvolvimento Local

```bash
npm install
npm run build
PORT=8080 ADMIN_EMAIL=admin@teste.com ADMIN_PASSWORD=123456 npm start
```
