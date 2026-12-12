// Thin JSON API client for Pinbin backend endpoints.
import { apiUrl } from './state.js';

async function request(url, opts = {}) {
  const res = await fetch(apiUrl(url), opts);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.detail) msg = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch (_) {}
    throw new Error(msg);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res.text();
}

const jsonOpts = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  getConfig: () => request('/api/config'),
  getBootstrap: () => request('/api/bootstrap'),
  getStartPlan: () => request('/api/start/blink'),
  checkPartSources: (id, shopping = false) => request(`/api/${shopping ? 'shopping' : 'parts'}/${encodeURIComponent(id)}/check-sources`, { method: 'POST' }),
  createStartProject: () => request('/api/start/blink', { method: 'POST' }),
  getStats: () => request('/api/stats'),
  patchSettings: (patch) => request('/api/settings', jsonOpts('PATCH', patch)),

  // Parts
  listParts: () => request('/api/parts'),
  createPart: (data) => request('/api/parts', jsonOpts('POST', data)),
  patchPart: (id, patch) => request(`/api/parts/${encodeURIComponent(id)}`, jsonOpts('PATCH', patch)),
  deletePart: (id, keepImages = false) =>
    request(`/api/parts/${encodeURIComponent(id)}${keepImages ? '?keep_images=1' : ''}`, { method: 'DELETE' }),
  uploadPartPhoto: (id, file, slot = 'main') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('slot', slot);
    return request(`/api/parts/${encodeURIComponent(id)}/photo`, { method: 'POST', body: fd });
  },
  deletePartPhoto: (id, slot = 'main') =>
    request(`/api/parts/${encodeURIComponent(id)}/photo?slot=${encodeURIComponent(slot)}`, { method: 'DELETE' }),
  scrapeUrl: (url, partId = null, slot = 'main') =>
    request('/api/scrape', jsonOpts('POST', { url, part_id: partId, slot })),
  renameBin: (oldBin, newBin) =>
    request('/api/bins/rename', jsonOpts('POST', { old_bin: oldBin, new_bin: newBin })),
  batchAssignBin: (partIds, location) =>
    request('/api/parts/batch-bin', jsonOpts('POST', { part_ids: partIds, location })),

  // Projects
  listProjects: () => request('/api/projects'),
  createProject: (data) => request('/api/projects', jsonOpts('POST', data)),
  patchProject: (id, patch) => request(`/api/projects/${encodeURIComponent(id)}`, jsonOpts('PATCH', patch)),
  deleteProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addProjectItem: (pid, data) => request(`/api/projects/${encodeURIComponent(pid)}/items`, jsonOpts('POST', data)),
  patchProjectItem: (pid, iid, patch) =>
    request(`/api/projects/${encodeURIComponent(pid)}/items/${encodeURIComponent(iid)}`, jsonOpts('PATCH', patch)),
  deleteProjectItem: (pid, iid) =>
    request(`/api/projects/${encodeURIComponent(pid)}/items/${encodeURIComponent(iid)}`, { method: 'DELETE' }),
  replaceProjectNets: (pid, nets) =>
    request(`/api/projects/${encodeURIComponent(pid)}/nets`, jsonOpts('PUT', { nets })),
  patchProjectNet: (pid, nid, patch) =>
    request(`/api/projects/${encodeURIComponent(pid)}/nets/${encodeURIComponent(nid)}`, jsonOpts('PATCH', patch)),
  resetProjectNetsWired: (pid) =>
    request(`/api/projects/${encodeURIComponent(pid)}/nets/reset-wired`, { method: 'POST' }),
  replaceProjectChecks: (pid, checks) =>
    request(`/api/projects/${encodeURIComponent(pid)}/checks`, jsonOpts('PUT', { checks })),
  patchProjectCheck: (pid, cid, patch) =>
    request(`/api/projects/${encodeURIComponent(pid)}/checks/${encodeURIComponent(cid)}`, jsonOpts('PATCH', patch)),
  getProjectCode: (pid) => request(`/api/projects/${encodeURIComponent(pid)}/code`),
  saveProjectCode: (pid, data) =>
    request(`/api/projects/${encodeURIComponent(pid)}/code`, jsonOpts('PUT', data)),
  analyzeProjectCode: (pid, data) =>
    request(`/api/projects/${encodeURIComponent(pid)}/code/analyze`, jsonOpts('POST', data)),
  generateProjectCode: (pid, data) =>
    request(`/api/projects/${encodeURIComponent(pid)}/code/generate`, jsonOpts('POST', data)),
  getProjectWokwi: (pid, language = '') =>
    request(
      `/api/projects/${encodeURIComponent(pid)}/wokwi${language ? `?language=${encodeURIComponent(language)}` : ''}`
    ),

  // Shopping & Retailers
  listShopping: () => request('/api/shopping'),
  createShoppingItem: (data) => request('/api/shopping', jsonOpts('POST', data)),
  patchShoppingItem: (id, patch) => request(`/api/shopping/${encodeURIComponent(id)}`, jsonOpts('PATCH', patch)),
  deleteShoppingItem: (id, keepImages = false) =>
    request(`/api/shopping/${encodeURIComponent(id)}${keepImages ? '?keep_images=1' : ''}`, { method: 'DELETE' }),
  moveShoppingToInventory: (id) =>
    request(`/api/shopping/${encodeURIComponent(id)}/move-to-inventory`, { method: 'POST' }),
  addShoppingOffer: (id, data) =>
    request(`/api/shopping/${encodeURIComponent(id)}/offers`, jsonOpts('POST', data)),
  patchShoppingOffer: (id, oid, patch) =>
    request(`/api/shopping/${encodeURIComponent(id)}/offers/${encodeURIComponent(oid)}`, jsonOpts('PATCH', patch)),
  deleteShoppingOffer: (id, oid) =>
    request(`/api/shopping/${encodeURIComponent(id)}/offers/${encodeURIComponent(oid)}`, { method: 'DELETE' }),
  setStoreStatus: (retailer, status, itemIds = null) =>
    request('/api/shopping/store-status', jsonOpts('POST', { retailer, status, item_ids: itemIds })),
  optimizeShopping: (payload) => request('/api/shopping/optimize', jsonOpts('POST', payload)),

  listRetailers: () => request('/api/retailers'),
  upsertRetailer: (domain, data) =>
    request(`/api/retailers/${encodeURIComponent(domain)}`, jsonOpts('PUT', data)),

  // Glossary
  listGlossary: () => request('/api/glossary'),

  // MCP Settings, Guest Pass & Data
  getMcpSettings: () => request('/api/mcp-settings'),
  patchMcpSettings: (patch) => request('/api/mcp-settings', jsonOpts('PATCH', patch)),
  rotateMcpToken: () => request('/api/mcp-settings/rotate-token', { method: 'POST' }),
  getGuestPass: () => request('/api/guest-pass'),
  patchGuestPass: (patch) => request('/api/guest-pass', jsonOpts('PATCH', patch)),
  rotateGuestPass: () => request('/api/guest-pass/rotate', { method: 'POST' }),
  wipeAllData: (confirm) => request('/api/wipe', jsonOpts('POST', { confirm })),
};
