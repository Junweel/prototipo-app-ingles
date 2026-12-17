import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        pg=await ctx.new_page()
        reqs=[]
        pg.on('request',lambda r:reqs.append(r.url) if 'clips' in r.url or 'anim/' in r.url else None)
        pg.on('requestfailed',lambda r:print('FAILED',r.url,r.failure))
        await pg.goto('http://127.0.0.1:8765/marie-ao-vivo-v7/',wait_until='networkidle')
        await pg.wait_for_timeout(2500)
        print('reqs',reqs[:10])
        print(await pg.evaluate("()=>navigator.serviceWorker&&navigator.serviceWorker.getRegistrations().then(r=>r.length)"))
        print(await pg.evaluate("""()=>{const v=document.getElementById('mgL');return {t:v.currentTime,p:v.paused,rs:v.readyState,buf:v.buffered.length?[v.buffered.start(0),v.buffered.end(0)]:null,muted:v.muted,display:getComputedStyle(v).display,op:getComputedStyle(v).opacity}}"""))
        await b.close()
asyncio.run(main())
