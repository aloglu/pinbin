# Development

The server is Python with FastAPI and SQLite. The page is plain JavaScript modules, without a framework and without a build step. Node plans the layouts and draws pictures of 3D models, with the same code as the page.

## Requirements

- **Python 3.12** and **Node 22** or later
- For all tests: **g++**, and **Chromium** or Chrome

## Layout

| Folder | What it holds |
| --- | --- |
| `pinbin/` | The server: records, sign-in, sharing, backups and the MCP server |
| `pinbin/static/` | The page |
| `pinbin/static/js/engine/` | The steps, pictures and checks of a project. The page and Node use the same files |
| `pinbin/node/` | The planners, the checks of a program, and the pictures for an agent |
| `pinbin/guide/` | The texts that an agent reads through the MCP |
| `pinbin/examples/` | The examples in these texts. A new Pinbin does not show them |
| `tests/` | One folder for each language, one for the browser, and invented projects |

[Internals](internals.md), [Engine](engine.md), [Design](design.md) and [Models](models.md) explain each area. [Decisions](decisions.md) says what was tried before.

## Run it

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
npm ci
PINBIN_OPEN=1 PINBIN_DATA=data uvicorn pinbin.server:create_app --factory --port 8080
```

Open <http://localhost:8080>. It is empty. To see invented parts and projects, fill another folder first, and use it as `PINBIN_DATA`:

```bash
python -m tests.sample demo projects draft
```

The picture in the README comes from this invented workshop, with nicer invented models for the board and the button. Never use a picture of a real workshop.

To build your own image, run `docker build -t pinbin .`, and write `image: pinbin` in `compose.yaml`.

## Tests

| To test | Run |
| --- | --- |
| Everything, with the coverage | `tests/run_all.sh` |
| The server | `python -m pytest` |
| The JavaScript without a browser | `npm run test:js` |
| The pages, on a desktop and a phone | `npm run test:browser` |
| Only some pages | `node --test --test-name-pattern="project steps" tests/browser/browser.test.mjs` |
| The tests themselves | `npm run mutation:js` and `mutmut run`. They make small mistakes on purpose, and a test must find each one |

- `tests/run_all.sh` fails if less of the code runs than `tests/coverage_min.json` says. `--raise-min` raises these numbers. Never lower them.
- The browser tests need about 5 processor cores and 6.5 GB for 6 browsers. `BROWSERS` sets how many run at the same time. On a small computer, run only the tests of what you changed, and let GitHub run the rest: push to a branch with a name that begins with `test/`. Delete the branch when its change is in `main`.
- `tests/python/test_docs.py` follows each link in these guides. `tests/python/test_ste_lint.py` finds British spelling and hard sentences.
- `tests/python/test_public.py` fails if something of a real workshop comes into the project.

[AGENTS.md](../AGENTS.md#testing) has the rules for new tests.

## Packages

`requirements.txt` names the packages of the server. The image takes the exact versions and checksums from `requirements.lock`. After a change of the first file, make the second one again. Its first lines have the command.

## Releases

A push to a branch runs the tests and publishes nothing. Only a signed tag makes a release, and only the owner decides on one.

1. Set the new number in `pinbin/__init__.py` and `compose.yaml`. Say what is new at the top of [CHANGELOG.md](../CHANGELOG.md).
2. Make `VERSION` in `pinbin/store.py` one higher if an older Pinbin could not read the new records correctly. Then the older one refuses to open them.
3. Push the commit to `main`, and wait for the tests.
4. Tag this commit, and push the tag:

   ```bash
   git tag -s v0.4.1 -m "v0.4.1"
   git push origin v0.4.1
   ```

The [workflow](../.github/workflows/docker.yml) stops if the tag and the number differ, if the notes are missing, if the commit is not on `main`, or if the number is released already. Then it runs all tests, builds the image once, starts it and uses it (`tests/image.py`), and publishes that same image. It makes the release on GitHub with the notes and `compose.yaml`, and moves `latest` to it. The image for ARM gets only a short test.

Never use a number twice. If a run fails before it publishes, correct the fault on `main`, and give the tag to the new commit.
