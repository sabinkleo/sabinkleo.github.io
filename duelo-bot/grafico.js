// Aqui equityChart vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import {equityChart} from '../assets/equity-chart.mjs';
export function grafico(host,leitura,moeda,horario) {
  return equityChart(host,leitura,{keys:['bot','hold'],labels:['Bot','Hold'],colors:['#d3fa43','#a8c8e5'],formatTime:horario,formatValue:moeda});
}
