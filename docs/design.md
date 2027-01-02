# Design

How Pinbin looks and behaves. [AGENTS.md](../AGENTS.md) has the short rules for the work, and [Decisions](decisions.md) says why something is as it is.

## Principles for every screen

- **Design from the task.** Pinbin's existing workflows are optional references. A proposal can replace the entire sequence, including where a task starts and ends. Judge it by how well a beginner can complete the task, understand risks and recover from problems. Explain what to keep or change and why. Preserve approved decisions until the owner approves a replacement.
- **Use what exists.** Before a new page or control, find the page in Pinbin that shows the same kind of thing, and use its form. Parts are always a list below the names of their kinds. A color behind a row marks what is chosen or open, never a whole list. A name of a page or a menu is one or two words, not a sentence.
- **Be consistent.** Compare appearance, behavior, timing, position, and feedback across Pinbin. Controls that make the same promise must respond predictably. Different content can require a different appearance, such as color samples in a menu. Keep the interaction the same. Allow a behavioral exception only as a last resort, and explain why.
- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- **Keep related actions together.** Place controls near what they change and keep the result easy to see. A menu opens next to its trigger; an inline expansion opens predictably underneath. Do not scatter related actions or hide them in another menu just to group them.
- **Preserve useful structure.** Judge each boundary in context. A subtle divider helps the eye follow a row. A critical warning must stand out from ordinary text and links without relying on color alone.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen—for destinations, settings, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **Use available space for the task.** Let models, diagrams and lists use the available width and height. Fit the subject to its frame. Keep text lines short enough to read comfortably.
- **Keep the view stable across Pinbin.** Assume hands may be busy. Keep the model, controls and selection in place as content changes. Fit the key result in view. Let longer lists scroll separately when necessary. Avoid extra actions and show only essential text. Keep safety warnings visible.
- **No unnecessary descriptions.** Do not add explanatory helper text, UI narration ("Drag to turn", "Tap again to clear", "Routine edits save directly"), redundant captions under self-explanatory badges, or demo-only disclaimers. Demos should represent the real end UI; state any omitted prototype pieces in chat, not inside the screen. Keep text only when it is genuinely necessary for a novice to understand the electronics, physical action, or safety risk.
- **Make the workshop enjoyable to use.** Use the models and the way things react to make a task easier to understand and good to do. Keep the task central.

## The look

The name of this look is Plain.

Demo. The owner chose it: “I most certainly want to build Pinbin on Plain, yes. This is a good design language for us.” The owner had asked for something more utilitarian, with a coherent and consistent design language, and has no examples to share.

Rules of the language:

1. One row shows every record: part, pin, wire, step and check. Name on the left, value on the right.
2. One place explains the selected thing: under the picture. It has a fixed height, so nothing moves. The heading, the text and the buttons each keep one place in it. A wide screen sets the heading on the left, larger text beside it, and the buttons in the top right corner, like the picture's own controls.
3. One selection style: a light blue row with a blue bar at its left edge and a bold name. An open tab has a bold name and a blue line under it. Both differ from a button on purpose.
4. Each color has one meaning. **Blue** is for the chosen thing, links and the one main button, which is filled. **Green** is for done, built and **Good**. **Yellow** is for waiting and **Check first**. **Red** is for **Stop**, and for each button that takes something away. In the window that asks first, that button is filled with red. All other color belongs to parts, wires and the rings around holes. **Good** is about one test, never about the whole build. Those labels judge a build, or a choice such as a resistor for an LED. A part on its own never carries one. Its advice shows as **Before you connect it**, with **Not checked yet** in Details. The owner saw the old label, **Check this**, on most sensors and could not tell what it asked.
   - Order in a row: the name is the strongest. Its value is smaller and gray. A state has its own mark and color. Names of projects are bold. Group headings sit on a gray band.
   - A test keeps every text at a contrast of 4.5 to 1 or more, in light and dark. The owner uses dark.
