# What is new

Each number is one release. Pinbin does not change by itself: you choose the number in `compose.yaml`.

## 0.4.0

The first release with a number.

- **Projects on a board for solder.** Pinbin plans them, with up to four boards in one project, and checks them like a project on a breadboard.
- **Your marks are safer.** A step that you marked as done stays marked when the connection or the server has a problem.
- **No waiting for small changes.** You can save a note, a place, a photo or a count while Pinbin plans a project.
- **Safer without a sign-in.** With `PINBIN_OPEN=1`, only `localhost` and number addresses open Pinbin. If you use another name, such as `pinbin.local`, write it in `PINBIN_HOSTS`.
- **Better plans from agents.** Agents can read three complete examples, and Pinbin tests each of them.
- **No mix of old and new.** From this release on, Pinbin does not open records that a newer Pinbin changed in a way that it cannot read.
