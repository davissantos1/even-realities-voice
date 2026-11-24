MELHOR_SCORE: smoke simulador PASSOU 11/11 + testes Google/pairing 4/4 + build OK (23/11/2026)
PROXIMO_PASSO: iniciar D2 com IA estruturada, escrita Google confirmada e janela de desfazer

# STATUS — NextUp (Even Realities Heads Up)
- D1 concluído parcialmente: provider Google com leitura Calendar/Gmail, OAuth `/pair` e código temporário de seis dígitos exibido no app e validado no navegador; status de vínculo consultável pelo app. Token segue apenas no backend em `var/` com modo 0600.
- D1 validado com respostas mockadas oficiais: `node --test server/test/*.test.mjs` — 4/4. `npm run build` — OK. `npm run smoke` — 11/11, PASSOU. OAuth real segue sem credenciais e não foi exercitado.
- Corrigido o roteiro de smoke em sessão anterior; esta execução atualizou screenshots/REPORT do simulador.
- Tentado: pareamento em duas pontas (código app→browser), expiração em 10 min e confirmação pelo app; teste não usa credencial real.
- Limitação: `plano-forja_DoraHacks_EvenRealities.md` não existe no diretório de validação indicado; ordem técnica seguida de `PLANO.md`.
- Próximo passo concreto: D2 — brief e três rascunhos em JSON estrito com fallback, ações Gmail/Calendar reais atrás de CONFIRM e desfazer por 5 s; cobrir com mocks.
