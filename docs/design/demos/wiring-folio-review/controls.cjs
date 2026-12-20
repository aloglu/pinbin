// Run with Playwright available. Set CHROME to use a local Chromium binary.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')

async function check(browser) {
  const page = await browser.newPage({hasTouch:true})
  page.setDefaultTimeout(7500)
  const tap = selector => page.locator(selector).first().tap()
  await page.goto(pathToFileURL(__dirname + '/Public.html').href)
  for (const [width,height] of [[390,844],[1200,900],[320,640],[728,790],[844,390]]) {
    await page.setViewportSize({width,height})
    for (const theme of ['paper','dark']) {
      async function inspect(name) {
        const outside = await page.evaluate(() => Array.from(document.querySelectorAll('.stage button,.stage input'))
          .filter(b => b.offsetWidth).filter(b => {
            const r = b.getBoundingClientRect(), s = b.closest('.stage').getBoundingClientRect()
            return r.left<s.left-1 || r.right>s.right+1 || r.bottom>s.bottom+1 || r.top<s.top-1
          }).map(b => b.textContent))
        assert.deepEqual(outside,[])
        if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+width+theme+name+'.png'})
      }
      await tap('#settings')
      await tap('#'+theme)
      await tap('#back')
      await tap('nav button:nth-child(3)')
      await inspect('start')
      async function checkRotation(host,views) {
        const canvas = page.locator(host+' canvas').first()
        for (const view of views) {
          await tap(host+' [data-view="'+view+'"]')
          const active = page.locator(host+' [data-view][aria-pressed=true]')
          assert.equal(await active.getAttribute('data-view'),String(view))
          if (view === 1) {
            const box = await canvas.boundingBox()
            await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
            await page.mouse.down()
            await page.mouse.move(box.x+box.width/2+30,box.y+box.height/2)
            await page.mouse.up()
          } else await canvas.press('ArrowRight')
          assert.equal(await active.getAttribute('data-view'),'0')
        }
        await tap(host+' [data-view="0"]')
      }
      await checkRotation('.model',[1,2,3,0])
      await page.locator('#layers input').press('End')
      await page.waitForSelector('#labels button:visible')
      assert.equal(await page.textContent('#amount'),'100%')
      await inspect('apart')
      await tap('#labels button:visible')
      await inspect('component')
      if (width <= 760) assert((await page.locator('#component .stage').boundingBox()).height >= height*.26)
      await tap('#closeComponent')
      assert.equal(await page.textContent('#amount'),'100%')
      await tap('#layerDock .reset')
      assert.equal(await page.textContent('#amount'),'0%')
      await tap('nav button:nth-child(4)')
      await tap('[data-wire="2"]')
      await tap('#solo')
      await inspect('wire')
      assert(await page.evaluate(() => document.querySelector('#mode').getBoundingClientRect().bottom <= document.querySelector('#map').getBoundingClientRect().top + 8))
      await tap('#solid')
      await tap('#tools .reset')
      await tap('nav button:nth-child(2)')
      await tap('[data-part="2"]')
      await tap('#compare')
      await inspect('lens')
      await checkRotation('#inspect',[1,0])
      await tap('#photo')
      await inspect('photo')
      await tap('#framePhoto')
      await page.touchscreen.tap(2,2)
      await page.waitForSelector('#inspect[open]',{state:'detached'})
      console.log(width,theme,'passed')
    }
  }
}

chromium.launch({executablePath:process.env.CHROME,args:['--ignore-gpu-blocklist','--use-gl=angle','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  .then(async browser => {try {await check(browser)} finally {await browser.close()}})
  .catch(error => {console.error(error);process.exitCode=1})
