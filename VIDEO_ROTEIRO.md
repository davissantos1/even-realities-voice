# NextUp — roteiro do vídeo demo (até 3 min)

**Duração alvo:** 2min20s. **Captura:** simulador oficial Even Hub em 576×288, provider `demo`; usar apenas dados fictícios `example.com`. Gravar a tela do simulador e narração, sem mostrar terminal, credenciais ou contas reais.

| Tempo | Cena / tela | Narração e ação |
|---|---|---|
| 0:00–0:15 | Cartão NEXT (`sim_shots/01_home.png`) | “Your next meeting is in 12 minutes. NextUp puts the meeting, attendees, and a useful email brief on your glasses, so you can act without opening your phone.” |
| 0:15–0:35 | Aproximar o cartão e destacar brief e participantes | “The display is designed for a quick glance: one meeting, a short brief, and the next actions.” |
| 0:35–1:05 | Escolher “I'm 5 min late”; mostrar confirmação (`02_confirm_late.png`); confirmar, tocar em Undo imediatamente e mostrar “Action undone” | “If I’m running late, I choose a ready message and review it before confirming. I can still undo it during the five-second window.” |
| 1:05–1:20 | Voltar; navegar à Inbox (`05_inbox_focus.png`) | “For email, I move through one message at a time, with the sender and a short summary.” |
| 1:20–1:55 | Abrir mensagem e drafts (`06_mail1.png`); escolher reply; mostrar confirmação (`07_confirm_reply.png`); confirmar e mostrar resultado (`08_replied.png`) | “NextUp offers short reply drafts. I review the exact reply and recipient before confirming. The demo uses fictional messages; these actions run against the demo provider.” |
| 1:55–2:15 | Mostrar cartão de meeting e opção “Move +15 min”; apresentar tela de confirmação sem executar se não fizer parte do smoke | “The same confirmation flow is available before changing a meeting and updating its invitations. Every external write requires an explicit confirmation.” |
| 2:15–2:30 | Cartão final / título | “NextUp: your next meeting and inbox, at a glance. Built for Even Realities, AI Assistants & Work.” |

## Captura e edição

1. Executar `cd app && npm run smoke`; o caminho inclui Undo automatizado e valida `status=undone` no backend. Usar `sim_shots/REPORT.md` para reproduzir o fluxo e as imagens como referência.
2. Para a gravação, abrir o simulador interativo com `PROVIDER=demo`; percorrer as telas devagar, deixando cada confirmação legível por alguns segundos. Não usar o roteiro automatizado como se fosse uma gravação de fala.
3. Gravar narração em inglês, cortar pausas, manter resolução do simulador e duração abaixo de 3:00. Capture a tela de Undo numa interação ao vivo; `03_sent_late.png` mostra a conclusão da ação, não o desfazer. Legendas curtas podem reforçar “Review → Confirm → Undo”.
4. Antes de publicar, conferir duração, legibilidade em 576×288 e que não aparecem dados pessoais, URLs locais ou credenciais.

## Limites que devem ficar claros

- O fluxo visual demonstrado é o provider demo com dados fictícios; OAuth e escrita numa conta Google real não foram validados.
- A fala e o reconhecimento de voz ainda não têm bateria de precisão/latência concluída. Não alegar acurácia de voz no vídeo.
- O app foi exercitado no simulador oficial; hardware G2 físico não foi validado.
