import json
d=json.load(open('exports/layout.json'));src=d['source']
from collections import Counter
print(Counter(o['type'] for o in src['objects']))
for x,z,u,v,h,l in d['solids']:
 if l.startswith(('Fit','Yard','Patrol','Play')):
  for i,j,c,a,b,y,t,w in d['drawn']:
   if w and min(u,a+.31)-max(x,a-.31)>.02 and min(v,b+.31)-max(z,b-.31)>.02 and l!='Fit-Grocery':print(l,'overlap',c,i,j,x,z,u,v)
print('layers',Counter(r[-1] for r in d['solids']))
A=d['solids']
for m,(x,z,u,v,h,l) in enumerate(A):
 if not l.startswith(('Fit','Yard','Play')):continue
 for a,b,c,e,_,k in A[:m]:
  if min(u,c)-max(x,a)>.04 and min(v,e)-max(z,b)>.04:print('clash',l,x,z,u,v,k,a,b,c,e)
