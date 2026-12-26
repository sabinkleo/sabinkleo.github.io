from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from hashlib import sha256
import csv, io, json, traceback, os
from playwright.sync_api import sync_playwright

LAB = Path(__file__).resolve().parents[1]
ROOT = LAB.parent
CAP = LAB/'capturas'
CAP.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204); self.end_headers(); return
        super().do_GET()
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}/laboratorio/'
CONFIG={
 'utm': dict(start='#utm-start',pause='#utm-stop',reset='#utm-reset',csv='#utm-csv',metric='#utm-stress',graph='#utm-curve',anim='#utm-specimen',attr='fill',reset_value='0,00'),
 'titulacao': dict(start='[data-x=start]',pause='[data-x=pause]',reset='[data-x=reset]',csv='[data-x=csv]',metric='[data-x=volume]',graph='[data-x=ph-chart]',anim='[data-x=plunger]',attr='transform',reset_value='0,000 mL'),
 'bola': dict(start='[data-action=run]',pause='[data-action=pause]',reset='[data-action=reset]',csv='[data-action=csv]',metric='#bola-time',graph='#bola-chart',anim='#bola-ball',attr='cx',reset_value='0,0'),
}
# RESULTS começa como uma lista vazia. Procure onde entra o primeiro item.
RESULTS=[]
def txt(page,sel): return page.locator(sel).inner_text().strip()
def digest(page,sel): return sha256(page.locator(sel).evaluate('(el)=>el.toDataURL()').encode()).hexdigest()
def assert_layout(p):
    res=p.evaluate("""() => ({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,body:document.body.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width && r.right>innerWidth+1 && getComputedStyle(e).position!=='fixed';}).slice(0,8).map(e=>e.tagName+'.'+String(e.className))})""")
    assert res['sw']<=res['w']+1 and res['body']<=res['w']+1, f'Overflow: {res}'
    return res
