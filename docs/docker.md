# Running Pinbin with Docker

This guide sets up Pinbin on Windows, macOS or Linux, on a usual computer (amd64) or an ARM one, such as a Raspberry Pi with a 64-bit system or a Mac with Apple silicon.

## What you will have

- Pinbin in the background. It starts again by itself after a restart of the computer.
- A folder with the name `data`. It holds all your records and photos.
- Pinbin in your browser, at <http://localhost:8080>.

## Step 1: Install Docker

- **Windows or macOS:** install [Docker Desktop](https://docs.docker.com/get-docker/) and start it. Wait until it says that Docker runs.
- **Linux:** follow [the page for your system](https://docs.docker.com/engine/install/).

To test it, open a terminal (PowerShell on Windows, Terminal on macOS) and run:

```bash
docker compose version
```

You see a version number. If you see “command not found”, Docker is not installed or it does not run yet.

## Step 2: Get the setup file

```bash
mkdir -p pinbin/data
cd pinbin
curl -fLO https://github.com/aloglu/pinbin/releases/latest/download/compose.yaml
```

Now the folder `pinbin` has the file `compose.yaml` and the empty folder `data`. On Windows, PowerShell needs `mkdir pinbin\data` and `curl.exe` instead.

On Linux, make `data` yourself, as above. If Docker makes it, the folder belongs to the administrator, and Pinbin cannot write into it.

## Step 3: Choose how you sign in

Pinbin does not start before you choose. Write your choice into a file with the name `.env`, next to `compose.yaml`.

| You use Pinbin | Write in `.env` | You sign in with |
| --- | --- | --- |
| Only on this computer, and nobody else can reach it | `PINBIN_OPEN=1` | Nothing |
| On your phone, or it runs on a server | `PINBIN_URL=https://pinbin.example.com`, with your own address | A passkey |

For the second one, do [An https address](https-address.md) first. For the first one:

```bash
echo PINBIN_OPEN=1 > .env
```

On Windows, write the file with an editor. PowerShell can save it in a form that Docker cannot read.

## Step 4: Start it

```bash
docker compose up -d
```

The first time, Docker downloads Pinbin. Open <http://localhost:8080>. You see Pinbin without any parts or projects, because it has no parts of its own. Next: [connect an agent](connecting-an-agent.md).

## Everyday commands

Run them in the folder with `compose.yaml`.

| To | Run |
| --- | --- |
| Stop Pinbin | `docker compose stop` |
| Start it again | `docker compose start` |
| Use a changed `.env` | `docker compose up -d` |
| See its messages | `docker compose logs pinbin` |
| See if it is well | `docker compose ps`. It says `(healthy)` |
| Get a code for a passkey | `docker compose exec pinbin python -m pinbin.code` |
| Get a new version | See [Updating](updating.md) |

## All settings

They are in the file `.env`.

| Name | What it does |
| --- | --- |
| `PINBIN_OPEN=1` | There is no sign-in. Use this only on a computer that nobody else can reach. |
| `PINBIN_HOSTS` | Other names for this Pinbin without a sign-in, separated by commas, such as `pinbin.local`. Without this, only `localhost` and number addresses such as `192.168.1.2` work. This stops other websites from reading your records. |
| `PINBIN_URL` | The address of this Pinbin, such as `https://pinbin.example.com`. You sign in with a passkey. |
| `CF_TEAM_DOMAIN`, `CF_POLICY_AUD` | Cloudflare Access does the sign-in. Set both. See [An https address](https-address.md#cloudflare-access). |
| `PINBIN_USER` | The user and group that own the folder `data`. The usual one is `1000:1000`. On Linux, `id -u` and `id -g` show yours. |

## Another port

If another program uses port 8080, Docker says “port is already allocated”. In `compose.yaml`, change the first 8080:

```yaml
ports: ["127.0.0.1:8090:8080"]
```

Run `docker compose up -d`, and open <http://localhost:8090>.

## Safety

- `127.0.0.1` in `compose.yaml` means that only this computer can reach Pinbin. Leave it there. Other devices use an [https address](https-address.md).
- Never open the port of Pinbin on your router.
- Everybody who can run Docker commands on this computer can get a code and make a passkey.
- Pinbin does not run as the administrator, and it can write only into `data`.