5. The picture of a part is realistic 3D. The interface around it stays flat. Flat drawings serve small list pictures, exact wiring and parts with no model. One tap changes between 3D and flat, and the selection stays.
   - **Flat shows six sides:** Top, Bottom, Front, Back, Left and Right, in a row under the picture. They are drawn from the 3D model without perspective or shadow, so flat and 3D cannot disagree. The wiring keeps its own drawing for Top, and for Bottom on a board for solder. A side with no source says **This side is not drawn in detail yet**.
   - **Reset** shows everything again: no choice, no dimming, the first view. It keeps the open tab, 3D or Flat, the variant and the marks for done steps. The start button then says **Go on with step …**.
   - **Back to step …** (or the wire, or the part) appears in the picture after the person moves the view. It returns to the close view of the chosen thing. Reset did this before.
6. One typeface, Atkinson Hyperlegible Next, because it separates 0 and O, and 1, l and I.
7. Desktop shows list, picture and rows together. A phone shows the list, then the picture above the rows.
8. The list on the left goes to a page. The rows on the right only show. A row lights its part in the picture and explains it in the strip, and an **Open** button there goes to its page. No row on the right leaves the page.
9. After Open, the header names the page to go back to, and the list on the left keeps its place. Back restores the tab, the selected row, the scroll position, the previewed fix and the camera. The browser's Back does the same.
10. A change that can be undone happens at once and offers Undo, also after moving to another page. A change that cannot be undone asks first and says what is lost. The demo has none.
11. The header of a project counts its results, for example **1 Stop** and **1 to check**. Pressing the count opens the list of checks, worst first. A phone shows only the count of Stops when there is one.
12. **The person chooses the color of each wire.** The plan only suggests one. A person takes the nearest wire of the right type. A plan or an agent that names wires by color then speaks about colors that are not there.
    - A wire is named by its job and its two ends, for example “Button signal, A0 to a10”. No fixed text may name a wire by its color. A test checks this. A text can add the color from the record. The battery plug is the exception, because its red and black wires come with it.
    - A wire step has three pieces. Under the heading: which wire to take, by type and color (**Pin to pin**, **Pin to socket**, **Short bent wire**). Biggest: where it goes, as **j19 → − line at the back**. Below, smaller and gray: why.
    - **The color block is the button.** It shows the color of the wire, with a small arrow. Pressing it opens ten named colors in the place of the reason, and pressing it again closes them. The block is flat color without a border. On hover and press only its shade changes, and when the menu is open the arrow points up. A ring around it was tried, and the owner found it terrible. The owner proposed the block and likes the arrow. **Lesson:** a small request gets the plain version, without extra decoration. It replaced the words “Change color”, which looked like a link to another page. The first version showed ten bright blocks at every wire. They were louder than the instruction, for a choice that a person makes now and then. The owner asked if that was good design, and it was not. **Lesson:** an optional choice never outshines the instruction. Look at a new screen at 1920 pixels too, because the owner uses a wide screen.
    - **The board hides what is inside it.** Nothing covers the chosen thing, except the board that it goes into. Before, the pin of the ground wire showed through the dimmed breadboard and seemed to end next to the + mark, although the wire was in the − line.
    - A red ground wire or a black power wire shows **Check first**, in the step and in Checks. It never stops the person. The owner chose a warning over a refusal.
    - Pinbin does not ask how many wires of each color the person owns.
    - **For MCP:** the agent reads the chosen color with each wire, and can set one or many (“I only have yellow and orange”). It names a wire by its ends first. The demo has no agent, so this part is not built.
**Trade-off.** Calm and fast, but plain. The models carry all the character, so a part without a model looks weaker.

## Descriptions

**Descriptions: style approved by the owner, December 22, 2026** (“The way you write the description is good now”). The reader knows very little about electronics, and the first descriptions were hard to understand. The texts passed the STE check, but they explained one unknown word with another. All texts in the demo are rewritten to these rules:

1. Say first what the thing does for the person. Then say what to do, and what happens if it goes wrong.
2. Do not explain a technical word with another one. Write “electricity” and “the way back”. Do not write “current” or “return path”. Keep a technical word only if it is printed on the part or the person must search for it, and make it tappable.
3. Use one comparison everywhere: water in a pipe. Voltage is the pressure, current is the amount that flows, and a resistor is a narrow piece.
4. Put numbers last, and say what each one means. “5.9 mA” alone says nothing. “It can take 20 mA, so it does not burn out” does.

