# NextUp for Even Realities G2

NextUp puts the next meeting and one useful inbox action on the G2 display. Short voice commands can prepare a reply, tell attendees you are late, or move a meeting. Every write is shown on a confirmation screen and can be undone for five seconds.

This is a hackathon prototype tested in the official Even Hub simulator. Demo names, messages, addresses, and meeting links use `example.com`; do not use the demo provider for real communication.

## Requirements

- Node.js 20.19+ or 22.12+ and npm (required by Vite 8)
- Python 3.12 with `uv` for local speech recognition
- The Even Hub simulator is installed from the project npm dependencies

## Run locally

From this directory:

```bash
npm install
cd ..
uv venv .venv --python 3.12
uv pip install --python .venv/bin/python faster-whisper
cd app
npm run build
npm run smoke
```

`npm run smoke` starts the demo backend, Vite, and simulator, then saves screenshots and a report to `../sim_shots/`. It exercises Undo in the UI and checks that the backend marks the queued action as undone, then tests completed demo writes. It shuts down the processes it starts when it exits.

To run the interactive simulator instead, start the backend in the repository root with `PROVIDER=demo node server/index.mjs`, then run `npm run dev` here. Open the Vite URL printed in the terminal with `npm run simulate` or the Even Hub simulator.

## Providers and configuration

The default `demo` provider uses fictional data in `server/fixtures/demo.json`. Google mode requires a separately configured OAuth client and an account authorized for the requested Calendar and Gmail scopes. Start the backend with `PROVIDER=google`; set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in the process environment. Pair through the backend's `/pair` page. Tokens are stored under the ignored `var/` directory. Never commit credentials, tokens, or real user messages.

The backend accepts browser requests only from its configured frontend origin. Local development allows `localhost` and `127.0.0.1` on `VITE_PORT` (5173 by default). For deployment, set `CORS_ORIGINS` to a comma-separated list of exact trusted origins, for example `https://nextup.example.com`; requests with other browser origins are rejected.

Speech recognition uses the local faster-whisper worker. The backend reads its model selection from `STT_MODEL` (default `base`). No cloud speech service is used. The optional OpenAI-compatible text endpoint is configured with `LLM_BASE_URL`, `LLM_MODEL`, and `LLM_API_KEY`; without it, deterministic demo-safe text is used.

## Package

```bash
mkdir -p .tmp
NEXTUP_API_URL=https://your-deployed-backend.example.com npm run pack
```

The packer requires the local `.tmp/` scratch directory; create it before the first package build. Use the deployed HTTPS backend origin, because it is embedded in the app and its network whitelist. Do not distribute a package built with the example hostname. Set `NEXTUP_API_URL` to the deployed HTTPS origin (no path). Packaging uses that same origin for the app API base and the generated `network` whitelist, then removes the generated manifest. The checked-in `app.json` remains a simulator/demo template; no production endpoint is configured in this repository.

## What existed before November 23, 2026

Before the hackathon build window, the repository contained a minimal Even Hub/Vite starter, simulator configuration, and the official SDK dependency. NextUp's Google provider, pairing flow, AI brief and drafts, confirmed writes, undo window, voice capture/STT, and meeting/inbox experience were built during the hackathon.

## Feature requests

1. Add a native, configurable recurring refresh interval and a lifecycle event for when the app becomes visible again.
2. Expose a compact conference join action that opens the event's video link from the G2.
3. Provide a documented audio-frame lifecycle with sample rate and recording completion metadata.
4. Expose text brightness per list item so focused actions can be highlighted without extra containers.
5. Add a standard native confirmation component for external writes with a built-in undo affordance.

## Safety and limitations

- All external writes pass through an in-app confirmation screen; the backend holds them for five seconds to allow undo.
- The app displays meeting information and selected mail on a small public-facing display. Use an account and messages you are comfortable showing.
- Voice recognition and device behavior still need validation on physical G2 hardware. The current repeatable end-to-end check is the official simulator smoke test.
- The Google OAuth flow and real account writes require an owner-configured test account and are not covered by the demo smoke test.
