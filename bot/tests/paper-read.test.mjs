import assert from 'node:assert/strict';
import test from 'node:test';
import { carregarPaper, carregarStatusPaper, avisoAtualizacao } from '../../duelo-bot/paper-read.js';

const resultado = {versao:1,fim:1,curva:[{}],metricas:{bot:{},hold:{}}};
test('prioriza a publicação runtime e mantém os downloads na mesma fonte', async () => {
  const ler = async url => {
    assert.equal(url,'runtime/results/paper.json');
    return resultado;
  };
  const r = await carregarPaper(ler,'runtime/','git/','local/');
  assert.equal(r.resultado,resultado);
  assert.equal(r.raizDados,'runtime/');
  assert.equal(r.aviso,'');
});

test('sinaliza fallback e rejeita todas as fontes quando inválidas', async () => {
  const faltando = async url => url.startsWith('git/') ? resultado : {};
  const r = await carregarPaper(faltando,'runtime/','git/','local/');
  assert.equal(r.raizDados,'git/');
  assert.match(r.aviso,/indisponível/);
  await assert.rejects(carregarPaper(async () => ({}),'runtime/','git/','local/'), /Nenhuma publicação/);
});

test('status degradado só vale para o checkpoint correspondente e informa a idade',async () => {
  const hora = 3600000, resultado = {fim:hora}, agora = 4*hora+12*60000;
  const status = {versao:1,estado:'degradado',ultima_abertura:hora,verificado_em:3*hora};
  assert.equal(await carregarStatusPaper(async url => {
    assert.equal(url,'runtime/results/paper-status.json');
    return status;
  },'runtime/'),status);
  assert.match(avisoAtualizacao(resultado,status,60,agora),/falhou.*3 h 12 min.*Nenhuma operação nova/);
  assert.match(avisoAtualizacao(resultado,null,60,agora),/atrasada.*3 h 12 min/);
  assert.equal(avisoAtualizacao(resultado,{...status,ultima_abertura:0},60,hora+60000),'');
  assert.equal(await carregarStatusPaper(async () => {throw Error('404');},'local/'),null);
  assert.equal(await carregarStatusPaper(async () => ({...status,verificado_em:null}),'local/'),null);
});
