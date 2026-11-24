# Smoke no simulador - 2026-11-24T15:58:59.913Z

Resultado: PASSOU (pixels alpha do framebuffer >100 px, a última muda após o duplo toque na raiz, sem erro no console; PNGs convertidos para escala de cinza)

| passo | input | pixels acesos | esperado |
|---|---|---|---|
| 01_home | - | 7594 | next meeting card + 3 actions |
| 02_confirm_late | click | 4344 | confirm "5 min late" |
| 03_sent_late | - | 3366 | toast sent to 3 |
| 04_home_again | click | 7594 | home |
| 05_inbox_focus | - | 7790 | focus on Inbox |
| 06_mail1 | click | 7426 | mail 1 + drafts |
| 07_confirm_reply | click | 4110 | confirm reply draft 1 |
| 08_replied | - | 3338 | toast replied |
| 09_mail_next | click | 7139 | next mail |
| 10_back_home | double_click | 7584 | home |
| 11_exit_dialog | double_click | 0 | saída do sistema (tela muda) |

Erros no console: 0

Log do app:
- [nextup] ready
- [nextup] click 0 I'm 5 min late
- [nextup] click 0 Send
- [nextup] action queued late 6dda9531-f6a5-4b73-a89a-47e782858758
- [nextup] action completed late done Sent to 3: late 5 min
- [nextup] click 0 OK
- [nextup] click 2 Inbox (2)
- [nextup] click 0 Reply: Thanks, I will take a look.
- [nextup] click 0 Send
- [nextup] action queued reply 75893216-d5a4-4660-805f-c3f8243a3562
- [nextup] action completed reply done Replied to Omar
- [nextup] click 0 OK
- [nextup] click 4 Skip
