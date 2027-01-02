# Pinbin guides

Pinbin keeps your electronic parts, your To Buy list and your projects. It runs on a computer that you own, and you use it in your web browser, on that computer or on your phone.

If you have never set up anything like this before, that is fine: every guide goes step by step and says what you should see.

## Set it up

| Your situation | Follow |
| --- | --- |
| I want to try it on **my own computer** | [Docker](docker.md) |
| I want it on my **phone**, or it runs on a **server** | [Docker](docker.md), then [An https address](https-address.md) |
| It runs, and it is empty | [Connecting an agent](connecting-an-agent.md) |

**What is Docker?** Docker runs a program in a closed box, called a *container*. You say which program you want and which folder it may keep its files in, and Docker does the rest. The [Docker guide](docker.md) starts from the beginning.

**What is an agent?** An AI program that can use other programs for you, such as Claude or Codex. It reads your parts in Pinbin, plans a project with them, and writes it into Pinbin for you to look at. It uses your own account with that company, so Pinbin itself costs nothing and sends nothing to an AI.

## Use it

- [Using Pinbin](using-pinbin.md): parts, To Buy, projects, checks, sharing, and the app on your phone.
- [Connecting an agent](connecting-an-agent.md): how to connect one, what to ask, and what it can do.
- [Backups](backups.md): one file with everything, and how to put it back.
- [Updating](updating.md): a new version, and the way back.
- [Troubleshooting](troubleshooting.md): what each message means, and what to do.

## For developers

- [Development](development.md): run it from source, the layout of the code, the tests and the releases.
- [Design](design.md): the look, the pages and the rules for each screen.
- [Engine](engine.md): how Pinbin plans a project, makes the steps and checks it.
- [Models](models.md): how a 3D model of a part is made.
- [Internals](internals.md): the records, the MCP server, sharing and the sign-in.
- [Decisions](decisions.md): what was decided, what was rejected, and why.
- [AGENTS.md](../AGENTS.md): the rules for an AI agent that works on the code.
