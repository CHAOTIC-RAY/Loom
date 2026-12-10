"""Trace approved Loom coloring artwork into transparent ink and closed fill regions.
Run with Python + Pillow, NumPy and SciPy: trace-coloring-pages.py approved-diptych.png
The data file is checked in; no image processing libraries are needed in Loom.
"""
from collections import defaultdict
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SIZE=552
ART_SIZE=300
PAGE_PADDING=10

def simplify(points, epsilon):
    if len(points)<4:
        return points
    a,b=np.array(points[0]),np.array(points[-1])
    middle=np.asarray(points[1:-1])
    vector=b-a
    length=np.linalg.norm(vector)
    if length:
        errors=np.abs(vector[0]*(middle[:,1]-a[1])-vector[1]*(middle[:,0]-a[0]))/length
    else:
        errors=np.linalg.norm(middle-a,axis=1)
    i=int(errors.argmax())+1
    if errors[i-1]<=epsilon:
        return [points[0],points[-1]]
    return simplify(points[:i+1],epsilon)[:-1]+simplify(points[i:],epsilon)

def rings(mask, x0=0, y0=0, epsilon=.55):
    p=np.pad(mask,1)
    links=defaultdict(list)
    for neighbor,start,end in [
        (p[:-2,1:-1],(0,0),(1,0)),
        (p[1:-1,2:],(1,0),(1,1)),
        (p[2:,1:-1],(1,1),(0,1)),
        (p[1:-1,:-2],(0,1),(0,0)),
    ]:
        for y,x in np.argwhere(mask & ~neighbor):
            links[(int(x)+start[0],int(y)+start[1])].append((int(x)+end[0],int(y)+end[1]))
    def direction(a,b):return (b[0]-a[0],b[1]-a[1])
    def coord(pt):
        x,y=pt
        return f'{(x+x0)*ART_SIZE/SIZE+PAGE_PADDING:.1f},{(y+y0)*ART_SIZE/SIZE+PAGE_PADDING:.1f}'.replace('.0,',',').removesuffix('.0')
    paths=[]
    while links:
        start=now=next(iter(links))
        chain=[start]
        while now in links:
            opts=links[now]
            if len(opts)>1 and len(chain)>1:
                dx,dy=direction(chain[-2],now)
                turn=(now[0]-dy,now[1]+dx)
                nxt=turn if turn in opts else opts[0]
            else:nxt=opts[0]
            opts.remove(nxt)
            if not opts:del links[now]
            chain.append(nxt)
            now=nxt
            if now==start:break
        if len(chain)<9 or now!=start:continue
        pts=simplify(chain,epsilon)
        if len(pts)<4:continue
        paths.append('M'+' '.join(map(coord,pts[:-1]))+'Z')
    return ''.join(paths)

def trace(im, pid, title, hint):
    ww,hh=im.size
    im=im.resize((SIZE,SIZE),Image.Resampling.LANCZOS).convert('L')
    grey=np.asarray(im)
    barrier=ndi.binary_closing(grey<148,iterations=1)
    labels,n=ndi.label(~barrier)
    outside=labels[0,0]
    counts=np.bincount(labels.ravel(),minlength=n+1)
    boxes=ndi.find_objects(labels)
    ink=ndi.binary_closing(grey<176,iterations=1)
    items=[]
    for ix,area in enumerate(counts):
        if ix in (0,outside) or area<120 or not boxes[ix-1]:continue
        y,x=boxes[ix-1]
        if min(y.stop-y.start,x.stop-x.start)<5:continue
        y=slice(max(0,y.start-2),min(SIZE,y.stop+2));x=slice(max(0,x.start-2),min(SIZE,x.stop+2))
        section=(labels[y,x]==ix)
        ys,xs=np.nonzero(section)
        # Expand fills slightly under the ink; the transparent stroke silhouette stays on top.
        d=rings(ndi.binary_dilation(section,iterations=1),x.start,y.start,.85)
        if not d:continue
        center=((xs.mean()+x.start),(ys.mean()+y.start))
        items.append((center,d))
    items.sort(key=lambda item:(int(item[0][1]//40),item[0][0]))
    return dict(id=pid,title=title,hint=hint,ink=rings(ink,epsilon=.86),
      regions=[dict(label=f'{title} section {i+1}',d=d) for i,(_,d) in enumerate(items)])

source=Image.open(sys.argv[1]).convert('RGB')
w,h=source.size
books=[
 trace(source.crop((0,0,w//2,h)),'peony-mandala','Peony Mandala','Layered petals and leaves'),
 trace(source.crop((w//2,0,w,h)),'moon-garden','Moon Garden','A crescent, ferns and stars'),
]
for book in books:
    assert 70<=len(book['regions'])<=160,book['title']
    print(book["title"],len(book["regions"]),len(book["ink"]))
output=Path(__file__).resolve().parents[1]/'app'/'loom-coloring-pages.js'
output.write_text('// Traced from original Loom illustrations. Regenerate with scripts/trace-coloring-pages.py.\nexport const detailedColoringPages='+json.dumps(books,separators=(',',':'))+';\n')
