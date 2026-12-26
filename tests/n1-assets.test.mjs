import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a html.
const html=await readFile(new URL('../n1/index.html',import.meta.url),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const {revisarAtivos,teste}=runInNewContext(script.slice(0,script.indexOf("if(location.protocol==="))+';({revisarAtivos,teste})',{window:{}});
const lote=Array.from({length:15},(_,k)=>'P-'+(100+k)+';Medidor '+k+';Setor A;Equipe 1;1').join('\n');
const estados=(s,d={itens:[],mov:[]})=>Array.from(revisarAtivos(d,s),r=>r.estado);

test('identifica códigos divergentes em qualquer ordem antes de cadastrar',()=>{
  const a='001;Chave;A;Oficina;1',b='001;Chave;B;Oficina;1';
  for(const rows of [[a,b],[b,a]])assert.deepEqual(estados(rows.join('\n')),['conflito','conflito']);
  assert.deepEqual(estados([a,a,b].join('\n')),['conflito','conflito','conflito']);
  assert.deepEqual(estados([a,a,'1;Chave;A;Oficina;1'].join('\n')),['novo','repetido','novo']);
});
test('rejeita linhas ambíguas, saldo negativo, código alterado e campos extras',()=>{
  assert.deepEqual(estados('P;Item;A;B;1\nP;Item;A;B;-2\nX;Item;A;B;1;2\n;Item\nA<B;Peça\nB;C;;;NaN'),
    ['conflito','inválido','inválido','inválido','inválido','inválido']);
});
test('preserva o saldo movimentado, compara o saldo inicial e aponta o campo divergente',()=>{
  const d={itens:[{id:'001',nome:'Chave',local:'A',extra:'B'}],mov:[{id:'001',tp:'inicial',q:2},{id:'001',tp:'saida',q:-1}]};
  const copia=structuredClone(d);
  assert.deepEqual(estados('\ufeffPatrimônio;Nome;Setor;Responsável;Saldo\r\n001\tChave\tA\tB\t2,0',d),['repetido']);
  assert.match(revisarAtivos(d,'001;Chave;A;B;1')[0].motivo,/saldo inicial/);
  assert.match(revisarAtivos(d,'001;Chave;B;D;2')[0].motivo,/setor, responsável/);
  assert.deepEqual(d,copia);
});
test('mantém as duas rodadas de almoxarifado',()=>assert.equal(teste().match(/PASSOU/g)?.length,2));

test('N1.3 a 360 px | prévia, três passagens, recibo, recarga e movimento',async t=>{
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(4000);
  // errors começa sem itens. Procure um push para descobrir como a lista cresce.
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const styles=new Map(await Promise.all(['site-shell','vl-nav','vl-tokens'].map(async name=>
    ['/assets/'+name+'.css',await readFile(new URL('../assets/'+name+'.css',import.meta.url))])));
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/n1/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(styles.has(path))return route.fulfill({contentType:'text/css',body:styles.get(path)});
    return route.abort();
  });
  await page.goto('http://localhost/n1/');
  await page.selectOption('#pf','ativo');
  await page.selectOption('#amb','meu');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nucleo_estoque_v2_local_meu_ativo')));
  const review=async input=>{
    if(!await page.locator('#imp').isVisible())await page.locator('summary').click();
    await page.fill('#imp',input);
    await page.getByText('Revisar linhas',{exact:true}).click();
    return page.locator('#previa p').innerText();
  };
  assert.match(await review(lote),/^15 novos/);
  assert.equal(await saved(),null);
  await page.fill('#imp','X;Outro');
  assert.equal(await page.locator('#aplicar').count(),0);
  await review(lote);
  await page.click('#aplicar');
  const first=await saved();
  assert.equal(first.itens.length,15);
  assert.equal(first.mov.length,15);
  const [receipt]=await Promise.all([page.waitForEvent('download'),page.getByText('Baixar recibo em CSV').click()]);
  const csv=await readFile(await receipt.path(),'utf8');
  assert.equal(csv.match(/"importado"/g)?.length,15);
  for(let n=2;n<=3;n++){
    await page.reload();
    assert.match(await review(lote),/^0 novos · 15 repetidos · 0 para revisar/);
    assert.equal(await page.locator('#aplicar').count(),0);
    assert.deepEqual(await saved(),first);
  }
  await page.click('[data-t="mov"]');
  await page.selectOption('#mt','saida');
  await page.fill('#mq','1');
  await page.getByText('Registrar',{exact:true}).click();
  await page.click('[data-t="itens"]');
  assert.match(await review(lote),/^0 novos · 15 repetidos/);
  const longCode='P-201-'+'X'.repeat(96);
  const mixed='P-100;Medidor 0;Outro setor;Equipe 1;1\nP-200;A\nP-200;B\n'
    +longCode+';Chave'+'Y'.repeat(96)+'\n=1+2;A;;;x\nP-202;<img src=x>';
  assert.match(await review(mixed),/^2 novos · 0 repetidos · 4 para revisar/);
  assert.equal(await page.locator('#previa img').count(),0);
  for(const width of [360,320]){
    await page.setViewportSize({width,height:800});
    const report=await page.evaluate(()=>{
      // O seletor procura o primeiro elemento compatível. Se ele faltar, label recebe null.
      const label=document.querySelector('label[for="imp"]');
      const table=document.querySelector('#previa .tw');
      const bounds=selector=>{const {left,right}=document.querySelector(selector).getBoundingClientRect();return {left,right}};
      return {
        viewport:innerWidth,pageWidth:document.documentElement.scrollWidth,
        labelRight:label.getBoundingClientRect().right,
        tableWidth:table.clientWidth,tableScrollWidth:table.scrollWidth,
        readReceipt:bounds('#recibo'),apply:bounds('#aplicar'),
      };
    });
    assert.ok(report.pageWidth<=report.viewport,'overflow da página: '+JSON.stringify(report));
    assert.ok(report.labelRight<=report.viewport,'rótulo excede a tela: '+JSON.stringify(report));
    assert.ok(report.tableScrollWidth>report.tableWidth,'revisão longa deve rolar dentro da tabela');
    for(const button of [report.readReceipt,report.apply]){
      assert.ok(button.left>=0&&button.right<=report.viewport,'controle fora da tela: '+JSON.stringify(report));
    }
  }
  const [draft]=await Promise.all([page.waitForEvent('download'),page.click('#recibo')]);
  assert.match(await readFile(await draft.path(),'utf8'),/"'=1\+2"/);
  await page.click('#aplicar');
  const final=await saved();
  assert.equal(final.itens.length,17);
  assert.equal(final.mov.length,16);
  assert.equal(final.itens[0].local,'Setor A');
  assert.ok(!final.itens.some(i=>i.id==='P-200'));
  assert.deepEqual(errors,[]);
});
test('recusa o lote com cabeçalho fora de ordem em vez de deslocar o saldo',()=>{
  assert.deepEqual(estados('Código;Nome;Saldo;Local;Responsável\nX;Sensor;3;A;1'),['inválido']);
  assert.deepEqual(estados('Código;Nome;Local;Extra;Saldo\nX;Sensor;A;Equipe;1'),['novo']);
  assert.deepEqual(estados('"X";"Sensor";"A";"Equipe";"1"'),['inválido']);
});

