# An https address

On a phone or a server, you sign in to Pinbin with a passkey: your face, your finger or the code of your device. There is no password. Browsers allow passkeys only at an address that begins with `https://`, or on `localhost`. An address such as `http://192.168.1.2:8080` does not work for this.

So Pinbin needs a name with `https://`. Choose one of three ways. Then do [the last part](#then-make-your-passkey).

**Never open the port of Pinbin on your router.** Pinbin itself does not encrypt anything. The ways below add this.

| | Who can reach the address | You need |
| --- | --- | --- |
| [Tailscale](#tailscale) | Only your own devices | A free account, and the app on each device |
| [Cloudflare Tunnel](#cloudflare-tunnel) | Everybody, but they stop at the sign-in | A domain at Cloudflare |
| [Your own web server](#your-own-web-server) | The same | A domain, and a server that others can reach |

An agent that runs on your computer, such as Claude Code, can use each of them. An agent on a website, such as claude.ai, reaches Pinbin over the internet, so it cannot use a Tailscale address.

## Tailscale

[Tailscale](https://tailscale.com) connects your own devices in a private network. This is the easiest way.

1. Install Tailscale on the computer with Pinbin and on your phone. Sign in to the same account on both.
2. On the computer with Pinbin, run:

   ```bash
   tailscale serve --bg 8080
   ```

   On Linux, you can need `sudo` in front. The first time, Tailscale can show a link where you allow HTTPS. Open it, and run the command again.
3. Tailscale shows your address. It ends with `.ts.net`. Write it down without the `/` at the end.

## Cloudflare Tunnel

[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/) gives Pinbin a public address, and nothing is open on your router.

1. In the Cloudflare dashboard, open **Networking → Tunnels** and make a tunnel. Follow its steps to install `cloudflared` on the computer with Pinbin.
2. Open the tunnel, and then **Routes → Add route → Published application**. Choose the address, such as `pinbin.example.com`. Its service is `http://localhost:8080`.

Cloudflare sometimes moves these menus. [Their guide](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/) has the current ones.

If `cloudflared` runs in Docker too, `localhost` is the wrong place. Put both containers in one Docker network, and use `http://pinbin:8080`.

## Your own web server

With [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy), this is the whole setup. Caddy gets the certificate by itself:

```text
pinbin.example.com {
  reverse_proxy localhost:8080
}
```

## Then: make your passkey

Decide on the address first. A passkey works only at the address where you made it.

1. In `.env`, remove `PINBIN_OPEN=1`, and write your address in small letters:

   ```bash
   PINBIN_URL=https://pinbin.example.com
   ```

2. Run `docker compose up -d`.
3. Get a code. It works once, for 10 minutes:

   ```bash
   docker compose exec pinbin python -m pinbin.code
   ```

4. Open your address. Write the code, give the passkey a name, and press **Make a passkey**. Your device asks for your face, your finger or its code. Then Pinbin opens.

On another device, your passkey is often there already, for example with iCloud or a Google account. If not, get a new code with the same command, and choose **Sign in with a code**.

**Settings → Sign-in** shows your passkeys. There you can add one, give it another name, or remove it. The last one stays. Pinbin asks you to sign in again after 90 days without a visit.

**You lost every passkey?** Get a new code with the command from step 3. Your records stay as they are.

## Cloudflare Access

This is not necessary. [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) can stop strangers before they reach Pinbin. Make an application for your address, and set both values in `.env`:

| Name | Value |
| --- | --- |
| `CF_TEAM_DOMAIN` | The address of your team, such as `https://your-team.cloudflareaccess.com` |
| `CF_POLICY_AUD` | The audience tag of the application |

- With only these two, Cloudflare does the whole sign-in, and Pinbin checks each request.
- With `PINBIN_URL` too, a person needs both: Cloudflare first, and then the passkey. An agent needs one of them.

**To share a link with somebody,** one path must be public. Otherwise they see the sign-in of Cloudflare. In Zero Trust, open **Access controls → Applications**, the menu of Pinbin, **Edit → Destinations → Manage public paths**, and add `/share/*` ([their guide](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)). Then press **Apply** and **Save**. Make no other path public.
