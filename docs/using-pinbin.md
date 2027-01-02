# Using Pinbin

Pinbin has three lists: **Parts**, **Projects** and **To Buy**. Next to them are the search and **Settings**. Choose a line, and its picture and details open. On a phone, use the arrow at the top to go back.

To search, press the magnifying glass, or the key `/`. Pinbin looks for names, places and words.

## Parts

Each part has its picture, a short explanation, and a warning if you can break something.

- **3D** and **Flat** show its model and a drawing with the names of the pins. Drag the model to turn it. **Photo** is there if the record has a photo.
- **Owned** is your count. You can change it yourself, and also **Place** and **Note**.
- **Pins** or **Legs** says what each one does. Press one to see it in the picture.
- **Sources** says where the facts come from. Look there before you trust a number.
- **Similar** shows other parts of the same kind.

You add a new part through [your agent](connecting-an-agent.md). If it sends a new 3D model, the part shows **New model**. Compare it with your real part, and press **Keep** or **Delete**.

**Where is it?** **Settings → Storage** holds your places, such as a box or an organizer with drawers. **Settings → Incomplete** shows the parts without a check, a photo or a place.

## To Buy

The small cart at the top of a part puts it on this list. Your agent adds what is missing for a project.

1. Press **Ordered** after you buy it.
2. Press **Arrived** when you have it. Pinbin then adds it to your count. If a whole order came, press **All arrived**.

**Copy list**, or **Send list** on a phone, gives you the rows that are not ordered yet as a message.

## Projects

A new project from your agent is a **draft**. Look at the steps, the parts and the checks. **Keep** saves it. **Delete** removes only this plan, and your parts stay as they are.

Each project has:

| Tab | What it shows |
| --- | --- |
| **Steps** | What to do, one thing after the other |
| **Wires** | Each wire, and the two places that it connects |
| **Parts** | What you need, and what is missing |
| **Checks** | What Pinbin found, and what it could not check |
| **Program** | The program for the main board, if there is one |

### Read the checks first

| Label | What it means |
| --- | --- |
| **Stop** | Something is wrong. Do not build it. Ask your agent to correct it |
| **Check first** | Pinbin does not know enough. Read it, and do what it says before you connect the power |
| **No problem found** | Pinbin looked at this one thing, and found nothing |

“No problem found” does not mean that the build is safe. Pinbin sees only what is in its records. It cannot see a broken part or a wire in the wrong hole.

### Build it

Press **Start**. Each step has one picture. A wire step shows the wire above its two empty holes, with their names. Press **Done**, and the next step opens. Pinbin remembers where you were, also on another device.

The order of the steps keeps you safe, so do not change it. Unplug everything first. Ground comes before the other wires. Test for a short before you connect the power, and connect the power last.

A test step lists every result that is possible, such as **No beep** or **Keeps beeping**, and what to do. If a result says stop, stop there.

When you take a project apart, press **I took it apart**. Its parts are then free for other projects. The box at the top of a project puts it into the **Archive**, at the end of the list.

## Share something

**Share**, at the top of a part or a project, makes a link. Everybody with the link can look at it, and nobody can change anything. They do not see your counts, places, notes, photos or other parts. **Stop sharing** ends the link.

**Settings → Sharing** makes one link for all your parts and projects, with counts and photos. It leaves out To Buy, places, notes, the history and Settings.

A link works for somebody else only if they can reach [your address](https-address.md). With Cloudflare Access, [make one path public](https-address.md#cloudflare-access) first.

## History

**Settings → History** shows each change and who made it. Open one, and press **Undo**. Undo keeps what you changed later. If it cannot do this, it says so and changes nothing.

## On your phone

Pinbin can be an app on your home screen. You need an [https address](https-address.md).

- **iPhone:** open Pinbin in Safari. Tap **Share**, and then **Add to Home Screen**. The app asks you to sign in once more.
- **Android:** open Pinbin in Chrome. Tap the menu, and then **Add to Home screen**.
