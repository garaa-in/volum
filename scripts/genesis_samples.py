"""Original vector sheets. No mesh payloads or geometry lookup keys."""
import json,math
from pathlib import Path
sheets=[]
def sheet(name,w,h,depth,marks,note=''):
    caption=f'{name}   WIDTH {w} mm   '+(f'DEPTH {depth} mm' if depth else '')+' '+note
    s=max(w,h)*.09
    data=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w+2*s}mm" height="{h+3*s}mm" viewBox="{-s} {-s} {w+2*s} {h+3*s}"><g fill="none" stroke="#191919" stroke-width="{s*.15}">{marks}</g><text x="0" y="{h+s}" font-size="{s*.32}">{caption}</text></svg>'
    sheets.append(dict(name=name,svg=data))
def c(x,y,r):return f'<circle cx="{x}" cy="{y}" r="{r}"/>'
def rect(x,y,w,h):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}"/>'
def path(p):return f'<path d="M{p}Z"/>'
def poly(pts):return '<polygon points="'+' '.join(f'{x:.5f},{y:.5f}' for x,y in pts)+'"/>'
def gear(x,y,r,n):
    return poly([(x+(r-(i%4 in (1,2))*r*.14)*math.cos(i*math.pi/(2*n)),y+(r-(i%4 in (1,2))*r*.14)*math.sin(i*math.pi/(2*n))) for i in range(4*n)])+c(x,y,r*.2)
sheet('Sphere',60,60,0,c(30,30,30),'DIAMETER 60 mm')
sheet('Hollow cylinder',54,54,86,c(27,27,27)+c(27,27,18),'BORE 36 mm')
sheet('Spur gear',100,100,15,gear(50,50,50,24),'24 TEETH')
sheet('Flange',140,140,18,c(70,70,70)+c(70,70,34)+''.join(c(70+53*math.cos(i*math.pi/4),70+53*math.sin(i*math.pi/4),6) for i in range(8)))
sheet('Bearing housing',150,92,36,path('0 92 V72 H18 V40 Q18 0 75 0 Q132 0 132 40 V72 H150 V92')+c(75,44,30)+c(13,82,5)+c(137,82,5))
sheet('Angle bracket',120,105,10,path('0 0 H36 V70 H120 V105 H0')+c(18,18,7)+c(98,87,8))
sheet('Stepped shaft',32,165,0,path('0 0 H16 V36 H32 V54 H24 V120 H12 V165 H0'),'REVOLVE LEFT EDGE')
sheet('Cantilever chair',560,870,460,path('0 0 H44 L90 390 H560 V440 H115 L170 816 H560 V870 H124'))
sheet('Console table',1400,750,540,path('0 0 H1400 V750 H1340 V52 H60 V750 H0'))
sheet('Robot arm assembly',330,298,34,rect(0,270,160,28)+path('54 265 L98 128 L135 141 L91 265')+c(120,100,27)+path('149 91 L268 16 L289 42 L155 120')+c(309,21,21))
sheet('Gearbox assembly',274,140,24,gear(70,70,70,28)+gear(191,70,47,20)+gear(249,112,23,12)+c(70,70,10)+c(191,70,7))
sheet('Sketch · vessel',120,150,48,path('1 3 Q56 -1 120 3 L111 94 Q103 151 82 148 L27 149 Q8 133 9 102 Q5 60 1 3'))
Path('frontend/genesis/samples.json').write_text(json.dumps(sheets,indent=2),'utf8')
