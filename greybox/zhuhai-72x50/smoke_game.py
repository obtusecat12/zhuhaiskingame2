import http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="../.."))
threading.Thread(target=server.serve_forever,daemon=True).start()
from test import *
err=[];page.on('pageerror',lambda x:err.append(x))
page.on("requestfailed",lambda r:print("LOAD FAILURE",r.url))
page.goto(f'http://127.0.0.1:{server.server_port}/')
page.wait_for_function("window.__assetsReady===true",timeout=30000)
page.wait_for_function("!!window.__game",timeout=9000)
print(page.evaluate("""async()=>{
 const {tryInteract}=await import('/js/world.js');
 const {saveGame,loadSave,resetRun}=await import('/js/state.js');
 const {SPR}=await import('/js/sprites.js');
 window.__startGame();let g=window.__game;
 if(!SPR.o_box_open||!SPR.o_trash_open)throw Error('sprites');
 const ids=[];
 for(let kind of ['box','trash','door']){
  const o=g.world.objects.find(a=>a.type===kind);
  ids.push(o.id);g.player.x=o.x;g.player.y=o.y+23;
  const before=!!o.open;tryInteract(g);
  if(!!o.open===before)throw Error('interact '+o.id);
  let n=g.stats.searches,k=g.keysCollected;
  tryInteract(g);if(!!o.open!==before)throw Error('close '+o.id);
  tryInteract(g);
  if(g.stats.searches!==n||g.keysCollected!==k||!g.world.objects.includes(o))throw Error('duplicate');
 }
 if(!saveGame(g))throw Error('save');
 resetRun(g,loadSave());
 for(let id of ids.slice(0,2))if(!g.world.objects.find(o=>o.id===id).open||!g.world.searched.has(id))throw Error('reload');
 return ids;
}"""))
assert not err
b.close()
