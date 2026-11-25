# Especificação

Problema e usuários: pessoas que precisam consultar rapidamente a próxima reunião e responder a mensagens durante a rotina. NextUp apresenta cartões curtos em Even G2/simulador e pede confirmação explícita antes de qualquer escrita.

Restrições: hackathon Heads Up: Even Realities, prazo informado 2026-11-29 16:59 BRT; não enviar, inscrever, aceitar termos, publicar ou fazer login sem ação do Davi. Regras oficiais locais: `REGRAS_OFICIAIS.md`; URL de origem `https://dorahacks.io/hackathon/even-realities/detail` registrada em `AGENTS.md`, consultada em 2026-11-23. Dados de demonstração são fictícios. Provider Google permanece sem validação com conta real nesta sessão. Smoke deve usar simulador e LLM desligado.

## Critérios de aceite

| ID | Critério | Como verificar (comando) | Teste/evidência |
|---|---|---|---|
| A1 | Respostas e payloads Google oficiais são mapeados sem credenciais reais | `OMP_NUM_THREADS=4 node --test server/test/*.test.mjs` | Fixtures Calendar/Gmail em `server/test/google.test.mjs` |
| A2 | Toda escrita exige CONFIRM no fluxo de app; ação pendente pode ser desfeita por 5 s | `cd app && OMP_NUM_THREADS=4 npm run smoke` | Smoke do simulador cobre confirmação e Undo; não valida envio Google real |
| A3 | Entrada de ação rejeita tipo/campos fora dos limites e corpo acima de 10 KB | `OMP_NUM_THREADS=4 node --test server/test/*.test.mjs` | Testes de validação e limite do endpoint Undo |
| A4 | Parser aceita frases suportadas e falha fechado em negação/ambiguidade | `OMP_NUM_THREADS=4 node --test server/test/*.test.mjs` | Casos late/move/reply e adversariais; não mede reconhecimento STT |
| A5 | Build de app e pacote configurável executam com URL HTTPS informada | `cd app && OMP_NUM_THREADS=4 npm run build`; `NEXTUP_API_URL=https://nextup.example.com OMP_NUM_THREADS=4 npm run pack` | Valida empacotamento apenas; domínio reservado não comprova backend real |
| A6 | Avaliação D3 atinge pelo menos 90% de intenção correta em 20 falas reais e latência release→CONFIRM p95 ≤ 3 s | Protocolo: 10 late, 5 move, 5 reply, registrar esperado/resultado/latência | `[NÃO MEDIDO]` — depende de endpoint HTTPS e falas humanas do Davi |

## Fora de escopo / portões

- OAuth e escrita Google reais, teste no G2 físico, publicação de backend/repositório, aceite de regras e envio ao hackathon.
- Conformidade legal, base legal LGPD, certificação de hardware ou segurança de serviço hospedado não são inferidas por mocks.
- O Davi controla inscrição, aceites, publicação, credenciais reais e envio.
