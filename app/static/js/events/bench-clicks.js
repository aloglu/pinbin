// Click handlers for Bench reference tools, calculators, multimeter dial, and QR labels.
import { state, navigate } from '../state.js';
import { updateDmmDialInPlace } from '../views/bench.js';

export function handleBenchClicks(tgt, { render }) {
  const goTool = tgt.closest('[data-gotool]');
  if (goTool) {
    state.bench.tool = goTool.dataset.gotool;
    state.bench.pin = '';
    state.bench.pinf = '';
    navigate('/bench');
    return true;
  }

  const toolBtn = tgt.closest('[data-tool]');
  if (toolBtn) {
    state.bench.tool = toolBtn.dataset.tool;
    state.bench.pin = '';
    state.bench.pinf = '';
    render();
    return true;
  }
  const pinfBtn = tgt.closest('[data-pinf]');
  if (pinfBtn) {
    const val = pinfBtn.dataset.pinf || '';
    state.bench.pinf = state.bench.pinf === val ? '' : val;
    render();
    return true;
  }
  const pinEl = tgt.closest('[data-pin]');
  if (pinEl) {
    state.bench.pin = state.bench.pin === pinEl.dataset.pin ? '' : pinEl.dataset.pin;
    render();
    return true;
  }
  const bbk = tgt.closest('[data-bbk]');
  if (bbk) {
    state.bench.bb = bbk.dataset.bbk;
    state.bench.bbHot = '';
    render();
    return true;
  }
  const bb = tgt.closest('[data-bb]');
  if (bb) {
    state.bench.bbHot = state.bench.bbHot === bb.dataset.bb ? '' : bb.dataset.bb;
    render();
    return true;
  }
  const band = tgt.closest('[data-band]');
  if (band) {
    const [bi, ci] = band.dataset.band.split(':').map(Number);
    state.bench.res[bi] = ci;
    render();
    return true;
  }
  const rpre = tgt.closest('[data-rpre]');
  if (rpre) {
    state.bench.res = rpre.dataset.rpre.split(',').map(Number);
    render();
    return true;
  }
  const dialEl = tgt.closest('[data-dial]');
  if (dialEl) {
    state.bench.dial = dialEl.dataset.dial;
    state.bench.dtask = dialEl.dataset.dtask != null ? Number(dialEl.dataset.dtask) : null;
    if (!updateDmmDialInPlace(state.bench.dial, state.bench.dtask)) render();
    return true;
  }
  const cset = tgt.closest('[data-cset]');
  if (cset) {
    cset.dataset.cset.split(',').forEach((pair) => {
      const [k, v] = pair.split(':');
      state.bench.calc[k] = Number(v);
    });
    render();
    return true;
  }
  const osolve = tgt.closest('[data-osolve]');
  if (osolve) {
    state.bench.calc.oSolve = osolve.dataset.osolve;
    render();
    return true;
  }
  if (tgt.closest('[data-print-qr]')) {
    window.print();
    return true;
  }

  return false;
}
