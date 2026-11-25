# Modelo de ameaças

Última revisão: 2026-11-24

## Ativos

- Tokens OAuth Google e chave opcional do provedor LLM no processo backend.
- Dados de agenda, participantes e mensagens Gmail acessíveis ao provider `google`.
- Integridade de e-mails enviados, eventos alterados e mensagens arquivadas após confirmação.
- Disponibilidade do backend e do worker local de transcrição.
- Áudio PCM transitório enviado ao endpoint local de STT.

## Fronteiras de confiança e entradas externas

- Even G2/simulador e app: mensagens HTTP para backend Node; payloads são não confiáveis.
- Navegador de pareamento: código temporário e callback OAuth Google.
- Google Calendar/Gmail e endpoint OAuth: respostas e dados externos não confiáveis.
- Endpoint LLM compatível e worker faster-whisper: texto/modelos externos; saída LLM é validada como JSON e tem fallback.
- Arquivos locais `var/` e `.tmp/`: tokens e cache do modelo; ambos devem permanecer fora do Git.

## Abusos e ameaças (STRIDE resumido)

| ID | Ameaça | Ativo | Controle | Teste que prova |
|---|---|---|---|---|
| T1 | Origem web não autorizada tenta enfileirar uma escrita | Integridade de e-mail/agenda | Allowlist exata de `Origin`; backend ligado a 127.0.0.1 | `node --test server/test/*.test.mjs` cobre origem atacante com 403 |
| T2 | Conteúdo recebido injeta cabeçalhos MIME | Integridade e destinatários de e-mail | CR/LF rejeitado em destinatário, assunto e cabeçalhos | Teste `Gmail message headers reject CRLF injection...` |
| T3 | Ação malformada ou exagerada causa escrita indevida | Integridade | Validação backend de campos/faixas e limite de 10 KB | Testes `write actions reject...` e `undo rejects oversized...` |
| T4 | Transcrição interpretada erroneamente gera ação | Integridade de agenda/e-mail | Parser falha fechado para negação/ambiguidade; tela CONFIRM e janela Undo | Testes do parser e `queued action can be undone...`; reconhecimento humano não medido |
| T5 | Chave/token exposto no cliente ou Git | Credenciais Google/LLM | Segredos apenas no backend; `var/`, `.env*` ignorados; varredura histórica do gate | `python3 scripts/gate_check.py --full` verifica segredos no histórico |
| T6 | Serviço externo indisponível ou resposta inesperada | Disponibilidade e dados | Erros de API propagados; fallback determinístico para LLM; STT retorna erro | Testes mockados cobrem JSON LLM inválido; falha real de provedor não medida |

## Premissas e fora de escopo

- O padrão `PROVIDER=demo` usa dados fictícios. Não há evidência de OAuth, envio Gmail ou alteração Calendar reais.
- Não há backend HTTPS provisionado, teste em Even G2 físico ou avaliação de voz humana neste estado.
- O backend local é destinado a uso individual. Segurança de hospedagem pública, gestão multiusuário e resposta a incidentes em produção não foram validadas.
- Não se conclui base legal, conformidade LGPD/ANATEL ou aceitação dos termos da competição por esta revisão técnica; conferir fontes primárias antes de habilitar uso real ou publicar.
