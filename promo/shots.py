import asyncio, json, requests
from playwright.async_api import async_playwright
URL = open('/app/frontend/.env').read().split('REACT_APP_BACKEND_URL=')[1].split()[0]
d = requests.post(f"{URL}/api/auth/login", json={"email": "admin@maestroegp.com", "password": "admin123"}).json()
PAGES = [("dashboard", "/"), ("pos", "/pos"), ("reports", "/reports"), ("projects", "/settings"), ("inventory", "/warehouse-manufacturing"), ("delivery", "/delivery")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for name, vw, vh in [("desk", 1600, 900), ("mob", 430, 932)]:
            ctx = await b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2 if name == "mob" else 1, locale="ar")
            pg = await ctx.new_page()
            await pg.goto(URL + "/login")
            await pg.evaluate("""([t,u]) => { localStorage.setItem('token', t); localStorage.setItem('cached_user', u); localStorage.setItem('language','ar'); }""", [d["token"], json.dumps(d["user"])])
            for n, path in PAGES:
                try:
                    await pg.goto(URL + path, wait_until="domcontentloaded")
                    await pg.wait_for_timeout(6000)
                    await pg.screenshot(path=f"/app/promo/shots/{name}_{n}.png")
                    print("shot", name, n)
                except Exception as e:
                    print("fail", n, str(e)[:100])
            await ctx.close()
        await b.close()
asyncio.run(main())
