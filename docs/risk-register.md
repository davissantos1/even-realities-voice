# Registro de riscos e conformidade

Última revisão: 2026-11-24
Dono: Davi (decisões de produto, publicação e conformidade); mantenedor (controles técnicos)

Triagem de `docs/protocolo/03_Riscos_Regulatorios.md` respondida em: 2026-11-24. A triagem identifica itens aplicáveis, mas a verificação de fontes primárias legais e termos continua pendente antes de OAuth real, publicação ou envio à competição.

## Inventário de dados pessoais (LGPD)

| Dado | Titular | Finalidade | Base legal | Onde fica | Quem acessa | Retenção | Operador/exterior |
|---|---|---|---|---|---|---|---|
| Dados fictícios `example.com` do provider demo | Personagens fictícios | Smoke e demonstração | Não se aplica a pessoas reais | Fixtures versionadas | Desenvolvedores | Enquanto fixtures forem úteis | Não identificado |
| Token OAuth, e-mails, agenda e participantes (apenas se provider Google for habilitado) | Usuário da conta e contatos da agenda/e-mail | Leitura e ações explicitamente confirmadas | A definir pelo controlador antes do uso real; não inferida aqui | Token em `var/`; dados transitam em memória | Usuário e backend local | Política e descarte ainda não implementados/validados | Google; localização/termos a confirmar nas fontes primárias |
| Áudio PCM e transcrição (se STT for executado) | Pessoa que fala | Converter fala em intenção | A definir antes de coletar fala real | PCM transitório via HTTP local; não persistido pela aplicação | Usuário e worker local | Memória/processo durante requisição; não medido por varredura de sistema | faster-whisper/modelo baixado localmente; sem operador externo previsto |

## Riscos

| ID | Categoria | Descrição | Prob. | Impacto | Severidade | Mitigação | Dono | Status | Fonte e data |
|---|---|---|---|---|---|---|---|---|---|
| R1 | Privacidade / LGPD | Habilitar Google pode tratar mensagens, agenda, nomes e e-mails de terceiros; base legal, transparência, retenção e direitos não foram definidos | M | A | Alta | Manter demo fictícia; antes de OAuth real, revisar fonte legal primária e termos Google, definir finalidade/base, minimização, retenção e atendimento a titulares | Davi | ABERTO — bloqueia uso real | `docs/protocolo/03_Riscos_Regulatorios.md`; fontes primárias pendentes em 2026-11-24 |
| R2 | Segurança | Comprometimento local do backend/token pode permitir leitura ou escrita na conta pareada | B | A | Alta | Backend loopback, confirmação antes de escrita, token fora do Git; falta teste real de OAuth, revogação e descarte | Mantenedor / Davi | MITIGADO PARCIALMENTE — validação externa pendente | Testes em `server/test/google.test.mjs`, 2026-11-24 |
| R3 | Qualidade / IA e voz | STT pode interpretar comando incorretamente ou exceder latência aceitável | M | M | Média | Falhar fechado em intenção ambígua, exibir CONFIRM; medir 20 falas humanas e p50/p95 antes de alegar eficácia | Davi | ABERTO — avaliação humana pendente | Plano da competição `PLANO.md`, conferido em 2026-11-24 |
| R4 | Competição / ToS / licença | Elegibilidade, termos, licença de entrega e aceitação de regras não foram confirmados nesta sessão | M | A | Alta | Não inscrever nem aceitar termos; Davi deve verificar regras oficiais e registrar decisão antes de qualquer envio | Davi | ABERTO — portão humano | `REGRAS_OFICIAIS.md`; página oficial listada em `AGENTS.md`, leitura prévia indicada em 2026-11-23 |
| R5 | ANATEL / hardware | Não há teste ou instalação de hardware próprio; integração com Even G2 físico não foi validada | B | B | Baixa | Não alegar conformidade/hardware testado; usar simulador e consultar regra oficial se escopo de rádio próprio surgir | Davi | MONITORAR — fora do escopo atual | Triagem `docs/protocolo/03_Riscos_Regulatorios.md`, 2026-11-24 |
| R6 | Propriedade intelectual / licença | Dependências e modelo precisam manter licenças/termos compatíveis com demonstração e eventual publicação | B | M | Média | Preservar avisos de licença e revisar dependências/modelo antes de publicar; publicação permanece portão humano | Davi | ABERTO — revisar antes de publicação | `app/package-lock.json`, docs oficiais do SDK e termos do modelo pendentes de conferência |

## Limites desta triagem

Este registro é triagem técnica, não parecer jurídico. Bases legais, prazos legais, transferências internacionais e termos de terceiros permanecem não confirmados. Nenhuma conclusão de conformidade é declarada.
