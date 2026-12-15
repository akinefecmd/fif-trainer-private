import asyncio, os
from playwright.async_api import async_playwright
BASE=os.environ.get("BASE","http://localhost:8790")
# iPhone-Simulation: App-Symbol, Vollbild-Einstellungen, Manifest, Darstellung mit Notch-Rändern.
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--no-sandbox"], executable_path=os.environ.get("CHROME") or None)
        dev = pw.devices["iPhone 13"]
        p = await (await b.new_context(**{k: v for k, v in dev.items() if k != "default_browser_type"})).new_page()
        errors=[]; p.on("pageerror", lambda e: errors.append(str(e))); p.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
        await p.goto(BASE+"/", wait_until="networkidle"); await p.wait_for_timeout(1500)
        meta = await p.evaluate("""()=>({lang:document.documentElement.lang,
          capable:document.querySelector('meta[name=apple-mobile-web-app-capable]')?.content,
          title:document.querySelector('meta[name=apple-mobile-web-app-title]')?.content,
          icon:document.querySelector('link[rel=apple-touch-icon]')?.href,
          manifest:document.querySelector('link[rel=manifest]')?.href})""")
        print("Meta:", meta)
        m = await p.evaluate("fetch('/manifest.webmanifest').then(r=>r.json())")
        print("Manifest:", m["name"], m["display"], [i["sizes"] for i in m["icons"]])
        ok = await p.evaluate("fetch('/apple-touch-icon.png').then(r=>r.ok && r.headers.get('content-type'))")
        print("App-Symbol:", ok)
        await p.screenshot(path="qa-ergebnisse/iphone-start.png")
        print("Browser-Fehler:", errors)
        await b.close()
asyncio.run(main())
