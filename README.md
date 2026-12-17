<p align="center">
  <img src="assets/icon.svg" width="80" height="80" alt="">
</p>

<h1 align="center">areadidattica</h1>

<p align="center">
  A command line and local API over your Politecnico di Torino account, with JSON output.<br>
  Scripts and AI agents read your avvisi, files, timetable, exams and grades without opening the Portale.
</p>

<p align="center">
  <a href="https://github.com/SuperTost100/areadidattica-cli/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/SuperTost100/areadidattica-cli/ci.yml?branch=main&label=checks"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-0b2e4f"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="docs/cli.md">Command line</a> ·
  <a href="docs/api.md">API reference</a> ·
  <a href="#documentation">Documentation</a>
</p>

```bash
areadidattica items
```

```json
[
  {
    "id": "message:63775600",
    "kind": "message",
    "course": null,
    "title": "Nuovo messaggio dalla Segreteria Studenti",
    "text": "Puoi venire a ritirare la tua smartcard",
    "sentAt": "2021-10-05T10:00:00Z",
    "isRead": true,
    "urgent": true,
    "sourceUrl": null
  }
]
```

This run went to PoliTO's public mock, which answers with example data. On your account, `items` lists your course avvisi and school messages, newest first.

> [!IMPORTANT]
> This is not an official PoliTO project. It uses the [API PoliTO publishes for its own apps](https://github.com/polito/api-spec), which has no public developer program, so it can change without notice and break this tool until it's updated.

## Install

You need Linux or macOS, `git` and Node.js 24 or newer. Node runs the TypeScript directly, so there are no dependencies to install and no build step.

```bash
git clone https://github.com/SuperTost100/areadidattica-cli.git ~/areadidattica
mkdir -p ~/.local/bin
ln -sf ~/areadidattica/bin/areadidattica ~/.local/bin/areadidattica
```

Put your PoliTO login in `~/.config/areadidattica/env`, readable by you only (`chmod 600`), or set the same two variables in the environment:

```text
POLITO_USERNAME=s123456
POLITO_PASSWORD=the-password
```

Then log in once. If your shell can't find `areadidattica`, add `~/.local/bin` to your `PATH` first. It prints `"loggedIn": true` when PoliTO accepts the login.

```bash
areadidattica login
```

To try it first without your account, add `POLITO_BASE_URL=https://app.didattica.polito.it/mock/api` to the same file. PoliTO's public mock accepts any login and holds one school message and a few deadlines. The [command line guide](docs/cli.md) has the install step by step, including Node.js without root.

## What it reads and does

**Log in once.** areadidattica signs in the way the PoliTO Students app does, keeps the token and reuses it until PoliTO refuses it. A password PoliTO rejects is never sent again until you change it, so a wrong or outdated password can't lock your account, and your phone stays signed in.

**Read avvisi in full.** `items` returns course avvisi and school messages with the full text of each avviso, in the Italian the teacher wrote. Links become `label (url)`, and a table becomes one line per row with tab-separated cells, so an exam timetable can be shown as a table again.

**Mark things read.** `areadidattica read notification:901` marks an avviso or message read on PoliTO, so the phone app stops counting it too.

**Get new course files.** `files fisica --since 2026-10-20` lists what was uploaded since that day, and `download` saves files under `~/Downloads/polito`. It skips files unchanged since the last download and stops at 200 MB per run unless you raise `--max-mb`. When a teacher uploads a new version, the file you already have stays as it is, notes included, and the new one is saved next to it as `<name> (updated <date>)`. `--force` replaces it instead.

**Check the timetable, exams and grades.** The timetable, exam sessions, grades, bookings, rooms and the other lists the PoliTO app shows each have a command. Booking an exam or accepting a grade works only with `--allow-writes`.

**Go easy on PoliTO.** Nothing runs in the background. Each command makes one PoliTO call at a time, at least 250 ms apart by default.

## Run the local API

For a dashboard or a service that can't run the command, Docker Compose serves your avvisi, messages and deadlines as an HTTP API on `127.0.0.1:8789`, behind a bearer token. It can also mark items read.

```bash
git clone https://github.com/SuperTost100/areadidattica-cli.git areadidattica
cd areadidattica
cp .env.example .env
chmod 600 .env                  # then fill in POLITO_USERNAME, POLITO_PASSWORD and API_TOKEN
mkdir -p data                   # so the folder belongs to you rather than to root
docker compose up -d --build
curl -s -H "Authorization: Bearer <API_TOKEN>" http://127.0.0.1:8789/health
```

[Run the local API](docs/server.md) explains each step, the settings and how another Compose project reaches it. The [API reference](docs/api.md) lists the endpoints.

## Your data

The command line keeps your login in `~/.config/areadidattica/env` (or the environment), the token in `~/.local/state/areadidattica/session.json` and downloads in `~/Downloads/polito`. The local API keeps your login in `.env` and the token and client id in `data/session.json`, readable by you only. These are the only things that leave your computer:

- **Calls to PoliTO.** The login and the data you ask for, all to `app.didattica.polito.it`, only when you run a command or something calls the local API.
- **Mark as read.** One call to PoliTO per item you mark read.
- **Account changes.** Exam bookings, grade decisions and other bookings, only for the commands you run with `--allow-writes`.

The local API logs one line per request (method, path, status, time) and nothing else. Neither sends telemetry. [The phone app stays signed in](docs/phone-app.md) explains why logging in here doesn't sign your phone out, and how to check it.

## Development

```bash
npm ci
npm test            # tests against a fake PoliTO server, no network
npm run typecheck
```

The tests serve the JSON in [`test/fixtures/`](test/fixtures/) from a local stand-in for the PoliTO API. CI runs the same commands plus `docker build`. To try your real account, use the [live check](docs/server.md#live-check).

## Documentation

| Read this                                          | To learn                                                      |
| -------------------------------------------------- | ------------------------------------------------------------- |
| [Command line](docs/cli.md)                        | Every command, its options, downloads and `--allow-writes`    |
| [Run the local API](docs/server.md)                | The Docker setup, its settings and the live check             |
| [API reference](docs/api.md)                       | The local API's endpoints, fields and errors                  |
| [The phone app stays signed in](docs/phone-app.md) | How the login avoids signing your phone out, and how to check |

## License

MIT, see [`LICENSE`](LICENSE). The PoliTO API spec and the PoliTO apps belong to Politecnico di Torino.
