// How large a part is, and if it can go into a drawer. The drawings are in mm, so they tell the length and the width. Nothing here knows how thick a part is.
import { ART } from './drawing.js';
import { SHAPES } from './shapes.js';
import './parts/boards.js'; // Each file brings its own drawings, also where no page and no 3D model runs
import './parts/families.js';
import './parts/modules.js';
import './parts/pico2.js';
import './parts/xiao-and-power.js';
import './solder-drawing.js';

// look: the name of a drawing, or the two sides in mm, for a part that brings its own model.
// bends: a cable. Its drawing is a short loop, and a person can wind the real one, so Pinbin does not know its size.
export const sizeOf = look => Array.isArray(look) || ART[look] && !SHAPES[look]?.bends ? (Array.isArray(look) ? look : ART[look].slice(0, 2)).map(Math.ceil).sort((a, b) => b - a) : null; // The longer side first
// drawer: { w, h, d }, inside. A part can lie or stand, so its two sides must fit the two longest sides of the drawer. Nothing: Pinbin does not know
export function tooLarge(look, drawer) {
  const part = sizeOf(look), room = [drawer?.w, drawer?.h, drawer?.d]; if (!part || !room.every(Boolean)) return null;
  const [a, b] = room.sort((x, y) => y - x);
  return part[0] > a || part[1] > b;
}
