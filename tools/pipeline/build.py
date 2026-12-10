import json,glob,os
Q=[];C=[]
for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','content','exams','*.json'))):
    d=json.load(open(f)); Q+=d['Q']; C+=d['C']
for q in Q:
    assert len(q['o'])==5 and 1<=q['a']<=5 and q['t'] in "RZFKTSBNULAVW" and q['f'] in ("PuB","PuD","WiSo"), q
for c in C: assert c['t'] in "RZFKTSBNULAVW", c
ids=[q['f']+q['x']+str(q['n']) for q in Q]; assert len(ids)==len(set(ids))
data='const FAECHER={PuB:"Personenverkehr & Beförderungsleistungen",PuD:"Planung & Disposition des Fahrbetriebes",WiSo:"Wirtschafts- & Sozialkunde"};\nconst QUESTIONS='+json.dumps(Q,ensure_ascii=False,separators=(',',':'))+';\nconst CARDS='+json.dumps(C,ensure_ascii=False,separators=(',',':'))+';\n'
import base64
icon=base64.b64encode(open('/home/claude/pwa/icon-180.png','rb').read()).decode()
t=open('/home/claude/app_template3.html').read().replace("/*__DATA__*/",data,1).replace('/*__ICON__*/',icon)
open('/home/claude/FiF-Trainer.html','w').write(t)
from collections import Counter
print(len(Q),len(C),dict(Counter(q['x'] for q in Q)))

# Ausbilder-Dashboard
d=open('/home/claude/dashboard_template.html').read().replace('/*__ICON__*/',icon)
open('/home/claude/Ausbilder-Dashboard.html','w').write(d)
print("dashboard ok",len(d))

# Webversion (PWA) für das Intranet
import hashlib,shutil,os,zipfile
dist='/home/claude/dist/FiF-Trainer-Web'
shutil.rmtree('/home/claude/dist',ignore_errors=True); os.makedirs(dist)
html=open('/home/claude/FiF-Trainer.html').read()
open(dist+'/index.html','w').write(html)
ver=hashlib.sha1(html.encode()).hexdigest()[:10]
open(dist+'/sw.js','w').write(open('/home/claude/pwa/sw.js.tpl').read().replace('__VERSION__',ver))
for f in ['manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png','LIESMICH-IT.txt']:
    shutil.copy('/home/claude/pwa/'+f,dist+'/'+f)
zp='/home/claude/FiF-Trainer-Webversion.zip'
with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(dist)): z.write(dist+'/'+f,'FiF-Trainer-Web/'+f)
print("zip ok",ver,os.path.getsize(zp))
