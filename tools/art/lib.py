# small drawing kit: tapered limbs, shapes with grainy shade
import math,random
W,H=640,560
defs=[];uid=[0]
def nid(): uid[0]+=1; return f'i{uid[0]}'
def grad(c1,c2,d=(0,0,1,1)):
    i=nid();defs.append(f'<linearGradient id="{i}" x1="{d[0]}" y1="{d[1]}" x2="{d[2]}" y2="{d[3]}"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>');return f'url(#{i})'
def fade(c,d,a=1,s=.25):
    i=nid();defs.append(f'<linearGradient id="{i}" x1="{d[0]}" y1="{d[1]}" x2="{d[2]}" y2="{d[3]}"><stop offset="{s}" stop-color="{c}" stop-opacity="0"/><stop offset="1" stop-color="{c}" stop-opacity="{a}"/></linearGradient>');return f'url(#{i})'
def S(d,c,shade=None,dir=(0,0,1,1),a=.9,s=.3,light=None,extra=''):
    o=f'<path d="{d}" fill="{c}" {extra}/>'
    if shade: o+=f'<path d="{d}" fill="{fade(shade,dir,a,s)}" filter="url(#grain)" {extra}/>'
    if light: o+=f'<path d="{d}" fill="{fade(light,(dir[2],dir[3],dir[0],dir[1]),.8,.45)}" filter="url(#grain)" {extra}/>'
    return o
def E(x,y,rx,ry=None,rot=0):
    ry=ry or rx;r=math.radians(rot);c,s_=math.cos(r),math.sin(r);dx,dy=rx*c,rx*s_
    return f'M{x-dx:.1f} {y-dy:.1f}A{rx} {ry} {rot} 1 1 {x+dx:.1f} {y+dy:.1f}A{rx} {ry} {rot} 1 1 {x-dx:.1f} {y-dy:.1f}Z'
def R(x,y,w,h,r=8):
    return f'M{x+r} {y}H{x+w-r}Q{x+w} {y} {x+w} {y+r}V{y+h-r}Q{x+w} {y+h} {x+w-r} {y+h}H{x+r}Q{x} {y+h} {x} {y+h-r}V{y+r}Q{x} {y} {x+r} {y}Z'
def curve(p,n=14):
    q=[(2*p[0][0]-p[1][0],2*p[0][1]-p[1][1])]+list(p)+[(2*p[-1][0]-p[-2][0],2*p[-1][1]-p[-2][1])];o=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        for k in range(n):
            t=k/n;o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in(0,1)))
    return o+[p[-1]]
def tube(p,w,cap=True):  # points and half widths -> outline of a limb
    c=curve(p);m=len(c);ws=[]
    for i in range(m):
        t=i/(m-1)*(len(w)-1);k=min(int(t),len(w)-2);f=t-k;f=f*f*(3-2*f);ws.append(w[k]+(w[k+1]-w[k])*f)
    L=[];Rr=[]
    for i,(x,y) in enumerate(c):
        a=c[max(0,i-1)];b=c[min(m-1,i+1)];l=math.hypot(b[0]-a[0],b[1]-a[1]) or 1;nx,ny=-(b[1]-a[1])/l,(b[0]-a[0])/l
        L.append((x+nx*ws[i],y+ny*ws[i]));Rr.append((x-nx*ws[i],y-ny*ws[i]))
    f=lambda q:' '.join(f'{x:.1f} {y:.1f}' for x,y in q)
    e=ws[-1];s0=ws[0]
    return f'M{f(L[:1])}L{f(L[1:])}'+(f'A{e:.1f} {e:.1f} 0 0 0 {f(Rr[-1:])}' if cap else f'L{f(Rr[-1:])}')+f'L{f(Rr[::-1][1:])}'+(f'A{s0:.1f} {s0:.1f} 0 0 0 {f(L[:1])}' if cap else '')+'Z'
