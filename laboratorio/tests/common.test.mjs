// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from 'node:test';import assert from 'node:assert/strict';
import {SimulatorDevice} from '../js/device/simulator.mjs';import {csvString} from '../js/ui/common.mjs';
test('contrato simulador connect/start/read/stop/reset; relógio inativo não avança',()=>{let t=0;const m={step:dt=>t+=dt,reset:()=>t=0,snapshot:()=>({t})};const d=new SimulatorDevice(m);assert.equal(d.connect(),true);d.tick(.1);assert.equal(d.read().t,0);d.start();d.tick(.1);assert.equal(d.read().t,.1);d.stop();d.tick(1);assert.equal(d.read().t,.1);assert.equal(d.reset().t,0);assert.throws(()=>d.tick(NaN),RangeError)});
test('CSV cabeçalho, valores e escape',()=>{assert.equal(csvString([{x:4,txt:'a,"b"'}]),'x,txt\r\n4,"a,""b"""\r\n');assert.equal(csvString([[1,2]],['x','y']),'x,y\r\n1,2\r\n')});
