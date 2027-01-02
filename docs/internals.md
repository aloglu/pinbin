# Internals

The records, the MCP server, sharing and the sign-in. [Development](development.md) says how to run Pinbin and its tests.

## Records and the page

**Approved by the owner on December 23, 2026 (“Let’s give it a go”).** Build the first real Pinbin in three stages. The owner tries each stage before the next one starts.

1. **Parts.** Parts, stock and the shopping list, in Plain, on desktop and phone. The owner can correct a count, move a part and add a note. Every change can be undone.
2. **Projects with saved steps.** Projects made by the foundation. Marks for done steps are saved on the server, so a person can start on one device and go on with another.
3. **The agent's side.** The agent adds parts and projects as data through MCP. Pinbin works out layout, steps, checks and pictures.

**Stage 1 is live since December 23, 2026, with the owner’s yes.** It is the package `pinbin/`. A part that has no model shows its photo.

- **Four tables, not dozens.** `changes`, `records`, `versions` and `stock`. A record is a JSON document of one kind (`part`, `buy`, later `project`), checked by [kinds.py](../pinbin/kinds.py). This replaces the database and the MCP contract further down, which were written before anything was built. Keep their safety ideas, not their tables.
- **One way to write.** The page now, and the agent later, call the same function in [store.py](../pinbin/store.py): one message, one unique reference, one or more actions that all succeed or all fail. A retry never counts twice. An edit conflicts only when somebody changed the same field. A count is the sum of its movements. Undo is a change too, and it keeps later work.
- **The page starts complete.** The server puts the records and the plans in the first script. There is no build step. The page never shows a spinner for its own records.
- **The drawing and planning code of the demos is now the engine** in `pinbin/static/js/engine/`. Night light is in `pinbin/examples/`, and Knob timer is in `tests/projects/`.
- **Records say what a part is and how it looks. The engine only draws it.** The model is data in the record. A part without a model shows its photo.
- **The server refuses to start without protection.** It needs passkeys (`PINBIN_URL`), the Cloudflare sign-in, or `PINBIN_OPEN=1` on a computer that only the owner can reach. It keeps one copy of the database for each day with a change.
- **On a phone, a message lies on the picture.** At the bottom it covered the field that comes next. The browser test found this.
- **Deployment:** `docker build -t pinbin:<name> .` makes the image, and `docker compose up -d` starts it. The records are in `data/`, with daily copies in `data/backups/`. Before each update, keep the old image, its compose file and a copy of the data. An older image cannot always read newer records.
- **To run it:** `PINBIN_OPEN=1 PINBIN_DATA=<folder> python -m uvicorn pinbin.server:create_app --factory`. For a fictional workshop, first run `python -m tests.sample <folder> projects draft`. `tests/run_all.sh` runs all tests.

## Projects with saved steps

**Stage 2: projects with saved steps, live since December 23, 2026, with the owner’s yes.** New is that Pinbin remembers.

