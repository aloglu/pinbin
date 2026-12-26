// The steps that every project has, and how a step is written.
export const act = (t, b, on = [], o = {}) => ({ t, b, on, ...o });
export const OFF = 'Unplug immediately.', APART = short => [['No beep', 'ok', 'They do not touch.'], short ? ['One short beep', 'ok', 'The parts only fill up.'] : ['One short beep', '', 'Try again. It must stay silent.'], ['Keeps beeping', 'stop', 'They touch. Do not add power.'], ['On and off', 'stop', 'Something is loose. Find it.']];
export const meterStep = () => act('Test the meter', 'Turn the dial of your meter to the sound symbol. Touch its two metal tips together.', [], { res: [['No beep', '', 'Black goes into COM, red into VΩ.'], ['Keeps beeping', 'ok', 'The meter works.'], ['On and off', '', 'Press harder, or change its battery.']] });
export const place = (t, b, id, pts, o = {}) => act(t, b, [id], { pts, lift: [id], ...o }); // The picture holds the part above its holes
