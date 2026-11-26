# Smoke no simulador - 2026-11-26T10:32:30.417Z

Resultado: PASSOU (Undo confirmado pelo backend, pixels alpha do framebuffer >100 px, a última muda após o duplo toque na raiz, sem erro no console; PNGs convertidos para escala de cinza)

| passo | input | pixels acesos | esperado |
|---|---|---|---|
| 01_home | - | 7482 | next meeting card + 3 actions |
| 02_confirm_late | click | 4308 | confirm "5 min late" |
| 03_undo_available | - | 4258 | Undo action is visible while the write is pending |
| 04_action_undone | - | 3246 | backend confirms status=undone |
| 05_confirm_late_again | click | 4308 | confirm late action for completed-write smoke |
| 06_sent_late | - | 3330 | toast sent to 3 |
| 07_home_again | click | 7482 | home |
| 08_inbox_focus | - | 7650 | focus on Inbox |
| 09_mail1 | click | 7390 | mail 1 + drafts |
| 10_confirm_reply | click | 4074 | confirm reply draft 1 |
| 11_replied | - | 3302 | toast replied |
| 12_mail_next | click | 7103 | next mail |
| 13_back_home | double_click | 7472 | home |
| 14_exit_dialog | double_click | 0 | saída do sistema (tela muda) |

Erros no console: 0

Log do app:
- [nextup] ready
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 4ded5334-2d28-4378-ad85-3c36ddf1f930
- [nextup] click 0 Undo
- [nextup] action completed late undone Action undone
- [nextup] click 0 OK
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 199c1cae-4352-49cb-87d6-241521233a9c
- [nextup] action completed late done Sent to 3: late 5 min
- [nextup] click 0 OK
- [nextup] click 2 Inbox (2)
- [nextup] click 0 Reply: Thanks, I will take a look.
- [nextup] click 0 Send
- [nextup] action queued reply 21075212-cdc4-404b-a7ed-f0a0e5f91e13
- [nextup] action completed reply done Replied to Omar
- [nextup] click 0 OK
- [nextup] click 4 Skip