- **A plan and a build are separate.** The kind `build` holds what the person did: the project, the variant, the done steps, the colors of the wires, and `building`, `built` or `apart`. A second try is a new build, so an old one stays in the history.
- **Nobody sets a state.** The list derives it: **Step 5 of 28**, **Built**, **Waits for parts**, **Taken apart** or **Not started**. The last step makes it built.
- **A mark shows at once and is saved in the background.** Without a connection it stays on that device, also after a new start, and Pinbin saves it later. If two devices mark different steps at the same time, both marks count. An open project looks for news every 5 seconds.
- **A done step is known by its title.** Two steps of one project may not have the same title, and a test checks that. If a later version changes the title of a step, its mark is lost in a build that is not finished.
- **A project with a done step holds its parts.** Other projects then warn. **I took it apart** frees the parts, and Undo brings the build back.
- **Resistors and breadboard holes** have their own help since December 23, 2026: [Find a resistor and Holes](design.md#find-a-resistor-and-holes).
- Code: [projects.js](../pinbin/static/js/projects.js) (marks, states and words) and [project-view.js](../pinbin/static/js/project-view.js) (the picture).

## The MCP server

**Stage 3: the agent’s side, built on December 23, 2026.** An agent uses the address `/mcp`.

- **Five tools, one of them writes.** `guide`, `look`, `read`, `change` and `history`, in [mcp.py](../pinbin/mcp.py). `change` calls the same function as the page, so an agent’s change stands in the same history and can be undone. The history says “Your agent”. The old Pinbin had about 60 tools.
- **Try first.** With `try`, nothing is saved, and the agent reads the steps, wires, pins and checks as the person would. A change after its try needs no second search.
- **A project is a record now.** Night light and Knob timer became records with their layouts. Projects for solder followed on December 24: [how they are made](engine.md#a-project-for-solder).
- **The server runs the page’s own code in Node** ([worker.js](../pinbin/node/worker.js), [agent.js](../pinbin/node/agent.js)). So the agent, the page and the checks cannot disagree. Only Pinbin writes a layout. A search takes about 3 to 20 seconds.
- **Pinbin refuses, with the reason in words:** missing or wrong data, a layout with a mistake, and every **Stop**. A project that lies on the desk keeps its layout and its done steps, so that the picture matches the desk. These rules are in [work.py](../pinbin/work.py).
- **A part record can say how the part fits:** the field `fit` has its legs, size, power and limits, from the maker’s page. Then any project can use it. Pinbin draws it as a gray block until it has a model. A part that says “details not checked” gives a **Check first** in each project that uses it.
- **New checks:** the power that a part takes, a 3.3 V part on a 5 V pin, 400 mA for everything together, 200 mA for all pins together, and what one pin gives to everything on it. A pin gives power if the program sets it with `pinMode`, `analogWrite`, `tone` or a servo. The program must name its pins, because Pinbin chooses them.
- **The words of the agent** get hints from the plain language check and the list of hard words. They do not stop a change. Text from an agent never becomes a part of the page, and a browser test proves it.
- **An open page shows an agent’s change** within 15 seconds, and an open project within 5.
- **Limits, on purpose:** one breadboard, half-size or [full-size](engine.md#main-boards), with USB power. At first only an Arduino Uno, and since December 26, 2026 [any main board](engine.md#main-boards) whose record is complete. No photos from the agent. Pinbin does not compile a program.

## Drafts

**Drafts, approved and built on December 23, 2026.** An agent’s plan can be seen in Pinbin before anything is saved.

- **How it goes:** the agent sends `change` with `draft`, and gives the link in the chat. The project stands under **Projects**, in the group **Drafts**, with its model, steps, wires and checks. The person chooses **Keep** or **Delete**, or tells the agent what to change. The open page then shows the new version.
- **A draft changes nothing else.** It holds no parts and marks no steps. Its new parts are only on its own page. The page says what **Keep** adds besides the project, such as a part and a shopping row.
- **One project, one draft.** A new version takes the place of the old one and keeps the layout if it is still right.
- **Keep saves exactly what the person saw,** as one change. Pinbin refuses if the draft or a field changed in the meantime, or if the project on the desk has another layout. Undo gives the draft back, and it can be kept again.
- **Only Pinbin writes a draft record.** It holds the agent’s own actions, and `keep` runs them. The rules are in [work.py](../pinbin/work.py).
- **The first draft of an agent** showed two faults, and both are fixed for every project.
  - The page stayed empty after the update, because something between the server and the browser kept old program files for hours, although Pinbin said `no-cache`. Now each version of Pinbin has its files at its own address, `/static/v-…/`, so old and new can never mix. The browser can also keep them, so a page loads with far fewer questions to the server. A page that was open during an update loads again at the next step to another page.
  - The text screen in 3D had only the letters of the first projects. Now it has the complete letter table of its chip. Pinbin refuses a sign that the screen does not have, and names it.

## Speed

**Speed, December 23, 2026.** Pinbin was slow on a phone. Measured on a phone-sized page with the processor slowed down 4 times, old and new one after the other. The numbers are for the two examples and one project for solder.

| | Before | After |
| --- | --- | --- |
| Words after opening a project | 1.5, 0.7 and 1.5 s | under 0.1 s |
| Another step | 57, 62 and 198 ms | 26, 23 and 26 ms |
| One picture while the model turns | 15, 27 and 21 ms | 10, 8 and 7 ms |
| Pieces that the graphics chip draws | 375, 681 and 240 | 58, 118 and 50 |

- **The words come first.** The model follows when it is ready. It takes about a second, once for each project and visit.
- **The shadow is drawn only when a thing or the light moves,** not when the eye moves.
- **Meshes of one thing with the same material are joined.** The originals stay out of sight for a tap, the flat sides and another wire color.
- **Steps, wires and checks are made once,** until something changes. The rows stay when only another one is chosen.
- **It looks the same.** Sixteen pictures from before and after differ in at most 11 pixels each. A test counts the pieces, so a new model cannot make it slow again without notice.
- **Not measured:** a real phone and its connection. The computer for the tests has no graphics chip, so the time that the chip itself needs is unknown.

## Storage

- **Places must work at scale** (the owner, December 25, 2026). An organizer has drawers such as A1 to A5 and B1 to B5, and a second one can have the same labels. **The owner said yes to the demo on December 25, 2026. The owner said yes to the finished pages on the same day:** an organizer is a record of its own, with a name and the number of drawers in each row. A place is then the organizer and the drawer, such as “Desk organizer, A2”. Places shows a small picture of each organizer, and its page shows the drawers from the front. The row **Place** of a part shows its drawer in that picture. **The open row Place** follows the fixed rules of the panel: the list of places that is there today, now with the organizers too, and below it the drawers of the chosen one. One press on a drawer moves the part, with Undo. A choice of another organizer moves nothing yet, and a line says where the part is. A blue row, such as **Drawer A2**, leads to the drawer. A part that is too large still goes in, and the message says so. An earlier version had its own heading, buttons for the organizers, **Move** and **Cancel**: two presses more, and no way to choose a box or None. Places without drawers, such as a box, stay words. The person sets the organizer in Pinbin: rows, drawers, and the inside size of a drawer in mm. The person edits the picture itself: they press a drawer, and choose if a size is for this drawer, its row or all. **+** stands at the end of each row and below the last one, and copies what is beside it. Each drawer has its own size (the owner’s request). The owner rejected the first editor, a form beside the picture with loose buttons. A drawer in the picture shows only its label, never its size, because many drawers in a row leave no space (the owner). **One screen with three states** (December 25, 2026, after the owner found edges and controls that moved): the page of an organizer, its editor, and **Put parts in a drawer** have the title, the picture and the panel in the same place, with the same edges. In the editor, the title itself is the field for the name. A separate row for the name had pushed the panel down. **Cancel** and **Save** always stand top right, above the panel. **Remove** has one place. The labels say **Inside width**, because a person who measures the outside gets a number that is too large. The line “Inside size, if you know it.” is gone. The drawing beside the fields has the shape of the chosen drawer, and a broken line for a number that is not known. For a row or for all, it shows every drawer in one scale (the owner). **Put parts in a drawer** is a page of its own and not a small list (the owner): search, kinds, pictures, and all parts of a kind with one press. **One title line** (December 25, 2026, the owner found that the title jumped on the way in): **Storage › Desk organizer › Add parts to A1**. Each name leads to its page, and no word moves between these pages, not by half a pixel. The tabs of the editor are **This drawer | This row | All 12**. The button names what it takes away: **Remove drawer**, **Remove row** or **Remove organizer**. A narrow **+**, as high as its row, stands directly after the last drawer, and **+ Add a row** stands below. Their space is free before the editor opens, so no drawer moves. The agent had moved the + away, first as two wide buttons below the drawers, then as small loose squares outside the picture. The owner rejected both: the old + was clear. Every picture shows the drawers in their real shape (`drawnAs` in `organizers.js`), the editor shows the same picture as the page, and the picture is 780 pixels wide at most. **The page of a box is a normal list of parts** below the names of their kinds, as in Parts and in Incomplete (`places.js`). A large picture of the box with a panel beside it was an invention of the agent, and the owner rejected it: it showed the same parts twice, and no other page looks like that. **Add parts** opens the same page as for a drawer. Its address is its name, and Back finds it after a rename. A place still has no record. On the page to put parts in, a tick means that the part is there, and the tab **Here** takes parts out. The window for a place and the open row of a place are gone. The pictures in a drawer show one of each kind first, as many as the drawer has space for. A page with changes asks before the person leaves it. **A name belongs to its drawer** (the owner, December 25, 2026, against an earlier proposal of the agent). Pinbin never changes the name of another drawer, because the paper labels on the real organizer stay as they are. A drawer that goes away leaves a gap, and its parts have no place then. A name can be any word, up to 24 letters, and two drawers of one organizer cannot have the same name. A new drawer gets the next free name, such as B6. **Count from** names a whole row or all drawers from A1 or from 1. In the record, each drawer has an id that never changes, so a new name moves no part. The page says that Pinbin does not know how thick a part is (the owner asked for this). **Never ask for a photo of an organizer** (the owner): it is large, its plastic is transparent, and a photo does not show the depth. The agent reads the organizer and can suggest a drawer for each part. The suggestion waits, and the person presses Keep or Delete. **The agent never suggests a drawer with loose metal parts for a battery.** **The agent has two ways (the owner, December 25, 2026).** (1) Move: the person names the drawer, and the agent changes the place of the part at once with the same `edit` as today. The change is in the history, and Undo works. Pinbin refuses a drawer that does not exist, and says when a part is too large. (2) Suggest: the agent chose the drawers, or the person wants to look first. The agent sets the field `suggest` of the part, with the drawer and a few words why. This is not a draft: a move of the part removes its suggestion in the same change, and Undo brings both back. `look` and `read` give the agent the drawers, their sizes, what is in them and what waits. **In the code:** the kind `organizer` in `kinds.py`; the drawers, their numbers and the words of a place in `store.py`; `organizers.js` (pictures, the page of one organizer, the row Place), `organizer-edit.js` (the editor) and `put-parts.js`. The place of a part in a drawer is `@desk/7`: the id of the organizer and the number of the drawer. **Go back:** an older Pinbin cannot read a record of the kind `organizer`. Remove the organizers first, or use the copy of the data from before. **Only while there is work that is not saved,** `app.js` listens for `beforeunload`. With a listener that is always there, the test browser did not open the next page. **A suggestion stays until the person decides** (the owner: it was gone after one press). The drawers with a broken line stay in the picture, the tab **Suggested** brings the list back, and Places shows a label such as **5 suggested**. The person can keep or delete it for one drawer or for all. A part that the person moves by hand leaves the suggestion. No part record has a field for its size, but each drawing is in mm (`ART` in `drawing.js`), so Pinbin knows the length and width of each part that has a drawing. The thickness is still missing.
- **The audit after the owner’s yes** (December 25, 2026). The owner asked for a check of the whole change, of the tests and of the agent’s side, with repairs and without questions in between.
  - **The agent and Storage.** `look` also lists the places without drawers, with the number of parts and the address. A box keeps its spelling, so “blue BOX” never makes a second box, and a change that moves all its parts can still give it another spelling (`_boxed` in `store.py`). The name of a drawer alone, such as “A2”, is refused with the right words, because it made a new box without a warning. If an organizer loses a drawer, the answer names the parts that have no place now. The guide has one section **Storage** for organizers and boxes.
  - **American English,** in all fixed texts, dates, guides, notes and names in the code. Records from before stay as they are, and Pinbin reads both spellings: a wire with `Grey`, `colour` in a project, `{colour X}` in a text, and the address `/settings/colours`. No step title changed, so no mark of a finished step got lost.
  - **Tests.** Mutation tests for `store.py`, `kinds.py`, `work.py` and `backup.py`. New tests came from them, for example wrong limits on a part that no project uses yet. mutmut cannot judge the functions of `kinds.py` that run once at the start, so each of those mistakes was written into the file and tested: all 175 were found. A test of the organizers read the page before it had the new records, and failed when the computer was busy.

## History

**History of all of Pinbin,** in Settings (the owner, December 25, 2026). The owner said yes to the finished page on the same day. **Live since December 25, 2026**.

- **Everything that changes in Pinbin stands there** (the owner; the agent had advised only the workshop): each change of a record, and also sign-ins, sign-outs, refused tries, passkeys, agents, links and backups. Not there: the colors in Settings, because they stay in the browser of one device, and looking at a page.
- **The page:** a line **History** in the group Records. Rows with two lines below the name of each day: the part or project, and what happened. A change of many parts is one row with its message. All that somebody did on one day for a project that they build is one row. An event without anything more to say does not open. 50 rows come at once, and **Show older changes** brings more (`log.js`).
- **The open row is one gray block together with its list** (the owner: the items must look like a part of it). **Undo stands on the right, in the line with the text,** also in the tab History of a part (`doneBy` in `rows.js`). After Undo, its space stays. A new row comes at the top, and what the person looks at keeps its place, also on a page that is shorter than the screen (`scrollFar` in `details.js`).
- **Two sources, one list** (`everything` in `log.py`, `/api/log`). The changes come from `pinbin.db`, so everything from before is there too. The events stand in the table `events` in `access.db`, next to the passkeys: not in a backup, and no agent can read them. They never hold a key, a code or the address of a link. They start on the day of this version, with the first day of each passkey, agent and link that exists then.
- **Refused tries** of 24 hours are one event with a number, because anybody can try, and nobody may fill the list.
- **Which agent made a change** stands in `actor`, such as `agent Claude`. Older changes only have `agent`.
- **A restore** puts the history of the file in place of the present one. The row about it says so, and the events stay.
- **Two faults that the tests found before it went live:** without an answer from the server, the page asked without an end. On a phone, the way from the list back to History showed old rows.

## Sharing

**The owner’s answer:** links for projects and for parts, and everything is read-only. A link to the To Buy list can come later. Read-only access to all of Pinbin comes with passkeys.

- **Share** stands next to the name of each project and each part. It is blue while a link exists. The window says who can see what. **Send link** opens the list of apps on a phone, and **Copy link** copies it on a computer. **Stop sharing** asks first. A later link is always a new one.
- **A visitor** sees the same page as the owner, without lists, search and settings ([share.js](../pinbin/static/js/share.js), `ST.guest`). They can go through the steps and look at both variants. Nothing is saved. A new load of the page shows the newest version.
- **The server decides what leaves Pinbin** ([share.py](../pinbin/share.py)). It has a list of the fields that a visitor may see, so a new field stays private until somebody adds it there. Private are: other parts and projects, counts, places, notes, photos, history, wire colors and the state of the build. A shared project brings its parts with their name, model, description, drawing and legs only. A source without an address, and what a 3D model was made from, can name photos and tests of the owner. So their words stay private in every kind of link (December 27, 2026).
- **A warning about the owner’s copy** (`check`) comes along with a shared part. It can matter for safety. Its words speak to the owner, so “your chip” means the owner’s chip.
- **The links are in `data/access.db`**, not in the records and not in the backup file. A restore never brings back a link that was stopped. Nobody can guess a link: it has 128 random bits. An agent has no tool for links.
- **Everything under `/share/` is open to everybody**, with the files of the page under `/share/static/`. Everything else still needs the sign-in ([access.py](../pinbin/access.py)). Never put anything else under `/share/`.
- **Cloudflare Access** needs one public path. In [Zero Trust](https://one.dash.cloudflare.com/): **Access controls**, **Applications**, the menu of Pinbin, **Edit**, **Destinations**, **Manage public paths**, add `/share/*`, **Apply** and **Save** ([their page](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)). Without it, a visitor sees the sign-in.
- **To Buy: Send list** (built on December 24, 2026, the owner said yes on the local build). It puts the rows that are not ordered yet into a message, as plain text: the number, the name, the model and the shop link. No price, note or order. It makes no page and no public link, because some names and numbers do not need them.

## Passkeys

**The owner’s decision:** Pinbin gets passkeys, so that it is safe without Cloudflare Access.

You open the address and confirm with your face, your finger or the code of the device. There is no password. So Pinbin also works for people without Cloudflare Access. It needs an address with `https://`, in `PINBIN_URL`. The [README](https-address.md#then-make-your-passkey) has the steps.

- **The first passkey.** `docker compose exec pinbin python -m pinbin.code` gives a code that works once, for ten minutes. After ten wrong codes, it is gone. So a stranger who finds a new Pinbin first cannot take it.
- **More devices.** A passkey usually comes along to your other devices by itself, for example with iCloud. Settings lists the passkeys, adds one and removes one. The last one stays.
- **A lost passkey.** The same command gives a new code. Whoever has the server has Pinbin. There is no way back by email.
- **Agents.** The person gives the agent only the address. The agent opens a page of Pinbin, the person presses **Allow**, and the agent gets its key by itself: [OAuth](#oauth-for-agents). The key opens only `/mcp`, so an agent cannot make keys or passkeys.
- **Saved in `data/access.db`** ([keys.py](../pinbin/keys.py)), not in the backup file: a backup in wrong hands opens nothing, and a restore changes nobody’s sign-in. Codes, agent keys and sessions are saved only as hashes. A session ends after 90 days without a visit, and at once when its passkey goes.
- **Checks.** [`webauthn`](https://pypi.org/project/webauthn/) checks the passkeys. We do not write this part ourselves. Each question of the server counts once, for five minutes, and the device must know the person (`userVerification: required`).
- **What is open without a sign-in** ([access.py](../pinbin/access.py)): the page for the sign-in, the files of the page, `/share/`, `/healthz`, and the addresses where an agent asks for its key (`/.well-known/`, `/oauth/register`, `/oauth/token`). A page without a sign-in answers with 401 and the page for the sign-in, at the same address. So the address that the person wanted opens afterward.
- **Both locks.** With Cloudflare Access and `PINBIN_URL`, a person needs both. An agent needs one of them.

## OAuth for agents

**OAuth for agents (built on December 24, 2026, the owner said yes to it).** At first, the person had to make each key by hand. The owner asked why, because their other apps do not need that. Keys by hand are gone since the same day: nobody used one, and they worked until somebody removed them. A program that cannot open a page cannot connect. The code is in [oauth.py](../pinbin/oauth.py), after the [MCP standard](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) and [what Claude needs](https://claude.com/docs/connectors/building/authentication).

- **A registration is signed, not saved.** The name of a client holds its own name and addresses, with a signature. So strangers cannot fill the database. Only Dynamic Client Registration works, which all Claude apps use. The standard has a newer way (Client ID Metadata Documents), but there the server must fetch an address that a stranger chose. Add it when an agent needs it.
- **The page** shows who asks, and the website that gets the answer. The name comes from the agent, so it can be false. The website cannot. Pinbin sends the browser on only after the person pressed a button, also after a mistake.
- **Keys.** One works for an hour, and a second one gets new ones, for 90 days after its last use. Each second key works once. When an old one comes again after two minutes, somebody has a copy, and the agent loses its access. A code that comes twice does the same.
- **An agent that did not come for 90 days** goes from the list, because its keys are dead.
- **Tried** with Claude Code, claude.ai and Codex.

**The trade-off.** Cloudflare Access stops strangers before they reach Pinbin. Without it, Pinbin does this alone, so a mistake in our code counts more. Cloudflare Access therefore stays as an option in `.env`.

**Still open:** the speed on a real phone, and a test with five ordinary project requests.
