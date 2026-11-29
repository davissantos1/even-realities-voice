# NextUp — descrição preparada para o BUIDL

**Nome:** NextUp  
**Tagline:** Your next meeting and inbox, at a glance.  
**Trilha:** AI Assistants & Work (Google Calendar + Gmail; AI-assisted briefs and replies)

## Problema

Profissionais alternam entre calendário e e-mail para se preparar para a próxima reunião e avisar participantes quando os planos mudam. No telefone, essas tarefas interrompem o que estão fazendo e exigem leitura e digitação longas.

## Para quem

Pessoas com agenda cheia que precisam consultar o próximo compromisso e agir rapidamente sobre mensagens relacionadas ao trabalho.

## Como funciona

NextUp mostra no Even G2 um cartão com a próxima reunião e um brief curto, ou uma mensagem por vez na caixa de entrada. A pessoa pode escolher uma resposta curta sugerida, avisar que está atrasada, mover uma reunião ou arquivar uma mensagem. Antes de qualquer escrita, o app mostra o conteúdo e pede confirmação; há uma janela de cinco segundos para desfazer a ação enfileirada. O modo demo usa dados fictícios. A integração Google é configurável pelo backend e mantém tokens fora do app.

## Evidências e limites conhecidos

- Build TypeScript/Vite e empacotamento `.ehpk` disponíveis no projeto.
- Smoke automatizado no simulador oficial: 14/14 passos, sem erros no console; percorre Undo na interface e confirma `status=undone` no backend, além de confirmação e conclusão das ações demo de atraso e reply (`sim_shots/REPORT.md`).
- Testes do backend cobrem formatos de API com mocks; não houve OAuth ou escrita real em conta Google.
- Captura de voz e STT local estão implementados, mas não há ainda avaliação com 20 falas reais nem métrica de precisão/latência.
- Validado no simulador, sem teste em hardware G2 físico.

**Código:** https://github.com/davissantos1/even-realities-voice  
**Vídeo (≤3 min):** arquivo `demo/NextUp_demo.mp4` (1m35s, no repo); subir no YouTube como não listado e colar o link  
**Feature requests:** ver `app/README.md` (cinco itens).
