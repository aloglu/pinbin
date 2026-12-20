const {chromium}=require('playwright'),assert=require('node:assert/strict')
const folder=require('fs').mkdtempSync('/tmp/toolshots-')
console.log(folder)
async function test(browser){
const p=await browser.newPage({hasTouch:true,offline:true})
p.setDefaultTimeout(4000)
const check=async s=>assert.equal(await p.textContent('#result'),s)
for(const width of [390,1200,320,728]){
 await p.setViewportSize({width,height:width===320?670:845})
 await p.goto(require('url').pathToFileURL(__dirname+'/Pinbin.html').href)
 for(const dark of [0,1]){
 if(dark)await p.tap('#settings')
 for(let i=0;i<3;i++){
 const btn=p.locator('nav button').nth(i)
 if(dark)await btn.press('Enter');else await btn.tap()
 await check(['10 mA','300 Ω','1000 Ω'][i])
 await p.screenshot({path:folder+'/'+width+'-'+dark+i+'.png'})
 await p.fill('#a','')
 await check('—')
 await p.tap('#reset')
 if(i===0){
 for(let j=0;j<6;j++){
 await p.selectOption('#known',String(j))
 await check(['10 mA','500 Ω','5 V','10 mA','5 V','5 V'][j])
 }
 await p.fill('#b','0');await check('—')
 }else if(i===1){
 await p.fill('#a','2');await check('—')
 await p.fill('#a','3,3');await check('130 Ω')
 await p.fill('#c','-1');await check('—')
 }else{
 await p.selectOption('#family','4')
 await check('1000 nF')
 await p.tap('#swap');await check('0.001 µF')
 await p.fill('#a','0');await check('0 µF')
 }
 assert(await p.evaluate(()=>document.querySelector('#work').scrollWidth<=innerWidth))
 }
 }
 console.log(width,'passed')
}
}
chromium.launch({executablePath:process.env.CHROME}).then(async b=>{try{await test(b)}finally{await b.close()}}).catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1})
