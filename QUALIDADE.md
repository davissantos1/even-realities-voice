---
nivel: N3
tipo: hackathon
---
# Qualidade deste projeto

Ficha lida por `scripts/gate_check.py`. A linha `nivel:` acima define os gates. Protocolo completo em `docs/protocolo/`.

## Classificação (pior caso vence; em dúvida, sobe um nível)

| Pergunta | Resposta | Nível mínimo |
|---|---|---|
| Reversível? (site que se refaz = sim; envio, pagamento, publicação, hardware em campo = não) | Implementação local é reversível; envio/publicação/ações Google reais não são | N2 |
| Dinheiro, credencial, dado pessoal ou segurança física? | OAuth e dados pessoais são capacidade futura; nenhuma conta real validada nesta sessão | N3 |
| Quem usa? (só nós / um cliente / público ou terceiros) | Hackathon público se o Davi publicar; estado atual local/simulador | N2 |
| Custo de errar? (constrangimento / horas / contrato ou prêmio / risco físico ou legal) | E-mail/calendário incorreto pode afetar terceiros e elegibilidade/prêmio | N3 |

Nível escolhido: **N3**. Motivo: integrações planejadas podem acessar credenciais e dados pessoais e executar escritas externas; submissão/publicação tem consequências de competição.
Reduzir o nível exige decisão do Davi registrada aqui, com data.

## Responsáveis por etapa (uma IA diferente por etapa; ver docs/protocolo/01)

| Etapa | IA | Observação |
|---|---|---|
| Especificação e plano | Codex | Plano e critérios registrados em `PLANO.md` e `docs/spec.md` |
| Testes (vermelho) | Codex | Testes de regressão Node; registro por sessão em `STATUS_COMP.md` |
| Implementação | Codex | Código local; sem credenciais Google reais nesta validação |
| Revisão cruzada | agy | Parecer `docs/reviews/2026-11-24_pre-envio-24-11_agy.md`; pendências são explicitadas no gate |
| Segurança | skill `seguranca` | |

## Portões humanos (só o Davi)

Envio ao DoraHacks, publicação de repositório/backend, pagamento, inscrição e aceite de regras: somente Davi. Instalação em hardware físico permanece fora do trabalho atual.

Modelo adotado: Brain/Template 2.1.0 em 2026-11-24 (adoção em projeto existente)
