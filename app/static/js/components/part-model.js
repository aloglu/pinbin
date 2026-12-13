// Open a scoped viewer without navigating away from the selected part or project.
import { esc, partById, shoppingById, sv } from '../state.js';
import { createScene } from './scene.js';
import { boardContacts, modelContact, modelFor } from './catalog.js';

// Only draw matched samples. A preview has no selected pin or electrical meaning.
export function modelPreview(item, shopping = false) {
  return modelFor(item)
    ? `<part-preview data-id="${esc(item.id)}"${shopping ? ' data-shop' : ''} aria-hidden="true"></part-preview>`
    : '';
}

export function paintModelPreview(element) {
  const item = (element.hasAttribute('data-shop') ? shoppingById : partById)(element.dataset.id);
  const model = modelFor(item);
  if (!model) return;
  const labels = model.family === 'board' ? boardContacts(model, [item]) : null;
  const canvas = document.createElement('canvas');
  element.replaceChildren(canvas);
  createScene(canvas, model, labels).paint({ index: -1 }, [-0.42, 0.6, 1, 1]);
}

export function modelButton(item, shopping = false, ref = '', preview = false) {
  const model = modelFor(item);
  if (!model) return '';
  const label = model.family === 'button' ? 'View sample button' : 'View 3D model';
  return `<button class="btn part-model-open" type="button" aria-haspopup="dialog"
    data-part-model="${esc(item.id)}" data-source="${shopping ? 'shop' : 'part'}" data-ref="${esc(ref)}">
    ${preview ? modelPreview(item, shopping) : ''}
    ${sv('<path d="M12 2 21 7V17L12 22 3 17V7Z M3 7 12 12 21 7 M12 12V22"/>')}${label}</button>`;
}

function sourceItem({ partModel, source }) {
  return source === 'shop' ? shoppingById(partModel) : partById(partModel);
}

// One preview per recorded stop, including each branch of a shared wire.
// Only the expanded dialog needs an interactive scene and event listeners.
export function wireStop(part, ref, pin, suggested) {
  const item = part?.src;
  const name = part?.displayName || ref;
  const contact = suggested ? null : modelContact(item, pin);
  const title = `<span class="stop-name">${esc(name)}</span>`;
  const label = `<span class="stop-pin">${esc(ref)} · ${esc(pin || 'No pin label')}</span>`;
  if (!contact) {
    const reason = suggested ? '' : item?.electrical_facts?.kind === 'button'
      ? 'A contact number does not identify a button leg.'
      : 'No matching pin location is available.';
    return `<div class="wire-stop">${label}${title}${reason ? `<span class="dim">${reason}</span>` : ''}</div>`;
  }
  const physical = contact.labels[contact.index];
  return `<button type="button" class="wire-stop" aria-haspopup="dialog"
    data-part-model="${esc(item.id)}" data-source="${part.owned ? 'part' : 'shop'}"
    data-ref="${esc(ref)}" data-wire-pin="${esc(pin)}">
    <wire-preview aria-hidden="true"></wire-preview>
    <span>${label}${title}<span class="stop-link">Inspect ${esc(physical)}</span></span>
  </button>`;
}

export function paintWirePreview(element) {
  const data = element.parentElement.dataset;
  const contact = modelContact(sourceItem(data), data.wirePin);
  if (!contact) return;
  const canvas = document.createElement('canvas');
  element.replaceChildren(canvas);
  const scene = createScene(canvas, contact.model, contact.labels);
  scene.paint({ index: contact.index, compact: true, clock: false }, [0, 0, 0, 1.12]);
}

export function openPartModel(trigger) {
  const { ref, wirePin } = trigger.dataset;
  const item = sourceItem(trigger.dataset);
  const contact = modelContact(item, wirePin);
  if (wirePin !== undefined && !contact) return;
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
  viewer.context = { item, model, contact };
  if (contact) {
    dialog.querySelector('.part-model-hint').textContent =
      'The red ring marks ' + contact.labels[contact.index] + ' on the saved wire. Check the label on your part. This view does not check the circuit.';
  }
  dialog.append(viewer);
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
