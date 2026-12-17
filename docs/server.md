# Run the local API

The local API serves your avvisi, school messages and deadlines over HTTP, so a dashboard or another service can read them without running the command line. It runs as one Docker container and answers on `127.0.0.1:8789` only. The endpoints and their fields are in the [API reference](api.md).

## Requirements

- Docker with Compose.
- A PoliTO student account that signs in to the PoliTO Students app without MFA.
- Node.js 24 or newer, only for the tests and the live check. Node runs the TypeScript directly, so there's no build step.

## Set it up

1. Clone the repo and copy the settings template, readable by you only:

   ```bash
   git clone https://github.com/SuperTost100/areadidattica-cli.git areadidattica
   cd areadidattica
   cp .env.example .env
   chmod 600 .env
   ```

2. Open `.env` and fill in `POLITO_USERNAME` (like `s123456`), `POLITO_PASSWORD` and `API_TOKEN`. If the password contains `$`, put it in single quotes (`POLITO_PASSWORD='ab$cd'`), because Compose otherwise reads `$cd` as a variable and drops it. The token is the secret your dashboard or script will send. Generate one with:

   ```bash
   openssl rand -hex 32
   ```

3. Create the data folder yourself, so it belongs to you rather than to root, then start the container:

   ```bash
   mkdir -p data
   docker compose up -d --build
   ```

   The container runs as UID 1000, the first user on most Linux systems. On Linux, if `id -u` prints another number, give the folder to UID 1000 with `sudo chown 1000 data`, because otherwise the container can't save the token and stops at startup with `cannot write /data`. Docker Desktop on macOS maps the folder's owner for you.

4. Check that it answers:

   ```bash
   curl -s -H "Authorization: Bearer <API_TOKEN>" http://127.0.0.1:8789/health
   ```

   ```json
   { "ok": true, "loggedIn": false, "lastError": null }
   ```

   `loggedIn` turns `true` after the first call that needs PoliTO, like `/items`.

The port is published on `127.0.0.1` only. Another Compose project, such as a dashboard, reaches it by joining this project's network (`areadidattica_default` when the folder is called `areadidattica`) and calling `http://areadidattica:8789`.

## Try it without your account

PoliTO runs a public mock of the same API, which accepts any login and answers with example data. It holds one school message from 2021 and a few deadlines, enough to see it work. Set this in `.env` to try everything first:

```bash
POLITO_BASE_URL=https://app.didattica.polito.it/mock/api
```

If the container is already running, run `docker compose up -d` again, which recreates it with the new setting.

## Configuration

Set these in `.env`. [`.env.example`](../.env.example) has the template.

| Variable                | Required | Default                               | What it does                                      |
| ----------------------- | -------- | ------------------------------------- | ------------------------------------------------- |
| `POLITO_USERNAME`       | yes      |                                       | Your student id, like `s123456`                   |
| `POLITO_PASSWORD`       | yes      |                                       | Your PoliTO password                              |
| `API_TOKEN`             | yes      |                                       | Bearer secret for this API, 24 characters or more |
| `NOTICES_CACHE_SECONDS` | no       | `300`                                 | How long course notice lists stay cached          |
| `UPSTREAM_GAP_MS`       | no       | `250`                                 | Minimum pause between two PoliTO calls            |
| `POLITO_APP_VERSION`    | no       | `1.6.2`                               | App version sent at login                         |
| `POLITO_BUILD_NUMBER`   | no       | `1060200`                             | App build number sent at login                    |
| `POLITO_BASE_URL`       | no       | `https://app.didattica.polito.it/api` | API base. The public mock is at `/mock/api`       |
| `HOST`, `PORT`          | no       | `127.0.0.1`, `8789`                   | Where the server listens. Compose sets both       |
| `DATA_DIR`              | no       | `./data`                              | Where `session.json` lives. Compose uses `/data`  |

Once PoliTO rejects `POLITO_PASSWORD`, the server doesn't send that password again, and `/health` shows why in `lastError`. Put the right password in `.env` and run `docker compose up -d`, which recreates the container with it. A plain `docker compose restart` keeps the old password.

The command line reads its own settings, listed in the [command line guide](cli.md#settings).

## Live check

`npm run live-check` calls the PoliTO API named in `.env` with your credentials. It prints counts, the notification scopes it saw and the five newest items, never the password or the token.

```bash
npm run live-check                           # reuses the stored token
npm run live-check -- --fresh-login          # forces a new login, even with a password PoliTO refused before
npm run live-check -- --save fixtures-live   # also saves the raw responses
```

The saved responses hold your personal data. `fixtures-live/` is gitignored. Strip names and ids before copying anything into `test/fixtures/`.

## Clients

[Grok Bot Dashboard](https://github.com/SuperTost100/Grok-Bot-Dashboard) read this API directly: unread avvisi became cards with the course name and a real table for timetables, and its "Mark as read" button marked them read here. That project is archived and no longer maintained.
