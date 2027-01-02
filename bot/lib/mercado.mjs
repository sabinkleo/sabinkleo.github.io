import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { gravar, raiz } from './arquivos.mjs';
import { fontesSpot } from './fontes-spot.mjs';

const campos = ['t','o','h','l','c','v','fonte'];

// Falha de obtenção ou validação dos dados públicos necessários à execução.
export class CotacaoIndisponivel extends Error {
  constructor(par, causa, duplaRecusa = false) {
    super('Cotação indisponível para ' + par + ': ' + causa.message, {cause:causa});
    this.name = 'CotacaoIndisponivel';
    this.par = par;
    this.parBloqueado = duplaRecusa ? par : null;
  }
}

function verificarVela(b, passo) {
  if (!Number.isSafeInteger(b.t) || b.t % passo || ![b.o,b.h,b.l,b.c,b.v].every(Number.isFinite)
      || b.l <= 0 || b.l > Math.min(b.o,b.c) || b.h < Math.max(b.o,b.c) || b.v < 0
      || !fontesSpot.includes(b.fonte)) throw Error('Candle spot inválido em ' + b.t);
}

// A janela precisa ser contínua nos três pares para que bot e hold tenham os mesmos preços e horários.
function validarJanela(barras, inicio, fim, passo) {
  if (barras.length !== (fim - inicio) / passo) throw Error('Janela spot incompleta em ' + new Date(inicio).toISOString());
  barras.forEach((b, i) => {
    verificarVela(b, passo);
    if (b.t !== inicio + i * passo) throw Error('Candle duplicado ou lacuna em ' + b.t);
  });
}

// A Kraken informa segundos e inclui o candle em formação. Binance usa milissegundos.
// O feed de pesquisa da Bybit continua independente da seleção do paper.
async function spotPublico(cfg, requisitar, fonte, par, inicio, fim, aberturas) {
  const passo = cfg.passo, limite = (fim - inicio) / passo;
  if (passo !== 3600000) throw Error('Feed alternativo disponível apenas por hora');
  const kraken = fonte === 'kraken';
  if (kraken && limite > 719) throw Error('Janela maior que a retenção da Kraken');
  const parKraken = par === 'BTCUSDT' ? 'XBTUSDT' : par;
  const url = new URL(cfg.mercado[fonte]);
  url.search = new URLSearchParams(kraken
    ? {pair:parKraken,interval:'60',since:inicio/1000-1}
    : {symbol:par,interval:'1h',startTime:inicio,endTime:fim-1,limit:limite});
  const resposta = await requisitar(url, {signal:AbortSignal.timeout(cfg.mercado.timeout_ms),redirect:'error'});
  if (!resposta.ok) throw Object.assign(Error('HTTP ' + resposta.status), {status:resposta.status});
  const json = await resposta.json();
  if (kraken && (!Array.isArray(json.error) || json.error.length)) throw Error('Kraken recusou o par ou intervalo');
  let linhas = json;
  if (kraken) {
    const chaves = Object.keys(json.result ?? {}).filter(k => k !== 'last');
    const aceitas = {BTCUSDT:['XBTUSDT','XXBTUSDT','BTCUSDT'],ETHUSDT:['ETHUSDT','XETHUSDT']};
    if (chaves.length !== 1 || !(aceitas[par] ?? [par]).includes(chaves[0])) throw Error('Par inesperado na Kraken');
    linhas = json.result[chaves[0]];
  }
  if (!Array.isArray(linhas)) throw Error('Resposta spot incompatível com ' + par);
  const barras = [];
  for (const linha of linhas) {
    if (!Array.isArray(linha) || linha.length < (kraken ? 8 : 7)) throw Error('Candle incompleto');
    const campos = [linha[0],linha[1],linha[2],linha[3],linha[4],linha[kraken ? 6 : 5]];
    if (campos.some(v => !['number','string'].includes(typeof v) || !String(v).trim())) throw Error('Campo spot vazio');
    const [tempo,o,h,l,c,v] = campos.map(Number);
    const t = kraken ? tempo*1000 : tempo;
    const b = {t,o,h,l,c,v,fonte};
    verificarVela(b,passo);
    if (!kraken && Number(linha[6]) !== t+passo-1) throw Error('Fechamento fora do intervalo');
    if (kraken && t === fim) {
      if (aberturas.get(par)?.t === t) throw Error('Abertura duplicada na Kraken');
      aberturas.set(par,{t,o,fonte});
    }
    if (t >= inicio && t < fim) barras.push(b);
  }
  barras.sort((a,b) => a.t-b.t);
  validarJanela(barras,inicio,fim,passo);
  return barras;
}

