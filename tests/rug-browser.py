"""Run from repository root after npm run build and node src/rug/build.mjs."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox'])
 for width,height,path in [(360,800,os.getenv('GAME','RugPull.html')),(1440,900,'dist/games/rug-pull/index.html'),(360,800,'dist/pt/games/rug-pull/index.html')]:
    mobile=width==360
    ctx=browser.new_context(viewport=dict(width=width,height=height),has_touch=mobile,is_mobile=mobile,offline=True,reduced_motion='reduce' if 'pt/' in path else 'no-preference')
    a=ctx.new_page()
    # errors começa como uma lista vazia. Procure onde entra o primeiro item.
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    a.on('request',lambda r:errors.append(r.url) if not r.url.startswith('file:') else None)
    a.clock.install(time=1700000000000)
    a.clock.pause_at(1700000002000)
    a.add_init_script('Math.random=()=>'+str([0.1,0.45,0.85][[os.getenv("GAME","RugPull.html"),"dist/games/rug-pull/index.html","dist/pt/games/rug-pull/index.html"].index(path)]))
    a.goto(Path(path).resolve().as_uri())
    dev=ctx.new_cdp_session(a)
    ev=a.evaluate
    def click(name):
        a.locator('#'+name).evaluate('el=>el.scrollIntoView({block:"nearest"})')
        box=a.locator('#'+name).bounding_box()
        # O teste exige que box seja verdadeiro. Que valor faria essa verificação falhar?
        assert box,name
        a.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    def advance(ms):
        a.clock.run_for(ms)
        assert not errors,errors
        assert ev('document.documentElement.scrollWidth<=innerWidth')
    def shoot(dx,dy,cancel=False):
        box=a.locator('#board').bounding_box()
        scale=box['width']/800
        x=box['x']+scale*148
        y=box['y']+scale*(375 if mobile else 315)
        if mobile:
            for typ,pts in [('touchStart',[dict(x=x,y=y)]),('touchMove',[dict(x=x-dx*scale,y=y+dy*scale)]),('touchCancel' if cancel else 'touchEnd',[])]:
                dev.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=pts))
        else:
            a.mouse.move(x,y);a.mouse.down();a.mouse.move(x-dx*scale,y+dy*scale,steps=4);a.mouse.up()
    advance(32)
    assert ev("$('bank').hidden")
    if mobile:
        shoot(96,0,True)
        assert ev('count===0&&!drag&&sim.balls.length===0')
    shoot(96,0)
    assert ev('count===1&&sim.balls.length===1')
    advance(3300)
    print(width,path,ev('[result,sim.hits.slice(0,2),data.stock]'),flush=True)
    assert ev("result==='win'&&sim.hits[0][1]==='floor'&&!sim.hits.some(h=>h[1]==='boss')&&data.stock===3")
    a.reload();advance(32)
    assert ev('data.stock===3')
    click('bank');click('open');advance(300)
    if ev('!!timer'):
        if mobile:click('later')
        else:advance(1250)
    assert ev('!timer&&!document.getElementById("prize").hidden')
    assert ev('data.stock===2&&data.owned.length===1')
    a.reload();advance(32)
    k=ev('data.owned[0]')
    a.select_option('#kit',str(k))
    click('mute');a.reload();advance(32);click('retry')
    assert ev('kind===data.owned[0]&&data.mute&&data.stock===2&&sim.balls.length===0')
    a.keyboard.press('Space');advance(420);a.keyboard.press('Space');a.keyboard.press('Space');advance(1000)
    assert ev('kind===3?sim.balls.length===2:kind===4?sim.main.stuck:sim.trail.length>0')
    a.keyboard.press('r')
    assert ev('count===0&&sim.boss.position.y===184&&sim.balls.length===0')
    a.select_option('#kit','0')
    a.keyboard.press('ArrowLeft');assert ev('dx===100')
    a.keyboard.press('ArrowRight');a.keyboard.press('Space');advance(3300)
    assert ev("result==='win'&&data.stock===2")
    # A cada volta, (i, dx, dy) recebe o próximo item de [(1, 112, 16), (2, 124, -12)]. O bloco recuado usa esse valor.
    for i,dx,dy in [(1,112,16),(2,124,-12)]:
        click('next');advance(32);shoot(dx,dy);advance(608)
        print('trigger',i,ev('[sim.age,kind,dx,dy]'),flush=True)
        if mobile:
            a.touchscreen.tap(120,310);a.touchscreen.tap(120,310)
        else:
            a.keyboard.press('Space');a.keyboard.press('Space')
        assert ev('sim.used&&sim.balls.length===(kind===1?3:1)')
        advance(3550)
        print(ev("[result,sim.hits.filter(h=>[0,1].includes(h[3])).slice(0,4),sim.blocks[0].position.x]"),flush=True)
        assert ev("result==='win'")
        if i==1:assert ev('sim.hits.some(h=>h[3]===0&&h[4]===-1)&&sim.hits.some(h=>h[3]===1&&h[4]===1)')
        else:assert ev('sim.blocks[0].position.x>810')
    a.reload();advance(32)
    assert ev('data.level===2&&data.unlocked===2')
    a.locator('[data-level="0"]').evaluate('el=>el.click()')
    for i in range(3):
        shoot(24,0);advance(3300)
    assert ev("result==='loss'")
    click('retry');shoot(96,0);advance(3300)
    assert ev("result==='win'&&sim.balls.length===1")
    print('PASS offline, claims, equip, retry, exhaustion, all levels, no overflow or external requests',flush=True)
    ctx.close()
 browser.close()
