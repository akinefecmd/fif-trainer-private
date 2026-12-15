import asyncio, os
from playwright.async_api import async_playwright
BASE=os.environ.get("BASE","http://localhost:8790")
# Prüft die Karteikarten: Vor dem Umdrehen darf die Lösung nicht auf der Seite stehen (auch nicht unsichtbar).
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        p = await (await b.new_context(viewport={"width":1360,"height":800})).new_page()
        errors=[]; p.on("pageerror", lambda e: errors.append(str(e)))
        await p.goto(BASE+"/rangliste", wait_until="networkidle"); await p.wait_for_timeout(800)
        await p.get_by_label("Dein Name").fill(f"Karten Test {os.getpid()}"); await p.get_by_label("Gruppencode").fill("G1")
        await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe"); await p.get_by_label("Eigenes neues Passwort").fill("karten-geheim-1")
        await p.get_by_text("Als Azubi beitreten").click(); await p.wait_for_timeout(4000)
        await p.goto(BASE+"/karten-lernen?all=1", wait_until="networkidle"); await p.wait_for_timeout(1500)
        before = await p.inner_text("body")
        await p.keyboard.press("Control+A")
        await p.screenshot(path="qa-ergebnisse/karte-vorne-markiert.png")
        has_loesung_before = "LÖSUNG" in before.upper().replace("LÖSUNG ZEIGEN", "")
        await p.get_by_text("Lösung zeigen").click(); await p.wait_for_timeout(1200)
        after = await p.inner_text("body")
        await p.mouse.click(5,5)
        await p.screenshot(path="qa-ergebnisse/karte-hinten.png")
        extra = [l for l in after.split("\n") if l.strip() and l not in before.split("\n")]
        answer = [x for x in extra if len(x) > 3 and x.upper() != "LÖSUNG"]
        print("Antworttext stand vorher schon auf der Seite:", any(a in before for a in answer))
        print("Lösung vor dem Umdrehen im Text der Seite:", has_loesung_before)
        print("Nach dem Umdrehen neu sichtbar:", extra[:4])
        await p.get_by_role("button", name="Gewusst", exact=True).click(); await p.wait_for_timeout(800)
        nxt = await p.inner_text("body")
        print("Nächste Karte ohne Lösung:", not any(x in nxt for x in extra if len(x) > 15))
        print("Browser-Fehler:", errors)
        await b.close()
asyncio.run(main())
