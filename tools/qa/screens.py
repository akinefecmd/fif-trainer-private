import asyncio, os, sys
from playwright.async_api import async_playwright
BASE=os.environ.get("BASE","http://localhost:8790")
# Screenshots aller Hauptscreens (hell/dunkel, Handy) für Vorher-Nachher-Vergleiche.
# Aufruf: python tools/qa/screens.py <ordner> <name-suffix>
OUT=sys.argv[1] if len(sys.argv)>1 else "qa-ergebnisse/screens"
TAG=sys.argv[2] if len(sys.argv)>2 else "x"
async def run(pw, mode):
    b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
    ctx = await b.new_context(viewport={"width":int(os.environ.get("W","390")),"height":int(os.environ.get("H","844"))}, device_scale_factor=2, color_scheme=mode)
    p = await ctx.new_page()
    await p.goto(BASE+"/rangliste", wait_until="networkidle"); await p.wait_for_timeout(800)
    await p.get_by_label("Dein Name").fill(f"Screens {TAG} {mode}"); await p.get_by_label("Gruppencode").fill("G1")
    await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe"); await p.get_by_label("Eigenes neues Passwort").fill("screens-geheim-1")
    await p.get_by_text("Als Azubi beitreten").click(); await p.wait_for_timeout(4000)
    # etwas Lernstand erzeugen, damit Statistiken echte Werte zeigen
    await p.goto(BASE+"/quiz?mode=custom&x=W2025&n=6", wait_until="networkidle"); await p.wait_for_timeout(800)
    for i in range(6):
        await p.keyboard.press(str(1+i%3)); await p.keyboard.press("Enter"); await p.wait_for_timeout(250); await p.keyboard.press("Enter"); await p.wait_for_timeout(250)
    await p.wait_for_timeout(800)
    for name,path in [("start","/"),("ueben","/ueben"),("pruefung","/pruefung"),("statistik","/statistik"),("rangliste","/rangliste"),("karten","/karten"),("karte","/karten-lernen?all=1"),("quiz","/quiz?mode=custom&x=S2025&n=3"),("coach","/coach")]:
        await p.goto(BASE+path, wait_until="networkidle"); await p.wait_for_timeout(1800)
        await p.screenshot(path=f"{OUT}/{name}-{mode}.png", full_page=os.environ.get("FULL")=="1")
    await b.close()
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        for mode in ["light","dark"]: await run(pw, mode)
asyncio.run(main())
