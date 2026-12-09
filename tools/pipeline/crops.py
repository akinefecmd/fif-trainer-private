# crops.py <idprefix> <out.png> <dpi> page:x0,y0,x1,y1 ...   (Bruchteile der Seite)
import sys,glob,subprocess,os
from PIL import Image,ImageDraw
pref,out,dpi=sys.argv[1],sys.argv[2],sys.argv[3]
pdf=glob.glob(f"/mnt/user-data/uploads/{pref}*.pdf")[0]
parts=[]
for spec in sys.argv[4:]:
    p,box=spec.split(":"); x0,y0,x1,y1=map(float,box.split(","))
    for f in glob.glob("/tmp/cr-*"): os.remove(f)
    subprocess.run(["pdftoppm","-r",dpi,"-gray","-f",p,"-l",p,pdf,"/tmp/cr"])
    im=Image.open(glob.glob("/tmp/cr-*")[0]); W,H=im.size
    parts.append((spec,im.crop((int(W*x0),int(H*y0),int(W*x1),int(H*y1)))))
w=max(i.size[0] for _,i in parts); h=sum(i.size[1]+14 for _,i in parts)
m=Image.new("L",(w,h),255); d=ImageDraw.Draw(m); y=0
for s,i in parts: d.text((2,y),s,fill=0); m.paste(i,(0,y+14)); y+=i.size[1]+14
m.save(out); print(m.size)
