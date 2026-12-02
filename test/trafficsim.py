"""Step the traffic model fast (no rendering) at a spot and report how many cars stand still and where."""
import asyncio, subprocess, time, os, sys, json
from playwright.async_api import async_playwright
SITE = os.path.join(os.path.dirname(__file__), '..', 'site')
X, Y, SECS = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]) if len(sys.argv) > 3 else 90
async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8796', '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200})
        await pg.goto('http://localhost:8796/index.html')
        for _ in range(400):
            if await pg.evaluate("!document.getElementById('go').disabled && /Fri/.test(document.getElementById('go').textContent)"): break
            await pg.wait_for_timeout(500)
        r = await pg.evaluate(f"""(() => {{
          const T = __k.traffic, dt = 1 / 30; let now = 1000; const out = [];
          for (let i = 0; i < {SECS} * 30; i++) {{ now += dt; window.__buses(dt, {X}, {Y}); window.__traffic(dt, {X}, {Y}, now, window.__busList);
            if (i % 300 === 299) {{ const st = T.agents.filter(a => a.v < .3); out.push([Math.round(i / 30), T.agents.length, st.length, st.filter(a => a.wait > 5).length]); }} }}
          const st = T.agents.filter(a => a.v < .3 && Math.hypot(a.x - {X}, a.y - {Y}) < 250);
          const cl = {{}}; st.forEach(a => {{ const k = Math.round(a.x / 40) * 40 + ',' + Math.round(a.y / 40) * 40; cl[k] = (cl[k] || 0) + 1; }});
          return {{ series: out, clusters: Object.entries(cl).sort((a, b) => b[1] - a[1]).slice(0, 8), buses: window.__busList.length }};
        }})()""")
        print(json.dumps(r)); await b.close()
    srv.terminate()
asyncio.run(main())
