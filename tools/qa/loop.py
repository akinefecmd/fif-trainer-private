import asyncio
from playwright.async_api import async_playwright
import os
BASE=os.environ.get("BASE","http://localhost:8790")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        page = await (await b.new_context(viewport={"width":420,"height":900})).new_page()
        reqs=[]
        page.on("request", lambda r: reqs.append((r.method, r.url.split('8790')[1])) if '/api/' in r.url else None)
        await page.goto(BASE+"/rangliste", wait_until="networkidle"); await page.wait_for_timeout(800)
        await page.get_by_text("Mit Konto anmelden").click()
        await page.get_by_label("Dein Name").fill("Mia Test")
        await page.get_by_label("Gruppencode").fill("G1")
        await page.get_by_label("Dein persönliches Passwort").fill("mia-neu-geheim-2")
        await page.get_by_text("Anmelden", exact=True).click(); await page.wait_for_timeout(3000)
        await page.goto(BASE+"/quiz?mode=custom&x=S2025&n=3", wait_until="networkidle"); await page.wait_for_timeout(1500)
        for _ in range(3):
            await page.keyboard.press("1"); await page.wait_for_timeout(300); await page.keyboard.press("Enter"); await page.wait_for_timeout(300)
        reqs.clear()
        await page.wait_for_timeout(25000)
        prog=[r for r in reqs if r[1].startswith('/api/progress')]
        print("Anfragen in 25 s nach dem Lernen:", len(reqs), "davon Fortschritt:", len(prog), reqs[:8])
        await b.close()
asyncio.run(main())