export function coletor(cfg, requisitar = fetch, bolsa = 'bybit', salvarCsv = gravar) {
  const aberturas = new Map();
  // Um 403 da v5 vale para o restante desta execução. A próxima execução começa pela v5 outra vez.
  let v5Indisponivel = false;
  async function pagina(fonte, par, inicio, fim) {
    const v5 = fonte === 'v5';
    const url = new URL(cfg.mercado[fonte]);
    const minutos = cfg.intervalo_minutos;
    const intervaloWeb = minutos % 60 === 0 ? minutos / 60 + 'h' : minutos + 'm';
    const limite = String((fim - inicio) / cfg.passo);
    const consulta = v5 ? {category:'spot',symbol:par,interval:String(minutos),start:inicio,end:fim-1,limit:limite}
      : {symbol:par,interval:intervaloWeb,from:inicio,to:fim-1,limit:limite};
    url.search = new URLSearchParams(consulta);
    for (let i = 0; i < cfg.mercado.tentativas; i++) {
      try {
        const r = await requisitar(url, {signal:AbortSignal.timeout(cfg.mercado.timeout_ms)});
        if (!r.ok) throw Object.assign(Error('HTTP ' + r.status), {status:r.status});
        const j = await r.json();
        if ((v5 ? j.retCode : j.ret_code) !== 0) throw Error('Bybit recusou os candles: ' + (j.retMsg || j.ret_msg));
        if (v5 && (j.result.category !== 'spot' || j.result.symbol !== par)) throw Error('Mercado inesperado');
        const linhas = v5 ? j.result.list : j.result;
        const barras = linhas.map(b => {
          if (!v5 && b.s !== par) throw Error('Par inesperado');
          const valores = v5 ? b.slice(0,6) : [b.t,b.o,b.h,b.l,b.c,b.v];
          if (valores.length !== 6 || valores.some(v => v == null || String(v).trim() === '')) throw Error('Candle sem campo numérico');
          const [t,o,h,l,c,v] = valores.map(Number);
          return {t,o,h,l,c,v,fonte};
        }).sort((a,b) => a.t-b.t);
        validarJanela(barras,inicio,fim,cfg.passo);
        return barras;
      } catch (erro) {
        if (erro.status === 403 || i+1 === cfg.mercado.tentativas) throw erro;
        await esperar(1000 * 2 ** i);
      }
    }
  }
  async function buscar(par, inicio, fim) {
    if (bolsa !== 'bybit') {
      try { return await spotPublico(cfg,requisitar,bolsa,par,inicio,fim,aberturas); }
      catch (erro) { throw new CotacaoIndisponivel(par,erro); }
    }
    // Só correlacionar respostas da mesma consulta, nunca de um par anterior.
    let recusadaNestaConsulta = false;
    if (!v5Indisponivel) {
      try { return await pagina('v5',par,inicio,fim); }
      catch (erro) {
        if (!cfg.mercado.grafico_spot) throw new CotacaoIndisponivel(par,erro);
        if (erro.status === 403) {
          recusadaNestaConsulta = true;
          v5Indisponivel = true;
        }
        console.warn('Bybit v5, ' + par + ': ' + erro.message + '. Consultando o gráfico spot oficial.');
      }
    }
    try { return await pagina('grafico_spot',par,inicio,fim); }
    catch (erro) { throw new CotacaoIndisponivel(par,erro,recusadaNestaConsulta && erro.status === 403); }
  }
  return {
    async historico(par, fim) {
      const caminho = raiz + 'data/' + par + '-' + cfg.intervalo_minutos + 'm.csv';
      let barras = [];
      if (existsSync(caminho)) {
        const [cab,...linhas] = readFileSync(caminho,'utf8').trimEnd().split('\n');
        if (cab !== campos.join(',')) throw Error('Cabeçalho inválido em ' + caminho);
        barras = linhas.map(l => {
          const partes = l.split(',');
          if (partes.length !== campos.length || partes.some(v => !v.trim())) throw Error('CSV incompleto: ' + caminho);
          return Object.fromEntries(campos.map((k,i) => [k, k === 'fonte' ? partes[i] : Number(partes[i])]));
        });
        if (barras.length) validarJanela(barras,barras[0].t,barras.at(-1).t+cfg.passo,cfg.passo);
      }
      // Aproveita a interseção com o cache, inclusive quando o início da configuração muda.
      const cache = new Map(barras.map(b => [b.t,b]));
      let mudou = false;
      for (let t = cfg.inicio; t < fim;) {
        if (cache.has(t)) { t += cfg.passo; continue; }
        let ate = t + cfg.passo;
        while (ate < fim && !cache.has(ate) && ate-t < cfg.mercado.limite_pagina*cfg.passo) ate += cfg.passo;
        for (const b of await buscar(par,t,ate)) cache.set(b.t,b);
        t = ate; mudou = true;
      }
      const ordenadas = [...cache.values()].sort((a,b) => a.t-b.t);
      const janela = ordenadas.filter(b => b.t >= cfg.inicio && b.t < fim);
      validarJanela(janela,cfg.inicio,fim,cfg.passo);
      if (mudou) {
        // Uma mudança de período pode produzir duas ilhas. Só persistimos uma série contínua.
        const salvar = ordenadas.every((b,i) => !i || b.t === ordenadas[i-1].t+cfg.passo) ? ordenadas : janela;
        salvarCsv(caminho,[campos.join(','),...salvar.map(b => campos.map(k => b[k]).join(','))].join('\n')+'\n');
      }
      return janela;
    },
    // Do candle em formação só sai a abertura. Máxima, mínima, volume e fechamento ainda mudam.
    async abertura(par,t) {
      if (aberturas.get(par)?.t === t) return aberturas.get(par);
      const [b] = await buscar(par,t,t+cfg.passo);
      return {t:b.t,o:b.o,fonte:b.fonte};
    }
  };
}

