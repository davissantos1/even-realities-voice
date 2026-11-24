---
nivel: N3
tipo: competicao
---
# Qualidade deste projeto

Ficha lida por `scripts/gate_check.py`. A linha `nivel:` acima define os gates. Protocolo completo em `docs/protocolo/`.

## Classificação (pior caso vence; em dúvida, sobe um nível)

| Pergunta | Resposta | Nível mínimo |
|---|---|---|
| Reversível? (site que se refaz = sim; envio, pagamento, publicação, hardware em campo = não) | <preencher> | N0 / N2 |
| Dinheiro, credencial, dado pessoal ou segurança física? | <preencher> | N2 / N3 |
| Quem usa? (só nós / um cliente / público ou terceiros) | <preencher> | N1 / N2 / N2 |
| Custo de errar? (constrangimento / horas / contrato ou prêmio / risco físico ou legal) | <preencher> | N0 / N1 / N3 / N3 |

Nível escolhido: **N3**. Motivo: <preencher>
Reduzir o nível exige decisão do Davi registrada aqui, com data.

## Responsáveis por etapa (uma IA diferente por etapa; ver docs/protocolo/01)

| Etapa | IA | Observação |
|---|---|---|
| Especificação e plano | <modelo de ponta> | |
| Testes (vermelho) | <preencher> | |
| Implementação | <preencher> | |
| Revisão cruzada | <família diferente da implementação> | |
| Segurança | skill `seguranca` | |

## Portões humanos (só o Davi)

Envio, publicação, pagamento, instalação em veículo, inscrição, aceite de regras: <listar os que se aplicam>

Modelo adotado: Brain/Template 2.1.0 em 2026-11-24 (adoção em projeto existente)