def run(p,key,mode):
    c=CONFIG[key]
    response=p.goto(BASE+'#'+key, wait_until='domcontentloaded')
    # O teste exige que response and response.status == 200 seja verdadeiro. Que valor faria essa verificação falhar?
    assert response and response.status==200
    p.locator(c['start']).wait_for(state='visible',timeout=9000)
    assert p.locator('[data-tab='+key+']').get_attribute('aria-current')=='page'
    assert p.locator('h1').count()==1 and p.locator('.sim-badge').is_visible()
    assert not p.locator('.error-box').count()
    layout=assert_layout(p)
    if key=='utm': p.locator('#utm-target').press('End')
    elif key=='titulacao': p.locator('[data-x=rate]').press('End')
    elif key=='bola':
        hit=p.locator('#bola-hit');hit.scroll_into_view_if_needed();b=hit.bounding_box();assert b and b['width']>0
        old=p.locator('#bola-target').get_attribute('transform')
        kwargs={'position':{'x':b['width']*.72,'y':b['height']*.30}}
        if mode=='mobile': hit.tap(**kwargs)
        else: hit.click(**kwargs)
        new=p.locator('#bola-target').get_attribute('transform')
        assert old!=new, f'Alvo não respondeu: {old}'
    before=txt(p,c['metric']);graph0=digest(p,c['graph']);anim0=p.locator(c['anim']).get_attribute(c['attr'])
    p.locator(c['start']).click()
    p.wait_for_function('(s)=>document.querySelector(s.metric).textContent.trim()!==s.before',arg={'metric':c['metric'],'before':before},timeout=5000)
    p.wait_for_timeout(1000)
    p.locator(c['pause']).click();p.wait_for_timeout(200)
    paused=txt(p,c['metric']);p.wait_for_timeout(350)
    assert txt(p,c['metric'])==paused, f'Pausa não congelou {c["metric"]}'
    assert graph0!=digest(p,c['graph']),'Gráfico não mudou'
    assert anim0!=p.locator(c['anim']).get_attribute(c['attr']),'Animação não mudou'
    assert_layout(p)
    p.evaluate('window.scrollTo(0,0)');p.wait_for_timeout(150)
    capture=CAP/f'{key}-{mode}.jpg'
    p.screenshot(path=str(capture),type='jpeg',quality=68,full_page=True,animations='disabled')
    assert capture.stat().st_size>1000
    with p.expect_download(timeout=5000) as event:p.locator(c['csv']).click()
    download=event.value
    assert download.suggested_filename.endswith('.csv')
    data=Path(download.path()).read_text(encoding='utf-8-sig');rows=list(csv.reader(io.StringIO(data)))
    assert len(rows)>=3, f'CSV sem histórico: {rows[:3]}'
    assert len(rows[0])>=2 and all(len(r)==len(rows[0]) for r in rows[1:]),'CSV inválido'
    assert len({tuple(r) for r in rows[1:]})>1,'CSV não contém variação'
    p.locator(c['reset']).click()
    p.wait_for_function('(s)=>document.querySelector(s.metric).textContent.trim()===s.reset',arg={'metric':c['metric'],'reset':c['reset_value']},timeout=4000)
    p.wait_for_timeout(150);assert txt(p,c['metric'])==c['reset_value']
    if key=='utm':
        p.locator('#utm-estop').click();assert txt(p,'#utm-status')=='E-STOP';assert p.locator('#utm-start').is_disabled()
        p.locator('#utm-reset').click();p.locator('#utm-fault').click();assert txt(p,'#utm-status')=='FAULT';assert p.locator('#utm-start').is_disabled();p.locator('#utm-reset').click()
    if key=='titulacao':
        p.locator('#tit-hidden').check();assert p.locator('[data-x=unknown-panel]').is_visible();assert not p.locator('[data-x=conc-control]').is_visible()
        assert p.locator('[data-x=reveal]').is_disabled()
        p.locator(c['start']).click();p.wait_for_timeout(650);p.locator(c['pause']).click();p.wait_for_timeout(150)
        with p.expect_download(timeout=5000) as de:p.locator(c['csv']).click()
        drows=list(csv.DictReader(io.StringIO(Path(de.value.path()).read_text(encoding='utf-8-sig'))))
        assert drows and all(r['concentracao_acido_mol_L']=='' for r in drows),'Concentração oculta no CSV'
        p.locator('#tit-hidden').uncheck()
    if key=='bola':
        p.locator('[data-action=step]').click();assert p.locator('#bola-target').get_attribute('transform').startswith('translate(40 ')
        p.locator(c['start']).click();p.wait_for_timeout(700);p.locator(c['pause']).click();assert abs(float(p.locator('#bola-ball').get_attribute('cx')))>0.5
        p.locator(c['reset']).click()
        p.locator('[data-action=route]').click();assert p.locator('[data-action=route]').get_attribute('aria-pressed')=='true';p.locator('[data-action=kick]').click()
    return {'route':key,'mode':mode,'layout':layout,'metric_initial':before,'metric_paused':paused,'graph_changed':True,'animation_changed':True,'csv':download.suggested_filename,'csv_rows':len(rows),'reset':True,'capture':capture.name,'bytes':capture.stat().st_size}
try:
  with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('LAB_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    # A cada volta, key recebe o próximo item de CONFIG. O bloco recuado usa esse valor.
    for key in CONFIG:
      for mode,size in [('desktop',{'width':1440,'height':900}),('mobile',{'width':360,'height':800})]:
        context=browser.new_context(viewport=size,device_scale_factor=1,has_touch=mode=='mobile',is_mobile=mode=='mobile',accept_downloads=True)
        p=context.new_page();errors=[]
        p.on('pageerror',lambda e:errors.append('pageerror: '+str(e)))
        p.on('console',lambda m:errors.append('console: '+m.text) if m.type=='error' else None)
        p.on('requestfailed',lambda r:errors.append('requestfailed: '+r.url+' '+str(r.failure)) if not str(r.url).startswith('blob:') else None)
        try:
            row=run(p,key,mode)
            assert not errors, f'Erros: {errors}'
            row['status']='PASS'
        except Exception as e:
            row={'route':key,'mode':mode,'status':'FAIL','error':str(e),'console_errors':errors,'trace':traceback.format_exc()}
        finally:context.close()
        RESULTS.append(row);print(json.dumps(row,ensure_ascii=False),flush=True)
    browser.close()
finally:server.shutdown();server.server_close()
print(f'PASS={sum(r["status"]=="PASS" for r in RESULTS)} FAIL={sum(r["status"]=="FAIL" for r in RESULTS)}')
raise SystemExit(0 if len(RESULTS)==6 and all(r['status']=='PASS' for r in RESULTS) else 1)
