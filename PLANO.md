# PLANO — NextUp (Even Realities "Heads Up", DoraHacks) — 23/11/2026

## Ideia escolhida
**NextUp: sua próxima reunião e sua caixa de entrada, de relance, no Even G2.**
Trilha principal: **04 · AI Assistants & Work** (Google Calendar + Gmail; IA via OpenRouter ou LLM local).
- READ: um cartão só. "NEXT in 12 min · 14:30 / Design review / Lina, Omar, Priya · Room 4B / > brief de IA em 1–2 linhas tirado dos e-mails recentes com os participantes". Na caixa: um e-mail por cartão, com remetente, assunto e resumo de 1 linha.
- WRITE (um toque + confirmar): "I'm 5 min late" (e-mail para todos os participantes), "Move +15 min" (Calendar com convites atualizados), 3 respostas curtas rascunhadas pela IA, Archive e Skip. Por voz (segurar o toque): "move to 3pm", "reply: ...", "late 10".
- Segurança: toda escrita passa por tela CONFIRM; tokens e chaves só no backend; modo demo com dados fictícios; nada de mensagem real no vídeo.

## Por que vence
1. **Lacuna**: dos 24 BUIDLs visíveis em 23/11, 13 são triagem de Telegram, 9 são cripto, 2 são exchange e **0 estão na trilha AI Assistants & Work**. O 1º da trilha paga US$ 1.250, e um projeto sólido aí também concorre ao Grand Prize (US$ 2.000).
2. **Aderência literal à rubrica**: os exemplos oficiais da trilha 04 são exatamente "brief antes da próxima reunião", "limpar a caixa em 30 s" e "responder e-mail ou mover reunião por voz". Utilidade (30%) e read & write (25%) são o centro do produto: um toque em um default inteligente.
3. **Execução comprovável**: um smoke test automatizado no simulador oficial (automation API) roda o fluxo inteiro e salva screenshots, o que é evidência de "works end to end" (20%).
4. **Negócio e segurança (10%)**: público claro (quem vive de calendário: gestores, vendas, consultores), confirmação antes de enviar, sem custódia de dados no app.
- Trilha secundária (stretch, só se D1–D4 estiverem prontos): mandar o "late" também para um grupo do Telegram (bot), o que habilita a trilha Messaging e o prêmio Best Telegram. Não é prioridade, porque essa trilha está lotada.

## Escopo de 5 dias (uma entrega por dia; o smoke tem que continuar verde)
- **D1 (24/11) Google real**: provider `google` no backend. Login fora do WebView com uma página `/pair` no backend, OAuth do Google no navegador do celular ou PC e um código de 6 dígitos no óculos. Usa Calendar `events.list` (próximo evento) e Gmail `messages.list` (não lidos importantes) + threads recentes com os participantes. Tokens em `var/` (gitignored). Testes com respostas mockadas no formato oficial das APIs. Sem credencial do Davi, trabalha só com os mocks.
- **D2 (25/11) IA + escrita**: brief (≤ 90 chars) e 3 rascunhos (≤ 40 chars cada) em JSON estrito via endpoint OpenAI-compatível (OpenRouter ou Ollama local `qwen2.5:7b`), com fallback determinístico. Escrita real: Gmail `messages.send` na mesma thread, e-mail de atraso aos participantes, Calendar `events.patch` +15 com `sendUpdates=all`. Janela de 5 s para desfazer.
- **D3 (26/11) Voz**: long press abre `audioControl(true)`, o PCM 16 kHz vai para `/api/stt` (faster-whisper local, CPU, modelo base) e um parser de intenção leva à tela CONFIRM. Menu contextual com Refresh e About. Testes do parser.
- **D4 (27/11) UX + empacotamento**: hierarquia com `textColor`, auto-refresh a cada 60 s com o app aberto, estados vazios e de erro, "meeting started / join link", `.ehpk` via `evenhub pack`, README em inglês (setup em menos de 5 min, o que existia antes de 23/11, até 5 feature requests), gitleaks limpo.
- **D5 (28/11) Demo**: roteiro do vídeo de até 3 min (simulador com dados demo), descrição curta (problema, para quem, como funciona, trilha) e QA final. Manhã de 29/11: envio pelo Davi, com folga até as 16:59 BRT.

## Critério de pronto
- `npm run smoke` PASSA no simulador (fluxo home, late, inbox, reply, back e exit), com screenshots em `sim_shots/` e `REPORT.md`.
- O provider `google` funciona ponta a ponta numa conta de teste (se o Davi liberar o OAuth até 25/11). Caso contrário, os testes com mocks passam e o modo demo fica documentado.
- Toda escrita exige CONFIRM. Nenhuma chave no repo (gitleaks). README reproduzível do zero.
- Vídeo de até 3 min, descrição pronta e `DAVI_ACAO.md` atualizado com o que falta para ele enviar.

## Estado atual (23/11 ~19:30 BRT)
Esqueleto rodando no simulador 0.9.5 / SDK 0.0.16: backend demo, app com cartão + lista de ações, confirmação e smoke automatizado (11 passos, PASSOU).
