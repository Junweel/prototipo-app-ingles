import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        pg=await ctx.new_page()
        pg.on('console',lambda m:print('CONSOLE',m.text) if 'MGDBG' in m.text else None)
        await pg.goto('http://127.0.0.1:8765/marie-ao-vivo-v7/',wait_until='networkidle')
        await pg.evaluate("""()=>{const v=document.getElementById('mgL');
          ['play','pause','seeking','seeked','ended','emptied','ratechange'].forEach(ev=>v.addEventListener(ev,()=>console.log('MGDBG ev',ev,v.currentTime.toFixed(3),v.playbackRate,new Error().stack.split('\\n')[2])));
          setInterval(()=>console.log('MGDBG t',v.currentTime.toFixed(2),v.paused,v.playbackRate,S.state),1000)}""")
        await pg.wait_for_timeout(3500)
        await b.close()
asyncio.run(main())
