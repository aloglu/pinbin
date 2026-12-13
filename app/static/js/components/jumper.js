// Insulation colour is a local visual aid. It never sets a wire's electrical role.
export const colours = {
  Black:'#181818', Brown:'#834728', Red:'#e32c28', Orange:'#f78019',
  Yellow:'#ffdb26', Green:'#07925a', Blue:'#2266da', Purple:'#8150cc',
  Grey:'#86888a', White:'#ffffff', Pink:'#ef6b9f'
};

export function colourPicker(initial = '') {
  return `<label class="jumper-choice"><span>Jumper colour</span>
    <i aria-hidden="true"></i><select>
    <option value="">Not set</option>
    ${Object.keys(colours).map(name=>`<option${initial===name?' selected':''}>${name}</option>`).join('')}
    </select><small>This browser only</small></label>`;
}

export function bindColour(root, key) {
  const select = root.querySelector('.jumper-choice select');
  const note = root.querySelector('.jumper-choice small');
  const local = note.textContent;
  function paint() {
    const name = select.value;
    root.style.setProperty('--wire', colours[name] || 'var(--soft)');
    root.style.setProperty('--edge', ['White','Yellow','Pink','Orange'].includes(name) ? '#565656' : '#f6f6f6');
    root.style.setProperty('--pattern', name ? 'none' : '7 5');
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved === '' || Object.hasOwn(colours,saved)) select.value = saved;
  } catch { note.textContent = 'This view only'; }
  paint();
  select.onchange = () => {
    paint();
    try {
      localStorage.setItem(key,select.value);
      note.textContent = local;
    } catch { note.textContent = 'This view only'; }
  };
}
