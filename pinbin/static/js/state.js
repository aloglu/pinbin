// What the page shows now. Every part of the page reads and changes this one object.
export const ST = {
  // The page that is open
  here: 'parts', // The key of what the address shows, such as parts or part-led
  cur: null, // The page in the picture and the details: [kind, id]
  beside: null, // The last page that did not come from Settings. It comes back with the other lists
  painted: '', // The page that is on the screen now
  archive: null, // The archive below the projects is open or closed. Nothing: it is open only while one of its projects is open
  list: 'parts', q: '', // The open list, and the words in the search
  guest: '', // The page that somebody opened with a shared link, such as project-night. They can only look, and nothing else exists for them
  base: '', // With a link that shows all of Pinbin: the start of each address, such as /share/x. Then guest is *
  types: [], // The groups of parts, in their order
  // What is chosen on it
  sel: null, // The chosen row: [kind, number]
  term: null, // The word that is explained
  tab: {}, // The open tab of each page
  write: '', // The field that the person writes in. Before that, a note shows its text and a place shows the list of places
  move: null, // The part whose place the person changes, and the organizer that they look at: [part, organizer]
  next: null, // The row that is chosen on the page that opens now
  pend: null, // A count that is still changing: { f, id, base, now }
  // Projects
  pal: false, side: 0, // The colors of a wire are open, and the board is turned over
  v: {}, wire: {}, at: {}, board: {}, // The variant, the wire colors, the last step and the shown board of each project
  // The list
  drawnRows: '', listTop: null, // The rows that are drawn, and where the list must stand after the next painting
  seeking: false, pageTop: 0, // The search is open, and how far the person had scrolled on a phone before the results took the place of the page
  // The details
  shut: false, // The person put the window with the details away
  hold: null, glide: null, redraw: false, // The control that the person pressed and its place, where the page is moving to, and whether the details are drawn at this moment
  // The picture
  models: 'coming', // The 3D models come after the page. here, or none: this browser cannot show them
  shown: null, drawnFlat: null, // The part or project in the picture, and in the flat drawing
  // A press goes down and then up. Until the person lets go, a painting waits in owed
  held: false, owed: '',
  // The way back. router.js explains these
  entry: { n: 0, way: [], from: '', root: '' }, opened: false, returned: null, leaving: null, going: 0, home: false, reveal: false,
  served: null, // The version of Pinbin that answers now
};
export const DRAFT = {}; // Text that is typed but not saved yet
export const FROM = {}; // What the field said when the person started to type, so that a change from another device in the meantime is never lost
export const SENT = {}; // Counts that are on their way to the server. Until it answers, the record still has the old number
export const HIST = { id: '', version: -1, rows: null, failed: false };
