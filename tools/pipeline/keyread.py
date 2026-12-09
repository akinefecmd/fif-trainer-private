import sys,subprocess,glob,os,numpy as np
from PIL import Image
from scipy import ndimage
def grid(pdf,page):
    for f in glob.glob('/tmp/kr*'): os.remove(f)
    subprocess.run(["pdftoppm","-r","200","-gray","-f",str(page),"-l",str(page),pdf,"/tmp/kr"])
    im=np.array(Image.open(glob.glob('/tmp/kr*')[0]))
    H,W=im.shape
    im=im[:int(H*float(os.environ.get("KR_H","0.6"))),:int(W*0.73)]
    b=im<200
    hl=ndimage.binary_opening(b,structure=np.ones((1,45)));vl=ndimage.binary_opening(b,structure=np.ones((45,1)))
    b=b&~hl&~vl
    lab,n=ndimage.label(b); objs=ndimage.find_objects(lab)
    rings=[];dots=[]
    for i,sl in enumerate(objs):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
        cnt=(lab[sl]==i+1).sum(); cy=(sl[0].start+sl[0].stop)/2; cx=(sl[1].start+sl[1].stop)/2
        if 24<=h<=46 and 24<=w<=46 and cnt<h*w*0.5: rings.append((cx,cy))
        elif 2<=h<=9 and 2<=w<=9 and cnt>=4: dots.append((cx,cy))
    return rings,dots
def cluster(vals,gap,minn,keep=None):
    out=[]
    for v in sorted(vals):
        if not out or v-out[-1][-1]>gap: out.append([v])
        else: out[-1].append(v)
    out=[c for c in out if len(c)>=minn]
    if keep and len(out)>keep:
        out=sorted(sorted(out,key=len,reverse=True)[:keep],key=lambda c:c[0])
    return [np.mean(c) for c in out]
def read(pdf,page):
    rings,dots=grid(pdf,page)
    pts=dots+rings
    colx=cluster([p[0] for p in pts],25,6,10)
    rowy=cluster([p[1] for p in pts],12,4)
    # Zeilen zu Blöcken: Abstände ~34px innerhalb, größer zwischen Blöcken
    blocks=[];cur=[rowy[0]]
    for y in rowy[1:]:
        if y-cur[-1]>55: blocks.append(cur);cur=[y]
        else: cur.append(y)
    blocks.append(cur)
    blocks=[b for b in blocks if len(b)==5]
    res={}
    for rx,ry in rings:
        ci=int(np.argmin([abs(rx-c) for c in colx]))
        for bi,bl in enumerate(blocks):
            if bl[0]-20<=ry<=bl[-1]+20:
                res[bi*10+ci+1]=int(np.argmin([abs(ry-y) for y in bl]))+1
    return "".join(str(res.get(i,'?')) for i in range(1,26)),len(colx),[len(b) for b in blocks]
if __name__=="__main__":
    pdf=glob.glob(f"/mnt/user-data/uploads/{sys.argv[1]}*.pdf")[0]
    print(sys.argv[1],sys.argv[2],*read(pdf,int(sys.argv[2])))
