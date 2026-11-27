# Song Soliloquy — Broadcast Bridge

A small local service that connects **Song Soliloquy Live Studio** to **OBS Studio** or
**Streamlabs Desktop** on your own computer. Use it when the hosted site cannot reach
`ws://127.0.0.1` directly (for example Safari, a locked-down browser, or a different
machine on your desk), or when you would rather keep your OBS password / Streamlabs
token out of the browser entirely.

- Binds to `127.0.0.1` only (refuses LAN binding unless you pass `--i-understand-lan-exposure`).
- Browser clients must **pair** with a code printed at startup; 5 wrong codes lock that address for 60 s.
- Control sockets are accepted only from localhost pages and origins you list in `allowedOrigins`.
- Credentials come from **environment variables** — never from the browser, never from the config file.
- Stream / record commands are never repeated after a reconnect; state is re-queried instead.

## Requirements

- Node.js 18.17 or newer
- OBS Studio 28+ (obs-websocket 5.x, *Tools → WebSocket Server Settings → Enable*), **or**
  Streamlabs Desktop with *Settings → Remote Control* enabled (copy the token from *show details*)

## Install

```bash
cd song-soliloquy-broadcast-bridge
pnpm install --frozen-lockfile      # or: npm install
cp bridge.config.example.json bridge.config.json   # optional; edit allowedOrigins / ports
```

`allowedOrigins` must contain the exact origin you open Live Studio from
(for example `https://songsoliloquy.com`). Localhost origins are always allowed.

## Start

OBS Studio (default):

```bash
OBS_PASSWORD='your-obs-websocket-password' pnpm start
```

Streamlabs Desktop:

```bash
STREAMLABS_TOKEN='token-from-remote-control' pnpm start -- --provider streamlabs
```

Windows PowerShell: `$env:OBS_PASSWORD='...'; pnpm start`

The terminal prints the control page URL and a pairing code, for example:

```
  Control page:  http://127.0.0.1:4466/
  Pairing code:  K7QD-4ZPM
```

Options: `--port 4466`, `--provider obs|streamlabs`, `--config path.json`,
`BRIDGE_PAIRING_CODE=...` to fix the code.

## Use with Live Studio

1. Open Live Studio → *Broadcast connection* → Provider **Companion bridge (local)**.
2. Host `127.0.0.1`, port `4466`, paste the pairing code → **Connect**.
3. For Browser Sources, use the URL labelled *Live session via companion bridge* — the overlay
   then also receives Program state from `http://127.0.0.1:4466/session/<id>/events`.

You can also control scenes and recording from the bridge's own page at
`http://127.0.0.1:4466/` (same origin, so no hosted-browser localhost restrictions).

## Endpoints

| Path | Purpose |
|---|---|
| `GET /health` | Bridge + provider connection, version, uptime |
| `GET /capabilities` | What the connected provider supports |
| `GET /diagnostics` | Recent bridge events (no secrets) |
| `GET /session/:id` | Current published overlay state (read-only) |
| `GET /session/:id/events` | Server-Sent Events stream of overlay state |
| `WS /control` | Paired control socket (`pair`, `call`, `session`) |

## Test

```bash
pnpm test   # runs against a mock OBS WebSocket v5 server; no real software needed
```
