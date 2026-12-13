// Change only the current page. Board front per Seeed's pin map:
// https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/
// Display order from the supplied seven-pin module photo, pins at the bottom.
const sampleParts = `
  const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
  const { state } = await import(new URL('state.js', script.src));
  const project = state.projects.find(p => p.name === 'Fixture project');
  const source = ref => state.parts.find(p => p.id === project.items.find(i => i.ref === ref).part_id);
  Object.assign(source('U1'), {name:'Test XIAO', electrical_facts:{
    kind:'mcu', usb:'top', arduino_board:'XIAO_ESP32S3',
    pins:'D0 D1 D2 D3 D4 D5 D6 5V GND 3V3 D10 D9 D8 D7'.split(' ').map((label,i)=>({label,side:i<7?'L':'R'}))
  }});
  Object.assign(source('D1'), {name:'Round display', electrical_facts:{
    kind:'display', arduino_header:'Adafruit_GC9A01A.h',
    pins:'RST CS DC SDA SCL GND VCC'.split(' ').map(label=>({label}))
  }});
  const net = project.nets.find(n=>n.name==='LED');
  net.name = 'Clock';
  net.conns = [['U1','D8'],['D1','SCL']];
`;

export const selectBuildWire = sampleParts + `
  document.querySelector('[data-build-phase$="|signals"]').click();
`;

export const selectModelWire = sampleParts + `
  document.querySelector('#map [data-sel="net:'+net.id+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
`;
