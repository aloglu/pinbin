# Troubleshooting

Look first at what Pinbin says. Run this in the folder with `compose.yaml`:

```bash
docker compose logs pinbin
```

## Pinbin does not start

**“Nothing protects this Pinbin. Set PINBIN_URL…”**
You did not choose how to sign in. Write `PINBIN_OPEN=1` or `PINBIN_URL` into the file `.env` next to `compose.yaml` ([the choices](docker.md#step-3-choose-how-you-sign-in)), and run `docker compose up -d`.

**“PINBIN_URL must be the address of this Pinbin in small letters…”**
Write the whole address, with `https://`, in small letters, and without anything after the name. `https://pinbin.example.com` is right.

**“Set both CF_TEAM_DOMAIN (with https://) and CF_POLICY_AUD, or neither.”**
One of the two is missing, or the first one does not begin with `https://`. See [Cloudflare Access](https-address.md#cloudflare-access).

**“A newer Pinbin changed these records, and this one cannot read them…”**
You went back to an older release. Nothing was changed. Write the newer number again, or [go back with your copy](updating.md#go-back).

**“Permission denied: '/data/photos'” or “unable to open database file”**
Pinbin cannot write into the folder `data`. On Linux, give the folder to the user of Pinbin, which is usually 1000:

```bash
sudo chown -R 1000:1000 data
```

If you set `PINBIN_USER`, use its two numbers.

**“port is already allocated”**
Another program uses port 8080. [Choose another port](docker.md#another-port).

## The page does not open

- **On the same computer:** run `docker compose ps`. It must say `(healthy)`. Then open `http://localhost:8080`, with `http` and not `https`.
- **On your phone:** `localhost` means the phone itself there. Use your [https address](https-address.md). With Tailscale, it must be on, on both devices.

**“Pinbin refused this host name.”**
You use Pinbin without a sign-in, and with a name that it does not know. Add the name to `.env`, such as `PINBIN_HOSTS=pinbin.local`, and run `docker compose up -d`.

## Signing in

**“This browser cannot use passkeys.”**
The address does not begin with `https://`, or the browser is too old.

**There is no passkey for this address.**
A passkey works only at the address where you made it. If the address is new, [get a code](https-address.md#then-make-your-passkey) and make a new passkey.

**The code does not work.**
It works once, for 10 minutes, and after ten wrong tries it is gone. Get a new one.

**Somebody opens your link and sees a sign-in of Cloudflare.**
Make the path `/share/*` [public](https-address.md#cloudflare-access).

## Agents

**The agent cannot connect.**
The address must end with `/mcp`. An agent on a website cannot reach `localhost` or a Tailscale address.

**The agent was connected, and now it is not.**
Its key ends after 90 days without a visit, or somebody pressed **Remove**. Connect it again in the same way.

**“This changes nothing”**
The record already has what the agent sent. Nothing is wrong.

**The agent says that it cannot place a part, or that it finds no layout.**
Ask it to read the message of Pinbin again and to correct the record of the part or the project. Pinbin does not make a plan that it cannot check.

## Saving

**“Not saved. Pinbin does not answer.”**
The connection or the server has a problem. Press **Try again**. A step that you marked as done stays marked on this device, and Pinbin sends it later.

**“Not saved. You are signed out.”**
Sign in again, and then do the change again.

## Still a problem?

Open an [issue on GitHub](https://github.com/aloglu/pinbin/issues). Say what you did, what you expected, and what the messages say. Leave out your address and every code.
