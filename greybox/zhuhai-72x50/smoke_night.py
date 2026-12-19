from test import *
from pathlib import Path
page.goto(Path('Zhuhai-Night.html').resolve().as_uri())
page.wait_for_function('!!window.__GREYBOX_API__')
page.evaluate('window.a=window.__GREYBOX_API__;true')
print(page.evaluate("""()=>{
 const fs=a.getSceneMeta().fixtures;
 if(a.getSceneMeta().sanity_gates.ortho_axis_error_px>1e-7)throw Error("camera");
 if(!a.play.toggle(fs.find(o=>o.locked).id).includes("钥匙"))throw Error("locked");
 for(const o of fs){
  if(o.locked)continue;
  const init=o.open;
  if(o.kind==='door'&&a.play.blocked(o.x,o.z)===init)throw Error(o.id+' before');
  a.play.toggle(o.id);
  if(o.open===init)throw Error(o.id);
  if(o.kind==='door'&&a.play.blocked(o.x,o.z)!==init)throw Error(o.id+' after');
  a.play.toggle(o.id);
 }
 let lock=fs.find(o=>o.locked);
 a.play.toggle(lock.id); if(!lock.open)throw Error('key');
 a.play.toggle(lock.id);
 return fs.length
}"""),flush=True)
for vid,id in [(2,'door_65_13'),(3,'door_58_13'),(7,'box_16_43'),(2,'trash_61_14')]:
 page.locator('#views button').nth(vid).click()
 page.wait_for_timeout(550)
 loc=page.evaluate("""id=>{
 const o=a.getSceneMeta().fixtures.find(o=>o.id===id);
 const m=a.getSceneMeta(),p=a.projectWorld(o.x,o.y+(o.kind==='door'?.66:.59),o.z);
 const r=document.querySelector('canvas').getBoundingClientRect();
 return [r.x+p.u/m.logical_width*r.width,r.y+p.v/m.logical_height*r.height,o.open]
}""",id)
 page.mouse.click(*loc[:2])
 print(id,loc,page.locator('#hint').inner_text(),flush=True)
 assert page.evaluate("id=>a.getSceneMeta().fixtures.find(o=>o.id===id).open",id)!=loc[2],id
page.click('#walk')
page.keyboard.down('w');page.wait_for_timeout(1600);page.keyboard.up('w')
assert page.evaluate('a.play.player.position.x!==-37.5')
print('walk',page.evaluate('a.play.player.position.toArray()'))
page.evaluate("""()=>{const o=a.getSceneMeta().fixtures.find(o=>o.id==='door_58_13');a.play.player.position.set(o.x,.16,o.z+1.1)}""")
page.keyboard.press('e')
assert not page.evaluate("a.getSceneMeta().fixtures.find(o=>o.id==='door_58_13').open")
print('keyboard ok')
b.close()