A test refuses a list of technical words, long texts and long sentences. It cannot tell if a text is clear. The owner's reading is the real test. Agents write most texts in the finished app, so the MCP instructions must carry these rules with examples.

## The details panel

**The rules of this panel** (December 25, 2026). The owner rejected three pictures: facts behind a tab; a band with a large number and a grid of facts, which also took away the explanations in the rows; and gray names on the left with bold values beside them. Then the owner named the faults: arrows in every direction, text sizes all over the place, some things behind a tab and some not, buttons and fields that are huge, and an order without sense. The panel now has fixed rules. The owner: “much, much better”, with two corrections: more than one project belongs in a row that opens, and sources, history and similar parts belong behind tabs. Both are built. The owner accepted Pins as a tab: “it doesn't look bad”.

- Text has three sizes: 23 for the name of the page, 20 for a group heading, 17 for everything else. A group heading is bold, with a line below it, in the list, in the details and in Settings (December 25, 2026). Sources in small print stay at 15. The heading of a step stays larger, because it is read from a distance.
- A row is 48 high. A button is 44 high, and Done is 48. No button grows to fill the width, except Done.
- An arrow means one thing: this row opens here. A row that leads to another page has a blue name and no arrow.
- Above the tabs stands what the person needs at once: the description, In your workshop, and About this part. The tabs hold the long lists: Pins (Legs, or Holes), Sources, History and Similar. Pins is open from the start. The owner named only the last three as tabs. Pins is there too, because below 34 pins nobody finds the tabs.
- Place and Note are rows like the others, and their field is in the open row. One project is a row too, **In Night light** or **Needed for Knob timer**. More than one stand together in the row **Projects**, which opens.
- The count is a row too: **Owned**, and the number. It opens to one field with − and + at its ends. The owner is not very happy with it, and keeps it for now. The owner found the old row, with a blue − and + around a box, ugly and very noisy. The same row stands in To Buy as **Number**.
- The name of an open row is bold with real letters. They stand a little closer, so each text starts and ends where it did before (`bolden` in `dom.js`). An outline around thin letters looked bad and moved. A scrollbar takes its width from the space at the side, so it moves nothing either. A test measures both.
- Similar parts shows the same kind of thing first. A group of more than eight shows nothing else.

## Lists, pictures and Settings

The name of this layout is Bench.

Bench is the only layout. The owner chose it on December 24, 2026.

