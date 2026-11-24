# Smoke no simulador - 2026-11-24T01:40:14.570Z

Resultado: PASSOU (telas acesas >100 px, a última muda após o duplo toque na raiz, sem erro no console)

| passo | input | pixels acesos | esperado |
|---|---|---|---|
| 01_home | - | 6678 | next meeting card + 3 actions |
| 02_confirm_late | click | 4256 | confirm "5 min late" |
| 03_sent_late | click | 3278 | toast sent to 3 |
| 04_home_again | click | 6678 | home |
| 05_inbox_focus | - | 6874 | focus on Inbox |
| 06_mail1 | click | 7518 | mail 1 + drafts |
| 07_confirm_reply | click | 3958 | confirm reply draft 1 |
| 08_replied | click | 3250 | toast replied |
| 09_mail_next | click | 7132 | next mail |
| 10_back_home | double_click | 6668 | home |
| 11_exit_dialog | double_click | 0 | saída do sistema (tela muda) |

Erros no console: 0

Log do app:
- [nextup] ready
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action late Sent to 3: late 5 min
- [nextup] click 0 OK
- [nextup] click 2 Inbox (2)
- [nextup] click 0 Reply: Yes, approved for Q1.
- [nextup] click 0 Send
- [nextup] action reply Replied to Omar
- [nextup] click 0 OK
