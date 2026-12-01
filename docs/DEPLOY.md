# Deploying Around Circle

Free hosting setup:

| Part | Host | Why |
|---|---|---|
| Game server (`packages/server`) | [Render](https://render.com) free web service | Runs a Node process with WebSockets |
| Client (`packages/client`) | [Cloudflare Pages](https://pages.cloudflare.com) | Free static hosting with HTTPS and a global CDN |

Both deploy automatically from GitHub on every push.

> Free tiers change — check the current limits on each provider's pricing page.

## What to expect from the free tier

- The Render server **sleeps after ~15 minutes without traffic**. The next visitor waits up to
  a minute while it wakes up; the lobby shows a "Connecting to the game server…" notice and
  keeps retrying. Games against bots work without the server.
- Rooms live in the server's memory. **A sleep, restart or redeploy ends all running games.**
- Run exactly **one** server instance — rooms are not shared between instances.

## 1. Put the code on GitHub

Create an empty repository on GitHub (no README), then from the repo root:

```bash
git remote add origin https://github.com/<you>/around-circle.git
git push -u origin master
```

This also starts the CI workflow (tests + client build) on GitHub Actions.

## 2. Deploy the server on Render

1. Sign in to Render with GitHub.
2. **New → Blueprint**, pick the repository. Render reads [`render.yaml`](../render.yaml):
   free plan, Frankfurt region, Node 22 (from `.node-version`), health check on `/`.
3. Render asks for `CLIENT_ORIGIN` — enter a placeholder for now (e.g. `https://example.com`);
   it is set properly in step 4.
4. Apply and wait for the first deploy. Note the service URL, e.g.
   `https://around-circle-server.onrender.com` (Render may add a suffix to the name).
5. Open that URL in a browser — it should show `{"status":"ok",...}`.

## 3. Deploy the client on Cloudflare Pages

1. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git**, pick the
   repository.
2. Build settings:

   | Setting | Value |
   |---|---|
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `packages/client/build` |
   | Root directory | *(leave empty — the repo root)* |

3. Environment variable (Production):

   | Name | Value |
   |---|---|
   | `REACT_APP_SERVER_URL` | your Render URL from step 2, e.g. `https://around-circle-server.onrender.com` |

4. Save and deploy. Note the site URL, e.g. `https://around-circle.pages.dev`.

`REACT_APP_SERVER_URL` is baked into the client at build time: after changing it, start a new
Pages deployment.

## 4. Allow the client on the server

In Render → your service → **Environment**, set:

| Name | Value |
|---|---|
| `CLIENT_ORIGIN` | your Pages URL, e.g. `https://around-circle.pages.dev` — no trailing slash; separate several with commas (e.g. a custom domain) |

Saving restarts the server.

## 5. Check it

1. Open the Pages URL — the lobby should connect (the first visit may take a minute).
2. Create a room, join it from another browser or a phone with the room code, start the game.

## Updating

Push to `master`: Render and Pages both rebuild and redeploy. Redeploying the server ends
running games, so avoid it while people are playing.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Lobby stays on "Connecting to the game server…" for minutes | `REACT_APP_SERVER_URL` is wrong (check for typos, `https://`), or the Render deploy failed — check its logs |
| Browser console shows a CORS error | `CLIENT_ORIGIN` on Render does not exactly match the Pages URL (scheme, no trailing slash) |
| Works on `*.pages.dev` but not on a preview URL | Preview deployments have their own URL — add it to `CLIENT_ORIGIN` if you need it |
| Players are dropped every ~15 minutes | The server fell asleep between games; it wakes on the next visit |
