"""Build the public sharing prototype from the approved Kadran viewer."""
import json, re
from pathlib import Path

here = Path(__file__).parent
viewer = (here.parent / 'wiring-folio-review/Public.html').read_text()
photos = json.loads(re.search(r'^const sources=(.*)$', viewer, re.M)[1])
assert len(photos) == 3 and all(photo.startswith('data:image/svg+xml;base64,') for photo in photos)
fonts = '\n'.join(re.findall('^@font-face.*$',viewer,re.M)[:3])
def cut(start, stop, replacement=''):
    global viewer
    a = viewer.index(start)
    viewer = viewer[:a]+replacement+viewer[viewer.index(stop,a):]

# Only selected images may be embedded. Show them in Notes, without the
# original inventory photo browser or its file names.
cut('const sources=[','\n')
cut('function detail(){','function partInfo(){')
cut(" let btn=$('compare')"," let p=parts[part]")
cut(" if(i===1){const b=document.createElement('button');b.id='compare'","\n")
cut('function linkedPart()', '</script>', (here/'print.js').read_text())
viewer = viewer.replace('theme(false);openTab(2)', 'theme(@@dark@@);openTab(@@tab@@)')
viewer = viewer.replace('<title>Pinbin · Kadran', '<title>Kadran · Plan 01')
viewer = viewer.replace('DRAFT / PLAN 01','PLAN 01 · @@date@@')
viewer = viewer.replace('<button class="box" id="settings">Settings →</button>', '''<div class="bar"><button id="printCopy" onclick="window.print()">Print</button><button id="settings">Settings →</button></div>''')
viewer = viewer.replace('<h2>A watch with a dial</h2>', '<span class="tag">DRAFT · NO BUILD REPORTED</span><h2>A watch with a dial</h2>')
viewer = viewer.replace(" if(i===5)$('reading')"," if(i===5)panel.querySelector('section').append($('extras').content.cloneNode(true))\n if(i===5)$('reading')")
viewer = viewer.replace('</main>', '</main><template id="extras">@@extras@@</template><article id="paperCopy"></article>')
viewer = viewer.replace('</style>',(here/'print.css').read_text()+'</style>')
checks, notes = re.findall(r"if\(i===[45]\)panel.innerHTML=(.*)", viewer)
viewer = viewer.replace("function printPages(){", "const checkText=("+checks+").replace(warn, ''), noteText=("+notes+").split('<label>')[0]+'</section>'\nfunction printPages(){")
assert 'data:image/jpeg' not in viewer and 'IMG_37' not in viewer
owner = (here/'owner.html').read_text().replace('/*fonts*/',fonts)
data = json.dumps([viewer,photos],ensure_ascii=False).replace('<','\\u003c')
(here/'Public.html').write_text(owner.replace('/*data*/',data))
