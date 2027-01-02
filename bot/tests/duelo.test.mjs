import test from 'node:test';
import assert from 'node:assert/strict';
import { configuracao } from '../lib/arquivos.mjs';
import { backtest, estrategia, executar, serieDeAlvos, simular } from '../lib/motor.mjs';
import { atualizarPaper } from '../lib/paper.mjs';
import { coletor, cotacoesPaper, CotacaoIndisponivel } from '../lib/mercado.mjs';

const {cfg:base,regras:padrao} = configuracao();
const cfg = {...base,pares:['XUSDT'],inicio:0,saldo_inicial_usdt:100};
const regras = {...padrao,ema_rapida:2,ema_lenta:3,rsi_periodo:2};
const vela = (c,i,o=c) => ({t:i*cfg.passo,c,o,l:Math.min(c,o),h:Math.max(c,o),v:1,fonte:'v5'});
const serie = [5,4,3,2,5,8,9,2,1,7,8,9,7,2,1,5,9,8,2,5].map((c,i) => vela(c,i));

// Mudar o futuro não pode afetar nenhum alvo, execução ou valor anterior ao corte.
test('alvo causal e fill somente na próxima abertura, inclusive após um gap',() => {
  const dados = serie.map(b => ({...b}));
  dados[5] = vela(8,5,10);
  const alvo = estrategia(regras);
  const alvos = serieDeAlvos(dados,regras);
  for (let i=0;i<dados.length;i++) assert.equal(alvo(dados.slice(0,i+1)),alvos[i]);
  assert.equal(alvos[3],0); assert.equal(alvos[4],1);
  const rodar = x => simular({XUSDT:x},cfg,regras,0,x.length);
  const antes = rodar(dados);
  const entrada = antes.trades.find(x => x.lado==='bot');
  assert.equal(entrada.t,dados[5].t);
  assert.equal(entrada.preco,10*(1+cfg.slippage_por_execucao));
  const depois = rodar(dados.map((b,i) => i<8 ? b : vela(1000+i,i)));
  assert.deepEqual(antes.curva.slice(0,9),depois.curva.slice(0,9));
  assert.deepEqual(antes.trades.filter(x=>x.t<8*cfg.passo),depois.trades.filter(x=>x.t<8*cfg.passo));
});

test('taxas e slippage são descontados dos dois lados de uma ida e volta',() => {
  const conta = {caixa:100,quantidade:0,taxas:0,operacoes:0};
  const p = {...cfg,taxa_por_execucao:0.01,slippage_por_execucao:0.02};
  const compra = executar(conta,1,10,p);
  assert.ok(Math.abs(compra.quantidade-100/1.01/10.2)<1e-12);
  assert.equal(conta.caixa,0);
  const venda = executar(conta,0,10,p);
  const bruto = compra.quantidade*9.8;
  assert.ok(Math.abs(conta.caixa-bruto*0.99)<1e-10);
  assert.ok(Math.abs(conta.taxas-(100/1.01*0.01+bruto*0.01))<1e-10);
  assert.equal(conta.taxas,compra.taxa+venda.taxa);
  assert.equal(conta.quantidade,0);
  const sim = simular({XUSDT:serie},p,regras,0,serie.length);
  assert.equal(sim.carteiras.hold.XUSDT.operacoes,1);
  assert.ok(Math.abs(sim.carteiras.hold.XUSDT.taxas-100/1.01*0.01)<1e-10);
});

test('alterar toda a amostra de teste preserva a calibração e o treino',() => {
  const a = backtest({XUSDT:serie},cfg,regras);
  const corte=Math.floor(serie.length*cfg.fracao_treino);
  const b = backtest({XUSDT:serie.map((v,i)=>i<corte?v:vela(1000+i,i))},cfg,regras);
  assert.deepEqual(a.treino,b.treino);
  assert.deepEqual(a.calibracao,b.calibracao);
  assert.deepEqual(a.estrategia,b.estrategia);
  assert.equal(a.treino.fim,a.teste.inicio);
  assert.equal(a.teste.curva[0].bot,cfg.saldo_inicial_usdt);
});

test('paper repetido é idempotente e retoma as horas perdidas sem alterar a origem',() => {
  const rodar = (e,i) => atualizarPaper(e,{XUSDT:serie.slice(0,i)},{XUSDT:serie[i]},i*cfg.passo,cfg,regras,'teste');
  const inicial = rodar(null,5);
  assert.deepEqual(rodar(inicial,5),inicial);
  assert.ok(inicial.trades.every(op => op.t === 5*cfg.passo));
  const copia = structuredClone(inicial);
  const salto = rodar(inicial,10);
  let seguido = inicial;
  for(let i=6;i<=10;i++) seguido=rodar(seguido,i);
  assert.deepEqual(salto,seguido);
  assert.deepEqual(inicial,copia);
  assert.throws(()=>atualizarPaper(inicial,{}, {},10*cfg.passo,cfg,regras,'outro'));
  assert.deepEqual(inicial,copia);
});

