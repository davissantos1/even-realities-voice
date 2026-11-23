MELHOR_SCORE: smoke simulador PASSOU 11/11 passos + testes Google mockados 2/2 (23/11/2026)
PROXIMO_PASSO: completar pareamento de seis dígitos e testar provider Google com mocks HTTP

# STATUS — NextUp (Even Realities Heads Up)
- 23/11 Lume: esqueleto criado (app Vite+TS+SDK 0.0.16, backend Node sem deps, smoke via automation API do simulador 0.9.5). Ver PLANO.md.
- 23/11: iniciado D1. Backend `PROVIDER=google` agora tem `/pair`, OAuth state com validade de 10 min, troca/renovação de token guardada em `var/` (permissão 0600), leitura do próximo evento e mensagens não lidas, com mapper coberto por fixtures no formato Calendar/Gmail. Escopos atuais são somente leitura; integração OAuth real não exercitada por falta de credenciais. Falta o código de pareamento de seis dígitos do plano e testes HTTP do provider.
- Corrigido `app/package.json`: smoke apontava para `../scripts/sim_smoke.mjs`, arquivo inexistente; agora aponta para `scripts/sim_smoke.mjs` e passou 11/11 etapas no simulador. Testes: `cd app && node --test ../server/test/*.test.mjs` (2/2).