// Uma tentativa usa a mesma bolsa para os três pares e para os dois livros.
// Se qualquer janela falhar, a próxima bolsa recomeça do cache original.
export async function cotacoesPaper(cfg, agora, requisitar = fetch) {
  const bolsas = cfg.passo === 3600000 ? ['kraken','binance','bybit'] : ['bybit'];
  const recusas = [];
  for (const bolsa of bolsas) {
    const pendentes = new Map(), dados = {}, aberturas = {};
    const mercado = coletor(cfg,requisitar,bolsa,(arquivo,csv) => pendentes.set(arquivo,csv));
    try {
      for (const par of cfg.pares) {
        dados[par] = await mercado.historico(par,agora);
        aberturas[par] = await mercado.abertura(par,agora);
      }
    } catch (erro) {
      if (!(erro instanceof CotacaoIndisponivel)) throw erro;
      if (bolsa === 'bybit') {
        if (!recusas.every(par => par === erro.parBloqueado)) erro.parBloqueado = null;
        throw erro;
      }
      recusas.push(erro.cause?.status === 403 ? erro.par : null);
      console.warn(bolsa + ': ' + erro.message + '. Tentando outra bolsa.');
      continue;
    }
    return {dados,aberturas,salvar:() => {
      for (const [arquivo,csv] of pendentes) gravar(arquivo,csv);
    }};
  }
}
