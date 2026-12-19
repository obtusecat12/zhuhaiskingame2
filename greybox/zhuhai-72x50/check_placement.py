import json
from collections import Counter

d = json.load(open('exports/layout.json'))
src = d['source']
print('Objects:', len(src['objects']), 'Trees (empty pits):', len(d['trees']), 'Solids:', len(d['solids']))

overlaps = 0
for x, z, u, v, h, l in d['solids']:
    if l.startswith(('Fit', 'Yard', 'Patrol', 'Play', 'Pool')):
        for i, j, c, a, b, y, t, w in d['drawn']:
            if w and min(u, a + 0.55) - max(x, a - 0.55) > 0.05 and min(v, b + 0.55) - max(z, b - 0.55) > 0.05:
                print('SOLID_OVERLAP_MAP:', l, 'vs tile', repr(c), f'({i},{j})')
                overlaps += 1

clashes = 0
A = d['solids']
for m, (x, z, u, v, h, l) in enumerate(A):
    if not l.startswith(('Fit', 'Yard', 'Patrol', 'Play', 'Pool')):
        continue
    for a, b, c, e, _, k in A[:m]:
        if l == k:
            continue
        if min(u, c) - max(x, a) > 0.04 and min(v, e) - max(z, b) > 0.04:
            print('PROP_CLASH:', l, 'vs', k)
            clashes += 1

print(f'Placement audit finished: overlaps={overlaps}, clashes={clashes}')
