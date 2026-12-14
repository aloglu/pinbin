# Pinbin

Pinbin is a self-hosted web app for tracking your electronics parts, projects, and shopping lists. It runs on your own computer or server, stores everything in one local folder, and works well on both desktop and mobile.

For redesign work, start with the [current progress and decisions](PROGRESS.md) and [design brief](docs/design/README.md). The demos are proposals. The features below describe the existing app.

## What You Can Do

- **Inventory:** Track parts with photos, quantities, bin labels, voltage tags, care notes, and pinouts.
- **Projects:** Plan builds with interactive wiring maps, automatic safety checks (such as voltage mismatches), and checklists.
- **Shopping:** Group items by store, compare offers, combine orders to save on shipping, and move arrived items straight to inventory.
- **Glossary:** Look up electronics terms in plain English, linked directly to parts in your inventory and projects.
- **Bench:** Use interactive board pinouts, breadboard and resistor guides, basic calculators, and printable bin QR labels.
- **Share & AI Assistant:** Share a read-only link with [Guest Pass](docs/guest-pass.md), or connect an AI assistant through [MCP](docs/mcp.md).

## Try It on Your Computer

You need [Docker](https://docs.docker.com/get-docker/) installed.

1. Clone this repository and enter the folder:

   ```bash
   git clone https://github.com/aloglu/pinbin.git
   cd pinbin
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Open `.env` and set `LOCAL_DEV_MODE=true`.

4. Start Pinbin:

   ```bash
   docker compose up -d --build
   ```

5. Open `http://127.0.0.1:8080` in your browser.

Pinbin starts with an empty inventory: add the parts you own, by hand or through your AI assistant. The glossary starts with a set of basic electronics terms. To load your own starter parts on first boot, put them in `seed.json` (a JSON list of parts).

## Run the Tests

Pinbin has one command that runs every test:

```bash
pip install -r requirements-dev.txt
tests/run_all.sh
```

You also need Node 22 or later and Chromium or Chrome. The command does these steps:

1. It checks the syntax of all Python and JavaScript files.
2. It runs the Python tests and the Node tests.
3. It starts a test server with fixed test data (`tests/ui_fixture.py`). Then it runs the browser test on a desktop screen and two phone screens.
   It also runs the UI audit (`tests/test_ui_audit.mjs`). The audit opens every screen at three sizes, in light and dark themes, and checks it for layout faults, text contrast, small touch targets, controls without a name, covered controls and JavaScript errors. A finding that waits for a decision goes into `tests/ui_audit_known.json` with a reason, and each run prints it.
4. It measures how much of the code the tests run. If this share is lower than the minimum in `tests/coverage_min.json`, the run fails.

When you add tests, run `tests/run_all.sh --raise-min`. This raises the minimum to the new value. The minimum never goes down.

GitHub runs the same command before it publishes a new version.

### Mutation tests (safety code)

A mutation test puts many small errors into the code, one at a time, for example `>` instead of `>=`. Each error must make a test fail. An error that no test finds shows a weak test. Run these by hand after you change the safety code. They take a few minutes.

```bash
npm install            # once: installs StrykerJS (test tool only)
npm run mutation:js    # browser safety code: rules, build guide, board data
mutmut run             # server safety code (setup.cfg lists the files)
mutmut results         # list the errors that no test found
```

## Guides

- [Product vision and architecture](docs/vision.md) — How Pinbin, the owner, and AI agents can work together.
- [Deploy with Docker and Cloudflare](docs/deploy.md) — Host Pinbin safely behind Cloudflare Tunnel and Cloudflare Access.
- [Share Read-Only Access (Guest Pass)](docs/guest-pass.md) — Let someone browse your workbench without giving edit access.
- [Connect an AI Assistant (MCP)](docs/mcp.md) — Let an AI tool search your parts, plan projects, and update lists.
- [Configuration, Backups, and Local Dev](docs/configuration.md) — Environment variables, `.zip`/CSV backups, and running without Docker.

## License

Released under the [MIT License](https://github.com/aloglu/pinbin/blob/main/LICENSE).
