from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A3,landscape
from reportlab.lib.colors import HexColor
from pathlib import Path
from math import pi,sin,cos
import os
import pypdfium2 as pdf,json
out=Path(__file__).resolve().parents[1]/'frontend'/'sheets'
out.mkdir(exist_ok=True)
os.chdir(out)
catalog=[]
W,H=landscape(A3)
ink='#172c39';blue='#346985';grey='#96a9b2';light='#dde6eb'
def pen(col=grey,w=.012):
 c.setStrokeColor(HexColor(col));c.setLineWidth(w)
def line(x,y,X,Y):c.line(x,y,X,Y)
def text(x,y,s,size=.16,color=blue,bold=False,align='center'):
 c.setFillColor(HexColor(color));c.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
 (c.drawCentredString if align=='center' else c.drawString)(x,y,s)
def box(x,y,w,h,r=.04):c.roundRect(x,y,w,h,r)
def dim(x,X,y,t,overall=False):
 pen(blue,.011);line(x,y,X,y)
 for a in [x,X]:
  line(a,y-.085,a,y+.085);line(a-.06,y-.06,a+.06,y+.06);pen(grey,.006);line(a,y,a,t);pen(blue,.011)
 text((x+X)/2,y+.095,str(round(1000*(X-x))),.195 if overall else .156,blue,overall)
def fixture(n,w,h):
 pen(grey,.015)
 if n=='STAIR':
  for j in range(14):line(.6,.3+j*.23,1.8,.3+j*.23)
  line(1.2,.5,1.2,3.1);line(1,2.8,1.2,3.1);line(1.4,2.8,1.2,3.1)
 elif n in ('POOL','COURT','TERRACE','BALCONY'):
  for j in range(5):box(.23+j*.08,.23+j*.08,w-.46-j*.16,h-.46-j*.16)
 elif 'BED' in n or n in ('PRIMARY','GUEST'):
  x=w/2-.8;y=h-2.23
  box(x,y,1.6,2.03);box(x+.08,h-.7,.67,.4);box(x+.85,h-.7,.67,.4)
  line(x,h-.81,x+1.6,h-.81);line(x,h-.88,x+1.6,h-.88)
  for a in [x-.51,x+1.67]:
   box(a,h-.68,.44,.46);c.circle(a+.22,h-.45,.11)
  box(.2,.2,w-.4,.49)
  for i in range(1,4):line(.2+(w-.4)*i/4,.2,.2+(w-.4)*i/4,.69)
 elif n in ('BATH','WC','ENSUITE','LAUNDRY'):
  box(.18,h-1.16,w-.36,.96);line(.18,h-1.16,w-.18,h-.2);line(.18,h-.2,w-.18,h-1.16);c.circle(w/2,h-.68,.065)
  box(.19,.18,.58,.42);c.ellipse(.26,.23,.7,.54);box(w-.83,.16,.57,.2);c.ellipse(w-.8,.36,w-.29,.91)
 elif n in ('KITCHEN','PANTRY'):
  box(.17,h-.8,w-.34,.64);box(.17,h-1.58,.62,.78)
  for a in [.49,.79]:
   for b in [h-.32,h-.64]:c.circle(a,b,.11)
  box(w-1.4,h-.73,.91,.46);line(w-.95,h-.73,w-.95,h-.27)
  box(.25,.23,w-.5,.75)
 elif n in ('DINING','BREAKFAST'):
  box(w/2-.63,h/2-1.05,1.26,2.1,.18)
  for a in [w/2-1.14,w/2+.68]:
   for b in [-.92,-.24,.44]:box(a,h/2+b,.46,.48,.09)
 elif n in ('LIVING','FAMILY','MEDIA','LOUNGE'):
  box(.25,.25,w-.5,h-.5);box(.39,.42,.85,h-1,.13)
  for i in range(3):box(.53,.49+i*(h-1.16)/3,.63,(h-1.24)/3)
  box(1.32,.42,1.42,.8,.12);box(w-.79,.6,.38,h-1.2)
  c.circle(w*.57,h*.53,.48)
  for i in range(8):c.circle(w-1.1+.13*cos(i*pi/4),h-.74+.13*sin(i*pi/4),.12)
 elif n=='GARAGE':
  for a in [w*.27,w*.73]:
   box(a-.92,.44,1.84,4.32,.35);box(a-.82,1.16,1.64,2.43,.3);line(a-.8,1.7,a+.8,1.7);line(a-.8,3,a+.8,3)
 else:
  box(.18,h-.94,w-.36,.74);box(w/2-.42,h-.8,.84,.35);box(w/2-.31,h-1.6,.62,.56,.13)