test('N1.3 distingue importação temporária, exporta backup e recupera após recarga',async t=>{
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(4000);
  await page.addInitScript(()=>{
    const setItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&!sessionStorage.getItem('teste_restaurar'))throw new DOMException('Quota de teste','QuotaExceededError');
      return setItem.call(this,key,value);
    };
  });
  await page.route('**/*',route=>new URL(route.request().url()).pathname==='/n1/'
    ?route.fulfill({contentType:'text/html; charset=utf-8',body:html})
    :route.abort());
  await page.goto('http://localhost/n1/');
  await page.selectOption('#pf','ativo');
  await page.selectOption('#amb','meu');
  await page.locator('summary').click();
  await page.fill('#imp','P-901;Ativo temporário;Setor A;Equipe X;1');
  await page.getByText('Revisar linhas',{exact:true}).click();
  await page.click('#aplicar');
  assert.equal(await page.getByText('Ativo temporário',{exact:true}).count(),1);
  const [receipt]=await Promise.all([page.waitForEvent('download'),page.getByText('Baixar recibo em CSV').click()]);
  const csv=await readFile(await receipt.path(),'utf8');
  assert.match(csv,/"P-901";"temporário";"Não gravado no navegador/);
  assert.doesNotMatch(csv,/"importado"/);
  assert.match(await page.locator('#msg').innerText(),/1 ativo em sessão temporária/);
  assert.match(await page.locator('#store-note').innerText(),/Recarregar ou fechar.*perder/);
  const [backup]=await Promise.all([page.waitForEvent('download'),page.locator('#msg').getByText('Baixar backup',{exact:true}).click()]);
  const path=await backup.path();
  const contents=JSON.parse(await readFile(path,'utf8'));
  assert.deepEqual(contents.itens.map(i=>i.id),['P-901']);
  assert.equal(contents.mov[0].q,1);
  await page.evaluate(()=>sessionStorage.setItem('teste_restaurar','1'));
  await page.reload();
  assert.equal(await page.getByText('Ativo temporário',{exact:true}).count(),0);
  await page.click('[data-t="dados"]');
  page.on('dialog',dialog=>dialog.accept());
  await page.locator('input[type=file]').setInputFiles(path);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('nucleo_estoque_v2_local_meu_ativo'))?.itens[0]?.id==='P-901');
  await page.reload();
  assert.equal(await page.getByText('Ativo temporário',{exact:true}).count(),1);
});
