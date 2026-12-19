"""Check connections on a 10 cm lattice with open doors, including rear access."""
import json, numpy as np
from scipy.ndimage import label,distance_transform_edt
from collections import Counter
m=json.load(open('night/layout.json'))
z,x=np.mgrid[-410:411,-540:541]/10
def at(u,v):return round(10*v)+410,round(10*u)+540
blocks=np.zeros(x.shape,bool)
for a,b,c,d,_,layer in m['solids']:
 blocks[max(0,round(b*10)+410):round(d*10)+411,max(0,round(a*10)+540):round(c*10)+541]=True
for p in m['paths']:
 if p['kind']!='wall':continue
 (a,b),(c,d)=p['nodes']
 t=np.clip(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1)
 blocks|=(x-a-t*(c-a))**2+(z-b-t*(d-b))**2<.19**2
l,n=label(distance_transform_edt(~blocks)>2.2)
u,_,v=next(i['world'] for i in m['marks'] if i['id']=='player')
start=l[at(u,v)]
assert start
bad=[]
for o in m['fixtures']:
 i,j=at(o['x'],o['z'])
 if o['kind']=='door':ok=l[i,j]==start
 else:ok=np.any(l[i-10:i+11,j-10:j+11]==start)
 if not ok:bad.append(o['id'])
print(Counter(o['kind'] for o in m['fixtures']), 'unreachable',bad)
assert not bad
assert len(set(k['id'] for k in m['fixtures']))==len(m['fixtures'])
assert len(m['placed'])==281