- **A large screen:** the list on the left never goes away and never changes by itself. The details stand in a window that floats over the picture, with the same space on each side. The picture stands in the middle of the free space beside it. The button Details, above the window, puts it away. The next choice brings it back.
- **A phone:** a page takes the place of the list. An arrow before its name goes back.
- **The buttons of the picture:** they stand in one row above it, and nothing lies on the picture. Closer, farther and Reset are one group, next to the kinds of picture. On a phone the group is at the right. The sides have a row of their own below. `room()` is the space that the details cover.
- **Each 3D model keeps its view** when the person opens something else and comes back. Reset is active whenever the view is not the first one.
- **What is chosen is bold, and nothing moves.** Buttons have space for the bold letters from the start (`data-bold`). Rows get thicker letters of the same width.
- **Search** is a button beside Settings. It opens a field over the whole bar, at once and without an animation. Nothing else moves. The field never lies behind a name or an arrow, so a press on those cannot open it. ×, Escape or going away with nothing typed closes it. The key `/` opens it.
- **To Buy** is the name of the shopping list. The records still call it `buy`.
- **Settings** is a list, and each line opens its own page (`pinbin/static/js/settings.js`). The colors are for one device only.
- **A backup** is one ZIP file with `pinbin.db` and `photos/` ([backup.py](../pinbin/backup.py)). Restore has two steps. Pinbin reads the file, checks everything in it and says what is in it. Only after a yes does it take the place of all records, in one transaction. The number of the newest change goes up, so every open page sees the restore. What was there stays in `data/backups/before-restore-….zip`, the last five. If a photo cannot be written, the old photos and records come back together. The agent has no tool for it.
- **An app on the phone** (live since December 24, 2026). [app.webmanifest](../pinbin/static/app.webmanifest) and the icons are enough: there is no service worker, and nothing works without a connection. It could not be tested on a real iPhone here. Three things to know:
  - The browser asks for a manifest without the sign-in, so `crossorigin="use-credentials"` stays. Safari never sends the sign-in with `apple-touch-icon`, so this icon is inside the page. A test compares it with `icons/icon-180.png`.
  - An app on an iPhone has its own sign-in, and no button to load the page again. So each message about a lost sign-in has **Sign in**. Cloudflare Access answers with a redirect, and Pinbin with 401. Both mean signed out.
  - An app on an iPhone opens a download without a way back ([WebKit bug 290847](https://bugs.webkit.org/show_bug.cgi?id=290847)). There, the backup goes through the share sheet.
- **The page appears in one piece.** The bar is part of `index.html`, and nothing shows before everything has its place. While the 3D models load, the picture stays empty. A flat drawing comes first only when the person chose Flat, or when the browser cannot show 3D.
- **A ring shows only for the keyboard.** After a press or after Back, nothing looks chosen unless it is open.

## Addresses

**Addresses.** Each page has an address with its name: `/parts/arduino-uno`, `/projects/night-light`, `/drafts/…`, `/to-buy/…`.

- The server makes the address from the name and keeps it in the table `addresses`. The id of a record never changes, and the page uses the id inside.
- After a new name, the old address still leads to the record. An address that nothing uses any more is free again.
- Two records with the same name get `-2`, `-3` and so on.
- **The same part again** is a bigger count. **A part with the same name and something important that is different** is a record of its own, and `model` says the difference. Pinbin refuses two parts with the same name and the same `model`. The model stands below the name only when two parts share a name.
- Links such as `/#part-uno` still work.

## Ways between pages

**The first try of Bench had bad faults, and the owner found them.** The details replaced the list on a large screen, and the list came back in the wrong place. Every screen had been tested alone, and no way between two screens. So these rules apply:

1. **Back goes to the last place, as the person left it:** the same list, search, scroll position, open row and step. The Back of the browser, the arrow, All steps and Escape all use the same way (`moved()`, `settle()` and `goBack()` in `router.js`).
2. **A step is a place.** Back leaves the step, not the project. Done and the arrows between steps add no place.
3. **No press on Back does nothing,** and the arrow on the screen never adds a page.
4. **A row stays under the finger** when it opens or closes, also when another row closes above it. Pinbin scrolls only when the explanation would be off the screen. It never pulls a person back who scrolled away.
5. On a phone, the picture stays at the top only for something that is in it: a pin, a wire, a part, a hole or a step.
6. **Test the way, not only the screen.** `tests/browser/ways.mjs` goes through Pinbin as a person does, on three sizes. It also presses anything in any order and then goes back to the start. It loads pages and looks at every picture that the browser draws. Add each new page to it.
7. **The browser tests do not paint the 3D picture.** Without a graphics chip, the paint took most of their time. `open(url, profile, true)` has the whole model, its names and its presses, but no paint. A test that measures or looks at the picture asks for `'painted'`. If somebody stops a test run, its servers and browsers stop too.

- Rows that open have an arrow, fields have a border, each pin says what it does on a large picture, and the rings in the picture have the same colors in the words. Done stays at the bottom of a phone screen. A message always comes at the bottom.
- Remove from the list, Delete a draft and I took it apart ask in a window first.

## Steps and the wiring picture

- **Steps in groups, one action each.** **Done** marks a step and goes to the next one. **Not done** takes it back. The browser keeps the marks. The finished app needs them in the build record.
- **Variants** sit in the project header as two buttons. A change of variant shows what differs, on the picture and in the strip. If a step of the other variant is already done, the page says which wire to remove first.
- **Turn over.** The board turns to the side of the chosen thing. A button turns it by hand. Text always counts holes from the side that shows.
- **What goes where, at a glance** (live since December 27, 2026). It is easy to push a wire into a wrong hole, and the owner wants to see at once what goes where. A first view, **Holes**, showed both ends from straight above. **The owner rejected it**, because nobody asked them first. On December 27, 2026 the owner saw a picture of a new way and said yes to it. A step with a wire on a breadboard now works like a step with a part:
  - **The wire hangs above its two empty holes,** with a thin line down to each one. Before, its black end hid the hole.
  - **The board and the parts stay in full color,** so a person can count the holes. The wires of the steps before it look like glass (`glass` in `M3.show`). A part in front of a hole becomes glass too. The main board stays clear, because the person reads its names, and gets a small opening at the hole.
  - **The view is steeper.** If the wire covers its own hole, the board turns a little (`TURNS`, `M3.clearest`). `M3.before` measures it on the real model.
  - **The name of a hole also gives the name that is printed at the pin,** such as “j8 · D25”. The Wires list and the flat drawing have it too.
  - **A board for solder keeps its picture.** The new way was worse there: a black wire disappears on a dark board, and the wire must lie on its way.
  - **Weak points:** the board can turn between two steps. A name can cover a piece of a part when no better place is near. Nobody compared the picture with a real breadboard yet.
- **Names in the picture** (`place-names.js`). The owner saw lines of names that crossed after a turn of the view, and white names on a white board. Now no lines cross, and no name covers a ring, a leg or another name. While the view moves, a name stays with its hole. After a fault, one name moves, as little as possible, to a place with air around it. The first version moved all names of a part at once, which looked jumpy: about 7 moves for each name in a long drag, and now about 2 on a desktop. A name is black with a white edge, in light and in dark colors. The names on the page of a part are as before.
- **Rings change color with the place.** The owner did not want white rings. A ring is magenta on the white breadboard and light blue on dark places: the Arduino, the screen and the green board. No wire has these colors.
- **Every test says what each result means.** Silence was the good result of the test from + to −, but it reads like a failure. A test now lists all its results in one order: no beep, one short beep, keeps beeping, on and off. Each one says **Good** in green, **Stop** in red, or what to do. The owner approved the list. Voltage steps and the first USB step do the same. The first step with the meter touches the two tips together, so that silence later means something. An automatic test refuses a meter step without results.
- **Look up headings name a thing.** The groups are Resistors (**Find by size**, **Find by color**), Breadboard and Words. The owner found question headings such as “Which one do I need?” stupid. Plain words help a beginner. Talking down does not.
- **Find a resistor by its size.** The owner asked for it. Look up could only turn colors into a size. Now a size also gives its colors: 121 common sizes in a grid, the band names on the model, a switch for 4 or 5 bands, and a meter check. A step with a resistor and a resistor's page lead there. Search takes “220 ohm”, “4.7k” and “4k7”.
- **Counting on a board without names.** Dots follow the count from the known hole to the first leg, with the numbers next to them.
- **The view follows the step.** It goes to the chosen holes, wire or part, and keeps at least 50 mm in view. If the person moves it, it stays there, until the chosen thing would be outside the picture. **Reset** goes back to Pinbin's view. It is gray when there is nothing to reset. **Turn** and **Reset** are words, because the old icons looked alike. This replaces the corner button.
- **If something is wrong** sits under Checks. Each problem lights the parts to look at.
- **Hole words.** A board without printed names gets directions from a corner or from a part that is already in place. A test follows the directions back to the hole.

## Find a resistor and Holes

Built on December 23, 2026, after the owner saw a picture of both and said yes. They replace the Look up tab. Everything else in that plan is faster to ask the agent, so there are no pages for words.

- **Find a resistor** (`static/js/resistor.js`) is one page for both directions. Choose the colors and read the size, or type the size and see the stripes. It opens from the search (“220 ohm”, “4k7”, “resistor”), from a resistor’s page and from a step with a resistor. Back returns to the same place. The address holds the size.
- **It names the part that the owner has,** with its count, or the box of resistors to look in. It says when a size is not usual, and shows the size from the other end when both make sense. It always asks for a check with the meter, because some colors look almost the same.
- **One press for each stripe.** After a color, the next stripe is ready. Ten color buttons keep their places. A color that is not possible for a stripe is pale.
- **Holes** (`static/js/breadboard.js`) is a tab on each breadboard. It shows the metal inside the board, in the flat picture and on the 3D model. Press any hole to see its strip. The tab opens the flat picture. When the person leaves it, the picture is as before. The strips come from the same hole data as the projects.
- **Long lines:** on some boards they are cut in the middle, so the page gives a beep test and says what a beep and silence mean.
- **A field that the page draws again** gives “change” at each letter. So the size field uses Enter and leaving the field instead. Do the same for a new field that changes the page while somebody types.
