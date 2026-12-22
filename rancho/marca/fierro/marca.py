# Fierro SA a tamaño real (1 unidad = 1 mm). Uso: python marca.py && python forja.py salida.png 1080 72   (pip install bpy svgpathtools shapely pillow)
import json, itertools, numpy as np
from svgpathtools import parse_path
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from scipy.ndimage import distance_transform_edt as edt
from PIL import Image, ImageDraw
CARA=6.35; REMATE=3.0               # solera de 1/4"; las puntas abren 3 mm
def barra(d, r=REMATE, n=400):
    """Barra de cara pareja con puntas rectas que abren un poco, como solera forjada."""
    p=parse_path(d); L=p.length(); s=np.linspace(0,L,n); z=np.array([p.point(p.ilength(min(x,L))) for x in s])
    g=np.gradient(z); g/=abs(g); q=np.minimum(s,L-s); w=(CARA+r*np.clip(1-q/13,0,1)**1.8)/2
    a=z+g*1j*w; b=z-g*1j*w; pol=unary_union([Polygon([(v.real,v.imag) for v in (a[i],a[i+1],b[i+1],b[i])]).buffer(.01) for i in range(n-1)])
    return pol.buffer(-.6).buffer(1.2).buffer(-.6)        # cantos matados
S_=barra('M40.500 28.500C39.500 17 32.500 10 23.500 10C13 10 6 17 6 28C6 39.500 15 44 24 48.500C34 53.500 41 58.500 41 70C41 81.500 33 89 23 89C13 89 5.500 82 4.500 69.500')
A_=barra('M52 92C60.500 72 56.500 10 73 10C89.500 10 85.500 72 94 92')
T_=barra('M58.500 63L87.500 63',0)                 # travesaño unido a las dos patas
P=[S_,A_,T_]; M=unary_union(P); b=M.bounds
anillos=lambda g:[g.exterior,*g.interiors]
if __name__=='__main__':
    ojo=Polygon([q for g in M.geoms for q in g.interiors][0])
    r=next(x for x in np.arange(1,20,.1) if ojo.buffer(-x).is_empty)
    print('tamaño %.1f x %.1f mm'%(b[2]-b[0],b[3]-b[1]),'| piezas',len(M.geoms),'| S-A %.1f'%S_.distance(A_),'| ojo de la A: %.1f mm de ancho libre, %.1f cm2'%(2*r,ojo.area/100))
    def svg(s): return ''.join('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in a.coords[:-1])+'Z' for g in s.simplify(.02).geoms for a in anillos(g))
    json.dump({'todo':svg(M),'b':b},open('marca.json','w'))
    esc=.525; N=2160; e=N/108; cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2; k=2; im=Image.new('L',(N*k,N*k),0); d=ImageDraw.Draw(im)
    for g in M.geoms:
        for i,a in enumerate(anillos(g)): d.polygon([((54+(x-cx)*esc)*e*k,(54+(y-cy)*esc)*e*k) for x,y in a.coords],0 if i else 255)
    m=np.asarray(im.resize((N,N),Image.LANCZOS))>127; sd=edt(m)/e-edt(~m)/e
    Image.fromarray((np.clip(sd/16+.5,0,1)*65535).astype('uint16')).save('sdf.png')
    open('fierro.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><!-- Fierro SA. Dibujo propio. --><path fill-rule="evenodd" transform="translate({54-cx*esc:.3f} {54-cy*esc:.3f}) scale({esc})" d="{svg(M)}"/></svg>\n')
