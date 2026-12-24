# Pinbin

Pinbin is a workshop for one person who is new to electronics. It knows the parts that you own, it holds your To Buy list, and it shows how to build a project, step by step.

- **Parts.** What it is, how many you have, where it is, and what to be careful with. Many parts have a 3D model and a flat drawing with the names of the pins.
- **Projects.** A project is only data: the parts, what connects to what, and a program. Pinbin makes the layout, the steps, the pictures and the safety checks from it.
- **Your own agent.** Connect an AI agent, and it can plan a project with the parts that you have, or write the record of a new part. A plan waits as a draft until you keep it. Every change is in the history, and you can undo it. Pinbin also works without an agent.

Pinbin checks what it can, but it never says that a build is safe. You decide.

## Start it

You need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/aloglu/pinbin.git
cd pinbin
cp .env.example .env
mkdir data
docker compose up -d --build
```

Open <http://localhost:8080>. To update later: `git pull`, and then the last command again.

## On your phone

Pinbin can be an app on the home screen. This needs an address with `https://`.

- **iPhone:** open Pinbin in Safari. Tap **Share**, and then **Add to Home Screen**. The app asks you to sign in once more.
- **Android:** open Pinbin in Chrome. Tap the menu, and then **Add to Home screen**.

## Settings

They are in the file `.env`.

| Name | What it does |
| --- | --- |
| `PINBIN_OPEN=1` | There is no sign-in. Use this only on a computer that nobody else can reach. |
| `CF_TEAM_DOMAIN`, `CF_POLICY_AUD` | [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) does the sign-in. Set both: the address of your team, and the audience tag of the application. Pinbin checks each request. |
| `PINBIN_USER` | The user and group that own the folder `data`, such as `1000:1000`. |

Without a sign-in and without `PINBIN_OPEN=1`, Pinbin does not start.

## Connect an agent

Pinbin speaks the [Model Context Protocol](https://modelcontextprotocol.io) at `/mcp`, for example <http://localhost:8080/mcp>. Add this address to your agent as an MCP server of the type HTTP. Pinbin tells the agent how to work with it.

## Share a project or a part

Each part and each project has **Share**. It makes a link for somebody without access. They see only this one, and they cannot change anything. With Cloudflare Access, make the path `/share/*` public first ([how](docs/DESIGN.md#sharing-idea)). The links are in `data/access.db`, and not in the backup file.

## Backups

Settings has **Download a backup** and **Restore from a file**. The file has all records with their history, and the photos. It is an ordinary ZIP file. Before a restore, Pinbin shows what is in the file and asks. It also keeps a copy of what it replaces, in `data/backups`.

If you want a program to make copies by itself, let it copy the whole folder `data`. Stop Pinbin first.

## Change it

`pinbin/` is the server, in Python with FastAPI and SQLite. `pinbin/static/` is the page, in plain JavaScript modules without a build step. `pinbin/node/` plans the layouts with the same code as the page. `tests/` has a folder for each language, and one for the browser.

```bash
pip install -r requirements-dev.txt
PINBIN_OPEN=1 PINBIN_DATA=data uvicorn pinbin.server:create_app --factory --port 8080
tests/run_all.sh
```

The tests also need Node 22 or later, g++, and Chromium or Chrome. [AGENTS.md](AGENTS.md) has the rules for the work, and [docs/DESIGN.md](docs/DESIGN.md) has the design and the decisions.

## License

[MIT](LICENSE)
