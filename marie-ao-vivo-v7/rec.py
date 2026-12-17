import asyncio,time
from playwright.async_api import async_playwright
FPS=15;DUR=24
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
        pg=await (await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)).new_page()
        await pg.goto('http://127.0.0.1:8765/marie-ao-vivo-v7/',wait_until='networkidle')
        await pg.click('#cbHang'); await pg.wait_for_timeout(1200)
        n=0;t0=time.time();fired=False
        while time.time()-t0<DUR:
            el=time.time()-t0
            if not fired and el>6.5:
                await pg.evaluate("()=>{S.finalTxt='I plan timelines and lead meetings every week.';S.interim='';endOfTurn()}");fired=True
            await pg.screenshot(path=f'/tmp/demo/f{n:04d}.png');n+=1
            dt=t0+n/FPS-time.time()
            if dt>0:await asyncio.sleep(dt)
        print('quadros',n)
        await b.close()
asyncio.run(main())
