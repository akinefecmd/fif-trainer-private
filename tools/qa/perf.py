# Misst Bildrate (FPS) und Ladezeit im Browser – normal und mit 4-fach gedrosselter CPU (schwaches Handy).
# Aufruf: python tools/qa/perf.py   (Server wie in tools/qa/README.md)
import asyncio, os, json
from playwright.async_api import async_playwright
BASE=os.environ.get("BASE","http://localhost:8790")
FPS_JS="""(ms)=>new Promise(r=>{let n=0,worst=0,last=performance.now();const s=last;function f(t){n++;worst=Math.max(worst,t-last);last=t;if(t-s<ms)requestAnimationFrame(f);else r({fps:Math.round(n*1000/(t-s)),worstFrameMs:Math.round(worst)})}requestAnimationFrame(f)})"""
async def run(throttle):
    async with async_playwright() as pw:
        b=await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        ctx=await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="de-DE")
        p=await ctx.new_page(); cdp=await ctx.new_cdp_session(p)
        if throttle: await cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
        await p.goto(BASE+"/")
        await p.get_by_text("Lerngruppe beitreten").first.click()
        await p.wait_for_timeout(1000)
        await p.get_by_label("Dein Name").fill(f"Perf {os.getpid()} {int(throttle)}")
        await p.get_by_label("Gruppencode").fill("G1")
        await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe")
        await p.get_by_label("Eigenes neues Passwort").fill("perf-passwort-1")
        await p.get_by_text("Als Azubi beitreten").click()
        await p.wait_for_timeout(5000)
        t0=await p.evaluate("performance.now()")
        await p.goto(BASE+"/")
        await p.get_by_text("Weiterlernen").first.wait_for(timeout=60000)
        load=await p.evaluate("performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd")
        res={}
        res["start_fps_beim_einblenden"]=await p.evaluate(FPS_JS, 1200)
        # Scrollen auf dem Dashboard
        scroll=p.evaluate(FPS_JS, 1500)
        for _ in range(10):
            await p.mouse.wheel(0,250); await p.wait_for_timeout(100)
        res["start_fps_scrollen"]=await scroll
        await p.goto(BASE+"/karten-lernen")
        await p.get_by_role("button", name="Lösung zeigen").wait_for(timeout=60000)
        flip=p.evaluate(FPS_JS, 1200)
        await p.get_by_role("button", name="Lösung zeigen").click()
        res["karte_fps_umdrehen"]=await flip
        rate=p.evaluate(FPS_JS, 900)
        await p.get_by_role("button", name="Gewusst", exact=True).click()
        res["karte_fps_bewerten"]=await rate
        res["dom_content_loaded_ms"]=round(load)
        res["js_heap_mb"]=round((await p.evaluate("performance.memory ? performance.memory.usedJSHeapSize : 0"))/1e6,1)
        await b.close(); return res
async def main():
    out={"normal":await run(False),"cpu_4x_gedrosselt":await run(True)}
    print(json.dumps(out,indent=1,ensure_ascii=False))
asyncio.run(main())
