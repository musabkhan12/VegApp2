import lib,scenes,json,subprocess,os,re
from PIL import Image
# movement of every layer: animation name, turning point on the 640 x 560 sheet
MOVE={'ride':{'wheelb':('spin',166,437),'wheelf':('spin',432,437),'rider':('bob',300,480),'scarf':('flap',262,184),'cloud':('drift',0,0),'cloud2':('drift2',0,0),'lamp':('pass',0,0)},
'thela':{'wave':('wave',150,232),'roof':('sway',368,130),'cloud':('drift',0,0),'man':('breathe',112,480)},
'cook':{'stir':('stir',240,226),'v0':('toss',392,300),'v1':('toss2',424,300),'v2':('toss3',455,300),'v3':('toss4',370,300),'steam':('steam',488,268),'woman':('breathe',216,480)},
'otp':{'bubble':('pop',462,160),'cloud':('drift',0,0),'person':('breathe',208,480)},
'door':{'bag':('give',289,272),'heart1':('rise',262,178),'heart2':('rise2',312,140),'woman':('breathe',438,480),'rider':('breathe',178,480)}}
os.makedirs('/tmp/a10/l',exist_ok=True);todo=[]
for n,f in scenes.SCENES.items():
    lib.defs.clear();L=f();d=''.join(lib.defs);out=[]
    for name,b in L:
        still=name not in MOVE[n]
        if still and out and out[-1][2]: out[-1][1]+=b
        else: out.append([name,b,still])
    for name,b,_ in out:
        used=set(re.findall(r'url\(#(i\d+)\)',b));dd=''.join(x for x in lib.defs if re.search(r'id="(i\d+)"',x).group(1) in used)
        open(f'/tmp/a10/l/{n}-{name}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="560" viewBox="0 0 640 560"><defs>{lib.GRAIN}{dd}</defs>{b}</svg>');todo.append((n,name))
json.dump(todo,open('/tmp/a10/todo.json','w'))
subprocess.run(['node','layers.js'],check=True,env={**os.environ,'NODE_PATH':subprocess.check_output(['npm','root','-g'],text=True).strip()})
out='/home/user/w/sabzi-app/public/art/';spec={};tot={}
for n,name in todo:
    i=Image.open(f'/tmp/a10/l/{n}-{name}.png').convert('RGBA');b=i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox();i=i.crop(b);f=f'{out}m-{n}-{name}.webp';i.save(f,quality=78,alpha_quality=80,method=6)
    x,y,w,h=[v/1.5 for v in (b[0],b[1],b[2]-b[0],b[3]-b[1])];m=MOVE[n].get(name);r=lambda v:round(v,2)
    spec.setdefault(n,[]).append([name,r(x/6.4),r(y/5.6),r(w/6.4)]+([m[0],r((m[1]-x)/w*100),r((m[2]-y)/h*100)] if m else []));tot[n]=tot.get(n,0)+os.path.getsize(f)
print(tot);json.dump(spec,open('spec.json','w'),separators=(',',':'));print(open('spec.json').read())
