# Heads Up: Even Realities Hackathon (DoraHacks) — regras oficiais

Fonte: https://dorahacks.io/hackathon/even-realities/detail e /buidl, lidas em 23/11/2026 ~19:10 BRT (UTC-3).
Docs técnicos: https://hub.evenrealities.com/docs (simulador 0.9.x, SDK 0.0.14+), templates https://github.com/even-realities/evenhub-templates.

## Datas
- Inscrição desde 18/11; build de 23/11 a 29/11/2026.
- **Prazo de envio: 29/11/2026 16:59 BRT** (23:59 Dubai, GMT+4; 19:59 UTC).
- Julgamento 30/11–01/12; finalistas anunciados. Demo Day 03/12 14:00–18:00 Dubai (07:00–11:00 BRT), Daos Hub; finalista pode demonstrar REMOTO.
- Página em 23/11: 442 hackers, 26 BUIDLs.

## Prêmios (US$ 10.000 em USDT, pagos em USDT na rede TON em até 7 dias após o Demo Day, sem KYC)
| Prêmio | Dinheiro | G2 |
|---|---|---|
| Grand Prize | US$ 2.000 | 2 pares |
| 1º de cada uma das 4 trilhas | US$ 1.250 | 1–2 pares |
| 2º de cada trilha | US$ 375 | |
| Best Telegram integration | US$ 1.000 | |
| Community Partner Award | até US$ 500 (para a comunidade) | |
- Um projeto leva só UM prêmio em dinheiro (o maior); o próximo sobe.
- Finalistas: pitch fast-track para TVM Ventures e VCs parceiros, slot no Demo Day, merch.
- Comunidade: campo "How did you hear about this hackathon?".

## Trilhas (uma principal; segunda opcional se o fluxo realmente ligar apps de duas trilhas)
1. Messaging & News — Telegram, Discord, Slack.
2. Crypto & DeFi — Gram Wallet, Polymarket, Hyperliquid, Trust Wallet.
3. Exchanges & Stocks — Binance, OKX, Bybit, Coinbase, Interactive Brokers.
4. **AI Assistants & Work — Claude, ChatGPT, OpenRouter, Notion, Google Workspace (Gmail, Calendar, Drive)**. Exemplos oficiais: brief curto antes da próxima reunião; limpar a caixa em 30 s ou responder com base nas próprias notas; responder e-mail, adicionar tarefa ou mover reunião por voz.
- Especial: Best Telegram integration (qualquer trilha).
- A integração principal tem que ser nos apps da trilha; ferramentas extras (LLM, STT) são livres.

## O que enviar
- **Repositório PÚBLICO no GitHub/GitLab** com README de setup (obrigatório).
- **Vídeo demo de até 3 min**, no simulador ou no G2 (obrigatório).
- Descrição curta: problema, para quem, como funciona, trilha.
- Opcional: até 5 feature requests das APIs usadas; build `.ehpk` empacotado.

## Regras
- Times de 1 a 4, qualquer país; uma equipe por pessoa; até 2 projetos por time (recomendam focar em 1).
- Construir durante o hackathon; libs open-source e APIs existentes permitidas; **dizer no README o que existia antes de 23/11**.
- Segurança de dinheiro: testnet, paper ou read-only; não custodiar fundos; sem conselho financeiro; **nunca commitar chave ou segredo**.
- Respeitar termos dos serviços e a privacidade das pessoas cujas mensagens aparecem.
- Enviar nesta página antes do prazo. Podem desclassificar quem quebrar regras ou os termos da DoraHacks.

## Julgamento
1. Utilidade no G2 — 30% (momento real do dia a dia, de relance, mãos livres).
2. Read and write — 25% (agir rápido: frase curta, um toque ou o anel; defaults inteligentes ou rascunho de IA em vez de ditado longo).
3. Execução técnica — 20% (ponta a ponta, confiável, código limpo).
4. UX de display e voz — 15% (claro em 576×288 monocromático, natural por voz).
5. Potencial de negócio e segurança — 10% (usuários e demanda reais, cuidado com dados e dinheiro).
Jurados: Even Realities, TVM Ventures, fundos parceiros, patrocinadores, Daos Hub.

## Limites técnicos (página + docs)
- Display verde monocromático 576×288; entrada: microfone, toques nas hastes, anel R1; sem câmera nem alto-falante.
- App = web app (HTML/TS) num WebView dentro do Even Realities App, falando com o G2 via Bluetooth pelo Even Hub SDK.
- Um app na tela por vez; sem notificações de outros apps; STT por conta própria (PCM 16 kHz s16le mono); chamadas externas na whitelist do `app.json` + CORS, via backend próprio, sem chave no app; login Google NÃO funciona no WebView (usar página de login separada ou código de pareamento).
- QA: duplo toque na raiz deve abrir o diálogo de saída do sistema (`shutDownPageContainer(1)`).
- Simulador: `evenhub-simulator <url> --automation-port 9898` com /api/screenshot/glasses, /api/console, /api/input (up, down, click, double_click, long_press, long_press_release, context_menu).

## BUIDLs já enviados (24 de 26 visíveis em 23/11 ~19:10 BRT)
- Messaging & News: 13 (quase todos "triagem de Telegram + resposta por IA": Glance, TapBack, GlanceReply, Glance Desk, Heads Up, TG Glance, Balas Kilat, Heads-Up Digest, OpticSentry, Kerbcue, GlanceAlert, HeadsUp Pulse, GlanceDesk).
- Crypto & DeFi: 9 (Glass Wallet, GlanceFi, CoinGlance, PerpWatch, GlanceMarkets, PolyGlance, CryptoGlance, LensFi, PaperPoly).
- Exchanges & Stocks: 2 (TickGlance, Binance Session).
- **AI Assistants & Work: 0.** Lacuna clara.