def draw(num,name,title,top,bot):
 global c
 c=Canvas(name+'.pdf',pagesize=(W,H));c.setTitle(title+' | Residential test plan')
 width=top[-1][0];up=max(r[1] for r in top);dn=max(r[1] for r in bot);corr=1.8
 scale=min(1010/width,590/(up+dn+corr))
 text(45,785,title,25,ink,True,'left');text(46,763,'VOLUM    /    RESIDENTIAL TEST SERIES      +      LEVEL %02d'%level,10,blue,True,'left')
 text(1085,780,'A  /  0'+str(num),18,ink,True)
 pen(blue,.8);line(45,746,W-45,746);line(45,66,W-45,66)
 text(45,40,'01    /    DIMENSIONS IN MILLIMETRES     +     WALL CENTRE LINES     +     CONCEPT ONLY',10,blue,True,'left')
 text(902,40,'CALIBRATE WIDTH     '+str(width)+' m',12,ink,True)
 text(1100,40,'N',11,ink,True);line(1122,33,1122,54);line(1117,43,1122,54);line(1127,43,1122,54)
 c.translate((W-width*scale)/2,406+(dn-up-corr)*scale/2);c.scale(scale,scale)
 pen(ink,.19);line(0,0,0,corr);line(width,0,width,corr)
 text(width/2,.85,'G A L L E R Y     /     1 800',.175,blue,True)
 rooms=0
 for row,sign in [(top,1),(bot,-1)]:
  origin=corr if sign==1 else 0
  high=up if sign==1 else dn
  c.saveState();c.translate(0,origin);c.scale(1,sign)
  prev=0
  for i,(end,h,n) in enumerate(row):
   w=end-prev;rooms+=1
   pen(ink,.18);line(prev-.09,h,end+.09,h)
   before=row[i-1][1] if i else 0
   pen(ink,.14);line(prev,0,prev,max(before,h))
   if before!=h:pen(ink,.18);line(prev,min(before,h),prev,max(before,h))
   if i==len(row)-1:pen(ink,.18);line(end,0,end,h)
   door=(prev+end)/2-.45
   pen(ink,.15);line(prev,0,door,0);line(door+.9,0,end,0)
   pen(blue,.025)
   if i%2==0:line(door,0,door,.9);c.arc(door-.9,-.9,door+.9,.9,0,90)
   else:line(door+.9,0,door+.9,.9);c.arc(door,-.9,door+1.8,.9,90,90)
   win=min(1.65,w*.36);a=(prev+end-win)/2
   if w>=3.5:
    pen('#ffffff',.19);line(a,h,a+win,h);pen(blue,.017)
    for j in [-.072,0,.072]:line(a,h+j,a+win,h+j)
    for j in [0,win/2,win]:line(a+j,h-.09,a+j,h+.09)
   c.saveState();c.translate(prev,0);fixture(n,w,h);c.restoreState()
   c.saveState();c.scale(1,sign);x=(prev+end)/2;y=sign*h*.48
   c.setFillColorRGB(1,1,1);c.rect(x-.89,y-.27,1.78,.54,fill=1,stroke=0)
   text(x,y+.025,n,.18,ink,True);text(x,y-.183,'%.1f m²'%(w*h),.145)
   dim(prev,end,sign*(high+.56),sign*(h+.14))
   c.restoreState();prev=end
  c.saveState();c.scale(1,sign);dim(0,width,sign*(high+1.06),sign*(high+.5),True);c.restoreState();c.restoreState()
 # Front gate and leaf at the end of the circulation spine
 pen(blue,.026);line(0,.36,1.08,.36);c.arc(-1.08,-.72,1.08,1.44,0,90);pen('#ffffff',.14);line(0,.36,0,1.44)
 c.saveState();c.translate(width,0);c.rotate(90)
 for x,X in [(-dn,0),(0,corr),(corr,corr+up)]:dim(x,X,-.62,-.15)
 dim(-dn,corr+up,-1.17,-.62,True);c.restoreState()
 c.showPage();c.save()
 with pdf.PdfDocument(name+'.pdf') as doc:doc[0].render(scale=1600/W).to_pil().save(name+'.png')
 catalog.append(dict(id=name,title=title,width=width,level=level,rooms=rooms+1))

