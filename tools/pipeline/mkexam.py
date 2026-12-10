import json,os,sys,importlib.util
from keys import KEYS
X=sys.argv[1]
spec=importlib.util.spec_from_file_location("m",f"src/{X}.py");m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
bad=0;Q=[]
for f,n,t,q,o,a,e in m.Q:
    k=int(KEYS[X][f][n-1])
    if k!=a: print("MISMATCH",X,f,n,"mine",a,"key",k); bad+=1
    assert len(o)==5
    d={"f":f,"n":n,"q":q,"o":o,"a":a,"t":t,"x":X}
    if e: d["e"]=e
    Q.append(d)
C=getattr(m,"C",[])
C=[{"f":f,"x":X,"u":u,"t":t,"q":q,"a":a} for f,u,t,q,a in C]
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","content","exams",f"{X}.json")
json.dump({"Q":Q,"C":C},open(OUT,"w",encoding="utf-8"),ensure_ascii=False,indent=0)
from collections import Counter
print(X,"Fragen",len(Q),dict(Counter(q['f'] for q in Q)),"Karten",len(C),"Fehler",bad)
