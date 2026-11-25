# 0003. Inject the backend origin when packaging the app

Date: 2026-11-24

## Status

Accepted

## Context

The Even Hub package needs an explicit network whitelist and the app needs the same backend origin as its API base. A checked-in example hostname cannot serve as a real deployment endpoint, while embedding an arbitrary host or environment secret in a bundle would be unsafe and hard to review.

## Decision

Keep `app/app.json` as a demo template and require `NEXTUP_API_URL` at package time. Accept only an HTTPS origin, inject it as both the app API base and package whitelist, and remove the generated temporary manifest. A reserved example hostname may be used to validate packaging only; it is not evidence of a reachable service.

## Cost analysis

- Cloud / infra spend: $0 for packaging; deployment cost is unknown until the Davi chooses a host.
- API / token cost: no API call during packaging; runtime provider costs depend on user choice and are not measured.
- Dev time & complexity: small packaging script requirement and one environment variable; deployment operator must supply a correct origin.
- Vendor lock-in: HTTPS origin is portable; Even Hub package format remains platform-specific.

## Alternatives considered

- **Commit one fixed backend hostname** — rejected because no real domain has been provisioned and it falsely suggests a usable endpoint.
- **Use a same-origin empty API base in the package** — rejected because packaged app origin does not identify the separate backend service.

## Consequences

Package generation now binds API base and network whitelist consistently and rejects missing/insecure/path-scoped configuration. Real connectivity still requires a provisioned HTTPS backend and is not claimed until tested.
