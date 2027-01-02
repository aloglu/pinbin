# Connecting an agent

An agent is an AI program that can use Pinbin for you. It adds parts, plans projects with the parts that you have, and corrects records. Pinbin speaks the [Model Context Protocol](https://modelcontextprotocol.io) (MCP), and agents that know it can connect. We tried Claude Code, claude.ai and Codex.

## The address

It is the address of your Pinbin with `/mcp` at the end.

| Your Pinbin | The address for the agent |
| --- | --- |
| On this computer, without a sign-in | `http://localhost:8080/mcp` |
| With an https address | `https://pinbin.example.com/mcp`. **Settings → Agents** shows yours, with **Copy** |

An agent on a website, such as claude.ai, cannot reach `localhost`, and also no address inside Tailscale. It needs a [public https address](https-address.md).

## Connect it

**Claude Code:**

```bash
claude mcp add --transport http pinbin https://pinbin.example.com/mcp
claude mcp login pinbin
```

Without a sign-in, use `http://localhost:8080/mcp`, and leave out the second command.

**claude.ai:** in its settings, add a custom connector with your address.

**Another agent:** add an MCP server of the type HTTP with your address. With passkeys, the agent must know OAuth, as the standard asks.

With passkeys, a page of Pinbin then opens. It shows who asks, and the website that gets the answer. Press **Allow** only if you just started this yourself.

## What to ask

Pinbin tells the agent how to work with it, so you can use your own words.

- “I have these parts. Add them to Pinbin.” Send a photo of each part from the front and the back, or the link to the shop.
- “What can I build with the parts that I have?”
- “Plan a light that comes on when it gets dark. Send it as a draft.”
- “I have 5 red LEDs, in drawer 2.”
- “The screen stays dark. Help me find out why.”

An AI makes mistakes, also with pins and voltages. Look at the sources of a new part, and read **Checks** before you build.

## What it can do

| It can | It cannot |
| --- | --- |
| Read your parts, projects, places and notes | Open Settings |
| Add and change parts, projects and the To Buy list | Add or remove passkeys and agents |
| Send a project as a draft. You press **Keep** or **Delete** | Make a link that shares something |
| Send a 3D model. It waits until you press **Keep** | Hide a warning in **Checks** because you said that it is fine |

**Settings → History** shows each change and who made it, and there you can undo it.

## Remove an agent

**Settings → Agents** shows each agent and the day of its last visit. Press **Remove**, and it cannot open Pinbin any more. An agent that does not come for 90 days goes from the list by itself.
