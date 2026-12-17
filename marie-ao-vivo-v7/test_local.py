import asyncio, sys
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:8765/marie-ao-vivo-v7/'
OUT = '/home/ubuntu/magi/v7shots'
import os; os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.goto(URL, wait_until='networkidle')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{OUT}/01_inicial.png')
        # comecar
        try:
            await pg.click('#cbHang', timeout=4000)
        except Exception as e:
            print('btnStart', e)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{OUT}/02_ouvindo.png')
        st = await pg.evaluate("()=>document.body.className+' | '+S.state+' | '+(S.visName||'')")
        print('estado', st)
        # digitar um texto para gerar resposta (demo)
        try:
            await pg.fill('#typeIn', 'I work as a project manager.')
            await pg.click('#typeBtn')
        except Exception as e:
            print('type', e)
        await pg.wait_for_timeout(1800)
        await pg.screenshot(path=f'{OUT}/03_pensando.png')
        print('estado', await pg.evaluate("()=>S.state"))
        for i in range(6):
            await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'{OUT}/04_falando_{i}.png')
            print(i, await pg.evaluate("()=>S.state+' | '+(S.visName||'-')+' | visQ:'+S.visQ.length"))
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=f'{OUT}/05_depois.png')
        print('estado', await pg.evaluate("()=>S.state"))
        print('erros console:', errs[:10])
        await b.close()

asyncio.run(main())