def line(d,c,w=3,extra=''): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def G(t,*a): return f'<g transform="{t}">'+''.join(a)+'</g>'
SKIN='#c98a5e';SKIND='#8a4a2c';HAIR='#2a1c1f'
GRAIN='<filter id="grain" color-interpolation-filters="sRGB" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1.7 1.7 0 0 -1.2" result="a"/><feComposite in="SourceGraphic" in2="a" operator="arithmetic" k1="1.9" k2=".28" k3="0" k4="0"/></filter>'
def head(x,y,r,face=1,hair=HAIR,style='short',skin=SKIN,shade=SKIND,smile=True,look=0):
    """three-quarter head. face 1 looks right, -1 left"""
    o=S(f'M{-.78*r} {-.2*r}C{-.8*r} {-1.05*r} {.8*r} {-1.15*r} {.86*r} {-.15*r}C{.9*r} {.05*r} {.98*r} {.1*r} {1.02*r} {.22*r}C{1.03*r} {.32*r} {.9*r} {.33*r} {.88*r} {.38*r}C{.86*r} {.8*r} {.6*r} {1.12*r} {.22*r} {1.1*r}C{-.35*r} {1.08*r} {-.76*r} {.6*r} {-.78*r} {-.2*r}Z',skin,shade,(1,0,0,1),.5,.55)
    o+=S(E(-.38*r,.22*r,.16*r,.22*r),skin,shade,(0,0,1,1),.7)
    o+=S(E(.4*r,.1*r+look,.075*r,.1*r),'#1b1418')+line(f'M{.24*r} {-.14*r}Q{.42*r} {-.27*r} {.6*r} {-.13*r}','#1b1418',.07*r)
    if smile: o+=line(f'M{.32*r} {.62*r}Q{.52*r} {.78*r} {.72*r} {.56*r}','#7c2f25',.07*r)
    o+=f'<ellipse cx="{.28*r}" cy="{.42*r}" rx="{.17*r}" ry="{.1*r}" fill="#e2604a" opacity=".35"/>'
    if style=='short': o+=S(f'M{.72*r} {-.38*r}C{.5*r} {-.55*r} {.1*r} {-.5*r} {-.12*r} {-.4*r}C{-.16*r} {-.1*r} {-.25*r} {.02*r} {-.34*r} {.04*r}C{-.52*r} {.05*r} {-.5*r} {.4*r} {-.62*r} {.42*r}C{-1.1*r} {-.1*r} {-1.05*r} {-.95*r} {-.3*r} {-1.16*r}C{.1*r} {-1.4*r} {.95*r} {-1.2*r} {.9*r} {-.55*r}C{.88*r} {-.4*r} {.8*r} {-.36*r} {.72*r} {-.38*r}Z',hair,'#6a4a52',(1,1,0,0),.6,.5)
    if style=='bun': o=S(E(-1.0*r,-.35*r,.5*r,.46*r),hair,'#6a4a52',(1,1,0,0),.7,.4)+o+S(f'M{.74*r} {-.5*r}C{.35*r} {-.62*r} {-.05*r} {-.45*r} {-.25*r} {-.05*r}C{-.4*r} {.08*r} {-.5*r} {.3*r} {-.62*r} {.4*r}C{-1.12*r} {.0*r} {-1.0*r} {-1.1*r} {-.1*r} {-1.18*r}C{.5*r} {-1.24*r} {.86*r} {-.9*r} {.74*r} {-.5*r}Z',hair,'#6a4a52',(1,1,0,0),.6,.5)
    if style=='topi': o+=S(f'M{-.84*r} {-.42*r}C{-.8*r} {-1.35*r} {.75*r} {-1.45*r} {.9*r} {-.5*r}C{.4*r} {-.72*r} {-.4*r} {-.7*r} {-.84*r} {-.42*r}Z','#fffaf0','#c9b993',(1,0,0,1),.8,.4)+S(f'M{-.8*r} {-.42*r}C{-.6*r} {-.55*r} {-.4*r} {-.58*r} {-.3*r} {-.58*r}C{-.25*r} {-.3*r} {-.3*r} {.0*r} {-.4*r} {.04*r}C{-.55*r} {.05*r} {-.5*r} {.36*r} {-.62*r} {.4*r}C{-.8*r} {.2*r} {-.86*r} {-.1*r} {-.8*r} {-.42*r}Z',hair)
    if style=='helmet':
        o+=S(f'M{.92*r} {-.32*r}C{.4*r} {-.46*r} {.0*r} {-.42*r} {-.2*r} {-.3*r}C{-.26*r} {.2*r} {-.22*r} {.55*r} {-.4*r} {.78*r}C{-1.35*r} {.7*r} {-1.4*r} {-1.45*r} {-.05*r} {-1.5*r}C{.85*r} {-1.52*r} {1.16*r} {-.9*r} {1.12*r} {-.36*r}Z','#ffc21a','#d9760b',(1,0,0,1),.95,.35)+line(f'M{-.98*r} {-.5*r}C{-.4*r} {-.86*r} {.5*r} {-.86*r} {1.06*r} {-.62*r}','#fff',.13*r)+line(f'M{-.3*r} {.72*r}Q{-.05*r} {1.06*r} {.22*r} {1.12*r}','#3a2a20',.09*r)
    if style=='mustache' or style=='topi': o+=S(f'M{.38*r} {.52*r}C{.5*r} {.4*r} {.66*r} {.42*r} {.8*r} {.5*r}C{.7*r} {.62*r} {.5*r} {.64*r} {.3*r} {.6*r}Z',hair)
    return G(f'translate({x} {y}) scale({face} 1)',o)
