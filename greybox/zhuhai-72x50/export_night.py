"""Run from greybox/zhuhai-72x50 after the night build. All reference crops share one integer grid."""
from test import *
from pathlib import Path
import base64,json
from PIL import Image
dest=Path('night')
dest.mkdir(exist_ok=True)
page.goto(Path('Zhuhai-Night.html').resolve().as_uri())
page.wait_for_function('!!window.__GREYBOX_API__')
page.evaluate('window.a=window.__GREYBOX_API__;true')
def image(name,data):
 (dest/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def view(name,index,w,h,scale,day=False):
 image(name,page.evaluate('([i,w,h,k,day])=>{a.light(!day);a.frame(i);return a.photo(w,h,k,1)}',[index,w,h,scale,day]))
for name,i,w,h,k,day in [('Estate',0,2560,1536,19.3,False),('Exterior',1,2160,1440,15.9,True),('Cinema',2,1536,960,77,False),('Barber',3,1536,960,77,False)]:
 view(name,i,w,h,k,day)
 print(name,flush=True)
 if i<2:
  with page.expect_download(timeout=90000) as ev:page.evaluate('a.exportGLB()')
  ev.value.save_as(dest/ev.value.suggested_filename)
image('Plan',page.evaluate('a.planView()'))
page.evaluate('a.showProps(false);a.light(false);a.frame(0)')
# Global take at 32 orthographic pixels per metre. No interactive leaves or containers baked into the substrate.
image('Static',page.evaluate('a.photo(4224,2432,32,1)'))
meta=page.evaluate('a.getSceneMeta()')
assert meta['sanity_gates']['ortho_axis_error_px']<1e-6
out={}
for name,x,z in [('Cinema',39.4,-27.75),('Barber',29.4,-27.1)]:
 p=page.evaluate('([x,z])=>a.projectWorld(x,1.1,z)',[x,z])
 u,v=round(p['u']),round(p['v'])
 out[name]=[u-320,v-180]
 with Image.open(dest/'Static.png') as bg:
  patch=bg.crop((u-320,v-180,u+320,v+180))
  patch.save(dest/(name+'-640.png'))
  tile=patch.crop((192,108,448,252))
  tile.resize((1344,756),Image.Resampling.NEAREST).save(dest/(name+'-C0.png'))
(dest/'origins.json').write_text(json.dumps(out,indent=2))
b.close()
