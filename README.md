# NextUp — your next meeting and your inbox, at a glance (Even G2)

Built for **Heads Up: Even Realities Hackathon** (DoraHacks, Nov 23–29, 2026) · Track **AI Assistants & Work** (Google Calendar + Gmail, AI drafts).

- **Read:** one card: the next meeting, time to start, people, room, and a 1–2 line AI brief. Inbox: one email per card with a 1-line gist.
- **Write:** one tap on a smart default ("I'm 5 min late", "Move +15 min", one of 3 AI-drafted replies, Archive), then one tap to confirm. Every write needs a confirmation.
- **Privacy:** tokens and API keys live only on the backend; the glasses app never sees them. `PROVIDER=demo` uses fictional data.

## Run it (simulator, no glasses needed)
```bash
cd app && npm install
npm run server          # backend on :8787 (PROVIDER=demo)
npm run dev             # Vite on :5173 (proxies /api to the backend)
npx evenhub-simulator http://localhost:5173
# or the automated end-to-end check (screenshots in ../sim_shots):
npm run smoke
```
Controls: up/down to move, tap to select, double tap to go back (exit dialog on the home card).

## Prior work
Started on Nov 23, 2026 from the official `even-realities/evenhub-templates/minimal` template (MIT). Everything else was written during the hackathon.

## Demo video
`demo/NextUp_demo.mp4` (1m35s) was produced with our own tooling: `app/scripts/record_demo.mjs` drives the official simulator through the demo flow (including a live Undo inside the 5-second window) and captures frames; `demo/narrate.py` renders the English narration locally with Kokoro-82M; ffmpeg assembles them. Fictional data only.
