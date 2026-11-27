# Smoke no simulador - 2026-11-27T01:18:24.201Z

Resultado: PASSOU (Undo confirmado pelo backend, pixels alpha do framebuffer >100 px, a última muda após o duplo toque na raiz, sem erro no console; PNGs convertidos para escala de cinza)

| passo | input | pixels acesos | esperado |
|---|---|---|---|
| 01_home | - | 7413 | next meeting card + 3 actions |
| 02_confirm_late | click | 4308 | confirm "5 min late" |
| 03_undo_available | - | 4258 | Undo action is visible while the write is pending |
| 04_action_undone | - | 3246 | backend confirms status=undone |
| 05_confirm_late_again | click | 4308 | confirm late action for completed-write smoke |
| 06_sent_late | - | 3330 | toast sent to 3 |
| 07_home_again | click | 7413 | home |
| 08_inbox_focus | - | 7581 | focus on Inbox |
| 09_mail1 | click | 6950 | mail 1 + drafts |
| 10_confirm_reply | click | 4074 | confirm reply draft 1 |
| 11_replied | - | 3302 | toast replied |
| 12_mail_next | click | 6637 | next mail |
| 13_back_home | double_click | 7403 | home |
| 14_exit_dialog | double_click | 0 | saída do sistema (tela muda) |

Erros no console: 0

Log do app:
- [nextup] ready
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 64a2c1bd-e29c-41fb-8d96-033265e28b06
- [nextup] click 0 Undo
- [nextup] action completed late undone Action undone
- [nextup] click 0 OK
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 49bd8dd1-29f1-4b59-b68e-41bf425b2e99
- [nextup] action completed late done Sent to 3: late 5 min
- [nextup] click 0 OK
- [nextup] click 2 Inbox (2)
- [nextup] click 0 Reply: Thanks, I will take a look.
- [nextup] click 0 Send
- [nextup] action queued reply 5e7f0784-8a09-4040-b3ad-0f3813699221
- [nextup] action completed reply done Replied to Omar
- [nextup] click 0 OK
- [nextup] click 4 Skip
