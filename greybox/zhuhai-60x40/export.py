from test import *
import base64,json,sys
from pathlib import Path
page.goto(Path('Zhuhai-60x40.html').resolve().as_uri())
page.wait_for_function('window.__GREYBOX_API__!==undefined',timeout=16000)
page.evaluate('window.a=window.__GREYBOX_API__; true')
root=Path('exports');root.mkdir(exist_ok=True)
def save(f,d): (root/(f+'.png')).write_bytes(base64.b64decode(d.split(',')[1]))
for key in sys.argv[1:]:
 if key=='plan':
  save('Plan',page.evaluate('a.planView()'));continue
 k,w,h,ppm,aa={'cut':(0,2400,1350,25.3,2),'all':(1,2400,1560,24.1,2),'pre':(0,1450,810,15.5,1),'vis':(1,1450,980,15,1),'panel':(2,1400,820,63,2),'play':(3,1400,820,55,2),'pool':(4,1400,820,55,2),'shops':(5,1400,820,53,2),'tobacco':(6,1400,820,46,2),'map':(0,3072,2112,32,1)}[key]
 page.evaluate('k=>a.frame(k)',k)
 save(key,page.evaluate('args=>a.photo(...args)',[w,h,ppm,aa]))
 print(key,flush=True)
 if key in ('cut','all','map','pre'):
  (root/(key+'.json')).write_text(json.dumps(page.evaluate('a.getSceneMeta()'),indent=1))
 if key in ('cut','all'):
  with page.expect_download(timeout=90000) as ev:page.evaluate('a.exportGLB()')
  ev.value.save_as(root/ev.value.suggested_filename)
 if key=='map':
  for n,name in enumerate(['class','depth','03_normal','04_height']):save(name,page.evaluate('n=>a.pass(n)',n))
b.close()
