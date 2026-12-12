// Display-only sample. Totals from Seeed XIAO ESP32-S3 Table 4-2.
// https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=43
// Synthetic draws exercise the display. Leave the saved fixture alone.
export const openPowerPanel = `
  const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
  const { state } = await import(new URL('state.js', script.src));
  const { renderProjectDetailView } = await import(new URL('views/projects.js', script.src));
  const project = state.projects.find(p => p.name === 'Fixture project');
  const old = project.power_budgets;
  project.power_budgets = [
    { board: 'U1', source: 'USB', limit_ma: 1000, board_ma: 50, load_ma: 600.01 },
    { board: 'U1', source: 'battery', limit_ma: 650, board_ma: 50, load_ma: 600.01 },
  ];
  const sample = document.createElement('div');
  sample.innerHTML = renderProjectDetailView(project.id);
  project.power_budgets = old;
  const budget = sample.querySelector('.power-budget');
  document.querySelector('.projhead').appendChild(budget);
  budget.querySelector('summary').click();
`;
