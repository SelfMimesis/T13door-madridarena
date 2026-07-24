# TRH Connect WebSocket Protocol

The frontend implements a message bus inspired by the ProtoPie Connect Send/Receive model. Each interaction has a message name and an optional value.

## Connection

```text
wss://my-backend.onrender.com/ws?room=t13-gate-03&role=controller&client=controller-a1b2c3d4
wss://my-backend.onrender.com/ws?room=t13-gate-03&role=display&client=display-e5f6g7h8
```

Production must use `wss://`. The Render backend must listen for HTTP and WebSocket traffic on the same public port, bound to `0.0.0.0` and the `PORT` value.

## JSON envelope

```json
{
  "type": "trh:message",
  "id": "1e048c58-f3ce-4729-b575-31c3c55d6121",
  "protocol": "trh-connect-v1",
  "room": "t13-gate-03",
  "sender": "controller-a1b2c3d4",
  "role": "controller",
  "target": "display",
  "timestamp": 1784836800000,
  "message": "display.brightness",
  "value": {
    "level": 65,
    "blackLayerOpacity": 0.308
  }
}
```

The backend must:

1. Read `room` from the query or envelope.
2. Relay the envelope unchanged to the other clients in that room.
3. Never return the message to the same socket, although the frontend also discards echoes by `id` and `sender`.
4. Accept `client.ping` and reply with `client.pong`, or use WebSocket ping/pong frames.

## Controller to display messages

| `message` | `value` | Result |
| --- | --- | --- |
| `panel.open` | `{ "open": true }` | Shows the information panel |
| `panel.close` | `{ "open": false }` | Rests the information panel |
| `panel.set` | boolean or object | Sets panel visibility |
| `display.brightness` | `{ "level": 0..100 }` | Adjusts brightness |
| `door.access` | `{ "visible": true, "title": "...", "duration": 4600 }` | Shows the popup |
| `door.access.hide` | `null` | Hides the popup |
| `extreme.set` | `{ "enabled": true/false }` | Sets extreme mode |
| `extreme.toggle` | `null` | Toggles extreme mode |
| `state.request` | optional object | Requests the current state |

## Display to controller messages

```json
{
  "message": "state.update",
  "target": "controller",
  "value": {
    "panelOpen": true,
    "brightness": 65,
    "extreme": false,
    "accessVisible": false,
    "videoPlaybackRate": 1,
    "timestamp": 1784836800000
  }
}
```

## Minimum compatibility

`remote-bridge.js` also accepts simplified objects:

```json
{ "message": "panel.open", "value": true }
```

It also accepts `{ "command": "panel.open" }` and servers that wrap a message as `{ "data": { "message": "...", "value": ... } }`.

## Reconnection

Clients implement:

- exponential reconnection with jitter, from 700 ms to 12 s;
- application keepalive every 20 s;
- message deduplication for 120 s;
- local `BroadcastChannel` fallback for tests between browser tabs.

## Security

- Do not store secrets in `remote-config.js`, query strings, or `localStorage`.
- Validate message sizes, rooms, allowed origins, and message names in the backend.
- If authentication is required, use a session or a short-lived token issued by the backend.
