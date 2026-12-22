# Dibuja el fierro y su mapa de distancias. Uso: python marca.py && python forja.py salida.png 1080 72   (pip install bpy svgpathtools shapely pillow)
from trazo import *
import trazo as T, json
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt as edt
from PIL import Image, ImageDraw
# ancho suave, sin quiebres
T.np.interp=lambda t,x,y: float(PchipInterpolator(x,y)(t))
c=trazo('M11 9C-3 22 5 41.500 24 41.500C37 41.500 41 51 50 67',[(0,1.6),(.18,6),(.5,10.4),(.78,9.6),(1,8.6)])
l=trazo('M32.500 47C37.500 58 36.500 68 38 77C38.600 85.500 41 89.500 44.300 90.300',[(0,7.500),(.3,8.8),(1,8)])
o=trazo('M21 50.500C13.500 51 7.500 57 6.500 68.500',[(0,3.200),(.42,8.600),(1,2)])
h=trazo('M36.200 22C28.500 18.500 31 10.300 50 10.300S71.500 18.500 63.800 22',[(0,6.2),(.5,5.8),(1,6.2)])
res=unary_union([par(x) for x in (c,l,o)]); M=unary_union([res,h])
json.dump({'res':svg(res),'halo':svg(h),'todo':svg(M)},open('marca.json','w'))
b=M.bounds; print(b)
N=2160; e=N/108.0            # lienzo de 108 (lo que pide Android)
esc=.545                      # la marca ocupa la zona segura
def pinta(g):
    k=2; im=Image.new('L',(N*k,N*k),0); d=ImageDraw.Draw(im)
    cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2
    f=lambda r:[((54+(x-cx)*esc)*e*k,(54+(y-cy)*esc)*e*k) for x,y in r.coords]
    for q in getattr(g,'geoms',[g]):
        d.polygon(f(q.exterior),255)
        for r in q.interiors: d.polygon(f(r),0)
    return im.resize((N,N),Image.LANCZOS)
im=pinta(M); im.save('mascara.png'); pinta(h).save('halo.png')
m=np.asarray(im)>127; s=edt(m)/e-edt(~m)/e       # distancia con signo, en unidades de lienzo
Image.fromarray((np.clip(s/16+.5,0,1)*65535).astype('uint16')).save('sdf.png')