def row(s):
 return [(float(x),float(h),label.replace('_',' ')) for x,h,label in [t.split(':') for t in s.split()]]
for num,(slug,title,pairs) in enumerate([
 ('apartment','Three-bedroom apartment',[
 ('4.5:4.2:PRIMARY 7:4.2:BATH 10.5:4.2:BEDROOM_2 14:4.2:BEDROOM_3','5.5:4.5:LIVING 9.5:4.5:DINING 14:4.5:KITCHEN')]),
 ('duplex','Four-bedroom duplex',[
 ('4:4:GUEST 7:4:STAIR 10:4:BATH 15:4:STUDY','6:5:LIVING 10.7:5:DINING 15:5:KITCHEN'),
 ('4:4:BEDROOM_2 7:4:STAIR 11:4:BEDROOM_3 15:4:PRIMARY','5:4:LOUNGE 8.5:4:BATH 11.7:4:ENSUITE 15:4:BALCONY')]),
 ('villa','Courtyard villa',[
 ('5:5.2:PRIMARY 8:5.2:ENSUITE 12:4.1:BEDROOM_2 15:4.1:BATH 19:4.1:COURT 23:5.2:GUEST','5.8:5.4:GARAGE 8.6:3.8:LAUNDRY 13:4.5:KITCHEN 17:4.5:LIVING 23:5.6:POOL')]),
 ('ell','L-shaped residence',[
 ('4:4:PRIMARY 7:4:BATH 11:4:BEDROOM_2 16:4:STUDY','6:7:LIVING 10.5:3.5:DINING 16:3.5:KITCHEN')]),
 ('bungalow','Contemporary bungalow',[
 ('5:4.5:PRIMARY 8:4.5:STAIR 11:4.5:BATH 15:4.5:GUEST','5.6:4:LIVING 10:4:DINING 15:4:KITCHEN'),
 ('5:4.5:STUDY 8:4.5:STAIR 11:4.5:BATH 15:4.5:BEDROOM_2','8.6:4:FAMILY 15:4:TERRACE')]),
 ('urban','Urban apartment',[
 ('3.5:3.6:BEDROOM 6:3.6:BATH 8.5:3.6:STUDY 11:3.6:LAUNDRY','4.5:3.5:LIVING 8:3.5:KITCHEN 11:3.5:BALCONY')]),
 ('townhouse','Townhouse',[
 ('3:4:STAIR 6:4:WC 10:4:KITCHEN','5:5:LIVING 10.7:5:DINING'),
 ('3:4:STAIR 6:4:BATH 10:4:STUDY','5:4:BEDROOM_1 10:4:BEDROOM_2'),
 ('3:4:STAIR 6:4:ENSUITE 10:4:LOUNGE','6.6:4:PRIMARY 10:4:TERRACE')]),
 ('penthouse','Sky terrace penthouse',[
 ('4.6:5:PRIMARY 7.4:5:ENSUITE 11:3.5:STUDY 15:4.5:BEDROOM_2 18:4.5:BATH','4.8:4.8:TERRACE 9.6:4.8:LIVING 13.8:4:KITCHEN 18:5.4:BALCONY')])
],1):
 for level,(a,b) in enumerate(pairs):draw(num,slug+'-'+str(level),title,row(a),row(b))
Path('index.json').write_text(json.dumps(catalog,indent=2))
