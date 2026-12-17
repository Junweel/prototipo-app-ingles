import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        pg=await ctx.new_page()
        await pg.goto('http://127.0.0.1:8765/marie-ao-vivo-v7/',wait_until='networkidle')
        for i in range(4):
            await pg.wait_for_timeout(1000)
            print(await pg.evaluate("()=>{const v=document.getElementById('mgL');return JSON.stringify({t:v.currentTime,p:v.paused,rs:v.readyState,net:v.networkState,dur:v.duration,on:v.className,err:v.error&&v.error.code})}"))
        print(await pg.evaluate("()=>document.body.className"))
        await b.close()
asyncio.run(main())