test('consulta paginável usa contrato v5 público spot e lê só abertura do candle corrente',async () => {
  const fake = async url => {
    assert.equal(url.pathname,'/v5/market/kline'); assert.equal(url.searchParams.get('category'),'spot');
    assert.equal(url.searchParams.get('end'),String(cfg.passo-1));
    return Response.json({retCode:0,result:{category:'spot',symbol:'XUSDT',list:[[0,10,90,1,2,3,30]]}});
  };
  assert.deepEqual(await coletor(cfg,fake).abertura('XUSDT',0),{t:0,o:10,fonte:'v5'});
});

test('403 nas duas fontes públicas encerra a coleta sem fabricar cotação',async () => {
  const chamadas = [];
  const mercado = coletor(cfg,async url => {
    chamadas.push(url.pathname);
    return new Response(null,{status:403});
  });
  await assert.rejects(mercado.abertura('XUSDT',0),erro =>
    erro instanceof CotacaoIndisponivel && erro.cause.status === 403 && erro.parBloqueado === 'XUSDT');
  assert.deepEqual(chamadas,['/v5/market/kline','/spot/api/quote/v2/klines']);
  // A v5 foi pulada para o segundo par. Um único 403 não basta.
  await assert.rejects(mercado.abertura('YUSDT',0),erro =>
    erro instanceof CotacaoIndisponivel && erro.parBloqueado === null);
  const misto = coletor({...cfg,mercado:{...cfg.mercado,tentativas:1}},async url =>
    new Response(null,{status:url.pathname === '/v5/market/kline' ? 503 : 403}));
  await assert.rejects(misto.abertura('XUSDT',0),erro =>
    erro instanceof CotacaoIndisponivel && erro.parBloqueado === null);
});

test('fallback já configurado aceita apenas candle spot válido do par solicitado',async () => {
  const chamadas = [];
  const mercado = coletor(cfg,async url => {
    chamadas.push(url.pathname);
    if (url.pathname === '/v5/market/kline') return new Response(null,{status:403});
    return Response.json({ret_code:0,result:[{s:'XUSDT',t:0,o:10,h:11,l:9,c:10,v:1}]});
  });
  assert.deepEqual(await mercado.abertura('XUSDT',0),{t:0,o:10,fonte:'grafico_spot'});
  assert.deepEqual(chamadas,['/v5/market/kline','/spot/api/quote/v2/klines']);
  const invalido = coletor({...cfg,mercado:{...cfg.mercado,tentativas:1}},async url =>
    url.pathname === '/v5/market/kline' ? new Response(null,{status:403})
      : Response.json({ret_code:0,result:[{s:'OUTRO',t:0,o:10,h:11,l:9,c:10,v:1}]}));
  await assert.rejects(invalido.abertura('XUSDT',0),CotacaoIndisponivel);
});

test('abertura inválida não altera a carteira anterior',() => {
  const inicial = atualizarPaper(null,{XUSDT:serie.slice(0,5)},{XUSDT:serie[5]},5*cfg.passo,cfg,regras,'teste');
  const copia = structuredClone(inicial);
  for (const abertura of [undefined,{...serie[6],o:NaN},{...serie[6],o:0},{...serie[6],fonte:'estimativa'}]) {
    assert.throws(() => atualizarPaper(inicial,{XUSDT:serie.slice(0,6)},{XUSDT:abertura},
      6*cfg.passo,cfg,regras,'teste'),/abertura válida/);
    assert.deepEqual(inicial,copia);
  }
});

test('lote incompleto na Kraken refaz todos os pares na Binance sem gravar dados parciais',async () => {
  const h = 3600000, pares = ['XUSDT','YUSDT'];
  const {dados,aberturas} = await cotacoesPaper({...cfg,pares,inicio:h},2*h,async url => {
    const u = url.searchParams;
    if (url.hostname === 'api.kraken.com') {
      const par = u.get('pair');
      const linhas = par === 'XUSDT' ? [[3600,1,2,1,2,1,9,5],[7200,2,3,1,3,2,7,4]] : [];
      return Response.json({error:[],result:{[par]:linhas}});
    }
    assert.equal(url.hostname,'data-api.binance.vision');
    const t = Number(u.get('startTime'));
    return Response.json([[t,5,6,4,6,10,t+h-1]]);
  });
  for (const par of pares) {
    assert.equal(dados[par].length,1);
    assert.equal(dados[par][0].fonte,'binance');
    assert.deepEqual(aberturas[par],{t:2*h,o:5,fonte:'binance'});
  }
});
