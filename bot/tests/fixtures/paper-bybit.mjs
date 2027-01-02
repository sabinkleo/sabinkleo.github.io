const passo = 3600000;
Date.now = () => Number(process.env.PAPER_TEST_NOW);
globalThis.fetch = async url => {
  const par = url.searchParams.get('symbol') ?? url.searchParams.get('pair')?.replace(/^XBT/,'BTC');
  if (process.env.PAPER_TEST_OUTAGE && par !== 'BTCUSDT') return new Response(null,{status:403});
  if (url.hostname === 'api.kraken.com') {
    const inicio = Number(url.searchParams.get('since')) + 1;
    const tempo = Date.now()/1000;
    const linhas = Array.from({length:1+(tempo-inicio)/3600},(_,i) =>
      [inicio+i*3600,'100','101','99','100','100','123',15]);
    return Response.json({error:[],result:{[url.searchParams.get('pair')]:linhas,last:tempo-3600}});
  }
  if (url.hostname === 'data-api.binance.vision') {
    const t = Number(url.searchParams.get('startTime'));
    return Response.json([[t,100,101,99,100,123,t+passo-1]]);
  }
  const inicio = Number(url.searchParams.get('start'));
  const limite = Number(url.searchParams.get('limit'));
  if (url.pathname !== '/v5/market/kline' || !par || !limite) throw Error('Requisição inesperada no teste');
  return Response.json({retCode:0,result:{category:'spot',symbol:par,
    list:Array.from({length:limite},(_,i) => [inicio+i*passo,100,101,99,100,123])}});
};
