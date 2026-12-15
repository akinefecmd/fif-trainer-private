import asyncio
from playwright.async_api import async_playwright
import os
BASE=os.environ.get("BASE","http://localhost:8790")
JS="""()=>{const W=document.documentElement.clientWidth;const bad=[];
for(const el of document.querySelectorAll('#root *')){const r=el.getBoundingClientRect();if(r.width>0&&(r.right>W+1||r.left<-1)){
 // nur sichtbare, nicht in horizontal scrollbaren Containern
 let p=el.parentElement,inScroll=false;while(p){const s=getComputedStyle(p);if((s.overflowX==='auto'||s.overflowX==='scroll')&&p.scrollWidth>p.clientWidth){inScroll=true;break}p=p.parentElement}
 if(!inScroll&&el.innerText&&el.children.length===0)bad.push((el.innerText||'').slice(0,40)+' ['+Math.round(r.left)+'..'+Math.round(r.right)+']')}}
return {W, scrollW:document.documentElement.scrollWidth, bad:bad.slice(0,6), n:bad.length}}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        ctx = await b.new_context(viewport={"width":320,"height":640}, bypass_csp=True)
        p = await ctx.new_page()
        await p.goto(BASE+"/rangliste", wait_until="networkidle"); await p.wait_for_timeout(800)
        await p.get_by_label("Dein Name").fill("Schmal Test"); await p.get_by_label("Gruppencode").fill("G1")
        await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe"); await p.get_by_label("Eigenes neues Passwort").fill("schmal-geheim-1")
        await p.get_by_text("Als Azubi beitreten").click(); await p.wait_for_timeout(4000)
        total=0
        for path in ["/","/ueben","/pruefung","/statistik","/karten","/rangliste","/suche","/berichtsheft","/nachrichten","/tests","/duell","/coach","/fokus","/quiz?mode=custom&x=W2025&n=3","/quiz?mode=exam&x=W2025&f=PuB&n=5&limit=600"]:
            await p.goto(BASE+path, wait_until="networkidle"); await p.wait_for_timeout(1200)
            r=await p.evaluate(JS)
            total+=r['n']
            if r['n'] or r['scrollW']>r['W']: print(path, r)
        await p.screenshot(path="qa-ergebnisse/20-320px-pruefung.png")
        print("Seiten mit Überlauf-Elementen gesamt:", total)
        await b.close()
asyncio.run(main())
