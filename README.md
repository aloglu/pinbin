# Pinbin

Pinbin is a workshop for your electronics: the parts you own, the list of what to buy, and the projects you build, step by step. It is made for somebody who is new to electronics. It runs on a computer of your own, and you use it in the browser or as an app on your phone.

![A step of a project in Pinbin on a computer and on a phone: a red wire goes from hole d10 to the plus line](docs/images/step.png)

- **Parts:** what each one is, how many you have, where it is, and what to be careful with. Many have a 3D model and a flat drawing with the names of the pins.
- **Projects:** a picture for every step, on a breadboard or on a board for solder. Each wire shows the two places it connects, and each test says what every result means.
- **Checks:** Pinbin looks for shorts, wrong voltages, too much current and more, and says what it could not check. It never says that a build is safe. You decide.
- **Your own AI agent:** it can plan a project with the parts you have, or write the record of a new part. A plan waits as a draft until you keep it.
- **To Buy:** what is missing, what you ordered, and what arrived.
- **History:** every change, who made it, and a way to undo it.
- **Yours:** no account and no cloud. You sign in with a passkey, and one file holds a backup of your records and photos.

A new Pinbin is empty. You fill it together with an agent, and after that it also works without one.

## Quick start

With [Docker](https://docs.docker.com/get-docker/), on the computer in front of you:

```bash
mkdir -p pinbin/data && cd pinbin
curl -fLO https://github.com/aloglu/pinbin/releases/latest/download/compose.yaml
echo PINBIN_OPEN=1 > .env
docker compose up -d
```

Open <http://localhost:8080>. Then [connect an agent](docs/connecting-an-agent.md) and tell it which parts you have.

`PINBIN_OPEN=1` means that there is no sign-in, so use it only on a computer that nobody else can reach. For your phone or a server, [give Pinbin an https address](docs/https-address.md).

## Documentation

- [Guides](docs/README.md): installing, an https address, using Pinbin, agents, backups, updating and troubleshooting.
- [What is new](CHANGELOG.md) in each release.
- [Development](docs/development.md): running it from source, the tests and the releases.

## License

Released under the [MIT License](https://github.com/aloglu/pinbin/blob/main/LICENSE).
