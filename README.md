# Around Circle

A board game for 2 – 4 players on a cross-shaped board: race your 6 pins around the track and
into Home, knock out opponents and take shortcuts across the center.
Play hot-seat in the browser or online with friends.

**Rules:** [docs/RULES.md](docs/RULES.md)

## Project layout

npm workspaces monorepo:

| Package | What it is |
|---|---|
| [`packages/shared`](packages/shared) | Rules engine used by both sides: board constants, `MoveValidator`, `gameReducer`, socket protocol |
| [`packages/server`](packages/server) | Express + Socket.IO game server; the authority for online games (rooms, dice, moves, reconnects) |
| [`packages/client`](packages/client) | React + Three.js client (Create React App): lobby, 3D board, local games against bots |

How a game runs:

- **Local** — the client runs the shared reducer in the browser; bots (`BotPlayer.js` in
  `packages/shared`) play the other seats, or several people share one screen.
- **Online** — the server runs the same reducer, rolls the dice at the start of each turn and
  validates every move; clients send intents (`game:executeMove`, `room:leave`) and mirror the
  state the server broadcasts.
  Event names are in [`packages/shared/src/protocol.js`](packages/shared/src/protocol.js).

## Getting started

Requires Node.js 22+.

```bash
npm install            # installs all packages from the repo root
npm run start:server   # game server on http://localhost:3001
npm run start:client   # client on http://localhost:3000 (separate terminal)
```

Open http://localhost:3000 and pick **Play vs Bots** for a local game, or create a room and share
its code to play online. In development builds, press **D** on the board to show debug markers
for every track, start and home position.

## Scripts

Run from the repo root:

| Command | Does |
|---|---|
| `npm test` | Rules engine and server room tests (`node:test`, no extra dependencies) |
| `npm run build` | Production build of the client into `packages/client/build` |
| `npm run start:server` | Start the game server |
| `npm run start:client` | Start the client dev server |

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the tests and the production
build on every push and pull request.

## Configuration

| Variable | Used by | Default |
|---|---|---|
| `PORT` | server | `3001` |
| `CLIENT_ORIGIN` | server — allowed CORS origins, comma-separated | `http://localhost:3000,http://127.0.0.1:3000` |
| `REACT_APP_SERVER_URL` | client — game server URL, fixed at build time | `http://localhost:3001` |

## Deploying

Free hosting on Render (server) and Cloudflare Pages (client): see [docs/DEPLOY.md](docs/DEPLOY.md).

## Docker

```bash
docker compose up --build
```

Serves the client on http://localhost:3000 (nginx) and the server on http://localhost:3001.
Both images are built from the repo root so they can install from the workspace lockfile.
