# DAVI_ACAO — Even Realities "Heads Up" (DoraHacks)
Prazo final do envio: **29/11/2026 16:59 BRT**. Nenhuma IA se inscreve, aceita termos, cria conta ou envia por você.

| Quando | O que só você faz |
|---|---|
| Até 24/11 | **Inscrever-se** em https://dorahacks.io/hackathon/even-realities (botão Register) e aceitar os termos. Time de 1 pessoa (ou adicionar alguém). |
| Até 25/11 (opcional, mas sobe a nota técnica) | **OAuth do Google** para a integração real: no Google Cloud Console, criar um projeto grátis, ativar Gmail API e Calendar API, tela de consentimento em modo *Testing* com a sua conta de teste e um OAuth Client tipo *Web* com redirect `http://localhost:8787/oauth/callback`. Exporte `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no seu terminal (nunca no repo). Recomendo uma **conta Google separada, com dados fictícios**, para o vídeo não mostrar e-mails reais. |
| Até 27/11 | Para o `.ehpk` funcionar no G2 fora do simulador, decidir e provisionar um backend HTTPS acessível, fornecer a URL e autorizar sua inclusão na whitelist de `app/app.json` e em `VITE_API_BASE`. O pacote atual usa `nextup.example.com` e não comprova integração real. Hospedagem/serviço deve ter custo avaliado antes da escolha. |
| Até 27/11 | Para concluir D3, falar 20 comandos curtos no simulador (10 late, 5 move, 5 reply) e registrar transcrição/intenção esperada e latência de fim da fala até CONFIRM. Não use silêncio como amostra nem dados de terceiros. |
| Opcional | Chave do OpenRouter (modelos grátis), se quiser usar no lugar do LLM local. Nada pago sem o seu OK. |
| Até 28/11 | **Autorizar o repositório PÚBLICO** no GitHub (a regra exige repo público com README), ex.: `davissantos1/nextup-g2`. Push só com o seu OK explícito. |
| 28/11 | Assistir e aprovar o **vídeo demo (até 3 min)**; subir no YouTube como *não listado* (ou onde preferir) e mandar o link. Inclua uma tomada ao vivo do botão Undo dentro da janela de 5 s; as capturas automatizadas só registram a ação concluída. |
| 29/11 até ~12:00 BRT | **Enviar o BUIDL** na página: nome NextUp, link do repo, link do vídeo, descrição (pronta em `SUBMISSAO.md`), trilha *AI Assistants & Work*, opcionalmente o `.ehpk` e as feature requests. No campo "How did you hear about this hackathon?", a comunidade que quiser citar. |
| Se for finalista | Demo Day **03/12, 07:00–11:00 BRT**, pode ser remoto. Prêmio pago em **USDT na rede TON** (sem KYC): você vai precisar de um endereço de carteira TON seu. |

Observação: quando o Codex roda o smoke, uma janelinha do simulador abre e fecha sozinha no seu desktop por ~15 s.

## Decisão pendente — hardening de segurança (28/11/2026)

Antes de conectar OAuth real ou backend HTTPS, decida se autoriza corrigir os três achados médios registrados na revisão focal ao fim de `STATUS_COMP.md`:

- SEC-15: deduplicar/limitar ações pendentes para impedir escrita repetida.
- SEC-17: backend exigir confirmação curta, vinculada ao payload e consumida uma vez, em vez de confiar apenas na tela CONFIRM.
- SEC-32: limitar chamadas LLM e concorrência de STT para proteger custo e CPU.

Para medir os critérios de execução e UX da rubrica além do simulador, também faltam: G2 físico, endpoint HTTPS acessível e uma conta Google fictícia. Para medir voz, forneça 20 comandos humanos (10 late, 5 move, 5 reply). Sem esses insumos, os respectivos resultados seguem `[NÃO MEDIDO]`.
