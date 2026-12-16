import asyncio
from playwright.async_api import async_playwright
import os
BASE=os.environ.get("BASE","http://localhost:8790")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        errors=[]
        def watch(page):
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append("console:"+m.text) if m.type=="error" else None)
            page.on("response", lambda r: errors.append(f"Failed to load resource HTTP {r.status} {r.url}") if r.status >= 400 else None)
        # Azubi
        a = await (await b.new_context(viewport={"width":420,"height":900})).new_page(); watch(a)
        await a.goto(BASE+"/rangliste", wait_until="networkidle"); await a.wait_for_timeout(800)
        await a.get_by_label("Dein Name").fill("Mia Test")
        await a.get_by_label("Gruppencode").fill("G1")
        await a.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe")
        await a.get_by_label("Eigenes neues Passwort").fill("mia-geheim-1")
        await a.get_by_text("Als Azubi beitreten").click(); await a.wait_for_timeout(4000)
        await a.goto(BASE+"/", wait_until="networkidle"); await a.wait_for_timeout(1500)
        await a.screenshot(path="qa-ergebnisse/10-start-azubi.png")
        print("Start zeigt Weiterlernen:", "Weiterlernen" in await a.inner_text("body"))
        # Ausbilder
        tctx = await b.new_context(viewport={"width":1200,"height":900}); t = await tctx.new_page(); watch(t)
        await t.goto(BASE+"/rangliste", wait_until="networkidle"); await t.wait_for_timeout(800)
        await t.get_by_label("Dein Name").fill("Herr Ausbilder")
        await t.get_by_label("Gruppencode").fill("G1")
        await t.get_by_text("Ausbilder-Portal").click()
        await t.get_by_label("Gruppen-Ausbilder-Passwort").fill("ausbilder-pw")
        await t.get_by_label("Eigenes neues Passwort").fill("herr-a-geheim-1")
        await t.get_by_text("Als Ausbilder beitreten").click(); await t.wait_for_timeout(3000)
        await t.goto(BASE+"/inhalte", wait_until="networkidle"); await t.wait_for_timeout(2500)
        await t.screenshot(path="qa-ergebnisse/11-inhalte.png")
        sw = t.get_by_label("Winter 2025/26 für die Gruppe aktiv")
        await sw.click(); await t.wait_for_timeout(1500)
        body = await t.inner_text("body")
        print("Prüfung gesperrt (Zähler):", [l for l in body.split("\n") if "Fragen aktiv" in l])
        # Einmal-Passwort für Mia
        await t.goto(BASE+"/ausbilder", wait_until="networkidle"); await t.wait_for_timeout(2500)
        await t.get_by_text("Mia Test").first.click(); await t.wait_for_timeout(800)
        await t.get_by_label("Einmal-Passwort").click(); await t.wait_for_timeout(1500)
        body = await t.inner_text("body")
        line = [l for l in body.split("\n") if "Einmal-Passwort für" in l]
        print("Einmal-Passwort angezeigt:", bool(line))
        temp = line[0].split(":")[-1].strip() if line else ""
        await t.screenshot(path="qa-ergebnisse/12-einmalpasswort.png")
        # Mia: alte Sitzung beendet -> neu anmelden mit Einmal-Passwort
        m = await (await b.new_context(viewport={"width":420,"height":900})).new_page(); watch(m)
        await m.goto(BASE+"/rangliste", wait_until="networkidle"); await m.wait_for_timeout(800)
        await m.get_by_text("Mit Konto anmelden").click()
        await m.get_by_label("Dein Name").fill("Mia Test")
        await m.get_by_label("Gruppencode").fill("G1")
        await m.get_by_label("Dein persönliches Passwort").fill(temp)
        await m.get_by_text("Anmelden", exact=True).click(); await m.wait_for_timeout(3000)
        body = await m.inner_text("body")
        print("Pflicht zur Passwortänderung angezeigt:", "Bitte lege jetzt dein eigenes Passwort fest" in body)
        await m.screenshot(path="qa-ergebnisse/13-pflicht-passwort.png")
        await m.get_by_label("Aktuelles Passwort").fill(temp)
        await m.get_by_label("Neues eigenes Passwort", exact=False).fill("mia-neu-geheim-2")
        await m.get_by_text("Eigenes Passwort speichern").click(); await m.wait_for_timeout(5000)
        await m.goto(BASE+"/pruefung", wait_until="networkidle"); await m.wait_for_timeout(2500)
        body = await m.inner_text("body")
        print("Nach Änderung Fragen geladen:", "Sommer 2025" in body, "| W2025 gesperrt:", "Winter 2025/26" not in body)
        print("Browser-Fehler (inkl. CSP):", [e for e in errors if "Failed to load resource" not in e][:6])
        print("Ressourcenfehler:", len([e for e in errors if "Failed to load resource" in e]))
        print("  Details:", sorted(set(e[:140] for e in errors if "Failed to load resource" in e)))
        await b.close()
asyncio.run(main())
