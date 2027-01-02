# Pinbin

Pinbin is a workshop for one person who is new to electronics. It knows the parts that you own, it holds your To Buy list, and it shows how to build a project, step by step.

- **Parts.** What it is, how many you have, where it is, and what to be careful with. Many parts have a 3D model and a flat drawing with the names of the pins.
- **Projects.** A project is only data: the parts, what connects to what, and a program. Pinbin makes the layout, the steps, the pictures and the safety checks from it.
- **Your own agent.** Connect an AI agent, and it can plan a project with the parts that you have, or write the record of a new part. A plan waits as a draft until you keep it. Every change is in the history, and you can undo it. Pinbin also works without an agent.

Pinbin checks what it can, but it never says that a build is safe. You decide.

## Start it

You need [Docker](https://docs.docker.com/get-docker/).

```bash
mkdir -p pinbin/data
cd pinbin
curl -fLO https://github.com/aloglu/pinbin/releases/latest/download/compose.yaml
echo PINBIN_OPEN=1 > .env
docker compose up -d
```

Open <http://localhost:8080>.

## Update it

Each release has a number, and Pinbin never updates itself. [CHANGELOG.md](CHANGELOG.md) says what is new.

1. Run `docker compose down`, and make a copy of the folder `data`.
2. In `compose.yaml`, change the number of the image.
3. Run `docker compose up -d`.

To go back, stop Pinbin, put the copy of `data` back, and write the old number again. An older Pinbin cannot always read the records of a newer one.

## Sign in

On a computer that only you can reach, Pinbin needs no sign-in. On a server, it opens with a passkey: your face, your finger or the code of your device. There is no password.

1. Give Pinbin an address with `https://`, with a program such as [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy) in front of port 8080.
2. In `.env`, remove `PINBIN_OPEN=1` and set `PINBIN_URL` to this address. Then run `docker compose up -d`.
3. Run `docker compose exec pinbin python -m pinbin.code`. It gives you a code that works once, for 10 minutes.
4. Open the address, write the code, and make your passkey.

Settings shows your passkeys, adds one and removes one. If you lose them all, get a new code with the same command.

## On your phone

Pinbin can be an app on the home screen. This needs an address with `https://`.

- **iPhone:** open Pinbin in Safari. Tap **Share**, and then **Add to Home Screen**. The app asks you to sign in once more.
- **Android:** open Pinbin in Chrome. Tap the menu, and then **Add to Home screen**.

## Settings

They are in the file `.env`.

| Name | What it does |
| --- | --- |
| `PINBIN_OPEN=1` | There is no sign-in. Use this only on a computer that nobody else can reach. |
| `PINBIN_HOSTS` | Other names for this Pinbin in open mode, separated by commas, such as `pinbin.local`. Without this, only `localhost` and number addresses such as `192.168.1.2` work. This stops other websites from reading your records. |
| `PINBIN_URL` | The address of this Pinbin, such as `https://pinbin.example.com`. You sign in with a passkey. |
| `CF_TEAM_DOMAIN`, `CF_POLICY_AUD` | [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) does the sign-in. Set both: the address of your team, and the audience tag of the application. Pinbin checks each request. With `PINBIN_URL` too, you need both. |
| `PINBIN_USER` | The user and group that own the folder `data`, such as `1000:1000`. |

Without a sign-in and without `PINBIN_OPEN=1`, Pinbin does not start.

## Connect an agent

Pinbin speaks the [Model Context Protocol](https://modelcontextprotocol.io) at `/mcp`, for example <http://localhost:8080/mcp>. Add this address to your agent as an MCP server of the type HTTP. Pinbin tells the agent how to work with it.

With passkeys, the agent asks you first. It opens a page of Pinbin, and there you press **Allow**. On claude.ai, add a custom connector with the address. In Claude Code:

```bash
claude mcp add --transport http pinbin https://pinbin.example.com/mcp
claude mcp login pinbin
```

Settings lists your agents, and there you can remove one. An agent can only use `/mcp`, and it must know OAuth, as the standard asks.

## Share a project or a part

Each part and each project has **Share**. It makes a link for somebody without access. They see only this one, and they cannot change anything. With Cloudflare Access, make the path `/share/*` public first ([how](docs/DESIGN.md#sharing-idea)). The links, passkeys and keys are in `data/access.db`, and not in the backup file.

## Backups

Settings has **Download a backup** and **Restore from a file**. The file has all records with their history, and the photos. It is an ordinary ZIP file. Before a restore, Pinbin shows what is in the file and asks. It also keeps a copy of what it replaces, in `data/backups`.

If you want a program to make copies by itself, let it copy the whole folder `data`. Stop Pinbin first.

## Change it

`pinbin/` is the server, in Python with FastAPI and SQLite. `pinbin/static/` is the page, in plain JavaScript modules without a build step. `pinbin/node/` plans the layouts and draws pictures of the 3D models for an agent, with the same code as the page. `tests/` has a folder for each language, and one for the browser.

```bash
pip install -r requirements-dev.txt
npm ci
PINBIN_OPEN=1 PINBIN_DATA=data uvicorn pinbin.server:create_app --factory --port 8080
tests/run_all.sh
```

To run your own image, use `docker build -t pinbin .` and write `image: pinbin` in `compose.yaml`.

The tests also need Node 22 or later, g++, and Chromium or Chrome. [AGENTS.md](AGENTS.md) has the rules for the work, and [docs/DESIGN.md](docs/DESIGN.md) has the design and the decisions.

## License

[MIT](LICENSE)
