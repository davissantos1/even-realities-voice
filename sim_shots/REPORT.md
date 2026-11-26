# Smoke no simulador - 2026-11-26T09:52:14.123Z

Resultado: PASSOU (Undo confirmado pelo backend, pixels alpha do framebuffer >100 px, a última muda após o duplo toque na raiz, sem erro no console; PNGs convertidos para escala de cinza)

| passo | input | pixels acesos | esperado |
|---|---|---|---|
| 01_home | - | 7594 | next meeting card + 3 actions |
| 02_confirm_late | click | 4344 | confirm "5 min late" |
| 03_undo_available | - | 4294 | Undo action is visible while the write is pending |
| 04_action_undone | - | 3282 | backend confirms status=undone |
| 05_confirm_late_again | click | 4344 | confirm late action for completed-write smoke |
| 06_sent_late | - | 3366 | toast sent to 3 |
| 07_home_again | click | 7594 | home |
| 08_inbox_focus | - | 7790 | focus on Inbox |
| 09_mail1 | click | 7426 | mail 1 + drafts |
| 10_confirm_reply | click | 4110 | confirm reply draft 1 |
| 11_replied | - | 3338 | toast replied |
| 12_mail_next | click | 7139 | next mail |
| 13_back_home | double_click | 7584 | home |
| 14_exit_dialog | double_click | 0 | saída do sistema (tela muda) |

Erros no console: 0

Log do app:
- [nextup] ready
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late b150ca07-5610-4816-b574-c5597277d2cc
- [nextup] click 0 Undo
- [nextup] action completed late undone Action undone
- [nextup] click 0 OK
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 228150c4-bbde-4fcb-b99d-95d14a4335f4
- [nextup] action completed late done Sent to 3: late 5 min
- [nextup] click 0 OK
- [nextup] click 2 Inbox (2)
- [nextup] click 0 Reply: Thanks, I will take a look.
- [nextup] click 0 Send
- [nextup] action queued reply b4a119e3-4d89-4952-8761-9c548f45afd7
- [nextup] action completed reply done Replied to Omar
- [nextup] click 0 OK
- [nextup] click 4 Skip
