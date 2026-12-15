import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
BASE=os.environ.get("BASE","http://localhost:8790")
# Prüft: Ankreuzen + "Antwort prüfen", Mehrfachauswahl, gemischte Antwort- und Fragenreihenfolge.
def post(path, body, token=None):
    req=urllib.request.Request(BASE+path, data=json.dumps(body).encode(), headers={"Content-Type":"application/json", **({"Authorization":"Bearer "+token} if token else {})})
    return json.load(urllib.request.urlopen(req))
async def main():
    t=post("/api/join",{"name":"QA Ausbilder","groupCode":"G1","trainerPassword":"ausbilder-pw","personalPassword":"qa-ausb-geheim"})["token"]
    mq=post("/api/questions",{"q":"Was gehört zur Abfahrtskontrolle am Bus?","o":["Spiegel einstellen","Radio einschalten","Bremsprobe","Kaffee holen"],"a":[0,2],"f":"PuB","t":"S"},t)["question"]["id"]
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        p = await (await b.new_context(viewport={"width":420,"height":900})).new_page()
        errors=[]; p.on("pageerror", lambda e: errors.append(str(e)))
        await p.goto(BASE+"/rangliste", wait_until="networkidle"); await p.wait_for_timeout(800)
        await p.get_by_label("Dein Name").fill("QA Azubi"); await p.get_by_label("Gruppencode").fill("G1")
        await p.get_by_label("Gruppen-Azubi-Passwort").fill("azubi-gruppe"); await p.get_by_label("Eigenes neues Passwort").fill("qa-azubi-geheim")
        await p.get_by_text("Als Azubi beitreten").click(); await p.wait_for_timeout(4000)
        # 1) Einfachauswahl: Ankreuzen deckt nichts auf
        await p.goto(BASE+"/quiz?mode=custom&x=W2025&n=3", wait_until="networkidle"); await p.wait_for_timeout(1200)
        await p.keyboard.press("1"); await p.wait_for_timeout(400)
        body=await p.inner_text("body")
        print("Nach Ankreuzen noch nicht aufgelöst:", "Richtig!" not in body and "Richtig ist" not in body)
        await p.screenshot(path="qa-ergebnisse/ankreuzen-einfach.png")
        await p.keyboard.press("2"); await p.wait_for_timeout(200)
        checked=await p.locator('[role="radio"][aria-checked="true"]').count()
        print("Umentscheiden möglich, genau 1 Kreuz:", checked==1)
        await p.get_by_text("Antwort prüfen").click(); await p.wait_for_timeout(500)
        body=await p.inner_text("body")
        print("Nach 'Antwort prüfen' aufgelöst:", "Richtig!" in body or "Richtig ist" in body)
        # 2) Mehrfachauswahl
        await p.goto(BASE+f"/quiz?mode=ids&ids={mq}", wait_until="networkidle"); await p.wait_for_timeout(1500)
        body=await p.inner_text("body")
        print("Hinweis Mehrfachauswahl:", "Mehrere Antworten sind richtig" in body)
        await p.get_by_role("checkbox", name="Spiegel einstellen", exact=False).click()
        await p.get_by_role("checkbox", name="Bremsprobe", exact=False).click()
        await p.screenshot(path="qa-ergebnisse/ankreuzen-mehrfach.png")
        print("Zwei Kreuze gesetzt:", await p.locator('[role="checkbox"][aria-checked="true"]').count()==2)
        await p.get_by_text("Antwort prüfen").click(); await p.wait_for_timeout(500)
        print("Mehrfach richtig gewertet:", "Richtig!" in await p.inner_text("body"))
        await p.screenshot(path="qa-ergebnisse/ankreuzen-mehrfach-geprueft.png")
        # 3) Mischen: gleiche Prüfung zweimal starten -> andere Reihenfolge
        orders=[]
        for _ in range(3):
            await p.goto(BASE+"/quiz?mode=exam&x=W2025&f=PuB&n=9999", wait_until="networkidle"); await p.wait_for_timeout(1000)
            q=await p.locator('[role="heading"]').first.inner_text()
            first=await p.locator('[role="radio"]').first.get_attribute("aria-label")
            orders.append((q[:40], first[:40]))
        print("Fragen-Reihenfolge wechselt:", len(set(o[0] for o in orders))>1, "| Antworten/Fragen verschieden:", len(set(orders))>1)
        print("Browser-Fehler:", errors)
        await b.close()
asyncio.run(main())
