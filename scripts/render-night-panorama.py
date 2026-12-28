"""Draw Loom's offline pixel panoramas. Run with Python and Pillow."""
from pathlib import Path
from math import sin, hypot
from random import Random
from PIL import Image, ImageColor, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'app/assets/night-scene'
FORMATS = {'tall': (144, 280), 'portrait': (144, 208), 'square': (192, 176), 'wide': (280, 144)}
PALETTES = {
    'cabin': ('#101c37', '#454063', '#7f5871', '#263d50', '#182437'),
    'camp': ('#211733', '#534063', '#ab6378', '#3c3c56', '#231f3d'),
    'shore': ('#0f203a', '#34486c', '#747da4', '#304867', '#182941'),
    'quiet': ('#1d182d', '#45334e', '#966680', '#5f485b', '#292334'),
    'beacon': ('#10172f','#345079','#ee9e91','#27536a','#182339'),
    'aurora': ('#0d1636','#205170','#69a9a6','#29536a','#152438'),
    'balloon': ('#2c204e','#8a527c','#ffae81','#624464','#302541'),
    'dome': ('#161632','#484581','#bb85be','#3b3e66','#201e3c'),
}
def mix(a,b,t):
    if isinstance(a,str): a=ImageColor.getrgb(a)
    if isinstance(b,str): b=ImageColor.getrgb(b)
    t=max(0,min(1,t))
    return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def draw_scene(kind, w, h):
    rng=Random(52+list(PALETTES).index(kind)*113)
    top,mid,warm,land,near=PALETTES[kind]
    im=Image.new('RGB',(w,h)); d=ImageDraw.Draw(im)
    Y=round(h*.59); C=w//2
    def line(points,color,width=1): d.line(points,fill=color,width=width)
    def poly(points,color): d.polygon(points,fill=color)
    def rect(x,y,ww,hh,c): d.rectangle((x,y,x+ww-1,y+hh-1),fill=c)
    def glow(x,y,r,c,amount):
        for j in range(max(0,y-r),min(h,y+r+1)):
            for i in range(max(0,x-r),min(w,x+r+1)):
                a=max(0,1-hypot(x-i,y-j)/r)**2*amount
                if a: d.point((i,j),mix(im.getpixel((i,j)),c,a))
    def sky():
        for y in range(h):
            c=mix(top,mid,y/Y) if y<Y*.76 else mix(mid,warm,(y-Y*.76)/(Y*.32))
            line((0,y,w,y),c)
        for _ in range(130):
            x=rng.randrange(w); y=rng.randrange(8,max(9,Y-18))
            d.point((x,y),mix(im.getpixel((x,y)),'#ffe3e7',rng.uniform(.14,.62)))
            if rng.random()<.07:
                line((x-1,y,x+1,y),mix(mid,'#ffdfe4',.4))
                d.point((x,y-1),mix(mid,'#ffdfe4',.35))
        for i in range(26):
            x=rng.randrange(w); y=rng.randrange(round(Y*.38),round(Y*.91)); l=rng.randrange(4,28)
            line((x,y,x+l,y),mix(im.getpixel((x,y)),warm,rng.uniform(.13,.31)))
        mx=C+24 if kind!='camp' else C-23; my=round(h*.33)
        glow(mx,my,38,'#ead0ee',.65); r=8 if kind=='shore' else 6
        d.ellipse((mx-r,my-r,mx+r,my+r),fill='#f2d6df')
        line((mx-4,my-2,mx+1,my-2),'#dfbfdb'); line((mx,my+3,mx+4,my+3),'#dbc0dc')
        if kind=='camp': d.ellipse((mx-r+4,my-r-2,mx+r+3,my+r-2),fill=mix(top,mid,.6))
    def ridge(y,amp,c,phase):
        p=[(x,round(y+amp*(.45*sin(x*.09+phase)+.27*sin(x*.21+phase)+.27*sin(x*.045)))) for x in range(0,w+3,3)]
        poly(p+[(w,h),(0,h)],c)
        for x,y0 in p[1:-1]:
            if rng.random()<.32: line((x,y0+2,x+2,y0+2),mix(c,warm,.21))
    def pine(x,y,s,c):
        rect(x,y-s,1,s+1,c)
        for n in range(3):
            yy=y-3-s+n*s//5
            half=2+(n+1)*s//10
            poly([(x,yy),(x-half,yy+s//2),(x+half,yy+s//2)],c)
            line((x-half,yy+s//2,x+half,yy+s//2),mix(c,near,.18))
    def water(y0):
        for y in range(y0,h):
            line((0,y,w,y),mix(land,near,(y-y0)/(h-y0)))
        for _ in range(270):
            x=rng.randrange(w); y=rng.randrange(y0,h); n=rng.randrange(1,15)
            line((x,y,x+n,y),mix(im.getpixel((x,y)),warm,rng.uniform(.09,.4)))
    def lantern(x,y):
        glow(x,y,16,'#f1a976',.5); rect(x-1,y+4,2,8,'#3a334b')
        rect(x-3,y-4,7,8,'#613e51'); rect(x-2,y-3,5,6,'#f2af82'); rect(x-1,y-2,3,4,'#ffdfaa')
        line((x-3,y-4,x,y-6,x+3,y-4),'#845569')
    def texture(y0):
        for _ in range(w*3):
            x=rng.randrange(w);y=rng.randrange(y0,h)
            d.point((x,y),mix(im.getpixel((x,y)),rng.choice((warm,near)),rng.uniform(.04,.19)))
    sky()
    if kind=='aurora':
        for x in range(w):
            y=int(Y*.41+8*sin(x*.061)+5*sin(x*.117))
            depth=14+int(7*sin(.21*x)+rng.random()*6)
            for j in range(-depth,14):
                yy=y+j
                a=(1-abs(j)/(depth if j<0 else 14))**2
                if abs(x-C-24)<9 and abs(yy-round(h*.33))<9: continue
                col=mix('#55efd1','#a6a0f3',.45+.5*sin(x*.07))
                d.point((x,yy),mix(im.getpixel((x,yy)),col,a*.58))
    if kind!='quiet':
        ridge(Y-16,11,mix(mid,land,.28),2)
        ridge(Y-8,9,mix(mid,land,.66),7)
        bank=Y+(0 if kind=='shore' else 9)
        ridge(bank,5,near,1)
        if kind!='shore':
            for x in range(-3,w+8,5):
                pine(x,bank+rng.randint(-2,4),rng.randint(5,15),mix(near,land,rng.uniform(.02,.32)))
        water(Y+2 if kind=='shore' else Y+15)
    if kind=='beacon':
        x=C-12
        poly([(0,Y+3),(x-16,Y-1),(x+8,Y-4),(x+26,Y+10),(x+32,Y+21),(0,Y+27)],'#20253e')
        for i in range(35):
            xx=rng.randrange(x+15)
            line((xx,Y+i%16,xx+5,Y+i%16),mix(land,near,rng.random()))
        poly([(x-5,Y-29),(x+4,Y-29),(x+8,Y),(x-9,Y)],'#e8c2b1')
        poly([(x-5,Y-29),(x-1,Y-29),(x-2,Y),(x-9,Y)],'#a38294')
        for k in [0,1]:
            rect(x-6-k,Y-23+k*12,12+2*k,5,'#a44558')
            rect(x+1,Y-17+k*12,2,3,'#47344b')
        rect(x-8,Y-30,16,2,near)
        rect(x-5,Y-36,10,6,'#fdc078')
        rect(x-3,Y-35,6,4,'#fff3ba')
        poly([(x-7,Y-37),(x,Y-43),(x+7,Y-37)],'#502e4b')
        glow(x,Y-33,23,'#ffba7d',.8)
        for yy in range(Y+20,h,3):
            xx=x+rng.randrange(-5,6)
            line((xx,yy,xx+rng.randrange(1,10),yy),mix(land,'#f6af84',rng.random()*.65))
    if kind=='aurora':
        for x,y,r in [(C-30,Y-6,32),(C+6,Y-8,24),(C+46,Y-7,26)]:
            poly([(x-r,y),(x,y-r),(x+r,y)],'#395779')
            poly([(x-r,y),(x,y-r),(x-4,y-9)],'#24385c')
            poly([(x-r//2,y-r//2),(x,y-r),(x+r//3,y-r+r//3),(x+3,y-r+8),(x,y-r+12),(x-3,y-r+9)],'#92bacb')
        for x in range(-3,w+14,7):
            pine(x,Y+11,rng.randrange(9,23),near)
        for y in range(Y+15,h):
            x=C+int(9*sin(y*.35))
            line((x-17,y,x+10,y),mix(im.getpixel((x,y)),'#68d6cb',rng.uniform(.05,.32)))
        for x in [C-43,C+42]:
            pine(x,Y+28,46,near)
            lantern(x+6,Y+21)
    if kind=='balloon':
        for x,y,r in [(C+34,Y-15,6),(C-38,Y-28,5),(C-6,Y-33,15)]:
            for i in range(-r,r+1):
                hh=int((r*r-i*i)**.5)
                c=('#a54b62','#ef8868','#ffd394','#ce5560','#ffab74')[min(4,int(5*(i+r)/(2*r+1)))]
                line((x+i,y-hh,x+i,y+hh),c)
                line((x+i,y,x+i*.24,y+r+3),mix(c,near,.19))
            for k in (-1,1):line((x+k*int(r*.27),y+r+3,x+k*2,y+r+8),near)
            rect(x-2,y+r+8,5,4,'#532f4a')
            glow(x,y+r+5,8,'#ffb76b',.55)
        for y in range(Y+12,h):
            for x in range(w):
                a=.46+.13*sin(x*.07+y*.24)+.14*sin(x*.19-y*.11)
                d.point((x,y),mix(near,warm,a*max(0,1-(y-Y-12)/48)))
    if kind=='dome':
        x=C-10
        poly([(0,Y+13),(x-29,Y-4),(x+12,Y-6),(w,Y+14),(w,h),(0,h)],near)
        d.ellipse((x-18,Y-36,x+18,Y-3),fill='#b39cc7',outline='#614f7a')
        d.pieslice((x-18,Y-36,x+18,Y-3),90,270,fill='#766897')
        line((x+1,Y-31,x+5,Y-22),'#473a60',6)
        line((x+4,Y-26,x+22,Y-41),'#362d55',6)
        line((x+3,Y-29,x+20,Y-43),'#a68abe',2)
        rect(x-19,Y-19,39,19,'#6c577c')
        rect(x-21,Y-20,43,3,'#40385e')
        for a in range(-14,16,7):
            rect(x+a,Y-13,3,6,'#ffc48a')
            glow(x+a,Y-10,8,'#ffb581',.42)
        for k in range(8):
            line((x-6-k,Y+k*2,x+6+k,Y+k*2),'#665678')
        for k in [-1,1]:
            pine(C+42*k,Y+16,37,'#17182f')
            lantern(x+k*18,Y+9)
    if kind=='cabin':
        x=C-10
        poly([(0,Y+3),(C-38,Y+4),(x-18,Y-1),(x+24,Y+4),(C+47,Y+15),(w,Y+21),(w,Y+32),(0,Y+23)],'#252c43')
        rect(x-16,Y-14,31,17,'#76506a')
        poly([(x+14,Y-14),(x+25,Y-17),(x+25,Y-3),(x+14,Y+3)],'#48374f')
        for yy in range(Y-11,Y+3,3):line((x-15,yy,x+13,yy),'#5b425a')
        poly([(x-21,Y-12),(x-2,Y-29),(x+17,Y-31),(x+30,Y-17),(x+13,Y-13)],'#332b43')
        line((x-21,Y-12,x-2,Y-29,x+17,Y-31,x+30,Y-17),'#9a7588')
        line((x-2,Y-29,x+14,Y-13,x+30,Y-17),'#84697e')
        rect(x+12,Y-34,5,11,'#86596b')
        rect(x-10,Y-10,8,7,'#d99b80');rect(x-9,Y-9,6,5,'#ffcc94')
        line((x-6,Y-10,x-6,Y-4),'#875d70');line((x-10,Y-7,x-3,Y-7),'#875d70')
        rect(x+4,Y-8,5,10,'#4a394d'); d.point((x+7,Y-3),'#f1c293')
        lantern(C+22,Y+2)
        for x in [C-53,C-45,C+45,C+51]:pine(x,Y+16,rng.randrange(15,28),'#202a40')
    if kind=='camp':
        poly([(0,Y+19),(C-36,Y+14),(C-22,Y+6),(C+12,Y+3),(C+49,Y+12),(w,Y+25),(w,h),(0,h)],'#322943')
        for x in [C-55,C-45,C+49,C+57]:pine(x,Y+14,rng.randrange(15,29),'#302641')
        x=C-13
        poly([(x-20,Y+9),(x-6,Y-15),(x+11,Y-17),(x+26,Y+4),(x+9,Y+9)],'#995f79')
        poly([(x-20,Y+9),(x-6,Y-15),(x+9,Y+9)],'#c48c9a')
        poly([(x-13,Y+8),(x-6,Y-8),(x+1,Y+8)],'#573a56')
        line((x-20,Y+9,x-6,Y-15,x+11,Y-17,x+26,Y+4),'#deb0b3')
        line((x-6,Y-15,x+9,Y+9),'#e5b5b0')
        glow(C+22,Y+7,23,'#ef9b77',.6)
        d.ellipse((C+13,Y+5,C+31,Y+11),fill='#5d4159',outline='#a57986')
        line((C+17,Y+7,C+25,Y+9),'#52364d',2);line((C+27,Y+6,C+19,Y+9),'#4a324a',2)
        poly([(C+18,Y+7),(C+20,Y+3),(C+22,Y-3),(C+26,Y+4),(C+25,Y+8)],'#e49c7c')
        rect(C+21,Y+4,3,4,'#ffdaa6')
    if kind=='shore':
        for n in range(15):
            x=C+24+rng.randrange(-20,21);y=Y+4+n*2
            line((x,y,x+rng.randrange(4,12),y),mix(land,'#cfb9df',.18+n*.01))
        poly([(0,Y+32),(C-44,Y+21),(C-19,Y+23),(C-34,Y+39),(0,Y+45)],'#26384e')
        poly([(C-54,Y+25),(C+3,Y+3),(C+12,Y+8),(C-40,Y+34)],'#8d647d')
        poly([(C-54,Y+25),(C-40,Y+34),(C+12,Y+8),(C+12,Y+11),(C-39,Y+37),(C-54,Y+29)],'#43394f')
        for i in range(8):
            x=C-52+i*7;y=Y+25-i*3
            line((x,y,x+14,y+9),'#655068')
            if i%2:rect(x+13,y+9,2,7,'#43384e')
        lantern(C+7,Y+3)
        for x in [C-54,C-47,C-42]:pine(x,Y+40,rng.randrange(10,20),'#233348')
    if kind=='quiet':
        # Full room, seen from across the floor instead of tight on the window.
        l,r=C-15,C+41; t=round(h*.29); floor=Y+19
        for y in range(h):
            col=mix(top,land,y/floor) if y<floor else mix('#4b374e',near,(y-floor)/(h-floor))
            line((0,y,w,y),col)
        for i in range(0,w,12):
            line((i,0,i,floor),mix(land,near,.55))
            line((C+(i-C)//2,floor,i,h),'#4a374e')
        line((0,floor,w,floor),'#9b6f81',2)
        rect(l-3,t-3,r-l+7,Y-t+1,'#a7778a')
        rect(l,t,r-l+1,Y-t-5,'#2b3451')
        glow(C+24,t+14,19,'#cdb5e8',.55)
        d.ellipse((C+20,t+9,C+28,t+17),fill='#f5d3df')
        poly([(l,Y-18),(l+11,Y-23),(C+12,Y-18),(C+26,Y-24),(r,Y-20),(r,Y-6),(l,Y-6)],'#414260')
        line((C+11,t,C+11,Y-6),'#74526b',2)
        line((l,t+20,r,t+20),'#8d6076',2)
        poly([(l-8,t-4),(l+7,t-4),(l+5,t+15),(l+8,Y-8),(l-7,Y+1)],'#815b77')
        poly([(r-8,t-4),(r+7,t-4),(r+8,Y),(r-9,Y-9),(r-4,t+13)],'#946a81')
        line((l-4,t-2,l-2,t+16,l-5,Y-1),'#a47791');line((r+3,t-1,r+1,t+19,r+5,Y-2),'#b5859a')
        glow(C-34,Y-25,27,'#ffbd91',.64)
        rect(C-35,Y-24,2,23,'#d79b86')
        poly([(C-43,Y-23),(C-40,Y-34),(C-29,Y-34),(C-25,Y-23)],'#ebae8d')
        line((C-42,Y-24,C-26,Y-24),'#ffce9f')
        rect(C-46,Y-2,48,5,'#ab7588')
        rect(C-43,Y+3,44,11,'#694d66')
        rect(C-40,Y+14,3,7,'#47354e');rect(C-4,Y+14,3,7,'#47354e')
        rect(C-20,Y-7,16,6,'#966d84')
        d.ellipse((C-18,Y-7,C-7,Y-3),fill='#41334f',outline='#6f5a78')
        rect(C-13,Y-6,2,2,'#eab0ca')
        d.ellipse((C-33,Y+23,C+43,Y+36),fill='#684762',outline='#a26b88')
        d.ellipse((C-28,Y+25,C+38,Y+34),outline='#86617c')
        for x in range(C-20,C+31,7): d.point((x,Y+29),'#ba889a')
        rect(C+23,Y+10,21,13,'#58445f')
        poly([(C+18,Y+13),(C+18,Y+3),(C+24,Y+1),(C+28,Y+7),(C+43,Y+7),(C+48,Y+17),(C+44,Y+24),(C+22,Y+24)],'#936982')
        rect(C+24,Y+13,20,4,'#be8b9b');rect(C+24,Y+24,2,5,'#64455e');rect(C+43,Y+24,2,5,'#64455e')
    texture(0)
    return im

if __name__ == '__main__':
    for variant,(w,h) in FORMATS.items():
        for key in PALETTES:
            draw_scene(key,w,h).save(OUT/f'{key}-{variant}.webp',lossless=True,method=6)
