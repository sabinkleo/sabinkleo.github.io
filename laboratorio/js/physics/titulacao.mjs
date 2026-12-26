/** Modelo de titulação ácido acético / NaOH em solução ideal aquosa, 25 °C. */
export const KA = 1.75e-5;
export const KW = 1e-14;
export const ACID_ML = 10;
export const WATER_ML = 40;
export const NAOH_M = 0.20;
export const SYRINGE_CAPACITY_ML = 20;
export const DIAMETER_MM = 19.13;
export const LEAD_MM = 2;
export const STEPS_PER_REV = 200;
export const MICROSTEPS = 16;
export const MM_PER_MICROSTEP = LEAD_MM / (STEPS_PER_REV * MICROSTEPS);
export const MICROLITERS_PER_MICROSTEP = Math.PI * (DIAMETER_MM / 2) ** 2 * MM_PER_MICROSTEP;
// 1 mm³ = 1 µL; 1000 µL = 1 mL.
export const ML_PER_MICROSTEP = MICROLITERS_PER_MICROSTEP / 1000;
const MAX_STEPS = Math.floor(SYRINGE_CAPACITY_ML / ML_PER_MICROSTEP);
const SAMPLE_STEPS = Math.round(0.025 / ML_PER_MICROSTEP);

// Ao chamar finiteBetween, o primeiro argumento chega como x. Siga esse nome até a próxima operação.
function finiteBetween(x, lo, hi, label) {
  if (!Number.isFinite(x) || x < lo || x > hi) throw new RangeError(label);
  return x;
}
export function equivalenceVolumeMl(acidM) {
  finiteBetween(acidM, 0.05, 0.25, "Concentração do ácido fora da faixa.");
  return acidM * ACID_ML / NAOH_M;
}
/** Balanço de cargas, sem aproximação de Henderson-Hasselbalch nem saltos por região.
 * [H+] + [Na+] = [OH-] + [A-],
 * [OH-]=Kw/[H+], [A-]=C_T*Ka/(Ka+[H+]).
 * A carga líquida é estritamente crescente em [H+] > 0, portanto
 * bisseção em pH (log de H+) converge para raiz única.
 */
export function solvePH(acidM, addedMl) {
  finiteBetween(acidM, 0.05, 0.25, "Concentração do ácido fora da faixa.");
  finiteBetween(addedMl, 0, SYRINGE_CAPACITY_ML, "Volume adicionado fora da faixa.");
  const totalMl = ACID_ML + WATER_ML + addedMl;
  const ct = acidM * ACID_ML / totalMl;
  const na = NAOH_M * addedMl / totalMl;
  let lower = 0, upper = 14;
  for (let i = 0; i < 90; i++) {
    const pH = (lower + upper) / 2;
    const h = 10 ** (-pH);
    const charge = h + na - KW / h - ct * KA / (KA + h);
    if (charge > 0) lower = pH;
    else upper = pH;
  }
  return (lower + upper) / 2;
}
export function indicatorFraction(pH) {
  // Aproximação visual da faixa de viragem 8,2–10,0, não medição colorimétrica.
  const t = Math.max(0, Math.min(1, (pH - 8.2) / 1.8));
  return t * t * (3 - 2 * t);
}
export function concentrationFromEquivalence(volumeMl) {
  finiteBetween(volumeMl, 0, SYRINGE_CAPACITY_ML, "Volume de equivalência inválido.");
  return NAOH_M * volumeMl / ACID_ML;
}
/** Derivada central sobre quatro incrementos de volume para atenuar ruído.
 * A estimativa é atribuída ao volume central, não ao instante de chegada.
 */
export function centralDerivatives(points) {
  // result começa sem itens. Procure um push para descobrir como a lista cresce.
  const result = [];
  for (let i = 2; i + 2 < points.length; i++) {
    const a = points[i - 2], b = points[i + 2];
    const dx = b.volumeMl - a.volumeMl;
    if (dx > 0) result.push({
      volumeMl: points[i].volumeMl,
      dpHdV: (b.pHMedido - a.pHMedido) / dx
    });
  }
  return result;
}
/** Só aceita pico grande, interno e confirmado por 3 observações posteriores.
 * A condição não consulta V_eq nem concentração verdadeiros.
 */
