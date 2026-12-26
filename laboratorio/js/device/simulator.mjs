// Na função de seta, procure os parâmetros antes de => e a operação que usa esses valores depois.
// Contrato de dispositivo local. Implementações físicas futuras devem obedecer
// connect/start/stop/read; nenhum transporte ESP32 é habilitado por esta versão.
export class SimulatorDevice {
  constructor(model){
    if(!model||!['step','reset','snapshot'].every(m=>typeof model[m]==='function'))throw new TypeError('Modelo deve implementar step, reset e snapshot');
    this.model=model;this.connected=false;this.running=false;this.kind='simulator';
  }
  connect(){this.connected=true;return this.connected}
  disconnect(){this.stop();this.connected=false}
  start(){if(!this.connected)this.connect();this.running=true;return this.running}
  stop(){this.running=false;return this.running}
  reset(){this.stop();this.model.reset();return this.read()}
  read(){return this.model.snapshot()}
  tick(dt){if(!Number.isFinite(dt)||dt<0)throw new RangeError('dt deve ser finito e não negativo');if(this.connected&&this.running&&dt>0)this.model.step(dt);return this.read()}
}
