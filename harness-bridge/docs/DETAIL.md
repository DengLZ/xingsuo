# Morph AI bridge

This local Host-only bundle lets the companion **形所 MORPH** app running on this machine use the same AI route and default model that DeepSeek Harness already has configured. It does not add any model, credential, or provider account.

## Routes

Both routes are registered on the Harness loopback web server and require `Authorization: Bearer <token>`. The token is generated on first activation and stored with mode `0600` in `../data/.harness-bridge-token` relative to the linked bundle directory (set `config.tokenFile` to override when installing from a copied package). Browser requests carrying an `Origin` header are refused.

- `GET /morph-ai/health` — reports the current default provider/model selection and bridge status.
- `POST /morph-ai/complete` — accepts `{ messages, maxTokens?, temperature? }`, performs one non-streaming one-shot call through `ctx.llm.stream` using the current default selection, and returns `{ text, provider, model, finish, usage }`.

## Behaviour and limits

The bridge does not record sessions, call tools, or change Harness configuration. It flattens any assistant history into the supplied user input for one-shot requests, caps requests at 2 MB, and aborts the upstream call when the HTTP client disconnects. Provider failures are returned as JSON errors. The companion app is responsible for validating model output.

Remove the bundle from the profile to revoke access immediately. Deleting the token file makes both routes return `503` until Harness reloads/recreates it.
