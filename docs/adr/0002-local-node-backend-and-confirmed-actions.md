# 0002. Keep Google credentials in a local Node backend and confirm writes

Date: 2026-11-24

## Status

Accepted

## Context

NextUp needs Calendar/Gmail reads, optional LLM and speech recognition, and user initiated writes from an Even Hub app. Provider data and OAuth credentials must not be embedded in the glasses bundle. Demo and real provider paths also need to remain distinct. A write to a meeting or email can affect other people and is not safely reversible after the request starts.

## Decision

Keep integrations in a zero-dependency Node backend. Default to fictional `PROVIDER=demo`; use `PROVIDER=google` only when credentials are supplied through process environment and a local OAuth flow has paired the account. The app queues a validated action, displays a confirmation, and offers a five-second undo window before execution. Bind the development backend to loopback; do not expose it as a public service without a separate deployment/security decision.

## Cost analysis

- Cloud / infra spend: $0 for local demo; hosting cost is unknown and requires a separate decision if deployed.
- API / token cost: $0 for fixture-only demo; Google and optional LLM usage depend on user account/provider and are not measured here.
- Dev time & complexity: one small Node process and provider boundary; OAuth, token refresh, and integration testing add maintenance.
- Vendor lock-in: Google API data mapping and Even Hub SDK are provider-specific; backend boundary keeps UI and test fixtures portable.

## Alternatives considered

- **Call Google APIs directly from the app** — rejected because credentials would be exposed in the client and the app environment should not own integration secrets.
- **Use only demo fixtures** — rejected because it would not support the planned read/write user value; demo remains default for safety and reproducible smoke tests.

## Consequences

The app bundle contains no Google/LLM credentials and all writes pass through backend validation and confirmation. The local demo is reproducible without accounts. Real OAuth, external writes, hosted backend security, and human voice accuracy remain unverified and are not claimed as complete evidence.
