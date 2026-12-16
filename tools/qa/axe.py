import asyncio, json, sys, collections
from playwright.async_api import async_playwright
import os
BASE=os.environ.get("BASE","http://localhost:8790")
AXE=open(os.environ.get("AXE","node_modules/axe-core/axe.min.js")).read()
TAGS=["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]
async def scan(page, name, results):
    await page.wait_for_timeout(1200)
    await page.add_script_tag(content=AXE)
    r = await page.evaluate("(tags)=>axe.run(document,{runOnly:{type:'tag',values:tags}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,n:v.nodes.length,ex:v.nodes.slice(0,2).map(x=>x.html.slice(0,140)),tgt:v.nodes.slice(0,2).map(x=>x.target.join(' '))})))", TAGS)
    results[name]=r
async def login(ctx, name, pw, trainer=False, join=None):
    p = await ctx.new_page()
    await p.goto(BASE+"/rangliste", wait_until="networkidle"); await p.wait_for_timeout(800)
    if trainer: await p.get_by_text("Ausbilder-Portal").click()
    await p.get_by_label("Dein Name").fill(name); await p.get_by_label("Gruppencode").fill("G1")
    if join=="azubi": await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe")
    if join=="trainer": await p.get_by_label("Gruppen-Ausbilder-Passwort").fill("ausbilder-pw")
    await p.get_by_label("Eigenes neues Passwort").fill(pw)
    await p.get_by_text("Als Ausbilder beitreten" if trainer else "Als Azubi beitreten").click(); await p.wait_for_timeout(4000)
    return p
async def main():
    mode = sys.argv[1] if len(sys.argv)>1 else "light"
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        results={}
        ctx0 = await b.new_context(viewport={"width":420,"height":900}, color_scheme=mode, bypass_csp=True)
        p0 = await ctx0.new_page()
        for path in ["/","/rangliste"]:
            await p0.goto(BASE+path, wait_until="networkidle"); await scan(p0,"anonym "+path,results)
        ctx = await b.new_context(viewport={"width":420,"height":900}, color_scheme=mode, bypass_csp=True)
        p = await login(ctx,"Axe Azubi "+mode,"axe-geheim-1",join="azubi")
        for path in ["/","/ueben","/pruefung","/statistik","/karten","/rangliste","/suche","/berichtsheft","/nachrichten","/tests","/duell","/fragen","/coach","/fokus","/szenarien","/karten-lernen","/blitz","/quiz?mode=custom&x=W2025&n=3"]:
            await p.goto(BASE+path, wait_until="networkidle"); await scan(p,"azubi "+path,results)
        # Quiz nach Antwort
        await p.goto(BASE+"/quiz?mode=custom&x=W2025&n=3", wait_until="networkidle"); await p.wait_for_timeout(1000)
        await p.keyboard.press("1"); await scan(p,"azubi quiz-aufgeloest",results)
        await p.goto(BASE+"/quiz?mode=exam&x=W2025&f=PuB&n=5&limit=600", wait_until="networkidle"); await p.wait_for_timeout(800)
        await p.get_by_label("Übersicht aller Fragen", exact=False).click(); await scan(p,"azubi pruefung-uebersicht",results)
        ctx2 = await b.new_context(viewport={"width":1200,"height":900}, color_scheme=mode, bypass_csp=True)
        t = await login(ctx2,"Axe Ausbilder "+mode,"axe-ausb-geheim",trainer=True,join="trainer")
        for path in ["/rechtliches","/ausbilder","/inhalte","/tests","/test-neu","/nachrichten","/berichtsheft","/fragen"]:
            await t.goto(BASE+path, wait_until="networkidle"); await scan(t,"ausbilder "+path,results)
        await b.close()
    agg=collections.defaultdict(lambda:{"pages":[],"n":0,"impact":"","help":"","ex":[]})
    for page,vs in results.items():
        for v in vs:
            a=agg[v["id"]]; a["pages"].append(page); a["n"]+=v["n"]; a["impact"]=v["impact"]; a["help"]=v["help"]; a["ex"]=a["ex"] or v["ex"]+v["tgt"]
    print(f"[{mode}] Seiten geprüft: {len(results)}, Regelverstöße: {len(agg)}, betroffene Elemente: {sum(a['n'] for a in agg.values())}")
    for k,a in sorted(agg.items(), key=lambda x:-x[1]["n"]):
        print(f"- {k} ({a['impact']}) {a['n']}× auf {len(a['pages'])} Seiten: {a['help']}")
        for e in a["ex"][:3]: print("    ", e)
    json.dump(results, open(f"qa-ergebnisse/axe-{mode}.json","w"), indent=1)
asyncio.run(main())
