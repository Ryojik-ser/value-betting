"""Trazos forjados: línea central + ancho que cambia -> contorno."""
from svgpathtools import parse_path
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely.affinity import scale
import numpy as np
def trazo(d, w, plano=(False,False), n=90):
    """w = [(t, ancho)...]; plano = punta cortada recta al inicio / final."""
    p=parse_path(d); L=p.length(); ts=np.linspace(0,1,n); pts=[];an=[]
    for t in ts:
        T=p.ilength(L*min(max(t,0),1)); pts.append(p.point(T)); an.append(np.interp(t,[a for a,_ in w],[b for _,b in w])/2)
    pts=np.array(pts); g=np.gradient(pts); g/=np.abs(g); q=[]
    for i in range(n-1):
        a,b=pts[i],pts[i+1]; na,nb=g[i]*1j*an[i],g[i+1]*1j*an[i+1]
        q.append(Polygon([(z.real,z.imag) for z in (a+na,b+nb,b-nb,a-na)]).buffer(.02))
        if not (i==0 and plano[0]): q.append(Point(a.real,a.imag).buffer(an[i],24))
    if not plano[1]: q.append(Point(pts[-1].real,pts[-1].imag).buffer(an[-1],24))
    return unary_union(q)
espejo=lambda s: scale(s,-1,1,origin=(50,0))
par=lambda s: unary_union([s,espejo(s)])
def svg(s):
    gs=getattr(s,'geoms',[s]); o=''
    for g in gs:
        g=g.simplify(.03)
        for r in [g.exterior,*g.interiors]: o+='M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in r.coords[:-1])+'Z'
    return o
