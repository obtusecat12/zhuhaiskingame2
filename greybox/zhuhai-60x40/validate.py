from pathlib import Path
import json, re, numpy as np, struct
from scipy import ndimage as nd
from collections import Counter
p=Path('exports')
model=json.loads((p/'layout.json').read_text())
s=json.loads(Path('src/map.json').read_text())
assert model['source']==s
assert len(model['drawn'])==2400
def tile(x,z):return round(x/1.25+29.5),round(z/1.25+19.5)
for n,(i,j,c,x,z,h,t,w) in enumerate(model['drawn']):
 assert (i,j)==(n%60,n//60)==tile(x,z) and s['MAP'][j][i]==c and s['tiles'][n]==t and s['blocked'][j][i]==str(w)
assert len(model['placed'])==len(s['objects'])
for (id,i,j,x,z),o in zip(model['placed'],s['objects']):
 assert id==o['id'] and (i,j)==(o['tx'],o['ty'])==tile(x,z)
assert len(s['rooms'])==10
for k,b in enumerate(model['blocks'][:5]):
 a,c=s['rooms'][2*k:2*k+2]
 assert (b['l'],b['r'],b['t'],b['b'])==(a['x']-1,c['x']+c['w'],a['y']-1,c['y']+c['h'])
assert len(model['entries'])==10
cnt=Counter(o['type'] for o in s['objects'])
grid=np.array([list(row) for row in s['MAP']])
block=np.array([list(row) for row in s['blocked']])=='1'
def nav(unlock):
 wall=block.copy()
 if unlock:wall[np.isin(grid,['D','L'])]=False
 else:wall[grid=='D']=False
 obstructed=wall.repeat(25,0).repeat(25,1)
 def stamp(x,z,x2,z2):
  a,b,c,d=[round((v+offset)*20) for v,offset in zip([x,z,x2,z2],[37.5,25,37.5,25])]
  obstructed[max(0,b):d,max(0,a):c]=True
 for x,z,u,v,h,l in model['solids']:
  if not l.startswith('Original-'):stamp(x,z,u,v)
 for t in model['trees']:stamp(t['x']-.72,t['z']-.72,t['x']+.72,t['z']+.72)
 for d in model['extra']:
  k=d['name'];x=(d['tx']-29.5)*1.25;z=(d['ty']-19.5)*1.25
  if k in ['Play-Swings','Play-Bars','Yard-Laundry','Yard-Pots','Yard-Shed']:
   w,h={'Play-Swings':(2.2,1.15),'Play-Bars':(2.17,1.1),'Yard-Laundry':(1.97,.46),'Yard-Pots':(.83,.45),'Yard-Shed':(3.81,1.02)}[k]
   stamp(x-w,z-h,x+w,z+h)
 area=nd.distance_transform_edt(~obstructed)>.22*20
 ids,n=nd.label(area)
 ok=ids==ids[37*25+12,2*25+12];assert ok[37*25+12,2*25+12] and area[37*25+12,2*25+12]
 reached=[]
 for r in s['rooms']:
  i,j,w,h=[r[k] for k in ['x','y','w','h']]
  reached.append(bool(ok[j*25:(j+h)*25,i*25:(i+w)*25].any()))
 print('rooms',reached)
 assert reached==[True,True,unlock,unlock,True,True,True,True,True,True]
 assert ok[25*25+12,58*25+12] and ok[12*25+12,56*25+12]
 missing=[]
 for o in s['objects']:
  if o['type'] not in ['cabinet','trash','box','phone','manhole','door','doorL','gate']:continue
  x=o['tx'];y=o['ty']
  if not any(ok[v*25:(v+1)*25,u*25:(u+1)*25].any() for u,v in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)] if 0<=v<40 and 0<=u<60):missing.append(o['id'])
 print('unreachable',missing)
 return ok,missing
if __name__=='__main__':
 locked,_=nav(False);opened,missing=nav(True)
 assert not missing
 for glb in p.glob('*.glb'):
  raw=glb.read_bytes();sig,v,size,j=struct.unpack_from('<4sIII',raw)
  assert sig==b'glTF' and size==len(raw) and v==2
  doc=json.loads(raw[20:20+j]);names={o.get('name') for o in doc['nodes']}
  assert {'Patrol','Play-Slide','Pool','Water','Play-Swings'}.issubset(names)
  assert all((q+'-Envelope' in names)==('Cut' not in glb.name) for q in 'ABCDE')
  print(glb.name,len(doc['meshes']),'meshes')
 report={'reference':s['source'],'blob':s['blob'],'checked_cells':len(model['drawn']),'object_anchors':len(s['objects']),'object_types':cnt,'doors':len(model['entries']),'room_rectangles':len(s['rooms']),'rooms_if_B_locked':8,'rooms_if_all_doors_open':10,'unreachable_after_unlock':missing,'player':s['player'],'enemy':s['enemy'],'gate':s['gate']}
 (p/'QA.json').write_text(json.dumps(report,indent=2))
