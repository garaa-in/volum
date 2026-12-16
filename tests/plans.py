from PIL import Image,ImageDraw,ImageFont
def plan(kind):
    im=Image.new('RGB',(800,600),'white')
    d=ImageDraw.Draw(im)
    if kind=='blank':return im
    corners=[(100,100),(700,100),(700,500),(100,500)]
    if kind=='L':corners[2:3]=[(700,300),(440,300),(440,500)]
    d.line(corners+[corners[0]],fill='black',width=12)
    if kind=='rooms':
        d.line([(400,100),(400,280)],fill='black',width=10)
        d.line([(400,350),(400,500)],fill='black',width=10)
        d.arc((330,210,470,350),90,180,fill='black',width=2)
        d.line([(400,280),(330,280)],fill='black',width=2)
        d.rectangle((500,93,620,107),fill='white')
        for y in (95,100,105):d.line([(500,y),(620,y)],fill='black',width=2)
    if kind=='dimension':
        d.text((320,35),'6.00 m',fill='black',font=ImageFont.load_default(32))
        d.text((300,240),'KITCHEN',fill='black',font=ImageFont.load_default(26))
    return im
