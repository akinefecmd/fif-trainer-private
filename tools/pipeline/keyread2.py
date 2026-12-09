# Variante für verrauschte Scans (z. B. Winter 2018/19): nur Ringe, Zeilenraster aus den Ringen selbst
import glob,subprocess,os,sys,numpy as np
from PIL import Image
from scipy import ndimage
def rings(pdf,page):
    for f in glob.glob('/tmp/kr*'): os.remove(f)
    subprocess.run(["pdftoppm","-r","200","-gray","-f",str(page),"-l",str(page),pdf,"/tmp/kr"])
    im=np.array(Image.open(glob.glob('/tmp/kr*')[0])); H,W=im.shape
    im=ndimage.median_filter(im[:int(H*0.8),:int(W*0.73)],size=3); b=im<200
    hl=ndimage.binary_opening(b,structure=np.ones((1,45)));vl=ndimage.binary_opening(b,structure=np.ones((45,1))); b=b&~hl&~vl
    lab,n=ndimage.label(b); out=[]
    for i,sl in enumerate(ndimage.find_objects(lab)):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start; cnt=(lab[sl]==i+1).sum()
        if 24<=h<=46 and 24<=w<=46 and cnt<h*w*0.5: out.append(((sl[1].start+sl[1].stop)/2,(sl[0].start+sl[0].stop)/2))
    return out,hl
pdf=glob.glob(f"/mnt/user-data/uploads/{sys.argv[1]}*.pdf")[0]
for page in map(int,sys.argv[2:]):
    R,hl=rings(pdf,page)
    # horizontale Linien = Blockgrenzen (Zeile mit den Aufgabennummern)
    rows=np.where(hl.sum(axis=1)>hl.shape[1]*0.3)[0]
    lines=[];[lines.append(y) for y in rows if not lines or y-lines[-1]>15]
    print("page",page,"rings",len(R),"hlines",lines)
    for x,y in sorted(R,key=lambda r:(r[1]//150,r[0])): print(f"  x={x:.0f} y={y:.0f}")
    tops=[lines[i+1] for i in range(len(lines)-1) if 25<lines[i+1]-lines[i]<45][:3]
    res={}
    xs=sorted(x for x,y in R); x0=min(xs)
    for x,y in R:
        b=max([i for i,t in enumerate(tops) if y>t] or [None]) if any(y>t for t in tops) else None
        if b is None: continue
        row=round((y-(tops[b]+20))/33)+1; col=round((x-x0)/100)+1
        if 1<=row<=5 and 1<=col<=10: res.setdefault(b*10+col,row)
    print("KEY",page,"".join(str(res.get(i,"?")) for i in range(1,26)),"tops",tops,"x0",x0)
