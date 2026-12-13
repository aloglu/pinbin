// Open a scoped viewer without navigating away from the selected part or project.
import { esc, partById, shoppingById, sv } from '../state.js';
import { modelFor } from './catalog.js';

export function modelButton(item, shopping = false, ref = '') {
  const model = modelFor(item);
  if (!model) return '';
  const label = model.family === 'button' ? 'View sample button' : 'View 3D model';
  return `<button class="btn part-model-open" type="button" aria-haspopup="dialog"
    data-part-model="${esc(item.id)}" data-source="${shopping ? 'shop' : 'part'}" data-ref="${esc(ref)}">
    ${sv('<path d="M12 2 21 7V17L12 22 3 17V7Z M3 7 12 12 21 7 M12 12V22"/>')}${label}</button>`;
}

export function openPartModel(trigger) {
  const { partModel, source, ref } = trigger.dataset;
  const item = source === 'shop' ? shoppingById(partModel) : partById(partModel);
  const model = modelFor(item);
  if (!model) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'part-model';
  dialog.setAttribute('aria-labelledby', 'part-model-name');
  dialog.innerHTML = `
    <div class="part-model-head">
      <h2 id="part-model-name">${ref ? esc(ref) + ' · ' : ''}${esc(item.name)}</h2>
      <button type="button" autofocus class="btn quiet">Close</button>
    </div>
    <p class="part-model-hint">${model.family === 'button'
      ? 'This sample has four legs. The two contact numbers in the part record do not identify the legs.'
      : 'Use this model as a guide. Compare it with your part before you connect any wires.'}</p>`;
  const viewer = document.createElement('component-library');
  viewer.context = { item, model };
  dialog.append(viewer);
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
