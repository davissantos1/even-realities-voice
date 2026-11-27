---
construtor: codex
revisor: gpt-6.1-terra
marco: refresh-retry
data: 2026-11-27
modo: revisão focal
---
# Revisão focal — retry Refresh

Revisão em 2026-11-26 BRT (2026-11-27 UTC). Revisor: GPT-6.1-terra, instância independente da implementação, mesma família GPT. Esta revisão não satisfaz o requisito N3 de revisor de outra família.

Resultado da reinspeção: **nenhum novo achado** no escopo examinado. Os três problemas abaixo foram corrigidos no diff revisado.

## Achados resolvidos

1. **Resposta tardia substituía a tela escolhida** — Médio. Ao iniciar Refresh e abrir Inbox antes da resposta, a Home retornava. O callback agora verifica se a tela de origem continua ativa (`app/src/main.ts:103`, `app/src/main.ts:313`). Teste Node cobre o menu contextual; a ação da lista usa a mesma verificação.
2. **Falha antiga sobrescrevia sucesso novo** — Médio. Respostas concorrentes fora de ordem alteravam `stateError`. `refresh()` agora aplica apenas o resultado da requisição mais recente (`app/src/main.ts:291`). Teste Node cobre falha antiga após sucesso novo.
3. **Resposta antiga impedia renderização do sucesso novo** — Médio. Ao terminar primeiro, uma resposta descartada redesenhava a tela e invalidava a referência da tentativa mais recente. `refresh()` informa se aplicou o resultado e os callbacks só redesenham quando aplicado. Teste Node cobre a resposta antiga chegando primeiro.

## Evidência e limites

`OMP_NUM_THREADS=2 TMPDIR="$PWD/.tmp" node --test app/test/connection-retry.test.mjs` em 2026-11-26: **4/4 passaram**. Os quatro casos cobrem recuperação simples, navegação durante resposta lenta, falha antiga após sucesso novo e resposta antiga antes do sucesso novo. `make test` inclui `app/test/*.test.mjs`, portanto os casos integram o comando de CI. A revisão usa bridge e rede simulados; não medi G2 físico, Google real ou smoke nesta reinspeção. Não realizei auditoria de segurança ou revisão completa do aplicativo.

## Rodada focal de segurança

Em 2026-11-26, apliquei a skill `seguranca` ao diff de `app/src/main.ts`, Bloco D (concorrência). **Sem achados abertos**: respostas obsoletas de `/api/state` não substituem o estado mais recente, e uma conclusão tardia não troca a tela escolhida pelo usuário; os quatro cenários de retry cobrem essas ordens. Os testes usam bridge e rede simulados e não verificam G2, OAuth ou efeitos em conta real. Esta rodada não é auditoria completa do repositório.