def leaf(x,y,h,rot,c1,c2): return G(f'translate({x} {y}) rotate({rot})',S(f'M0 0C{-.3*h} {-.3*h} {-.22*h} {-.8*h} 0 {-h}C{.22*h} {-.8*h} {.3*h} {-.3*h} 0 0Z',c1,c2,(0,0,1,0),.9,.35)+line(f'M0 0V{-.85*h}',c2,1.6,'opacity=".6"'))
def plant(x,y,h,c1='#2fa568',c2='#0b5c38',n=5):
    r=random.Random(x+h);a=[-52,-26,0,27,54][:n];return ''.join(leaf(x,y,h*(1-.35*abs(k)/54)*r.uniform(.9,1.1),k,c1,c2) for k in sorted(a,key=lambda k:-abs(k)))
def cloud(x,y,s,c='#fff'): return G(f'translate({x} {y}) scale({s})',S('M4 40C-20 40-22 10 0 10C2-10 30-20 42 0C56-12 78 0 74 16C94 16 94 40 74 40Z',c,'#9ad4dc',(0,0,0,1),.8,.45),line('M4 40C-20 40-22 10 0 10C2-10 30-20 42 0C56-12 78 0 74 16C94 16 94 40 74 40Z','#bfe3e6',1.5))
def sabzi(k,x,y,s=1,rot=0):
    T={'tomato':S(E(0,0,17,15.5),'#e8412f','#8f1512',(.2,.1,1,1),.9,.35)+S('M0-15C-9-22-13-13-13-13C-7-15-4-11 0-10C4-11 7-15 13-13C13-13 9-22 0-15Z','#2c8a4b'),
     'carrot':S('M-6-22C-12-14-4 22 0 34C4 22 12-14 6-22C2-26-2-26-6-22Z','#f58220','#b2410a',(0,0,1,1),.9,.35)+leaf(0,-22,24,-20,'#3aa757','#0c5b34')+leaf(0,-22,26,14,'#4fbf6b','#0c5b34'),
     'brinjal':S('M0-20C16-20 20 6 16 20C12 34-12 34-16 20C-20 6-16-20 0-20Z','#7a3b9a','#34114c',(0,0,1,1),.95,.3)+S('M-11-15C-8-24 8-24 11-15C5-17 4-9 0-9C-4-9-5-17-11-15Z','#2c8a4b')+line('M0-21V-30','#1d6b39',5),
     'onion':S('M0-24C4-14 20-10 19 5C18 18 8 21 0 21C-8 21-18 18-19 5C-20-10-4-14 0-24Z','#d0497f','#7a1546',(0,0,1,1),.9,.3)+line('M-8-6C-12 4-9 14-5 19M8-6C12 4 9 14 5 19','#f0a3c1',1.6),
     'chilli':S('M-4-14C6-16 9 2 20 16C6 14-10 4-4-14Z','#33a457','#0c5b34',(0,0,1,1),.9,.3)+line('M-1-14Q-2-22 4-25','#0c5b34',3.500),
     'potato':S('M-18 2C-18-12 0-16 12-10C24-4 20 14 6 16C-8 19-18 14-18 2Z','#d9a45f','#8a5423',(0,0,1,1),.9,.3),
     'gobhi':S('M-24 4C-34-14-14-20-10-18C-4-30 14-28 14-18C28-20 32-2 22 6C16 16-16 16-24 4Z','#fff6dc','#cdb06d',(0,0,1,1),.9,.35)+S('M-30 0C-26 26 26 26 30 0C20 8 12 10 0 10C-12 10-20 8-30 0Z','#47ad62','#0c5b34',(0,0,1,1),.9,.3),
     'corn':S('M0-28C10-26 11 10 7 24H-7C-11 10-10-26 0-28Z','#ffc531','#d77c10',(0,0,1,1),.9,.35)+S('M-9 26C-20 8-12-10-10-12C-8 4-2 16 0 28ZM9 26C20 8 12-10 10-12C8 4 2 16 0 28Z','#4fb567','#0c5b34',(0,0,1,1),.9,.3)}
    return G(f'translate({x} {y}) rotate({rot}) scale({s})',T[k])
def svg(body,w=W,h=H): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><defs>{GRAIN}{"".join(defs)}</defs>{body}</svg>'