export function detectEquivalence(derivatives) {
  if (derivatives.length < 7) return null;
  let peak = -Infinity, index = -1;
  // O primeiro trecho não é uma equivalência; o mínimo físico é 2,5 mL.
  for (let i = 3; i + 3 < derivatives.length; i++) {
    const d = derivatives[i];
    if (d.volumeMl > 1.5 && d.dpHdV > peak) {
      peak = d.dpHdV; index = i;
    }
  }
  if (index < 0 || peak < 8) return null;
  const before = derivatives[index - 3].dpHdV;
  const after = derivatives[index + 3].dpHdV;
  if (before >= 0.7 * peak || after >= 0.7 * peak) return null;
  return derivatives[index].volumeMl;
}
export class TitrationModel {
  constructor(config = {}) {
    this.random = config.random ?? Math.random;
    this.concentration = 0.1;
    this.noise = 0;
    this.rateMlSec = 0.4;
    this.hidden = false;
    this.configure(config);
  }
  configure(config = {}) {
    if (config.concentration !== undefined) this.concentration = finiteBetween(Number(config.concentration), 0.05, 0.25, "Concentração inválida.");
    if (config.noise !== undefined) this.noise = finiteBetween(Number(config.noise), 0, 0.1, "Ruído inválido.");
    if (config.rateMlSec !== undefined) this.rateMlSec = finiteBetween(Number(config.rateMlSec), 0.05, 1, "Vazão inválida.");
    if (config.hidden !== undefined) this.hidden = Boolean(config.hidden);
    if (config.newUnknown) this.concentration = (5 + Math.floor(Math.max(0, Math.min(0.999999999, this.random())) * 21))/100;
    this.reset();
  }
  reset() {
    this.microsteps = 0;
    this.pendingSteps = 0;
    this.elapsedSec = 0;
    this.points = [this.sample(0)];
    this.derivatives = [];
    this.equivalenceDetectedMl = null;
  }
  sample(steps) {
    const volumeMl = steps * ML_PER_MICROSTEP;
    const pH = solvePH(this.concentration, volumeMl);
    const pHMedido = Math.max(0, Math.min(14, pH + this.noise * (2 * this.random() - 1)));
    return { volumeMl, pH, pHMedido, microsteps: steps };
  }
  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || this.microsteps >= MAX_STEPS) return;
    this.elapsedSec += dt;
    this.pendingSteps += dt * this.rateMlSec / ML_PER_MICROSTEP;
    const increment = Math.floor(this.pendingSteps);
    this.pendingSteps -= increment;
    const next = Math.min(MAX_STEPS, this.microsteps + increment);
    if (next === this.microsteps) return;
    const previousSamples = this.points.length;
    let nextSample = (Math.floor(this.microsteps / SAMPLE_STEPS) + 1) * SAMPLE_STEPS;
    while (nextSample <= next) {
      this.points.push(this.sample(nextSample));
      nextSample += SAMPLE_STEPS;
    }
    if (next === MAX_STEPS && this.points.at(-1).microsteps !== next) this.points.push(this.sample(next));
    this.microsteps = next;
    if (this.points.length !== previousSamples) {
      this.derivatives = centralDerivatives(this.points);
      const e = detectEquivalence(this.derivatives);
      if (e !== null) this.equivalenceDetectedMl = e;
    }
  }
  snapshot() {
    const volumeMl = this.microsteps * ML_PER_MICROSTEP;
    const pH = solvePH(this.concentration, volumeMl);
    const pHMedido = this.points.at(-1).pHMedido;
    return {
      elapsedSec: this.elapsedSec, volumeMl, pH, pHMedido,
      microsteps: this.microsteps, travelMm: this.microsteps * MM_PER_MICROSTEP,
      remainingMl: SYRINGE_CAPACITY_ML - volumeMl, indicator: indicatorFraction(pH),
      equivalenceDetectedMl: this.equivalenceDetectedMl,
      theoreticalEquivalenceMl: this.hidden ? null : equivalenceVolumeMl(this.concentration),
      acidM: this.hidden ? null : this.concentration,
      hidden: this.hidden, noise: this.noise, rateMlSec: this.rateMlSec,
      done: this.microsteps >= MAX_STEPS,
      points: this.points.map(({pH: theoretical, ...point}) => this.hidden ? point : {...point, pH: theoretical}),
      derivatives: this.derivatives.map(d => ({...d}))
    };
  }
}
